import html
import json
import logging
import re
from datetime import datetime, timezone
from typing import List, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import Text, and_, cast, or_
from sqlalchemy.orm import Session

from app.models.article import Article
from app.models.solution import Solution
from app.models.user import User
from database.database import get_db

router = APIRouter(prefix="/search", tags=["search"])
logger = logging.getLogger(__name__)


class SearchItem(BaseModel):
    id: str
    title: str
    subtitle: Optional[str] = None
    excerpt: Optional[str] = None
    href: str
    image_url: Optional[str] = None
    date: Optional[datetime] = None


class SearchResponse(BaseModel):
    query: str
    articles: List[SearchItem] = []
    solutions: List[SearchItem] = []
    events: List[SearchItem] = []
    contacts: List[SearchItem] = []


def _plain(value: Optional[str]) -> str:
    if not value:
        return ""
    text = html.unescape(str(value))
    text = re.sub(r"<[^>]*>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _json_text(value) -> str:
    if not value:
        return ""
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False)


def _event_sort_ts(value) -> float:
    if not isinstance(value, datetime):
        return float("inf")
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc).timestamp()
    return value.timestamp()


def _excerpt(value: Optional[str], limit: int = 140) -> Optional[str]:
    text = _plain(value)
    if not text:
        return None
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def _like_pattern(token: str) -> str:
    escaped = (
        token.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    )
    return f"%{escaped}%"


def _text_condition(columns, tokens: List[str]):
    conditions = []
    for token in tokens:
        pattern = _like_pattern(token)
        conditions.append(
            or_(*[column.ilike(pattern, escape="\\") for column in columns])
        )
    return and_(*conditions)


def _score(query: str, title: str, extra: str) -> int:
    tokens = [token for token in query.lower().split() if token]
    if not tokens:
        return 0
    clean_title = _plain(title).lower()
    haystack = f"{clean_title} {_plain(extra).lower()}"
    if not all(token in haystack for token in tokens):
        return 0
    if clean_title == query:
        return 100
    if clean_title.startswith(query):
        return 70
    if query in clean_title:
        return 50
    score = 10
    for token in tokens:
        if token in clean_title:
            score += 15
    return score


def _search_articles(
    db: Session,
    query: str,
    tokens: List[str],
    locale: str,
    prefix: str,
    limit: int,
) -> List[SearchItem]:
    columns = [
        Article.title,
        Article.description,
        Article.category,
        Article.meta_description,
        cast(Article.tags, Text),
    ]
    rows = (
        db.query(Article)
        .filter(
            Article.deleted_at.is_(None),
            Article.status == "published",
            Article.lang == locale,
            _text_condition(columns, tokens),
        )
        .limit(200)
        .all()
    )
    scored = []
    for article in rows:
        extra = " ".join(
            filter(
                None,
                [
                    article.description,
                    article.category,
                    article.author_name,
                    _json_text(article.tags),
                ],
            )
        )
        score = _score(query, article.title, extra)
        if score > 0:
            scored.append((score, article))
    scored.sort(key=lambda pair: (-pair[0], pair[1].sort_order, pair[1].title))
    return [
        SearchItem(
            id=str(article.id),
            title=_plain(article.title),
            subtitle=_plain(article.category) or _plain(article.author_name) or None,
            excerpt=_excerpt(article.description or article.meta_description),
            href=f"{prefix}/blog/{article.slug}",
            image_url=article.cover_image_src or None,
        )
        for _, article in scored[:limit]
    ]


def _search_solutions(
    db: Session, query: str, tokens: List[str], prefix: str, limit: int
) -> List[SearchItem]:
    columns = [
        Solution.title,
        Solution.short_description,
        Solution.description,
        Solution.category,
        Solution.period,
        Solution.client_name,
        cast(Solution.tech_stack, Text),
        cast(Solution.tags, Text),
    ]
    rows = (
        db.query(Solution)
        .filter(
            Solution.deleted_at.is_(None),
            Solution.status == "published",
            _text_condition(columns, tokens),
        )
        .limit(200)
        .all()
    )
    scored = []
    for solution in rows:
        extra = " ".join(
            filter(
                None,
                [
                    solution.short_description,
                    solution.description,
                    solution.category,
                    solution.period,
                    solution.client_name,
                    _json_text(solution.tech_stack),
                    _json_text(solution.tags),
                ],
            )
        )
        score = _score(query, solution.title, extra)
        if score > 0:
            scored.append((score, solution))
    scored.sort(key=lambda pair: (-pair[0], pair[1].sort_order, pair[1].title))
    return [
        SearchItem(
            id=str(solution.id),
            title=_plain(solution.title),
            subtitle=" · ".join(
                value
                for value in (
                    _plain(solution.category),
                    _plain(solution.period),
                )
                if value
            )
            or _plain(solution.client_name)
            or None,
            excerpt=_excerpt(solution.short_description or solution.description),
            href=f"{prefix}/solutions/{solution.slug}",
            image_url=solution.cover_image_src or None,
        )
        for _, solution in scored[:limit]
    ]


def _search_events(
    events: List[dict], query: str, tokens: List[str], prefix: str, limit: int
) -> List[SearchItem]:
    scored = []
    for event in events:
        tags = " ".join(
            (tag or {}).get("name", "") for tag in event.get("tags") or []
        )
        types = " ".join(
            (assignment.get("type") or {}).get("name")
            or assignment.get("custom_name")
            or ""
            for assignment in event.get("types") or []
        )
        extra = " ".join(
            filter(
                None,
                [
                    event.get("short_description"),
                    event.get("description"),
                    event.get("location_name"),
                    event.get("city"),
                    event.get("custom_organizer_name"),
                    (event.get("organizer") or {}).get("name"),
                    tags,
                    types,
                    " ".join(event.get("categories") or []),
                ],
            )
        )
        clean_title = _plain(event.get("title"))
        score = _score(query, clean_title, extra)
        if score > 0:
            scored.append((score, event, clean_title, extra))

    def sort_key(item):
        score, event, _, _ = item
        return (-score, _event_sort_ts(event.get("start_at")))

    scored.sort(key=sort_key)
    items = []
    for _, event, title, _ in scored[:limit]:
        event_id = str(event.get("id") or "")
        short_id = event_id.replace("-", "")[:10]
        location = _plain(event.get("location_name") or event.get("city"))
        items.append(
            SearchItem(
                id=event_id,
                title=title,
                subtitle=location or None,
                excerpt=_excerpt(event.get("short_description")),
                href=f"{prefix}/events/{short_id}/{event.get('slug') or ''}",
                image_url=event.get("cover_image_src") or None,
                date=event.get("start_at"),
            )
        )
    return items


def _search_contacts(
    db: Session, query: str, tokens: List[str], prefix: str, limit: int
) -> List[SearchItem]:
    columns = [
        User.username,
        User.name,
        User.surname,
        User.description,
    ]
    rows = (
        db.query(User)
        .filter(
            User.username.isnot(None),
            User.username != "",
            or_(User.blocked.is_(None), User.blocked.is_(False)),
            _text_condition(columns, tokens),
        )
        .limit(200)
        .all()
    )
    scored = []
    for user in rows:
        display = (
            f"{user.name or ''} {user.surname or ''}".strip()
            or (f"@{user.username}" if user.username else "")
        )
        extra = " ".join(
            filter(None, [user.username, user.name, user.surname, user.description])
        )
        score = _score(query, display, extra)
        if score > 0:
            scored.append((score, user, display))
    scored.sort(key=lambda pair: (-pair[0], pair[2].lower()))
    return [
        SearchItem(
            id=str(user.id),
            title=_plain(display),
            subtitle=f"@{user.username}" if user.username else None,
            excerpt=_excerpt(user.description),
            href=f"{prefix}/u/{quote(user.username or '', safe='')}",
            image_url=user.avatar_url or None,
        )
        for _, user, display in scored[:limit]
    ]


@router.get("", response_model=SearchResponse)
async def global_search(
    q: str = Query(..., min_length=1, max_length=100),
    locale: str = Query("ru", pattern="^(ru|en)$"),
    limit: int = Query(6, ge=1, le=50),
    db: Session = Depends(get_db),
):
    query = " ".join(_plain(q).lower().split())
    if not query:
        return SearchResponse(query=q)
    tokens = query.split()[:8]
    prefix = "/en" if locale == "en" else ""

    events: List[dict] = []
    try:
        from app.services.ical_service import get_cached_events

        events = await get_cached_events(locale)
    except Exception as exc:
        logger.warning("Global search events unavailable: %s", exc)

    return SearchResponse(
        query=query,
        articles=_search_articles(db, query, tokens, locale, prefix, limit),
        solutions=_search_solutions(db, query, tokens, prefix, limit),
        events=_search_events(events, query, tokens, prefix, limit),
        contacts=_search_contacts(db, query, tokens, prefix, limit),
    )
