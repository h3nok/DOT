"""First-party cinema Studio uploads, versioned releases, placements, and byte-range delivery."""

from __future__ import annotations

import fastapi.testclient
import pytest

import app.api.v1.cinema as cinema_router
import app.auth.dependencies

STEWARD = app.auth.dependencies.OwnerContext(owner_id="owner_1", actor_id="owner_1", role="owner")


@pytest.fixture(autouse=True)
def _reset_limiter() -> None:
    cinema_router._limiter._storage.reset()  # noqa: SLF001


@pytest.fixture()
def as_steward(client: fastapi.testclient.TestClient) -> fastapi.testclient.TestClient:
    client.app.dependency_overrides[cinema_router.require_steward] = lambda: STEWARD
    yield client
    client.app.dependency_overrides.pop(cinema_router.require_steward, None)


def test_public_cinema_is_empty_before_any_release(
    client: fastapi.testclient.TestClient,
) -> None:
    res = client.get("/v1/cinema/public")
    assert res.status_code == 200
    assert res.json() == {
        "works": [],
        "placements": {
            "dot_home": None,
            "amm_home": None,
            "book_one": None,
            "academy_lead": None,
        },
    }


def test_non_steward_cannot_access_cinema_studio(
    client: fastapi.testclient.TestClient,
) -> None:
    assert client.get("/v1/cinema/studio").status_code in {401, 403}


def test_draft_work_and_unpublished_upload_stay_invisible_to_public(
    as_steward: fastapi.testclient.TestClient,
) -> None:
    created = as_steward.post(
        "/v1/cinema/works",
        json={
            "slug": "amm-flagship-trailer",
            "surface": "amm",
            "kind": "Trailer",
            "eyebrow": "The American Millennial Manifesto",
            "title": "The American Millennial Manifesto — Trailer",
            "lead": "In the mirror, the country described.",
            "description": "Channel trailer.",
            "aiDisclosure": "Written and directed by Henok Ghebrechristos.",
        },
    )
    assert created.status_code == 201
    work_id = created.json()["id"]

    # Upload a draft release (`publish=false`) as raw video bytes, then attach SRT captions.
    upload = as_steward.post(
        f"/v1/cinema/works/{work_id}/upload?publish=false",
        content=b"FAKE_MP4_STREAM_PAYLOAD_0123456789",
        headers={"Content-Type": "video/mp4"},
    )
    assert upload.status_code == 200
    body = upload.json()
    assert body["lifecycleState"] == "draft"
    assert len(body["releases"]) == 1
    assert body["releases"][0]["releaseNumber"] == 1

    srt = "1\n00:00:01,000 --> 00:00:04,250\nIn the mirror, the country described.\n"
    cap_res = as_steward.put(
        f"/v1/cinema/works/{work_id}/releases/1/captions",
        content=srt.encode("utf-8"),
        headers={"Content-Type": "text/plain; charset=utf-8"},
    )
    assert cap_res.status_code == 200
    assert cap_res.json()["releases"][0]["captionsUrl"] is not None

    # Public catalog and public delivery must NOT expose an unpublished release.
    assert as_steward.get("/v1/cinema/public").json()["works"] == []
    assert (
        as_steward.get("/v1/cinema/delivery/amm-flagship-trailer/v1/stream-1080p.mp4").status_code
        == 404
    )

    # Steward preview works for draft releases, including converted WebVTT captions.
    preview_vtt = as_steward.get(f"/v1/cinema/studio/preview/{work_id}/v1/captions.en.vtt")
    assert preview_vtt.status_code == 200
    assert preview_vtt.text.startswith("WEBVTT")
    assert "00:00:01.000 --> 00:00:04.250" in preview_vtt.text


def test_upload_publish_placement_byte_range_and_withdrawal(
    as_steward: fastapi.testclient.TestClient,
) -> None:
    created = as_steward.post(
        "/v1/cinema/works",
        json={
            "slug": "the-missing-witness",
            "surface": "both",
            "kind": "Visual essay",
            "eyebrow": "DOT · AMM",
            "title": "The Missing Witness",
            "lead": "How often have you said Fine?",
            "description": "Visual essay on faith, power, and conscience.",
            "aiDisclosure": "Written and directed by Henok Ghebrechristos.",
            "chapters": [
                {
                    "id": "ch-00",
                    "number": "00",
                    "title": "Prologue",
                    "start": 0,
                    "end": 30,
                }
            ],
        },
    )
    assert created.status_code == 201
    work_id = created.json()["id"]

    mp4_bytes = b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    upload = as_steward.post(
        f"/v1/cinema/works/{work_id}/upload?publish=false",
        content=mp4_bytes,
        headers={"Content-Type": "video/mp4"},
    )
    assert upload.status_code == 200

    poster = as_steward.put(
        f"/v1/cinema/works/{work_id}/releases/1/poster?ext=webp",
        content=b"WEBP_POSTER_BYTES",
        headers={"Content-Type": "image/webp"},
    )
    assert poster.status_code == 200

    published = as_steward.post(
        f"/v1/cinema/works/{work_id}/releases/1/publish?placement_slot=academy_lead"
    )
    assert published.status_code == 200
    assert published.json()["lifecycleState"] == "released"
    assert published.json()["liveReleaseNumber"] == 1

    # Public catalog reflects the published film and placement slot.
    pub = as_steward.get("/v1/cinema/public")
    assert pub.status_code == 200
    pub_json = pub.json()
    assert len(pub_json["works"]) == 1
    assert pub_json["works"][0]["slug"] == "the-missing-witness"
    assert pub_json["works"][0]["version"] == 1
    assert pub_json["placements"]["academy_lead"] == "the-missing-witness"

    # Assign additional placement slot via PUT /v1/cinema/placements.
    put_slots = as_steward.put(
        "/v1/cinema/placements",
        json={
            "placements": {
                "dot_home": "the-missing-witness",
                "amm_home": None,
                "book_one": None,
                "academy_lead": "the-missing-witness",
            }
        },
    )
    assert put_slots.status_code == 200
    assert put_slots.json()["placements"]["dot_home"] == "the-missing-witness"

    # Public delivery supports HTTP 206 Partial Content byte-range streaming.
    ranged = as_steward.get(
        "/v1/cinema/delivery/the-missing-witness/v1/stream-1080p.mp4",
        headers={"Range": "bytes=10-19"},
    )
    assert ranged.status_code == 206
    assert ranged.content == b"ABCDEFGHIJ"
    assert ranged.headers["Content-Range"] == f"bytes 10-19/{len(mp4_bytes)}"

    # Dev-box CLI registration endpoint (`POST /v1/cinema/works/{id}/releases`) creates v2 cleanly.
    reg_v2 = as_steward.post(
        f"/v1/cinema/works/{work_id}/releases",
        json={
            "durationSeconds": 1164.0,
            "width": 1920,
            "height": 1080,
            "hasHls": True,
            "hasCaptions": True,
            "hasChaptersVtt": True,
            "posterFilename": "poster.webp",
            "publish": True,
            "placementSlot": "amm_home",
        },
    )
    assert reg_v2.status_code == 201
    assert reg_v2.json()["liveReleaseNumber"] == 2
    assert as_steward.get("/v1/cinema/public").json()["placements"]["amm_home"] == (
        "the-missing-witness"
    )

    # Path traversal or unknown asset filenames are strictly rejected.
    traversal = as_steward.get("/v1/cinema/delivery/the-missing-witness/v1/../../secret.txt")
    assert traversal.status_code == 404

    # Withdrawal immediately removes the film from public catalog, placements, and delivery (L7).
    withdrawn = as_steward.post(f"/v1/cinema/works/{work_id}/withdraw")
    assert withdrawn.status_code == 200
    assert withdrawn.json()["lifecycleState"] == "withdrawn"

    after_pub = as_steward.get("/v1/cinema/public").json()
    assert after_pub["works"] == []
    assert after_pub["placements"]["dot_home"] is None
    assert after_pub["placements"]["amm_home"] is None
    assert after_pub["placements"]["academy_lead"] is None
    assert (
        as_steward.get("/v1/cinema/delivery/the-missing-witness/v1/stream-1080p.mp4").status_code
        == 404
    )
