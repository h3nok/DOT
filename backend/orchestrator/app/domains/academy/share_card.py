"""The picture a shared link shows when a piece has no artwork of its own (ADR-0066).

One card, in the site's signature: the piece's own title set large on paper, its series or its
author above, the address below. It draws only words the author released, so a card can never
put a sentence under the author's name that they did not publish.
"""

from __future__ import annotations

import functools
import io
import pathlib
import re

from PIL import Image, ImageDraw, ImageFont

WIDTH, HEIGHT = 1200, 630
#: The site palette in light (frontend/src/content/theme.json); a card is read on any background.
PAPER, INK, RUST, MUTED, RULE = "#f6f1e7", "#232525", "#a73524", "#656157", "#d3cbbd"
AUTHOR, SITE = "Henok Ghebrechristos", "dotheory.org"
#: The publication whose mark stands beside its name.
MARKED_SERIES = "The American Millennial Manifesto"

_ASSETS = pathlib.Path(__file__).parent / "card_assets"
_MARGIN = 72
_MEASURE = WIDTH - 2 * _MARGIN
#: The two rules the words stand between, the space over a summary, and its line height.
_HEAD, _FOOT, _GAP, _LINE = 145, HEIGHT - 106, 30, 42
_TITLE, _TEXT, _LABEL = (
    "SourceSerif4Display-Semibold.ttf",
    "source-serif-4-400-normal.ttf",
    "space-grotesk-500-normal.ttf",
)


@functools.lru_cache(maxsize=64)
def _font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(_ASSETS / name), size)


def _can_set(text: str, name: str) -> bool:
    """Whether the face holds every character, so no card ever shows empty boxes."""
    font = _font(name, 40)
    missing = bytes(font.getmask("\U0010ffff"))
    return all(
        character.isspace() or bytes(font.getmask(character)) != missing for character in set(text)
    )


def _wrap(words: list[str], font: ImageFont.FreeTypeFont, width: float) -> list[str] | None:
    lines: list[str] = []
    for word in words:
        if font.getlength(word) > width:
            return None
        if lines and font.getlength(f"{lines[-1]} {word}") <= width:
            lines[-1] = f"{lines[-1]} {word}"
        else:
            lines.append(word)
    return lines


def _balanced(words: list[str], font: ImageFont.FreeTypeFont, width: int) -> list[str] | None:
    """The same number of lines, with none left holding a single stray word."""
    lines = _wrap(words, font, width)
    if not lines:
        return lines
    low, high = 0, width
    while high - low > 4:
        middle = (low + high) // 2
        tighter = _wrap(words, font, middle)
        if tighter is not None and len(tighter) == len(lines):
            high = middle
        else:
            low = middle
    return _wrap(words, font, high)


def _title_lines(title: str, font: ImageFont.FreeTypeFont) -> list[str] | None:
    """Break where the title itself pauses, so "Chapter Three:" stands on its own line."""
    lines: list[str] = []
    for part in re.split(r"(?<=[:.?!—])\s+", title):
        set_part = _balanced(part.split(), font, _MEASURE)
        if not set_part:
            return None
        lines += set_part
    return lines


def _set_title(title: str, room: int) -> tuple[ImageFont.FreeTypeFont, list[str]] | None:
    for size in (104, 92, 80, 68, 58, 48, 40):
        font = _font(_TITLE, size)
        lines = _title_lines(title, font)
        if lines and _leading(font) * len(lines) <= room:
            return font, lines
    return None


def _leading(font: ImageFont.FreeTypeFont) -> int:
    return round(font.size * 1.08)


def _letterspaced(
    draw: ImageDraw.ImageDraw, at: tuple[float, float], text: str, font, fill: str, gap: float
) -> None:
    x, y = at
    for character in text:
        draw.text((x, y), character, font=font, fill=fill, anchor="lm")
        x += font.getlength(character) + gap


def _summary_lines(summary: str, font: ImageFont.FreeTypeFont) -> list[str]:
    """The summary when all of it fits in two lines; a cut sentence would misquote its author."""
    lines = _balanced(summary.split(), font, int(_MEASURE * 0.9))
    return lines if lines and len(lines) <= 2 else []


def render(*, title: str, summary: str = "", series: str = "", kicker: str = "") -> bytes | None:
    """A 1200 × 630 PNG, or nothing when the title cannot be set in the site's own type."""
    title = " ".join(title.split())
    label = (series or kicker or AUTHOR).upper()
    if not title or not _can_set(title, _TITLE) or not _can_set(label, _LABEL):
        return None
    text_font = _font(_TEXT, 30)
    under = _summary_lines(summary, text_font) if summary and _can_set(summary, _TEXT) else []
    room = _FOOT - _HEAD - 64
    setting = _set_title(title, room - (_GAP + _LINE * len(under) if under else 0))
    if setting is None:
        under, setting = [], _set_title(title, room)
    if setting is None:
        return None
    font, lines = setting
    leading = _leading(font)

    image = Image.new("RGB", (WIDTH, HEIGHT), PAPER)
    draw = ImageDraw.Draw(image)

    top, x = 92, _MARGIN
    if series == MARKED_SERIES:
        with Image.open(_ASSETS / "amm-mark.png") as mark:
            small = mark.convert("RGBA").resize((60, 60), Image.Resampling.LANCZOS)
        image.paste(small, (x - 6, top - 34), small)
        x += 68
    _letterspaced(draw, (x, top), label, _font(_LABEL, 22), INK, 2.6)
    draw.rectangle((_MARGIN, _HEAD - 1, WIDTH - _MARGIN, _HEAD), fill=INK)

    block = leading * len(lines) + (_GAP + _LINE * len(under) if under else 0)
    y = _HEAD + (_FOOT - _HEAD - block) / 2 - font.size * 0.06
    for line in lines:
        draw.text((_MARGIN - 3, y), line, font=font, fill=INK)
        y += leading
    y += _GAP
    for line in under:
        draw.text((_MARGIN, y), line, font=text_font, fill=MUTED)
        y += _LINE

    draw.rectangle((_MARGIN, _FOOT, WIDTH - _MARGIN, _FOOT), fill=RULE)
    foot = _font(_LABEL, 22)
    by = "" if label == AUTHOR.upper() else AUTHOR
    draw.text(
        (_MARGIN, HEIGHT - 66), by or SITE, font=foot, fill=MUTED if by else RUST, anchor="lm"
    )
    if by:
        draw.text((WIDTH - _MARGIN, HEIGHT - 66), SITE, font=foot, fill=RUST, anchor="rm")

    out = io.BytesIO()
    image.quantize(colors=128, dither=Image.Dither.NONE).save(out, format="PNG", optimize=True)
    return out.getvalue()
