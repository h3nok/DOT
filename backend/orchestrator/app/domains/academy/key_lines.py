"""The author's key lines (``==words==``) outside the site's reader.

The Studio and the reader set these in frontend/src/attention-os/reader/keyLines.js. Email is
rendered by a different Markdown parser, so this module gives it the same marks; both sides are
tested against keyLines.fixture.json so they cannot drift apart.
"""

from __future__ import annotations

import re

import markdown_it
from markdown_it.rules_core import StateCore
from markdown_it.token import Token

# Email clients ignore stylesheets, so the site's rust travels with the words.
KEY_STYLE = "color:#a73524"
HELD_STYLE = "color:#a73524;font-size:23px;line-height:1.4"

_FENCE = re.compile(r"(?<!=)==(?!=)")
_ADDRESS = re.compile(r"(?:https?://|www\.)\S+")
# To learn where a mark stands in the source, each fence carries a number through the parser.
_NUMBERED = re.compile("=([\ue000-\uf8ff])=")
_PLACED = re.compile(r"(?<!=)(?<!(?<!\\)\\)==(?!=)")
_NUMBERS = 0xF8FF - 0xE000


def _split(tokens: list[Token], fence: re.Pattern[str]) -> list[Token | re.Match[str]]:
    """Cut text tokens at each fence; the match stands where a fence was."""
    out: list[Token | re.Match[str]] = []
    for token in tokens:
        if token.type != "text" or "=" not in token.content:
            out.append(token)
            continue
        addresses = [match.span() for match in _ADDRESS.finditer(token.content)]
        at = 0
        for found in fence.finditer(token.content):
            if any(start <= found.start() < end for start, end in addresses):
                continue
            if found.start() > at:
                out.append(Token("text", "", 0, content=token.content[at : found.start()]))
            out.append(found)
            at = found.end()
        if at < len(token.content):
            out.append(Token("text", "", 0, content=token.content[at:]))
    return out


def _spaced(part: Token | re.Match[str] | None, *, start: bool) -> bool:
    if part is None or isinstance(part, re.Match):
        return part is None
    if part.type in {"softbreak", "hardbreak"}:
        return True
    if part.type != "text" or not part.content:
        return False
    return part.content[0 if start else -1].isspace()


def _pairs(parts: list[Token | re.Match[str]]) -> list[tuple[int, int]]:
    """Each opening fence with the next that can close it, inside the same formatting."""
    pairs: list[tuple[int, int]] = []
    index = 0
    while index < len(parts):
        after = parts[index + 1] if index + 1 < len(parts) else None
        close = None
        if isinstance(parts[index], re.Match) and not _spaced(after, start=True):
            level = 0
            for at in range(index + 1, len(parts)):
                inner = parts[at]
                if isinstance(inner, Token):
                    level += inner.nesting
                    if level < 0:
                        break
                elif level == 0 and at > index + 1 and not _spaced(parts[at - 1], start=False):
                    close = at
                    break
        if close is not None:
            pairs.append((index, close))
            index = close
        index += 1
    return pairs


def _mark(children: list[Token], *, on_page: bool) -> list[Token]:
    parts = _split(children, _FENCE)
    pairs = _pairs(parts)
    opens = {start for start, _ in pairs}
    closes = {end for _, end in pairs}
    alone = on_page and pairs == [(0, len(parts) - 1)]
    out: list[Token] = []
    for index, part in enumerate(parts):
        if isinstance(part, Token):
            out.append(part)
        elif index in opens:
            opening = Token("strong_open", "strong", 1)
            opening.attrSet("style", HELD_STYLE if alone else KEY_STYLE)
            out.append(opening)
        elif index in closes:
            out.append(Token("strong_close", "strong", -1))
        else:
            out.append(Token("text", "", 0, content="=="))
    return out


def _paragraphs(tokens: list[Token]) -> list[tuple[Token, bool]]:
    """The words of each paragraph, and whether it belongs to the page itself."""
    return [
        (token, tokens[index - 1].level == 0)
        for index, token in enumerate(tokens)
        if token.type == "inline"
        and token.children
        and index
        and tokens[index - 1].type == "paragraph_open"
    ]


def _rule(state: StateCore) -> None:
    for token, on_page in _paragraphs(state.tokens):
        if "==" in token.content:
            token.children = _mark(token.children or [], on_page=on_page)


def install(parser: markdown_it.MarkdownIt) -> markdown_it.MarkdownIt:
    """Teach a parser the mark. Runs while escaped characters are still separate tokens."""
    parser.core.ruler.after("inline", "key_lines", _rule)
    return parser


def strip(body: str) -> str:
    """The words alone, for plain-text email: exactly the marks the HTML would show."""
    if "==" not in body:
        return body
    places: list[int] = []

    def number(match: re.Match[str]) -> str:
        line = body[body.rfind("\n", 0, match.start()) + 1 :].split("\n", 1)[0]
        if line.strip() == "==" or len(places) >= _NUMBERS:
            return match.group()
        places.append(match.start())
        return f"={chr(0xE000 + len(places) - 1)}="

    numbered = _PLACED.sub(number, body)
    parser = markdown_it.MarkdownIt("commonmark", {"html": False}).enable("table")
    drop: set[int] = set()

    def find(state: StateCore) -> None:
        for token, _ in _paragraphs(state.tokens):
            parts = _split(token.children or [], _NUMBERED)
            for pair in _pairs(parts):
                for index in pair:
                    fence = parts[index]
                    if isinstance(fence, re.Match):
                        drop.add(places[ord(fence.group(1)) - 0xE000])

    parser.core.ruler.after("inline", "key_lines", find)
    parser.parse(numbered)
    out: list[str] = []
    at = 0
    for place in sorted(drop):
        out.append(body[at:place])
        at = place + 2
    return "".join(out) + body[at:]
