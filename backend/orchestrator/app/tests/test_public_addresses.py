"""Readable addresses and share cards (ADR-0066): what a reader passes on keeps working."""

from __future__ import annotations

import importlib.util
import io
import pathlib
import uuid

import pytest
import sqlalchemy as sa
from PIL import Image

import app.domains.academy.addresses as addresses
import app.domains.academy.models as models
import app.domains.academy.share_card as share_card
from app.tests.test_academy_kernel import _headers, _provision
from app.tests.test_writing_desk import draft_payload

DELIVERY = "/v1/academy/delivery"


async def _space(session_factory):
    async with session_factory() as session:
        found = await session.scalar(sa.select(models.AcademySpace))
    return found or await _provision(session_factory)


async def publish(client, session_factory, title: str, *, work_id: str | None = None, base=None):
    space = await _space(session_factory)
    if work_id is None:
        made = client.post(
            f"/v1/academy/spaces/{space.id}/works",
            headers=_headers(),
            json={"kind": "essay", "canonical_slug": f"draft-{uuid.uuid4().hex[:10]}"},
        )
        assert made.status_code == 201, made.text
        work_id = made.json()["id"]
    payload = draft_payload()
    payload.update(
        title=title,
        body=f"{title}. Fixture text.",
        assets=[],
        base_revision_id=base,
        presentation={"format": "letter"},
    )
    saved = client.post(f"/v1/academy/works/{work_id}/drafts", headers=_headers(), json=payload)
    assert saved.status_code == 201, saved.text
    released = client.post(
        f"/v1/academy/works/{work_id}/releases",
        headers=_headers(),
        json={"revision_id": saved.json()["id"]},
    )
    assert released.status_code == 201, released.text
    return work_id, saved.json()["id"]


@pytest.mark.parametrize(
    ("title", "address"),
    [
        ("My Silence, and Yours", "my-silence-and-yours"),
        ("The Leech’s Anatomy: Don't Look", "the-leechs-anatomy-dont-look"),
        ("Café — naïve résumé", "cafe-naive-resume"),
        ("ሰላም ኩሉ", ""),
        ("word " * 40, "-".join(["word"] * 16)),
        ("x" * 200, "x" * 80),
    ],
)
def test_an_address_is_the_title_in_plain_words(title, address):
    assert addresses.slug(title) == address
    assert len(addresses.slug(title)) <= addresses.LONGEST


async def test_a_first_release_takes_its_title_and_opens_by_either_name(client, session_factory):
    work_id, _ = await publish(client, session_factory, "My Silence, and Yours")
    by_words = client.get(f"{DELIVERY}/works/my-silence-and-yours")
    by_id = client.get(f"{DELIVERY}/works/{work_id}")
    assert by_words.status_code == by_id.status_code == 200
    assert by_words.json() == by_id.json()
    assert by_words.json()["address"] == "my-silence-and-yours"
    assert by_words.json()["released_at"]
    pinned = client.get(f"{DELIVERY}/works/my-silence-and-yours/releases/1")
    assert pinned.status_code == 200
    # An immutable response must not carry something the author can change.
    assert "address" not in pinned.json()
    [item] = client.get(f"{DELIVERY}/catalog").json()
    assert (item["address"], item["former_addresses"]) == ("my-silence-and-yours", [])
    assert client.get(f"{DELIVERY}/works/no-such-piece").status_code == 404


async def test_a_new_title_keeps_the_address_readers_already_have(client, session_factory):
    work_id, base = await publish(client, session_factory, "First name")
    await publish(client, session_factory, "Second name", work_id=work_id, base=base)
    assert client.get(f"{DELIVERY}/works/first-name").json()["resolved_release_number"] == 2
    assert client.get(f"{DELIVERY}/works/second-name").status_code == 404


async def test_the_author_can_choose_again_and_old_links_still_open(client, session_factory):
    work_id, _ = await publish(client, session_factory, "First name")
    path = f"/v1/academy/works/{work_id}/address"
    chosen = client.put(path, headers=_headers(), json={"address": "a-better-name"})
    assert chosen.status_code == 200, chosen.text
    assert chosen.json() == {"address": "a-better-name", "former": ["first-name"]}
    for name in ("first-name", "a-better-name"):
        assert client.get(f"{DELIVERY}/works/{name}").json()["address"] == "a-better-name"
    # Going back is choosing again, not a second row.
    again = client.put(path, headers=_headers(), json={"address": "first-name"})
    assert again.json() == {"address": "first-name", "former": ["a-better-name"]}
    assert client.get(path, headers=_headers()).json() == again.json()


async def test_an_address_is_never_taken_from_another_piece(client, session_factory):
    first, _ = await publish(client, session_factory, "Same title")
    second, _ = await publish(client, session_factory, "Same title")
    known = {row["work_id"]: row["address"] for row in client.get(f"{DELIVERY}/catalog").json()}
    assert known == {first: "same-title", second: "same-title-2"}
    client.put(
        f"/v1/academy/works/{first}/address", headers=_headers(), json={"address": "moved-on"}
    )
    # Not even one its owner has stopped using.
    refused = client.put(
        f"/v1/academy/works/{second}/address", headers=_headers(), json={"address": "same-title"}
    )
    assert refused.status_code == 409


@pytest.mark.parametrize("address", ["Has Capitals", "a", "-edge", "double--dash", "a/b", "x" * 81])
async def test_an_address_holds_only_plain_words(client, session_factory, address):
    work_id, _ = await publish(client, session_factory, "First name")
    path = f"/v1/academy/works/{work_id}/address"
    assert client.put(path, headers=_headers(), json={"address": address}).status_code == 422


async def test_only_the_author_can_choose_an_address(client, session_factory):
    work_id, _ = await publish(client, session_factory, "First name")
    path = f"/v1/academy/works/{work_id}/address"
    assert client.put(path, json={"address": "someone-elses"}).status_code == 401
    stranger = client.put(path, headers=_headers("stranger"), json={"address": "someone-elses"})
    assert stranger.status_code in {403, 404}
    assert client.get(path, headers=_headers("stranger")).status_code in {403, 404}


async def test_a_title_without_latin_words_is_still_published(client, session_factory):
    work_id, _ = await publish(client, session_factory, "ሰላም ኩሉ")
    assert client.get(f"{DELIVERY}/works/{work_id}").json()["address"] is None
    # Its card would be empty boxes, so there is none and the site's own card is used.
    assert client.get(f"{DELIVERY}/works/{work_id}/releases/1/card.png").status_code == 404


async def test_a_release_has_a_card_until_it_is_withdrawn(client, session_factory):
    work_id, _ = await publish(client, session_factory, "My Silence, and Yours")
    path = f"{DELIVERY}/works/my-silence-and-yours/releases/1/card.png"
    card = client.get(path)
    assert card.status_code == 200 and card.headers["content-type"] == "image/png"
    with Image.open(io.BytesIO(card.content)) as image:
        assert image.size == (1200, 630)
    assert len(card.content) < 100_000
    assert client.get(f"{DELIVERY}/works/{work_id}/releases/2/card.png").status_code == 404
    async with session_factory() as session:
        release_id = await session.scalar(sa.select(models.AcademyReleaseProjection.release_id))
    client.post(
        f"/v1/academy/releases/{release_id}/withdraw",
        headers=_headers(),
        json={"reason": "Synthetic correction"},
    )
    assert client.get(path).status_code == 404


@pytest.mark.parametrize(
    "title",
    [
        "Little c",
        "AI will not kill you. The one saying that it will, will",
        "Chapter Three: The Host and the Infection",
        "A very long title that keeps going " * 4,
    ],
)
def test_every_ordinary_title_fits_its_card(title):
    summary = "One sentence about the piece that is long enough to need a second line on the card."
    for series in ("", share_card.MARKED_SERIES):
        assert share_card.render(title=title, summary=summary, series=series)


def test_a_title_no_card_can_hold_has_none():
    assert share_card.render(title="x" * 256) is None
    assert share_card.render(title="   ") is None


def test_pieces_released_before_addresses_receive_one():
    path = pathlib.Path(__file__).parents[2] / "migrations/versions/0024_public_addresses.py"
    spec = importlib.util.spec_from_file_location("public_addresses_migration", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    released = [
        ("dot", "awork_1", "Same title"),
        ("dot", "awork_2", "Same title"),
        ("other", "awork_3", "Same title"),
        ("dot", "awork_4", "ሰላም"),
        ("dot", "awork_5", "Same title 2"),
    ]
    assert migration.first_addresses(released) == [
        ("dot", "awork_1", "same-title"),
        ("dot", "awork_2", "same-title-2"),
        ("other", "awork_3", "same-title"),
        ("dot", "awork_5", "same-title-2-2"),
    ]
    for title in ("My Silence, and Yours", "The Leech’s Anatomy", "x" * 200, "word " * 40):
        assert migration._slug(title) == addresses.slug(title)  # noqa: SLF001
