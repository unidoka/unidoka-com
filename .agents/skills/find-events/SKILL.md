---
name: find-events
disable-model-invocation: true
description: "Find real upcoming tech & business events and publish them to the public Google Calendars in the format the site parses."
---

# Objective
Find real, verified upcoming events for a tech & business accelerator and, when asked, create them in the matching public Google Calendar. Default window: next 30 days; the user may override the period, region, or topic after `/events`.

# Target calendars

| Category | Locale | Calendar ID | Language |
| --- | --- | --- | --- |
| events | RU | `d9759b024e6ecc8bf5c73f0d508f2d41487d256f1f28ef32781718c049b09653@group.calendar.google.com` | Russian |
| competitions | RU | `4023c35e31a014cf061d3d422cae038cf7616fdc9078c9b02beeb5ec690df974@group.calendar.google.com` | Russian |
| events | EN | `fbfdbe700691bcde408d72e8dd0e59c5d50633a6b8a1017774f014d2169eafd8@group.calendar.google.com` | English |
| competitions | EN | `5571e3e6845e9ddaaa28e56f2c8d7248475d6812afafcc61195d5fd0d3e23bed@group.calendar.google.com` | English |

RU calendars are for Russia/CIS. EN calendars are for the rest of the world and are written in English, even when the source page is not.

# Deduplication
Fetch every `.ics` feed in `.env` (`PUBLIC_ICAL_URL_{ACTIVITIES,COMPETITIONS}[_EN]`) before writing. Skip an event when its title (lowercased, punctuation/emoji stripped) or its registration URL already appears in the target feed. The RU and EN calendars are separate: an event that exists in RU may still be added to EN and vice versa.

# Sources
RU/CIS: timepad.ru, leader-id.ru, codenrock.com, hacklist.ru, ctfnews.ru, habr.com/ru, vc.ru, official event sites, Telegram channels.

Global: devpost.com/hackathons, lu.ma, mlh.io/events, eventbrite.com, meetup.com, kaggle.com/competitions, ethglobal.com, icpc.global, spaceappschallenge.org, and the official sites of recurring conferences (websummit.com, slush.org, sxsw.com, techcrunch.com/events, neurips.cc, icml.cc, cncf.io/events, reinvent.awsevents.com, cloud.withgoogle.com/next, developer.apple.com/wwdc).

# Strict rules
1. **No hallucinations:** verify every event on a primary source (official site, Timepad, Leader-ID, Luma, Devpost, etc.). Skip it when exact dates or the official registration URL are not confirmed.
2. **Quality filter:** startups, VC, IT/software, hardware, hackathons, design. Skip info-business webinars and paid courses.
3. **Language & tags:**
   - Russia/CIS → Russian, tags only `#Бизнес`, `#SoftwareРазработка`, `#HardwareРазработка`, `#Дизайн`.
   - Global → English, tags only `#Business`, `#SoftwareDev`, `#HardwareDev`, `#Design`.
4. **Never publish without approval:** list title + link + date for each event and wait for the go-ahead, unless the user already approved that batch.

# Publishing
Write through the Google Calendar MCP (`calendar.list_calendars` to resolve IDs, `calendar.create_event` to create) into the calendar from the table above. If a write returns `Unauthorized`, the MCP needs OAuth: ask the user to run `/mcps`, pick `calendar`, and sign in — do not run `opencode mcp auth` in a shell for the user.

`create_event` can fail with `-32021 ... requires user confirmation ... form elicitation`: under Code Mode the tool call does not advertise elicitation. Fall back to the Calendar REST API — `opencode auth export` gives the current OAuth access token, then `POST https://www.googleapis.com/calendar/v3/calendars/{id}/events` with `start:{date}`/`end:{date}` for all-day events. That token has no refresh token and expires within the hour.

`create_event` fields:
- `summary`: event title.
- `allDay: true` for date-only events; `startTime` = first day 00:00, `endTime` = the day after the last day.
- `location`: `City / Online` (RU) or `City / Online` (EN); `Online` alone when there is no venue.
- `description`: two short value lines, then `<br><br>` + tags + registration, in the locale's language:

```
RU: <text><br><br>Теги: #SoftwareРазработка, #Бизнес<br>Регистрация: <a href="URL">URL</a>
EN: <text><br><br>Tags: #SoftwareDev, #Business<br>Registration: <a href="URL">URL</a>
```

The backend parser (`ical_service.py`) reads tags from `Теги:`/`Tags:` and the CTA from `Регистрация:`/`Registration:` (or any `<a href>`), so keep those exact labels.

# Output format
### <N>. <Event Title> (<City or Online>)
* **Дата / Date:** <Event Date(s)> *(deadlines and semi-finals on new lines)*
* **Формат / Format:** <Online / Offline / Hybrid>
* **Теги / Tags:** <Tags>
* **Описание / Description:** <2 short lines on value for founders/engineers>
* **Регистрация / Register:** <Official URL>
* **Календарь / Calendar:** [Добавить в Google Календарь / Add to Google Calendar](<URL-encoded Google Calendar template link>)
