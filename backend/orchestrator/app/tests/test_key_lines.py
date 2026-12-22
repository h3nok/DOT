import json
import pathlib
import re

import markdown_it
import pytest

import app.domains.academy.evidence_charts as charts
import app.domains.academy.key_lines as key_lines

FIXTURE = (
    pathlib.Path(__file__).parents[4] / "frontend/src/attention-os/reader/keyLines.fixture.json"
)
CASES = json.loads(FIXTURE.read_text(encoding="utf-8"))


def render(source: str) -> str:
    parser = markdown_it.MarkdownIt("commonmark", {"html": False}).enable("table")
    return key_lines.install(parser).render(source)


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_email_marks_the_same_words_as_the_reader(case):
    page = render(case["markdown"])
    found = re.findall(r'<strong style="color:#a73524[^"]*">(.*?)</strong>', page, re.DOTALL)
    assert [re.sub(r"<[^>]+>", "", words) for words in found] == case["marked"]
    assert page.count("font-size:23px") == case["held"]
    assert key_lines.strip(case["markdown"]) == case["plain"]


def test_a_line_that_stands_alone_is_set_larger_and_headings_are_left_alone():
    assert "font-size:23px" in render("Before.\n\n==Held.==\n\nAfter.")
    assert "font-size" not in render("A ==key line== here.")
    assert "<strong" not in render("## A ==heading==")


def test_marks_never_cut_across_other_formatting():
    assert render("a **b ==c** d== e") == "<p>a <strong>b ==c</strong> d== e</p>\n"
    assert render("==a **b** c==").count("<strong") == 2
    assert "<strong" not in render("[a ==b](https://x.org) c [d== e](https://y.org)")
    assert "b ==c== d" in render("==a *b ==c== d* e==")


def test_plain_text_email_carries_the_words_without_the_marks():
    assert charts.plain_text("A ==key line== here.") == "A key line here."
