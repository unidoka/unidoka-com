# Backups

Encrypted, scheduled backups of production data to S3-compatible object
storage or WebDAV. Runs as a sidecar container (`backup`) next to the database.

| Data | How | Why |
|---|---|---|
| PostgreSQL (`main_db`) | `pg_dump --format=custom` consistency snapshot, uploaded by restic | The only irreplaceable data |
| Uploaded media (`backend/services/main-service/storage`) | restic (deduplicated, incremental) | Avatars, event covers, order files |
| Valkey | **not** backed up | Cache, rate limits and OTPs are disposable |
| Traefik certificates | **not** backed up | Re-issued by Let's Encrypt |

restic encrypts everything **client-side**: the bucket only ever holds
ciphertext, and the encryption key never leaves the VPS. It also
deduplicates, so repeated media snapshots stay cheap.

Schedule: one pass per `BACKUP_INTERVAL_SECONDS` (default 24 h). The
first pass runs as soon as the container starts.

Retention: 7 daily, 4 weekly, 6 monthly snapshots (`restic forget
--prune`). Media is also pruned; deleted uploads disappear from future
snapshots but are still recoverable from older ones.

## 1. Create the bucket

Skip this step and step 2 if you use WebDAV (see step 4).

Use any S3-compatible provider (Yandex Object Storage, VK Cloud,
Selectel, AWS, Backblaze B2, MinIO). Use a bucket that is **not** the
one the app uses for anything else.

- Private access. No public read.
- Enable **object versioning** and a lifecycle rule that expires
  non-current versions after 30–90 days. This is what protects you from
  an accidental `restic prune`, a bad key or ransomware.
- Pick a region/provider different from the VPS when possible.

Yandex Object Storage example endpoint:
`s3:https://storage.yandexcloud.net/unidoka-backups`

AWS example: `s3:s3.amazonaws.com/unidoka-backups`

## 2. Create least-privilege credentials

restic needs list/read/write/delete inside the bucket prefix — and
nothing else. Do not reuse application credentials or an admin key.

AWS IAM policy (Yandex/VK policies are equivalent):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket", "s3:GetBucketLocation"],
      "Resource": "arn:aws:s3:::unidoka-backups"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:AbortMultipartUpload",
        "s3:ListMultipartUploadParts"
      ],
      "Resource": "arn:aws:s3:::unidoka-backups/*"
    }
  ]
}
```

## 3. Generate the encryption password

```bash
openssl rand -base64 48
```

Put it in a password manager **and** an offline copy. `RESTIC_PASSWORD`
is the only way to read the backups: lose it and every snapshot is
permanently unreadable, including to you.

## 4. Configure the VPS

Add to `.env` (never commit it):

```dotenv
RESTIC_REPOSITORY=s3:https://storage.yandexcloud.net/unidoka-backups
RESTIC_PASSWORD=<the password from step 3>
BACKUP_S3_ACCESS_KEY_ID=<key id>
BACKUP_S3_SECRET_ACCESS_KEY=<secret>
BACKUP_S3_REGION=ru-central1
BACKUP_INTERVAL_SECONDS=86400
```

Lock the file down:

```bash
chmod 600 .env
```

The service reads only these values — not the rest of `.env`.

### WebDAV instead of S3

restic has no WebDAV driver, so the sidecar uses restic's `rclone:`
backend with rclone's WebDAV driver (rclone is installed in the image).
Nothing else changes: encryption, retention and restores work the same.

Leave the `BACKUP_S3_*` values empty and set:

```dotenv
WEBDAV_URL=https://cloud.example.com/remote.php/dav/files/backup
WEBDAV_USER=backup
WEBDAV_PASSWORD=<app password>
WEBDAV_VENDOR=nextcloud   # nextcloud | owncloud | sharepoint | other
WEBDAV_PATH=unidoka-backups
```

Leave `RESTIC_REPOSITORY` empty and it becomes
`rclone:webdav:<WEBDAV_PATH>`; set it explicitly if you prefer. At startup
the container writes `/tmp/rclone.conf` from these variables (`chmod 600`)
and exports `RCLONE_CONFIG`, so there is no rclone config file to manage.

Use an app password where the provider offers one (Nextcloud, for
example), not the account login password. WebDAV is slower than S3 for
many small objects, and whether old versions survive depends on the
provider — enable server-side versioning if it exists.

#### Mail.ru Cloud

Mail.ru exposes WebDAV at `https://webdav.cloud.mail.ru` and has required
an app password since 2022:

```dotenv
WEBDAV_URL=https://webdav.cloud.mail.ru
WEBDAV_USER=you@mail.ru
WEBDAV_PASSWORD=<app password>
WEBDAV_VENDOR=other
WEBDAV_PATH=unidoka-backups
```

Create the app password at `account.mail.ru/user/2-step-auth/passwords`
and give it Cloud access only. Do not use the broader "Full access to
Mail, Cloud and Calendar" scope: rclone's native `mailru` backend needs
that scope, which is why WebDAV is the narrower choice here.

The free plan is 8 GB total for mail and cloud. Check the dump plus
`du -sh backend/services/main-service/storage` before relying on it.

#### What the credentials can reach

`WEBDAV_PATH` decides where restic writes; it is not a permission
boundary. WebDAV credentials are account-wide, so anyone who reads `.env`
can use the same app password to list, download or delete every file in
that cloud. The container itself only addresses `<WEBDAV_PATH>`, but the
password is not limited to it.

Options, best first:

- S3 with the bucket-scoped IAM policy above — true least privilege.
- A dedicated account used only for backups (works for WebDAV/Mail.ru).
- A revocable app password plus a rotation habit.

restic encrypts before upload, so storage credentials alone cannot read
the backups — but they can delete them. Keep `RESTIC_PASSWORD` out of the
cloud.


## 5. Start it

```bash
docker compose --profile prod up -d backup
docker compose --profile prod logs -f backup
```

The first run prints `initializing restic repository`, then
`backup finished`. Later runs only upload changes. A normal deploy
starts the sidecar automatically.

Check status:

```bash
docker compose --profile prod ps backup          # healthy after the first success
docker compose --profile prod logs --tail=50 backup
```

The healthcheck goes unhealthy when the last successful backup is older
than two intervals — point an uptime monitor at it or at the logs.

## 6. Verify the backup (do this once, then quarterly)

```bash
docker compose --profile prod run --rm backup restore snapshots
docker compose --profile prod run --rm backup restore check
```

`restore check` validates repository metadata; the daily job also reads
2% of pack data every week.

## 7. Restore

### Database → a new database (safe default)

`restore db` writes to `<MAIN_DB_NAME>_restore` unless you name another
database, so the live data is untouched:

```bash
docker compose --profile prod run --rm -e CONFIRM_RESTORE=yes backup restore db latest
docker compose exec main-db \
  psql -U root -d main_db_restore -c '\dt'
```

Spot-check rows, then swap:

```bash
# 1. Stop writers.
docker compose stop main-service
# 2. Rename (connect to the maintenance DB, not main_db).
docker compose exec main-db psql -U root -d postgres -c \
  'ALTER DATABASE main_db RENAME TO main_db_old'
docker compose exec main-db psql -U root -d postgres -c \
  'ALTER DATABASE main_db_restore RENAME TO main_db'
# 3. Start and verify.
docker compose start main-service
```

Keep `main_db_old` until the restored data is confirmed, then drop it.

### Media → a temporary directory, then copy in

The composer mount is read-only, so restore to a scratch directory and
inspect before overwriting anything:

```bash
mkdir -p /tmp/media-restore
docker compose --profile prod run --rm \
  -v /tmp/media-restore:/restore \
  backup restore media latest /restore
ls /tmp/media-restore/data/storage/order_files

# After review:
rsync -a --dry-run /tmp/media-restore/data/storage/ backend/services/main-service/storage/
rsync -a /tmp/media-restore/data/storage/ backend/services/main-service/storage/
```

Use `sudo` for the copy if the storage directory is owned by root (normal
for files written by the containers). `rsync` without `--delete` only
adds and overwrites, so existing files are not removed.

## 8. Safety checklist

- [ ] Bucket is private, versioned, with a lifecycle rule.
- [ ] Credentials can only touch this bucket; they are not the app keys.
- [ ] `RESTIC_PASSWORD` is in a password manager **and** offline.
- [ ] `.env` is `chmod 600` and not in Git.
- [ ] `docker compose --profile prod ps backup` has been healthy for a few days.
- [ ] A restore drill was done; the restored DB and files were opened.
- [ ] Someone gets alerted when the healthcheck turns unhealthy.
- [ ] Restore drills are repeated quarterly — a backup that was never
      restored is only a hope.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `RESTIC_REPOSITORY is not set` | Missing env vars, or compose was run outside the repo root |
| 403 / signature errors | Wrong endpoint, region or keys |
| `wrong password or no key found` | `RESTIC_PASSWORD` does not match the repository |
| `WebDAV 401 / 403` | Wrong `WEBDAV_USER`/`WEBDAV_PASSWORD`; use an app password if offered |
| `rclone: command not found` | Stale image; rebuild with `docker compose --profile prod build backup` |
| `could not connect to server` | `main-db` is not healthy; `depends_on` should prevent it |
| Healthcheck unhealthy but logs look fine | Last success is older than two intervals; check `docker compose --profile prod logs backup` |
| First backup is slow | Media upload + initial dedup index; subsequent runs are incremental |

The repository is locked while a backup runs. Do not run `restore` at
the same time as the scheduled pass; restic waits for the lock.
