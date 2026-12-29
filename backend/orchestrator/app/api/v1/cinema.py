"""HTTP API for first-party cinema Studio uploads, placements, and public delivery (ADR-0070)."""

from __future__ import annotations

import re

import fastapi
import sqlalchemy.ext.asyncio

import app.auth.dependencies
import app.core.security
import app.db.session
import app.domains.cinema.schemas as schemas
import app.domains.cinema.service as cinema_service
import app.integrations.object_store as storage
import app.integrations.site_rebuild as site_rebuild
import app.settings

public_router = fastapi.APIRouter(prefix="/v1/cinema", tags=["publications"])
router = fastapi.APIRouter(prefix="/v1/cinema", tags=["publications"])

_limiter = app.core.security.make_limiter()
require_steward = app.auth.dependencies.require_steward

_BYTE_RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")


def _origin_for(request: fastapi.Request) -> str:
    return str(request.base_url).rstrip("/")


async def _read_bounded_body(request: fastapi.Request, max_bytes: int, label: str) -> bytes:
    declared = request.headers.get("content-length")
    if declared is not None and declared.isdigit() and int(declared) > max_bytes:
        raise fastapi.HTTPException(
            status_code=413, detail=f"{label} exceeds maximum allowed size."
        )
    buf = bytearray()
    async for chunk in request.stream():
        buf.extend(chunk)
        if len(buf) > max_bytes:
            raise fastapi.HTTPException(
                status_code=413, detail=f"{label} exceeds maximum allowed size."
            )
    return bytes(buf)


def _parse_range_header(range_header: str | None, total_size: int) -> tuple[int, int] | None:
    if not range_header or total_size <= 0:
        return None
    match = _BYTE_RANGE_RE.fullmatch(range_header.strip())
    if not match:
        return None
    start_str, end_str = match.group(1), match.group(2)
    if not start_str and not end_str:
        return None
    if not start_str:
        suffix_len = int(end_str)
        if suffix_len <= 0:
            return None
        start = max(0, total_size - suffix_len)
        end = total_size - 1
        return start, end

    start = int(start_str)
    end = int(end_str) if end_str else total_size - 1
    if start >= total_size or start > end:
        raise fastapi.HTTPException(
            status_code=416,
            detail="Requested byte range is not satisfiable.",
            headers={"Content-Range": f"bytes */{total_size}"},
        )
    return start, min(end, total_size - 1)


async def _serve_object_key(
    request: fastapi.Request,
    key: str,
    *,
    asset_path: str,
    private: bool,
) -> fastapi.Response:
    store = storage.get_object_store()
    media_type = cinema_service.media_type_for_asset(asset_path)
    cache_control = "private, no-store" if private else "public, max-age=31536000, immutable"
    range_header = request.headers.get("range")

    # Fast path for FilesystemObjectStore: seek directly without reading full MP4 into memory.
    if isinstance(store, storage.FilesystemObjectStore):
        try:
            disk_path = store._path_for(key)  # noqa: SLF001
            stat = disk_path.stat()
        except FileNotFoundError:
            raise fastapi.HTTPException(status_code=404, detail="Media asset not found.") from None
        except storage.ObjectStoreError:
            raise fastapi.HTTPException(status_code=404, detail="Media asset not found.") from None

        total_size = stat.st_size
        byte_range = _parse_range_header(range_header, total_size)
        if byte_range is not None:
            start, end = byte_range
            length = end - start + 1
            with disk_path.open("rb") as fh:
                fh.seek(start)
                chunk = fh.read(length)
            return fastapi.Response(
                content=chunk,
                status_code=206,
                media_type=media_type,
                headers={
                    "Accept-Ranges": "bytes",
                    "Content-Range": f"bytes {start}-{end}/{total_size}",
                    "Content-Length": str(len(chunk)),
                    "Cache-Control": cache_control,
                    "X-Content-Type-Options": "nosniff",
                },
            )

        return fastapi.responses.FileResponse(
            path=disk_path,
            media_type=media_type,
            headers={
                "Accept-Ranges": "bytes",
                "Cache-Control": cache_control,
                "X-Content-Type-Options": "nosniff",
            },
        )

    try:
        payload = await store.get_bytes(key)
    except storage.ObjectNotFoundError:
        raise fastapi.HTTPException(status_code=404, detail="Media asset not found.") from None
    except storage.ObjectStoreError:
        raise fastapi.HTTPException(status_code=503, detail="Media storage unavailable.") from None

    total_size = len(payload)
    byte_range = _parse_range_header(range_header, total_size)
    if byte_range is not None:
        start, end = byte_range
        chunk = payload[start : end + 1]
        return fastapi.Response(
            content=chunk,
            status_code=206,
            media_type=media_type,
            headers={
                "Accept-Ranges": "bytes",
                "Content-Range": f"bytes {start}-{end}/{total_size}",
                "Content-Length": str(len(chunk)),
                "Cache-Control": cache_control,
                "X-Content-Type-Options": "nosniff",
            },
        )

    return fastapi.Response(
        content=payload,
        media_type=media_type,
        headers={
            "Accept-Ranges": "bytes",
            "Content-Length": str(total_size),
            "Cache-Control": cache_control,
            "X-Content-Type-Options": "nosniff",
        },
    )


@public_router.get("/public", response_model=schemas.PublicCinemaCatalogRead)
@_limiter.limit("120/minute")
async def get_public_cinema(
    request: fastapi.Request,
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.PublicCinemaCatalogRead:
    return await cinema_service.public_catalog(session, public_origin=_origin_for(request))


@public_router.get("/delivery/{slug}/v{release_number}/{asset_path:path}")
@_limiter.limit("600/minute")
async def get_public_cinema_asset(
    request: fastapi.Request,
    slug: str,
    release_number: int,
    asset_path: str,
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> fastapi.Response:
    try:
        key = await cinema_service.resolve_public_release_object_key(
            session,
            slug=slug,
            release_number=release_number,
            asset_path=asset_path,
        )
    except cinema_service.CinemaNotFoundError:
        raise fastapi.HTTPException(status_code=404, detail="Media asset not found.") from None
    return await _serve_object_key(request, key, asset_path=asset_path, private=False)


@router.get("/studio", response_model=schemas.StudioCinemaWorkspaceRead)
async def get_studio_cinema(
    request: fastapi.Request,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkspaceRead:
    _ = steward
    return await cinema_service.studio_workspace(session, public_origin=_origin_for(request))


@router.get("/studio/preview/{work_id}/v{release_number}/{asset_path:path}")
async def get_studio_preview_asset(
    request: fastapi.Request,
    work_id: str,
    release_number: int,
    asset_path: str,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> fastapi.Response:
    _ = steward
    try:
        key = await cinema_service.resolve_studio_preview_object_key(
            session,
            work_id=work_id,
            release_number=release_number,
            asset_path=asset_path,
        )
    except cinema_service.CinemaNotFoundError:
        raise fastapi.HTTPException(status_code=404, detail="Preview asset not found.") from None
    return await _serve_object_key(request, key, asset_path=asset_path, private=True)


@router.post("/works", response_model=schemas.StudioCinemaWorkRead, status_code=201)
@_limiter.limit("60/minute")
async def create_cinema_work(
    request: fastapi.Request,
    payload: schemas.CinemaWorkWrite,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    try:
        return await cinema_service.create_work(
            session,
            payload=payload,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaConflictError as exc:
        raise fastapi.HTTPException(status_code=409, detail=str(exc)) from exc


@router.patch("/works/{work_id}", response_model=schemas.StudioCinemaWorkRead)
@_limiter.limit("60/minute")
async def patch_cinema_work(
    request: fastapi.Request,
    work_id: str,
    payload: schemas.CinemaWorkPatch,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    try:
        result = await cinema_service.update_work(
            session,
            work_id=work_id,
            payload=payload,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc
    except cinema_service.CinemaConflictError as exc:
        raise fastapi.HTTPException(status_code=409, detail=str(exc)) from exc

    if result.lifecycleState == "released":
        background_tasks.add_task(site_rebuild.trigger_rebuild, "cinema_metadata_update")
    return result


@router.post("/works/{work_id}/upload", response_model=schemas.StudioCinemaWorkRead)
@_limiter.limit("20/minute")
async def upload_cinema_release(
    request: fastapi.Request,
    work_id: str,
    background_tasks: fastapi.BackgroundTasks,
    publish: bool = fastapi.Query(default=True),
    placement_slot: str | None = fastapi.Query(default=None),
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    cfg = app.settings.get_settings()
    video_bytes = await _read_bounded_body(request, cfg.CINEMA_UPLOAD_MAX_BYTES, "Uploaded video")
    if not video_bytes:
        raise fastapi.HTTPException(status_code=400, detail="Uploaded video file is empty.")

    clean_slot = placement_slot.strip() if placement_slot and placement_slot.strip() else None

    try:
        result = await cinema_service.upload_and_create_release(
            session,
            work_id=work_id,
            video_bytes=video_bytes,
            poster_bytes=None,
            poster_ext=None,
            captions_text=None,
            publish=publish,
            placement_slot=clean_slot,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc
    except cinema_service.CinemaValidationError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc

    if publish:
        background_tasks.add_task(site_rebuild.trigger_rebuild, "cinema_release_upload")
    return result


@router.put(
    "/works/{work_id}/releases/{release_number}/poster",
    response_model=schemas.StudioCinemaWorkRead,
)
@_limiter.limit("30/minute")
async def put_cinema_release_poster(
    request: fastapi.Request,
    work_id: str,
    release_number: int,
    ext: str = fastapi.Query(default="webp", max_length=12),
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    poster_bytes = await _read_bounded_body(request, 15 * 1024 * 1024, "Poster image")
    if not poster_bytes:
        raise fastapi.HTTPException(status_code=400, detail="Poster image is empty.")
    try:
        return await cinema_service.attach_release_poster(
            session,
            work_id=work_id,
            release_number=release_number,
            poster_bytes=poster_bytes,
            poster_ext=ext,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc
    except cinema_service.CinemaValidationError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc


@router.put(
    "/works/{work_id}/releases/{release_number}/captions",
    response_model=schemas.StudioCinemaWorkRead,
)
@_limiter.limit("30/minute")
async def put_cinema_release_captions(
    request: fastapi.Request,
    work_id: str,
    release_number: int,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    raw_captions = await _read_bounded_body(request, 5 * 1024 * 1024, "Captions file")
    if not raw_captions:
        raise fastapi.HTTPException(status_code=400, detail="Captions file is empty.")
    try:
        captions_text = raw_captions.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise fastapi.HTTPException(
            status_code=400,
            detail="Captions file must be UTF-8 encoded (.vtt or .srt).",
        ) from exc
    try:
        return await cinema_service.attach_release_captions(
            session,
            work_id=work_id,
            release_number=release_number,
            captions_text=captions_text,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc
    except cinema_service.CinemaValidationError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc


@router.post(
    "/works/{work_id}/releases",
    response_model=schemas.StudioCinemaWorkRead,
    status_code=201,
)
@_limiter.limit("30/minute")
async def register_cinema_release(
    request: fastapi.Request,
    work_id: str,
    payload: schemas.RegisterPackagedReleaseInput,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    try:
        result = await cinema_service.register_packaged_release(
            session,
            work_id=work_id,
            payload=payload,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc
    except cinema_service.CinemaConflictError as exc:
        raise fastapi.HTTPException(status_code=409, detail=str(exc)) from exc
    except cinema_service.CinemaValidationError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc

    if payload.publish:
        background_tasks.add_task(site_rebuild.trigger_rebuild, "cinema_release_register")
    return result


@router.post(
    "/works/{work_id}/releases/{release_number}/publish",
    response_model=schemas.StudioCinemaWorkRead,
)
@_limiter.limit("60/minute")
async def publish_cinema_release(
    request: fastapi.Request,
    work_id: str,
    release_number: int,
    background_tasks: fastapi.BackgroundTasks,
    placement_slot: str | None = fastapi.Query(default=None),
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    clean_slot = placement_slot.strip() if placement_slot and placement_slot.strip() else None
    try:
        result = await cinema_service.publish_release(
            session,
            work_id=work_id,
            release_number=release_number,
            placement_slot=clean_slot,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc
    except cinema_service.CinemaValidationError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc

    background_tasks.add_task(site_rebuild.trigger_rebuild, "cinema_release_publish")
    return result


@router.post("/works/{work_id}/withdraw", response_model=schemas.StudioCinemaWorkRead)
@_limiter.limit("60/minute")
async def withdraw_cinema_work(
    request: fastapi.Request,
    work_id: str,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.StudioCinemaWorkRead:
    try:
        result = await cinema_service.withdraw_work(
            session,
            work_id=work_id,
            actor_id=steward.actor_id,
            public_origin=_origin_for(request),
        )
    except cinema_service.CinemaNotFoundError as exc:
        raise fastapi.HTTPException(status_code=404, detail=str(exc)) from exc

    background_tasks.add_task(site_rebuild.trigger_rebuild, "cinema_work_withdraw")
    return result


@router.put("/placements", response_model=schemas.CinemaPlacementsRead)
@_limiter.limit("60/minute")
async def put_cinema_placements(
    request: fastapi.Request,
    payload: schemas.CinemaPlacementsWrite,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.CinemaPlacementsRead:
    try:
        updated = await cinema_service.update_placements(
            session,
            placements=payload.placements,
            actor_id=steward.actor_id,
        )
    except cinema_service.CinemaValidationError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc

    background_tasks.add_task(site_rebuild.trigger_rebuild, "cinema_placements_update")
    return schemas.CinemaPlacementsRead(placements=updated)
