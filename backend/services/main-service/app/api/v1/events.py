import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
import logging

from app.models.user import User
from app.models.event import (
    Event, EventStatus, Organizer, EventType, EventDirection,
    EventSubdirection, EventTypeAssignment,
)
from app.schemas.event import (
    EventListItem, EventDetail, EventSubmitRequest,
    OrganizerOut, EventTypeOut, DirectionOut,
)
from app.shared.auth import get_current_user
from app.shared.html_sanitize import sanitize_html
from app.shared.slug import slugify
from database.database import get_db

router = APIRouter(prefix="/events", tags=["events"])
logger = logging.getLogger(__name__)


# ── Helpers ──────────────────────────────────────────────────────────────


def _unique_slug(db: Session, base: str, exclude_id: Optional[uuid.UUID] = None) -> str:
    """Append -2, -3, … until the slug is free (respecting soft-deleted rows)."""
    slug = base
    n = 1
    while True:
        q = db.query(Event).filter(Event.slug == slug)
        if exclude_id:
            q = q.filter(Event.id != exclude_id)
        if not q.first():
            return slug
        n += 1
        slug = f"{base}-{n}"


def _autofill_seo(
    title: str,
    short_description: Optional[str],
    description: Optional[str],
    seo_title: Optional[str],
    meta_description: Optional[str],
) -> tuple[Optional[str], Optional[str]]:
    """Fill seo_title / meta_description if the caller left them blank.

    Slug is already auto-generated from the title via slugify() +
    _unique_slug(); this is the same idea for the two SEO strings.

    Truncation targets come from Google's display limits: ~60 chars
    for the title, ~155 for the description. Both are stored as
    TEXT in the DB, so the truncation is a display-only convention
    that admins can override by editing the field directly.
    """
    final_seo = seo_title or ((title or "")[:60] or None)
    source = short_description or description or title or ""
    final_meta = meta_description or (source[:155] or None)
    return final_seo, final_meta


def _serialize_event(event: Event, full: bool = False) -> dict:
    """Build the response dict from the ORM object."""
    tags = [
        {
            "id": str(s.id),
            "direction_id": str(s.direction_id),
            "name": s.name,
            "slug": s.slug,
            "sort_order": s.sort_order,
            "is_active": s.is_active,
        }
        for s in event.subdirections
        if s.deleted_at is None
    ]
    types = []
    for a in event.type_assignments:
        t = a.type
        types.append({
            "id": str(a.id),
            "type_id": str(a.type_id) if a.type_id else None,
            "custom_name": a.custom_name,
            "type": {
                "id": str(t.id),
                "name": t.name,
                "slug": t.slug,
                "icon": t.icon,
                "color": t.color,
                "sort_order": t.sort_order,
                "is_active": t.is_active,
            } if t else None,
        })
    data = {
        "id": str(event.id),
        "slug": event.slug,
        "title": event.title,
        "short_description": event.short_description,
        "cover_image_src": event.cover_image_src or "",
        "cover_video_src": event.cover_video_src,
        "start_at": event.start_at,
        "end_at": event.end_at,
        "registration_deadline": getattr(event, "registration_deadline", None),
        "other_dates": getattr(event, "other_dates", []) or [],
        "location_name": event.location_name,
        "address": event.address,
        "city": event.city,
        "price": event.price,
        "capacity": event.capacity,
        "registration_url": event.registration_url,
        "is_featured": event.is_featured,
        "status": event.status.value if hasattr(event.status, "value") else event.status,
        "custom_page": event.custom_page,
        "created_at": event.created_at,
        "updated_at": event.updated_at,
        "organizer": {
            "id": str(event.organizer.id),
            "name": event.organizer.name,
            "slug": event.organizer.slug,
            "color": event.organizer.color,
            "description": event.organizer.description,
            "is_active": event.organizer.is_active,
        } if event.organizer else None,
        "custom_organizer_name": getattr(event, "custom_organizer_name", None),
        "types": types,
        "tags": tags,
        "submitted_by": {
            "id": str(event.submitted_by.id),
            "name": event.submitted_by.name,
            "surname": event.submitted_by.surname,
            "username": event.submitted_by.username,
            "avatar_url": event.submitted_by.avatar_url,
        } if event.submitted_by else None,
        "submitted_by_id": str(event.submitted_by_id) if event.submitted_by_id else None,
    }
    if full:
        data.update({
            "description": event.description,
            "address": event.address,
            "metro": event.metro,
            "href": event.href,
            "mdx_content": event.mdx_content,
            "seo_title": event.seo_title,
            "meta_description": event.meta_description,
            "rejection_reason": event.rejection_reason,
            "reviewed_by_id": str(event.reviewed_by_id) if event.reviewed_by_id else None,
            "reviewed_at": event.reviewed_at,
        })
    return data


def _load_event(db: Session, slug: str) -> Optional[Event]:
    return (
        db.query(Event)
        .options(
            selectinload(Event.subdirections),
            selectinload(Event.type_assignments),
        )
        .filter(Event.slug == slug, Event.deleted_at.is_(None))
        .first()
    )


def _apply_types_and_tags(db: Session, event: Event, payload) -> None:
    """Replace the type assignments + subdirection links on an event."""
    # Types
    for a in list(event.type_assignments):
        db.delete(a)
    db.flush()
    for entry in payload.types:
        if entry.type_id:
            try:
                type_uuid = uuid.UUID(entry.type_id)
            except ValueError:
                raise HTTPException(400, f"Invalid type_id: {entry.type_id}")
            t = db.query(EventType).filter(
                EventType.id == type_uuid,
                EventType.deleted_at.is_(None),
            ).first()
            if not t:
                raise HTTPException(400, f"Type not found: {entry.type_id}")
            db.add(EventTypeAssignment(event_id=event.id, type_id=t.id))
        elif entry.custom_name:
            db.add(EventTypeAssignment(
                event_id=event.id,
                type_id=None,
                custom_name=entry.custom_name,
            ))
    # Subdirections (tags)
    subs: List[EventSubdirection] = []
    for sid in payload.subdirection_ids:
        try:
            sid_uuid = uuid.UUID(sid)
        except ValueError:
            raise HTTPException(400, f"Invalid subdirection_id: {sid}")
        s = db.query(EventSubdirection).filter(
            EventSubdirection.id == sid_uuid,
            EventSubdirection.deleted_at.is_(None),
        ).first()
        if not s:
            raise HTTPException(400, f"Subdirection not found: {sid}")
        subs.append(s)
    event.subdirections = subs


# ── Public reads ─────────────────────────────────────────────────────────
@router.get("", response_model=List[EventListItem])
async def list_public_events(
    db: Session = Depends(get_db),
    upcoming_only: bool = Query(False),
    limit: Optional[int] = Query(None, ge=1, le=500),
    tag: Optional[str] = Query(None),
    submitted_by_username: Optional[str] = Query(None),
    locale: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
):
    # ── iCal-backed public calendar ────────────────────────────────
    # The main public calendar now sources from an external iCal feed
    # (Google Calendar or any RFC 5545 source). See
    # app/services/ical_service.py for the SSRF / size / timeout
    # guard rails — the URL is server-side only and https-only.
    #
    # The previous DB-backed implementation is preserved below,
    # commented, for easy rollback. To revert: delete this function's
    # body and uncomment the block at the end of the function.
    #
    # SECURITY: no client-controlled URL is ever fetched. Feed URLs
    # come exclusively from the per-category env vars
    # (PUBLIC_ICAL_URL_ACTIVITIES[_EN] / PUBLIC_ICAL_URL_COMPETITIONS[_EN]).
    #
    # submitted_by_username still falls back to the DB — that filter
    # powers the public user-profile page, and iCal events have no
    # author field.
    if submitted_by_username:
        q = (
            db.query(Event)
            .options(
                selectinload(Event.subdirections),
                selectinload(Event.type_assignments),
            )
            .filter(
                Event.deleted_at.is_(None),
                Event.status == EventStatus.approved,
            )
            .join(User, User.id == Event.submitted_by_id)
            .filter(
                User.username
                == submitted_by_username.strip().lower().lstrip("@")
            )
            .order_by(Event.start_at.asc().nulls_last())
        )
        if limit:
            q = q.limit(limit)
        return [_serialize_event(e) for e in q.all()]

    from app.services.ical_service import get_cached_events

    try:
        events = await get_cached_events(locale)
    except Exception as exc:
        # An empty list looks like "no events" and hides a broken feed.
        # Surface the failure so the calendar can show an honest error.
        logger.error("iCal public event fetch failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Не удалось загрузить календарь событий",
        ) from exc

    if upcoming_only:
        now = datetime.now(timezone.utc)

        def still_running(e: dict) -> bool:
            end = e.get("end_at")
            if end is None:
                return True
            # iCal timed events are aware UTC; all-day ends are naive
            # midnight and cover the whole last day.
            if end.tzinfo is None:
                end = end.replace(tzinfo=timezone.utc)
            if e.get("is_all_day"):
                end += timedelta(days=1)
            return end >= now

        events = [e for e in events if still_running(e)]

    if category:
        normalized = category.strip().lower()
        events = [
            e for e in events
            if normalized in (e.get("categories") or [])
        ]

    # `tag` is a no-op for iCal (no taxonomy in the feed).
    if limit:
        events = events[:limit]
    return events

    # ── PREVIOUS DB-BACKED IMPLEMENTATION (kept for reference) ─────
    # q = (
    #     db.query(Event)
    #     .options(
    #         selectinload(Event.subdirections),
    #         selectinload(Event.type_assignments),
    #     )
    #     .filter(
    #         Event.deleted_at.is_(None),
    #         Event.status == EventStatus.approved,
    #     )
    #     .order_by(Event.start_at.asc().nulls_last())
    # )
    # if upcoming_only:
    #     q = q.filter(
    #         or_(Event.end_at.is_(None), Event.end_at >= datetime.utcnow())
    #     )
    # if tag:
    #     q = q.join(Event.subdirections).filter(
    #         EventSubdirection.slug == tag
    #     )
    # if limit:
    #     q = q.limit(limit)
    # return [_serialize_event(e) for e in q.all()]


@router.get("/me", response_model=List[EventListItem])
async def list_my_submissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        db.query(Event)
        .options(
            selectinload(Event.subdirections),
            selectinload(Event.type_assignments),
        )
        .filter(
            Event.deleted_at.is_(None),
            Event.submitted_by_id == current_user.id,
        )
        .order_by(Event.created_at.desc())
    )
    return [_serialize_event(e) for e in q.all()]


@router.get("/meta/organizers", response_model=List[OrganizerOut])
async def list_organizers_public(db: Session = Depends(get_db)):
    q = db.query(Organizer).filter(
        Organizer.deleted_at.is_(None),
        Organizer.is_active.is_(True),
    ).order_by(Organizer.name)
    return q.all()


@router.get("/meta/types", response_model=List[EventTypeOut])
async def list_types_public(db: Session = Depends(get_db)):
    q = db.query(EventType).filter(
        EventType.deleted_at.is_(None),
        EventType.is_active.is_(True),
    ).order_by(EventType.sort_order, EventType.name)
    return q.all()


@router.get("/meta/directions", response_model=List[DirectionOut])
async def list_directions_public(db: Session = Depends(get_db)):
    from sqlalchemy.orm import selectinload
    q = (
        db.query(EventDirection)
        .options(selectinload(EventDirection.subdirections))
        .filter(
            EventDirection.deleted_at.is_(None),
            EventDirection.is_active.is_(True),
        )
        .order_by(EventDirection.sort_order, EventDirection.name)
    )
    directions = q.all()
    # Only return directions that have at least one live subdirection,
    # and filter out deleted/inactive subs — otherwise the frontend
    # renders an empty group and looks broken.
    out = []
    for d in directions:
        subs = [
            s for s in (d.subdirections or [])
            if getattr(s, "deleted_at", None) is None and s.is_active
        ]
        if not subs:
            continue
        d.subdirections = subs
        out.append(d)
    return out


@router.get("/meta/ical")
async def public_ical_feed(
    locale: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
):
    """Public ICS URLs so the UI can offer "add to calendar" deep links."""
    from app.services.ical_service import CATEGORIES, public_feed_url

    if category:
        try:
            return {"url": public_feed_url(locale, category)}
        except RuntimeError:
            raise HTTPException(404, "Public iCal feed is not configured")

    feeds: dict[str, str] = {}
    for cat in CATEGORIES:
        try:
            feeds[cat] = public_feed_url(locale, cat)
        except RuntimeError:
            continue

    if not feeds:
        raise HTTPException(404, "Public iCal feed is not configured")

    return {"url": feeds.get("activities") or next(iter(feeds.values())), "feeds": feeds}


@router.get("/{slug}", response_model=EventDetail)
async def get_public_event(
    slug: str,
    db: Session = Depends(get_db),
    locale: Optional[str] = Query(None),
):
    # Public event detail — iCal-backed.
    #
    # Lookup is by slug, with a UUID-id fallback (the frontend's
    # canonical URL is /events/{id}/{slug}). Same SSRF / timeout /
    # size guard rails apply as in list_public_events — see
    # app/services/ical_service.py.
    #
    # The previous DB-backed implementation is preserved below,
    # commented, for easy rollback.
    from app.services.ical_service import get_cached_events, find_event

    try:
        events = await get_cached_events(locale)
    except Exception as exc:
        logger.error("iCal public event fetch failed: %s", exc)
        raise HTTPException(503, "Event source unavailable")

    event = find_event(events, slug)
    if not event:
        raise HTTPException(404, "Event not found")
    return event

    # ── PREVIOUS DB-BACKED IMPLEMENTATION (kept for reference) ─────
    # event = _load_event(db, slug)
    # if not event:
    #     try:
    #         event_id = uuid.UUID(slug)
    #         event = (
    #             db.query(Event)
    #             .options(
    #                 selectinload(Event.subdirections),
    #                 selectinload(Event.type_assignments),
    #             )
    #             .filter(
    #                 Event.id == event_id,
    #                 Event.deleted_at.is_(None),
    #             )
    #             .first()
    #         )
    #     except ValueError:
    #         pass
    # if not event or event.status != EventStatus.approved:
    #     raise HTTPException(404, "Event not found")
    # return _serialize_event(event, full=True)


@router.post("/submit", response_model=EventDetail, status_code=201)
async def submit_event(
    payload: EventSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Authenticated users submit an event; it lands in `pending` for admin review."""
    slug_base = slugify(payload.slug or payload.title)
    slug = _unique_slug(db, slug_base)

    org_id = None
    if payload.organizer_id:
        try:
            org_id = uuid.UUID(payload.organizer_id)
        except ValueError:
            raise HTTPException(400, "Invalid organizer_id")
        exists = db.query(Organizer).filter(
            Organizer.id == org_id,
            Organizer.deleted_at.is_(None),
        ).first()
        if not exists:
            raise HTTPException(400, "Organizer not found")

    def _safe_url(value: Optional[str], field: str, allow_relative: bool = False) -> Optional[str]:
        if value is None:
            return None
        raw = value.strip()
        if not raw:
            return None
        compact = re.sub(r"[\x00-\x20]+", "", raw)
        if re.match(r"^https?://", compact, re.IGNORECASE):
            return raw
        if allow_relative and compact.startswith("/") and not compact.startswith("//"):
            return raw
        raise HTTPException(400, f"Invalid {field}")

    description = sanitize_html(payload.description)
    short_description = sanitize_html(payload.short_description)
    seo_title, meta_desc = _autofill_seo(
        payload.title, short_description, description, None, None
    )

    event = Event(
        slug=slug,
        title=payload.title,
        short_description=short_description,
        description=description,
        # Untrusted submissions must not supply MDX; only admins may
        # author content that gets compiled later.
        mdx_content=None,
        cover_image_src=_safe_url(
            payload.cover_image_src, "cover_image_src", allow_relative=True
        ),
        cover_video_src=_safe_url(
            payload.cover_video_src, "cover_video_src", allow_relative=True
        ),
        href=_safe_url(payload.href, "href"),
        start_at=payload.start_at,
        end_at=payload.end_at,
        location_name=payload.location_name,
        address=payload.address,
        metro=payload.metro,
        city=payload.city,
        price=payload.price,
        capacity=payload.capacity,
        registration_url=_safe_url(payload.registration_url, "registration_url"),
        organizer_id=org_id,
        seo_title=seo_title,
        meta_description=meta_desc,
        status=EventStatus.pending,
        submitted_by_id=current_user.id,
    )
    db.add(event)
    db.flush()

    _apply_types_and_tags(db, event, payload)

    db.commit()
    db.refresh(event)
    logger.info(f"Event submitted: {event.id} by user {current_user.id}")
    return _serialize_event(event, full=True)
