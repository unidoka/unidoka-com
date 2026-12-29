"""
Generic image/video upload endpoints.

Every uploaded file is persisted under `storage/order_files/<folder>/`,
where `<folder>` identifies the owning area ("articles", "solutions",
"orders", ...). The Next.js container mounts the same directory under
`public/order_files`, so the returned URL is same-origin: <img src={url}>
and <video src={url}> work in prod without extra config.

Files are deduplicated by UUID name. Old uploads are NOT garbage
collected — orphaned files from repeated avatar edits will accumulate.
Add a nightly sweep if disk usage becomes a concern.
"""
import asyncio
import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.models.user import User
from app.shared.auth import get_current_user
from app.shared.permissions import has_permission

router = APIRouter(prefix="/uploads", tags=["uploads"])

MAX_BYTES = 20 * 1024 * 1024  # 20 MB
MAX_VIDEO_BYTES = 100 * 1024 * 1024  # 100 MB
ALLOWED_CONTENT_TYPES = {
    "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif",
}
ALLOWED_VIDEO_TYPES = {
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "video/x-m4v",
}
ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v"}
STORAGE_ROOT = Path("/app/storage/order_files")

# Only these directories can be created under the storage root. Unknown
# values fall back to "misc" instead of letting the client pick a path.
UPLOAD_FOLDERS = {
    "orders",
    "articles",
    "solutions",
    "events",
    "marketing",
    "companies",
    "organizers",
    "avatars",
    "misc",
}
DEFAULT_FOLDER = "misc"

# Folders that back admin-only content require the matching admin
# permission. Ordinary authenticated users may only write to their own
# avatar / misc buckets, not into editorial asset directories.
FOLDER_PERMISSIONS = {
    "orders": "admin.orders",
    "articles": "admin.articles",
    "solutions": "admin.solutions",
    "events": "admin.events",
    "marketing": "admin.marketing",
    "companies": "admin.orders",
    "organizers": "admin.events",
}


def _folder(name: Optional[str]) -> str:
    folder = (name or "").strip().lower()
    return folder if folder in UPLOAD_FOLDERS else DEFAULT_FOLDER


def _ensure_folder_access(user: User, folder: str) -> None:
    permission = FOLDER_PERMISSIONS.get(folder)
    if permission and not has_permission(user, permission):
        raise HTTPException(403, "Not allowed to upload to this folder")


def _detect_image(data: bytes) -> Optional[str]:
    """Identify the image format from its magic bytes, not its name."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if len(data) >= 12 and data[4:8] == b"ftyp":
        brand = data[8:12]
        if brand in (b"avif", b"avis", b"mif1", b"msf1"):
            return "avif"
    return None


def _is_video_header(head: bytes) -> bool:
    """Accept only ISO-BMFF (mp4/mov/m4v) or WebM containers."""
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        return True
    return len(head) >= 12 and head[4:8] == b"ftyp"


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    folder: str = Form(DEFAULT_FOLDER),
    current_user: User = Depends(get_current_user),
):
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(400, f"Unsupported content type: {file.content_type}")

    chunks: list[bytes] = []
    size = 0
    while chunk := await file.read(1024 * 1024):
        size += len(chunk)
        if size > MAX_BYTES:
            raise HTTPException(413, "File too large (max 20 MB)")
        chunks.append(chunk)
    if size == 0:
        raise HTTPException(400, "Empty file")
    contents = b"".join(chunks)

    detected = _detect_image(contents)
    if detected is None:
        raise HTTPException(400, "Unsupported image content")

    subdir = _folder(folder)
    _ensure_folder_access(current_user, subdir)
    target_dir = STORAGE_ROOT / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}.{detected}"
    (target_dir / name).write_bytes(contents)

    return {"url": f"/order_files/{subdir}/{name}"}


async def _trim_video(
    source: Path, start: Optional[float], end: Optional[float]
) -> Path:
    """Cut/remux the uploaded file. Stream copy first, re-encode as fallback.

    Phone recordings arrive as `.mov` with an H.264/AAC pair; remuxing them
    into `.mp4` is cheap and makes the file playable in every browser.
    """
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        # Old images are built without ffmpeg; keep the full clip instead
        # of failing the whole upload.
        return source

    ext = source.suffix.lower()
    remux = ext not in {".mp4", ".webm"}
    trim = start is not None or end is not None
    if not remux and not trim:
        return source

    out_ext = ".mp4" if remux else ext
    out = source.with_name(f"{source.stem}.out{out_ext}")

    def command(reencode: bool) -> list[str]:
        cmd = [ffmpeg, "-y", "-loglevel", "error"]
        if start is not None:
            cmd += ["-ss", f"{max(start, 0):.3f}"]
        cmd += ["-i", str(source)]
        if end is not None:
            begin = max(start or 0, 0)
            cmd += ["-t", f"{max(end - begin, 0.1):.3f}"]
        if reencode:
            cmd += ["-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac"]
        else:
            cmd += ["-c", "copy"]
        if out_ext == ".mp4":
            cmd += ["-movflags", "+faststart"]
        cmd.append(str(out))
        return cmd

    async def run(cmd: list[str]) -> int:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.PIPE,
        )
        await proc.communicate()
        return proc.returncode

    code = await run(command(reencode=False))
    if code != 0:
        out.unlink(missing_ok=True)
        # A container/bitrate the muxer refuses to copy: re-encode once.
        code = await run(command(reencode=True))

    if code != 0 or not out.exists() or out.stat().st_size == 0:
        out.unlink(missing_ok=True)
        raise HTTPException(400, "Не удалось обработать видео")
    source.unlink(missing_ok=True)
    return out


@router.post("/media")
async def upload_media(
    file: UploadFile = File(...),
    start: Optional[float] = Form(None),
    end: Optional[float] = Form(None),
    folder: str = Form(DEFAULT_FOLDER),
    current_user: User = Depends(get_current_user),
):
    ext = Path(file.filename or "").suffix.lower()
    # Some clients (drag-and-drop from Finder/Explorer, certain Android
    # pickers) send an empty or generic MIME type. Trust a known video
    # extension instead of rejecting a perfectly good file.
    if (
        file.content_type not in ALLOWED_VIDEO_TYPES
        and ext not in ALLOWED_VIDEO_EXTS
    ):
        raise HTTPException(400, f"Unsupported content type: {file.content_type}")

    if ext not in ALLOWED_VIDEO_EXTS:
        ext = ".mp4" if file.content_type == "video/mp4" else ".webm"

    subdir = _folder(folder)
    _ensure_folder_access(current_user, subdir)
    target_dir = STORAGE_ROOT / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    target = target_dir / name
    size = 0
    head = b""
    try:
        with target.open("wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_VIDEO_BYTES:
                    raise HTTPException(413, "File too large (max 100 MB)")
                if len(head) < 64:
                    head += chunk[: 64 - len(head)]
                out.write(chunk)
    except Exception:
        target.unlink(missing_ok=True)
        raise
    if size == 0:
        target.unlink(missing_ok=True)
        raise HTTPException(400, "Empty file")
    if not _is_video_header(head):
        target.unlink(missing_ok=True)
        raise HTTPException(400, "Unsupported video content")

    trimmed = start is not None or end is not None
    if start is not None and start < 0:
        start = 0
    if end is not None and start is not None and end <= start:
        target.unlink(missing_ok=True)
        raise HTTPException(400, "Некорректный интервал обрезки")
    # Always call this: it is a no-op for a plain mp4/webm, but remuxes
    # phone .mov/.m4v clips into mp4 even when the user did not trim.
    try:
        target = await _trim_video(target, start, end)
    except HTTPException:
        target.unlink(missing_ok=True)
        raise

    return {
        "url": f"/order_files/{subdir}/{target.name}",
        "poster_url": None,
        "trimmed": trimmed,
    }
