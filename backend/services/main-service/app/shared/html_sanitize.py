"""Small allowlist HTML sanitizer for content that is rendered as HTML.

Used on legacy solution MDX/HTML and untrusted event submissions. Keeps
formatting tags and safe links/images, strips event handlers, scripts,
styles, iframes and unsafe URL schemes.
"""
import html
import re
from html.parser import HTMLParser
from typing import Optional

_ALLOWED_TAGS = frozenset({
    "a", "abbr", "b", "blockquote", "br", "caption", "code", "col",
    "colgroup", "del", "div", "em", "figcaption", "figure", "h1", "h2",
    "h3", "h4", "h5", "h6", "hr", "i", "img", "ins", "li", "mark", "ol",
    "p", "pre", "s", "small", "span", "strong", "sub", "sup", "table",
    "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
})
_VOID_TAGS = frozenset({"br", "hr", "img", "col"})
_DROP_CONTENT_TAGS = frozenset({
    "script", "style", "iframe", "object", "embed", "template", "svg",
    "math", "noscript",
})
_ALLOWED_ATTRS = {
    "a": frozenset({"href", "title"}),
    "img": frozenset({"src", "alt", "title", "width", "height"}),
    "td": frozenset({"colspan", "rowspan"}),
    "th": frozenset({"colspan", "rowspan"}),
    "code": frozenset({"class"}),
    "pre": frozenset({"class"}),
    "span": frozenset({"class"}),
    "div": frozenset({"class"}),
}
_SAFE_HREF_RE = re.compile(r"^(?:https?://|mailto:|tel:|/(?!/)|#)", re.I)
_SAFE_SRC_RE = re.compile(r"^(?:https?://|/(?!/))", re.I)
_CLASS_RE = re.compile(r"^[A-Za-z0-9 _:-]*$")


def _compact_url(value: str) -> str:
    # Browsers ignore ASCII whitespace/control chars inside URL schemes,
    # so "java\nscript:" is still javascript:. Strip them before checking.
    return re.sub(r"[\x00-\x20]+", "", value)


class _Sanitizer(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.stack: list[str] = []
        self._skip_depth = 0

    @staticmethod
    def _attr_map(attrs) -> dict[str, str]:
        return {
            k.lower(): v for k, v in attrs if v is not None
        }

    @staticmethod
    def _safe_url(value: Optional[str], pattern: re.Pattern) -> Optional[str]:
        if not value:
            return None
        raw = value.strip()
        if not raw or not pattern.match(_compact_url(raw)):
            return None
        return raw

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in _DROP_CONTENT_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth or tag not in _ALLOWED_TAGS:
            return

        attr_map = self._attr_map(attrs)

        if tag == "a":
            href = self._safe_url(attr_map.get("href"), _SAFE_HREF_RE)
            if not href:
                self.parts.append("<span>")
                self.stack.append("span")
                return
            out = (
                f'<a href="{html.escape(href, quote=True)}" '
                'rel="noopener noreferrer nofollow" target="_blank"'
            )
            title = attr_map.get("title")
            if title:
                out += f' title="{html.escape(title, quote=True)}"'
            self.parts.append(out + ">")
            self.stack.append("a")
            return

        if tag == "img":
            src = self._safe_url(attr_map.get("src"), _SAFE_SRC_RE)
            if not src:
                return
            out = f'<img src="{html.escape(src, quote=True)}"'
            for key in ("alt", "title", "width", "height"):
                value = attr_map.get(key)
                if value is not None:
                    out += f' {key}="{html.escape(value, quote=True)}"'
            self.parts.append(out + " />")
            return

        allowed = _ALLOWED_ATTRS.get(tag, frozenset())
        rendered_attrs = []
        for key, value in attr_map.items():
            if key not in allowed:
                continue
            if key == "class" and not _CLASS_RE.match(value):
                continue
            rendered_attrs.append(f' {key}="{html.escape(value, quote=True)}"')
        if tag in _VOID_TAGS:
            self.parts.append(f"<{tag}{''.join(rendered_attrs)} />")
            return
        self.parts.append(f"<{tag}{''.join(rendered_attrs)}>")
        self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        t = tag.lower()
        if t in _DROP_CONTENT_TAGS:
            return
        self.handle_starttag(tag, attrs)
        if t in _VOID_TAGS or t not in _ALLOWED_TAGS:
            return
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in _DROP_CONTENT_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if (
            self._skip_depth
            or tag not in _ALLOWED_TAGS
            or tag in _VOID_TAGS
            or tag not in self.stack
        ):
            return
        while self.stack:
            open_tag = self.stack.pop()
            self.parts.append(f"</{open_tag}>")
            if open_tag == tag:
                break

    def handle_data(self, data):
        if self._skip_depth:
            return
        self.parts.append(html.escape(data, quote=False))

    def result(self) -> str:
        while self.stack:
            self.parts.append(f"</{self.stack.pop()}>")
        return "".join(self.parts)


def sanitize_html(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    if not isinstance(value, str):
        return None
    parser = _Sanitizer()
    try:
        parser.feed(value)
        parser.close()
    except Exception:
        return html.escape(re.sub(r"<[^>]+>", " ", value))
    return parser.result()
