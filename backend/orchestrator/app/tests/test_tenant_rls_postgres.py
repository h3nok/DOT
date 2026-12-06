"""Owner writes under Postgres row-level security, as production runs them (ADR-0011).

The rest of the suite runs on SQLite, where RLS does not exist, and local
development connects as a superuser, which bypasses it. This test connects as a
role RLS applies to. It runs wherever the configured database is Postgres with
migrations applied (CI applies them first) and skips elsewhere.
"""

import collections.abc
import pathlib
import uuid

import fastapi.testclient
import pytest
import sqlalchemy
import sqlalchemy.engine
import sqlalchemy.ext.asyncio
import sqlalchemy.pool

import app.db.session
import app.main
import app.settings

PROBE_ROLE = "dot_rls_test"
# A throwaway login for an ephemeral test role, not a credential.
PROBE_PASSWORD = "dot-rls-test-only"


async def _admin_engine_or_skip() -> sqlalchemy.ext.asyncio.AsyncEngine:
    url: sqlalchemy.engine.URL = sqlalchemy.engine.make_url(
        app.settings.get_settings().database_url
    )
    if url.get_backend_name() != "postgresql":
        pytest.skip("Row-level security needs Postgres.")
    engine = sqlalchemy.ext.asyncio.create_async_engine(url, poolclass=sqlalchemy.pool.NullPool)
    try:
        async with engine.connect() as connection:
            forced = await connection.scalar(
                sqlalchemy.text(
                    "select relforcerowsecurity from pg_class "
                    "where relname = 'publication_sections'"
                )
            )
            may_create_roles = await connection.scalar(
                sqlalchemy.text(
                    "select rolsuper or rolcreaterole from pg_roles where rolname = current_user"
                )
            )
    except (OSError, sqlalchemy.exc.SQLAlchemyError):
        await engine.dispose()
        pytest.skip("Postgres is not reachable.")
    if not forced or not may_create_roles:
        await engine.dispose()
        pytest.skip("Postgres lacks the migrated RLS policies or the right to create a role.")
    return engine


@pytest.fixture()
async def rls_engine() -> collections.abc.AsyncGenerator[
    tuple[sqlalchemy.ext.asyncio.AsyncEngine, str], None
]:
    admin = await _admin_engine_or_skip()
    owner_id = f"rls-test-{uuid.uuid4().hex[:12]}"
    async with admin.begin() as connection:
        exists = await connection.scalar(
            sqlalchemy.text("select 1 from pg_roles where rolname = :role"), {"role": PROBE_ROLE}
        )
        if not exists:
            await connection.execute(
                sqlalchemy.text(
                    f"create role {PROBE_ROLE} login password '{PROBE_PASSWORD}' "
                    "nosuperuser nobypassrls"
                )
            )
        await connection.execute(sqlalchemy.text(f"grant usage on schema public to {PROBE_ROLE}"))
        await connection.execute(
            sqlalchemy.text(
                "grant select, insert, update, delete on all tables in schema public "
                f"to {PROBE_ROLE}"
            )
        )

    probe_url = admin.url.set(username=PROBE_ROLE, password=PROBE_PASSWORD)
    probe = sqlalchemy.ext.asyncio.create_async_engine(
        probe_url, poolclass=sqlalchemy.pool.NullPool
    )
    yield probe, owner_id

    await probe.dispose()
    async with admin.begin() as connection:
        projects = "select id from publication_projects where owner_id = :owner"
        sections = f"select id from publication_sections where project_id in ({projects})"
        params = {"owner": owner_id}
        await connection.execute(
            sqlalchemy.text(f"delete from publication_revisions where section_id in ({sections})"),
            params,
        )
        await connection.execute(
            sqlalchemy.text(f"delete from publication_sections where project_id in ({projects})"),
            params,
        )
        await connection.execute(
            sqlalchemy.text("delete from publication_projects where owner_id = :owner"), params
        )
        await connection.execute(sqlalchemy.text(f"drop owned by {PROBE_ROLE}"))
        await connection.execute(sqlalchemy.text(f"drop role if exists {PROBE_ROLE}"))
    await admin.dispose()


@pytest.fixture()
def rls_client(
    rls_engine: tuple[sqlalchemy.ext.asyncio.AsyncEngine, str],
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: pathlib.Path,
) -> collections.abc.Generator[tuple[fastapi.testclient.TestClient, str], None, None]:
    probe, owner_id = rls_engine
    monkeypatch.setenv("ORCHESTRATOR_OBJECT_STORE_BACKEND", "filesystem")
    monkeypatch.setenv("ORCHESTRATOR_LOCAL_OBJECT_STORE_ROOT", str(tmp_path / "objects"))
    monkeypatch.setenv(
        "ORCHESTRATOR_SERVICE_AUTH_SECRET", "test-session-signing-secret-at-least-32-bytes"
    )
    monkeypatch.setenv("ORCHESTRATOR_TWIN_API_KEY", "")
    app.settings.get_settings.cache_clear()
    fastapi_app = app.main.create_app()
    sessions = sqlalchemy.ext.asyncio.async_sessionmaker(probe, expire_on_commit=False)

    async def probe_session() -> collections.abc.AsyncGenerator[
        sqlalchemy.ext.asyncio.AsyncSession, None
    ]:
        async with sessions() as session:
            yield session

    fastapi_app.dependency_overrides[app.db.session.get_session] = probe_session
    with fastapi.testclient.TestClient(fastapi_app) as test_client:
        yield test_client, owner_id
    app.settings.get_settings.cache_clear()


def test_owner_writes_return_what_they_saved_under_rls(
    rls_client: tuple[fastapi.testclient.TestClient, str],
) -> None:
    # Each write commits and then reads its row back. The tenant binding is
    # transaction-scoped, so that read must be re-bound or RLS hides the row and
    # the request fails although the write was saved (Studio's Book One import).
    client, owner_id = rls_client
    headers = {"X-Owner-Id": owner_id}

    project = client.post("/v1/publications/projects", headers=headers, json={"title": "Book"})
    assert project.status_code == 201, project.text
    project_id = project.json()["id"]

    renamed = client.patch(
        f"/v1/publications/projects/{project_id}", headers=headers, json={"title": "Book One"}
    )
    assert renamed.status_code == 200, renamed.text

    section = client.post(
        f"/v1/publications/projects/{project_id}/sections",
        headers=headers,
        json={"title": "Preface", "order": 0, "meta": {"slug": "preface"}},
    )
    assert section.status_code == 201, section.text
    section_id = section.json()["id"]

    body = client.put(
        f"/v1/publications/sections/{section_id}/body",
        headers={**headers, "Content-Type": "text/markdown"},
        content=b"# Preface\n",
    )
    assert body.status_code == 200, body.text
    assert body.json()["body_ref"]

    edited = client.patch(
        f"/v1/publications/sections/{section_id}", headers=headers, json={"title": "Opening"}
    )
    assert edited.status_code == 200, edited.text

    # Another owner still sees nothing: re-binding restores only the session's own scope.
    other = client.get(
        f"/v1/publications/projects/{project_id}/sections",
        headers={"X-Owner-Id": f"{owner_id}-other"},
    )
    assert other.status_code == 404
