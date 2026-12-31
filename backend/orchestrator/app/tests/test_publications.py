import pathlib

import fastapi
import fastapi.testclient
import httpx
import pytest
import sqlalchemy
import sqlalchemy.ext.asyncio

import app.auth.dependencies
import app.core.tenancy
import app.db.models
import app.domains.publication.schemas
import app.domains.publication.service

OWNER_HEADERS: dict[str, str] = {"X-Owner-Id": "owner_1"}
OTHER_OWNER_HEADERS: dict[str, str] = {"X-Owner-Id": "owner_2"}


@pytest.mark.asyncio
async def test_section_body_service_round_trip_preserves_revisions(
    session_factory: sqlalchemy.ext.asyncio.async_sessionmaker[sqlalchemy.ext.asyncio.AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: pathlib.Path,
) -> None:
    monkeypatch.setenv("ORCHESTRATOR_OBJECT_STORE_BACKEND", "filesystem")
    monkeypatch.setenv("ORCHESTRATOR_LOCAL_OBJECT_STORE_ROOT", str(tmp_path / "objects"))
    owner = app.auth.dependencies.OwnerContext(owner_id="owner_1", actor_id="editor_1")
    other_owner = app.auth.dependencies.OwnerContext(owner_id="owner_2", actor_id="editor_2")

    async with session_factory() as session:
        project = await app.domains.publication.service.create_project(
            session,
            owner,
            app.domains.publication.schemas.PublicationProjectCreate(title="A Living Draft"),
        )
        section = await app.domains.publication.service.create_section(
            session,
            owner,
            project.id,
            app.domains.publication.schemas.PublicationSectionCreate(title="Opening"),
        )
        first = await app.domains.publication.service.set_section_body(
            session, owner, section.id, "# Opening\n\nThe first draft."
        )
        first_ref: str = first.body_ref or ""
        second = await app.domains.publication.service.set_section_body(
            session, owner, section.id, "# Opening\n\nThe revised draft."
        )

        assert second.body_ref != first_ref
        assert (
            await app.domains.publication.service.get_section_body(session, owner, section.id)
            == "# Opening\n\nThe revised draft."
        )

        with pytest.raises(fastapi.HTTPException) as forbidden:
            await app.domains.publication.service.get_section_body(session, other_owner, section.id)
        assert forbidden.value.status_code == 404

        revisions = list(
            (
                await session.execute(
                    sqlalchemy.select(app.db.models.PublicationRevision).where(
                        app.db.models.PublicationRevision.section_id == section.id
                    )
                )
            ).scalars()
        )
        assert len(revisions) == 2
        assert {revision.body_ref for revision in revisions} == {first_ref, second.body_ref}


def create_ready_project(
    client: fastapi.testclient.TestClient, visibility: str = "private"
) -> tuple[dict, dict]:
    project = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={"title": "Henok Book", "visibility": visibility},
    ).json()
    section_response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/sections",
        headers=OWNER_HEADERS,
        json={"title": "Chapter 1", "body_ref": "objects/drafts/chapter-1.md"},
    )
    assert section_response.status_code == 201
    return project, section_response.json()


def test_publication_project_requires_owner(client: fastapi.testclient.TestClient) -> None:
    response: httpx.Response = client.post("/v1/publications/projects", json={"title": "Book"})

    assert response.status_code == 401


def test_publication_project_is_owner_scoped(client: fastapi.testclient.TestClient) -> None:
    create_response: httpx.Response = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={"title": "Henok Book"},
    )
    assert create_response.status_code == 201
    project_id = create_response.json()["id"]

    forbidden_response: httpx.Response = client.get(
        f"/v1/publications/projects/{project_id}",
        headers=OTHER_OWNER_HEADERS,
    )
    assert forbidden_response.status_code == 404


def test_publication_release_requires_valid_sections(client: fastapi.testclient.TestClient) -> None:
    project = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={"title": "Henok Book"},
    ).json()

    invalid_release: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
        json={},
    )
    assert invalid_release.status_code == 409

    section_response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/sections",
        headers=OWNER_HEADERS,
        json={"title": "Chapter 1", "body_ref": "objects/drafts/chapter-1.md"},
    )
    assert section_response.status_code == 201

    valid_release: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
        json={},
    )
    assert valid_release.status_code == 201
    assert valid_release.json()["version"] == 1
    assert valid_release.json()["status"] == "published"


def test_publication_release_writes_immutable_manifest(
    client: fastapi.testclient.TestClient,
) -> None:
    project, section = create_ready_project(client)

    response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
        json={},
    )

    assert response.status_code == 201
    release = response.json()
    manifest_response: httpx.Response = client.get(
        f"/v1/publications/projects/{project['id']}/releases/1/manifest",
        headers=OWNER_HEADERS,
    )
    assert manifest_response.status_code == 200
    assert manifest_response.json()["schema_version"] == "publication.release.v1"
    assert manifest_response.json()["project"]["id"] == project["id"]
    assert manifest_response.json()["project"]["slug"] == "henok-book"
    assert manifest_response.json()["release"]["id"] == release["id"]
    assert manifest_response.json()["release"]["manifest_key"] == release["manifest_key"]
    manifest_sections = manifest_response.json()["sections"]
    assert len(manifest_sections) == 1
    snapshot = manifest_sections[0]
    assert snapshot["id"] == section["id"]
    assert snapshot["parent_id"] is None
    assert snapshot["order"] == 0
    assert snapshot["title"] == "Chapter 1"
    assert snapshot["status"] == "draft"
    # Bodies are snapshotted into the immutable release namespace.
    assert snapshot["body_ref"].startswith("releases/owner_1/henok-book/v1/sections/")
    body_response: httpx.Response = client.get(
        f"/v1/publications/delivery/body/{snapshot['body_ref']}"
    )
    assert body_response.status_code == 200
    assert body_response.headers["cache-control"] == "public, max-age=86400, immutable"


def test_publication_release_is_idempotent(client: fastapi.testclient.TestClient) -> None:
    project, _section = create_ready_project(client)
    headers: dict[str, str] = {**OWNER_HEADERS, "Idempotency-Key": "publish-henok-book-v1"}

    first_response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=headers,
        json={},
    )
    second_response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=headers,
        json={},
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 201
    assert second_response.json()["id"] == first_response.json()["id"]
    assert second_response.json()["version"] == 1

    releases_response: httpx.Response = client.get(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
    )
    assert releases_response.status_code == 200
    assert len(releases_response.json()) == 1


def test_publication_delivery_manifest_is_public_by_owner_and_slug(
    client: fastapi.testclient.TestClient,
) -> None:
    project, _section = create_ready_project(client, visibility="public")
    release_response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
        json={},
    )
    assert release_response.status_code == 201

    manifest_response: httpx.Response = client.get(
        "/v1/publications/delivery/owner_1/henok-book/manifest"
    )

    assert manifest_response.status_code == 200
    assert manifest_response.json()["project"]["id"] == project["id"]
    assert manifest_response.json()["release"]["id"] == release_response.json()["id"]


def test_public_delivery_binds_the_owner_so_postgres_rls_can_return_it(
    client: fastapi.testclient.TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    project, _section = create_ready_project(client, visibility="public")
    client.post(
        f"/v1/publications/projects/{project['id']}/releases", headers=OWNER_HEADERS, json={}
    )
    bound: list[str] = []
    original = app.core.tenancy.bind_tenant

    async def spy(session: sqlalchemy.ext.asyncio.AsyncSession, owner_id: str) -> None:
        bound.append(owner_id)
        await original(session, owner_id)

    monkeypatch.setattr(app.core.tenancy, "bind_tenant", spy)
    response = client.get("/v1/publications/delivery/owner_1/henok-book/manifest")

    assert response.status_code == 200
    assert bound == ["owner_1"]


def test_publication_delivery_manifest_hides_private_projects(
    client: fastapi.testclient.TestClient,
) -> None:
    project, _section = create_ready_project(client, visibility="private")
    release_response: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
        json={},
    )
    assert release_response.status_code == 201

    manifest_response: httpx.Response = client.get(
        "/v1/publications/delivery/owner_1/henok-book/manifest"
    )

    assert manifest_response.status_code == 404


def test_publication_delivery_manifest_requires_published_release(
    client: fastapi.testclient.TestClient,
) -> None:
    project_response: httpx.Response = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={"title": "Unpublished Book"},
    )
    assert project_response.status_code == 201

    manifest_response: httpx.Response = client.get(
        "/v1/publications/delivery/owner_1/unpublished-book/manifest"
    )

    assert manifest_response.status_code == 404


def test_section_body_upload_and_release_snapshot(
    client: fastapi.testclient.TestClient,
) -> None:
    project = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={
            "title": "Meta Book",
            "visibility": "public",
            "meta": {"author": "Henok", "reader_contract": {"finite": True}},
        },
    ).json()
    assert project["meta"]["author"] == "Henok"

    section = client.post(
        f"/v1/publications/projects/{project['id']}/sections",
        headers=OWNER_HEADERS,
        json={
            "title": "Preface",
            "meta": {"kind": "preface", "part": "Opening", "word_count": 3},
        },
    ).json()
    assert section["meta"]["kind"] == "preface"

    upload: httpx.Response = client.put(
        f"/v1/publications/sections/{section['id']}/body",
        headers={**OWNER_HEADERS, "Content-Type": "text/markdown"},
        content="# Preface\n\nThe observer belongs in the inquiry.",
    )
    assert upload.status_code == 200
    assert upload.json()["body_ref"].startswith("drafts/")

    private_body: httpx.Response = client.get(
        f"/v1/publications/sections/{section['id']}/body",
        headers=OWNER_HEADERS,
    )
    assert private_body.status_code == 200
    assert private_body.headers["cache-control"] == "private, no-store"
    assert private_body.text == "# Preface\n\nThe observer belongs in the inquiry."

    other_owner_body: httpx.Response = client.get(
        f"/v1/publications/sections/{section['id']}/body",
        headers=OTHER_OWNER_HEADERS,
    )
    assert other_owner_body.status_code == 404

    first_draft_ref: str = upload.json()["body_ref"]
    second_upload: httpx.Response = client.put(
        f"/v1/publications/sections/{section['id']}/body",
        headers={**OWNER_HEADERS, "Content-Type": "text/markdown"},
        content="# Preface\n\nA revised observer belongs in the inquiry.",
    )
    assert second_upload.status_code == 200
    assert second_upload.json()["body_ref"] != first_draft_ref

    release: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases",
        headers=OWNER_HEADERS,
        json={},
    )
    assert release.status_code == 201

    manifest = client.get(f"/v1/publications/delivery/owner_1/{project['slug']}/manifest").json()
    assert manifest["project"]["meta"]["author"] == "Henok"
    manifest_section = manifest["sections"][0]
    assert manifest_section["meta"]["kind"] == "preface"
    assert manifest_section["body_ref"].startswith(
        f"releases/owner_1/{project['slug']}/v1/sections/"
    )

    body: httpx.Response = client.get(
        f"/v1/publications/delivery/body/{manifest_section['body_ref']}"
    )
    assert body.status_code == 200
    assert "observer belongs in the inquiry" in body.text

    # Draft namespace must never be publicly readable.
    draft_leak: httpx.Response = client.get(
        f"/v1/publications/delivery/body/{upload.json()['body_ref']}"
    )
    assert draft_leak.status_code == 404


def test_empty_section_body_is_private_and_editable(
    client: fastapi.testclient.TestClient,
) -> None:
    project = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={"title": "New Book"},
    ).json()
    section = client.post(
        f"/v1/publications/projects/{project['id']}/sections",
        headers=OWNER_HEADERS,
        json={"title": "Untitled Section"},
    ).json()

    response: httpx.Response = client.get(
        f"/v1/publications/sections/{section['id']}/body",
        headers=OWNER_HEADERS,
    )

    assert response.status_code == 200
    assert response.text == ""
    assert response.headers["cache-control"] == "private, no-store"


def test_a_section_set_aside_by_a_loaded_manuscript_travels_in_the_release(
    client: fastapi.testclient.TestClient,
) -> None:
    """ADR-0073: Studio sets aside what a manuscript lacks; the reader leaves it out."""
    project = client.post(
        "/v1/publications/projects",
        headers=OWNER_HEADERS,
        json={"title": "Loaded Book", "visibility": "public", "meta": {"base_edition": 5}},
    ).json()
    sections: list[dict] = []
    for order, title in enumerate(["Preface", "The Research Program"]):
        section = client.post(
            f"/v1/publications/projects/{project['id']}/sections",
            headers=OWNER_HEADERS,
            json={
                "title": title,
                "order": order,
                "meta": {"slug": title.lower().replace(" ", "-")},
            },
        ).json()
        upload: httpx.Response = client.put(
            f"/v1/publications/sections/{section['id']}/body",
            headers={**OWNER_HEADERS, "Content-Type": "text/markdown"},
            content=f"{title} text.",
        )
        assert upload.status_code == 200
        sections.append(section)

    set_aside: httpx.Response = client.patch(
        f"/v1/publications/sections/{sections[1]['id']}",
        headers=OWNER_HEADERS,
        json={"status": "withdrawn", "order": 1000},
    )
    assert set_aside.status_code == 200
    assert set_aside.json()["status"] == "withdrawn"
    # Setting a section aside keeps its text.
    assert set_aside.json()["body_ref"].startswith("drafts/")

    marked: httpx.Response = client.patch(
        f"/v1/publications/projects/{project['id']}",
        headers=OWNER_HEADERS,
        json={
            "meta": {
                "base_edition": 5,
                "illustrated": False,
                "manuscript": {"id": "m6", "edition": 6, "loaded_at": "2026-12-31T00:00:00Z"},
            }
        },
    )
    assert marked.status_code == 200

    release: httpx.Response = client.post(
        f"/v1/publications/projects/{project['id']}/releases", headers=OWNER_HEADERS, json={}
    )
    assert release.status_code == 201

    manifest = client.get("/v1/publications/delivery/owner_1/loaded-book/manifest").json()
    assert manifest["project"]["meta"]["manuscript"]["id"] == "m6"
    assert manifest["project"]["meta"]["illustrated"] is False
    assert [(item["title"], item["status"], item["order"]) for item in manifest["sections"]] == [
        ("Preface", sections[0]["status"], 0),
        ("The Research Program", "withdrawn", 1000),
    ]
    assert all(item["body_ref"].startswith("releases/") for item in manifest["sections"])
