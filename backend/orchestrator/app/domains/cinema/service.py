"""Domain logic for first-party cinema works, versioned releases, and surface placements."""

from __future__ import annotations

import asyncio
import datetime
import re

import sqlalchemy
import sqlalchemy.ext.asyncio

import app.domains.cinema.models as models
import app.domains.cinema.packager as packager
import app.domains.cinema.schemas as schemas
import app.integrations.object_store as storage
import app.settings


class CinemaError(RuntimeError):
    """Base domain error for cinema operations."""


class CinemaNotFoundError(CinemaError):
    """Requested work or release does not exist."""


class CinemaConflictError(CinemaError):
    """Duplicate slug or release number."""


class CinemaValidationError(CinemaError):
    """Invalid placement or release state."""


_ALLOWED_DELIVERY_ASSET_RE = re.compile(
    r"^(?:"
    r"poster\.(?:webp|jpg|png|svg)|"
    r"captions\.en\.vtt|"
    r"chapters\.vtt|"
    r"master\.m3u8|"
    r"manifest\.json|"
    r"stream-(?:1080p|720p)\.mp4|"
    r"(?:1080p|720p)/(?:(?:playlist|stream)\.m3u8|init\.mp4|seg-\d{4}\.m4s)"
    r")$"
)

_MEDIA_TYPES: dict[str, str] = {
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".vtt": "text/vtt; charset=utf-8",
    ".m3u8": "application/vnd.apple.mpegurl",
    ".mp4": "video/mp4",
    ".m4s": "video/iso.segment",
    ".json": "application/json; charset=utf-8",
}


def validate_delivery_asset_path(asset_path: str) -> str:
    clean = asset_path.strip().lstrip("/")
    if not _ALLOWED_DELIVERY_ASSET_RE.fullmatch(clean):
        raise CinemaNotFoundError("Asset not found.")
    return clean


def media_type_for_asset(asset_path: str) -> str:
    dot_idx = asset_path.rfind(".")
    ext = asset_path[dot_idx:].lower() if dot_idx >= 0 else ""
    return _MEDIA_TYPES.get(ext, "application/octet-stream")


def _iso(dt: datetime.datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.UTC)
    return dt.isoformat()


def _stream_base_url(
    *,
    work: models.CinemaWork,
    release: models.CinemaRelease,
    public_origin: str,
    preview: bool = False,
) -> str:
    cfg = app.settings.get_settings()
    cdn = cfg.CINEMA_CDN_URL.strip().rstrip("/")
    is_public_release = (
        not preview
        and work.lifecycle_state == "released"
        and work.live_release_number == release.release_number
        and release.published_at is not None
        and release.withdrawn_at is None
    )
    if cdn and is_public_release:
        return f"{cdn}/{release.object_prefix.strip('/')}"
    origin = public_origin.rstrip("/")
    if is_public_release:
        return f"{origin}/v1/cinema/delivery/{work.slug}/v{release.release_number}"
    return f"{origin}/v1/cinema/studio/preview/{work.id}/v{release.release_number}"


def _serialize_studio_release(
    work: models.CinemaWork,
    release: models.CinemaRelease,
    public_origin: str,
) -> schemas.StudioCinemaReleaseRead:
    base = _stream_base_url(work=work, release=release, public_origin=public_origin)
    return schemas.StudioCinemaReleaseRead(
        id=release.id,
        releaseNumber=release.release_number,
        durationSeconds=release.duration_seconds,
        width=release.width,
        height=release.height,
        posterUrl=f"{base}/{release.poster_filename}",
        captionsUrl=f"{base}/captions.en.vtt" if release.has_captions else None,
        chaptersVttUrl=f"{base}/chapters.vtt" if release.has_chapters_vtt else None,
        streamBaseUrl=base,
        hasHls=release.has_hls,
        publishedAt=_iso(release.published_at),
        withdrawnAt=_iso(release.withdrawn_at),
    )


def _serialize_studio_work(
    work: models.CinemaWork,
    releases: list[models.CinemaRelease],
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    ordered = sorted(releases, key=lambda r: r.release_number, reverse=True)
    return schemas.StudioCinemaWorkRead(
        id=work.id,
        slug=work.slug,
        surface=work.surface,  # type: ignore[arg-type]
        kind=work.kind,  # type: ignore[arg-type]
        eyebrow=work.eyebrow,
        title=work.title,
        shortTitle=work.short_title,
        lead=work.lead,
        description=work.description,
        contentNote=work.content_note,
        companionLabel=work.companion_label,
        companionTo=work.companion_to,
        aiDisclosure=work.ai_disclosure,
        youtubeUrl=work.youtube_url,
        lifecycleState=work.lifecycle_state,  # type: ignore[arg-type]
        liveReleaseNumber=work.live_release_number,
        updatedAt=_iso(work.updated_at or work.created_at),
        chapters=[schemas.CinemaChapterItem.model_validate(c) for c in (work.chapters_json or [])],
        sources=[schemas.CinemaSourceItem.model_validate(s) for s in (work.sources_json or [])],
        nextActions=[
            schemas.CinemaNextActionItem.model_validate(a) for a in (work.next_actions_json or [])
        ],
        releases=[_serialize_studio_release(work, r, public_origin) for r in ordered],
    )


def _serialize_public_film(
    work: models.CinemaWork,
    release: models.CinemaRelease,
    public_origin: str,
) -> schemas.PublicCinemaFilmRead:
    base = _stream_base_url(work=work, release=release, public_origin=public_origin)
    companion = (
        schemas.CinemaCompanionLink(label=work.companion_label, to=work.companion_to)
        if work.companion_label and work.companion_to
        else None
    )
    return schemas.PublicCinemaFilmRead(
        id=work.id,
        slug=work.slug,
        version=release.release_number,
        surface=work.surface,  # type: ignore[arg-type]
        kind=work.kind,  # type: ignore[arg-type]
        eyebrow=work.eyebrow,
        title=work.title,
        shortTitle=work.short_title,
        lead=work.lead,
        description=work.description,
        durationSeconds=release.duration_seconds,
        width=release.width,
        height=release.height,
        posterUrl=f"{base}/{release.poster_filename}",
        posterAlt=f"{work.title} — opening frame.",
        captionsUrl=f"{base}/captions.en.vtt" if release.has_captions else None,
        chaptersVttUrl=f"{base}/chapters.vtt" if release.has_chapters_vtt else None,
        streamBaseUrl=base,
        hasHls=release.has_hls,
        contentNote=work.content_note,
        companionLink=companion,
        aiDisclosure=work.ai_disclosure,
        youtubeUrl=work.youtube_url,
        chapters=[schemas.CinemaChapterItem.model_validate(c) for c in (work.chapters_json or [])],
        sources=[schemas.CinemaSourceItem.model_validate(s) for s in (work.sources_json or [])],
        nextActions=[
            schemas.CinemaNextActionItem.model_validate(a) for a in (work.next_actions_json or [])
        ],
    )


async def _placements_map(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    works_by_id: dict[str, models.CinemaWork],
    *,
    released_only: bool,
) -> dict[schemas.CinemaPlacementSlotLiteral, str | None]:
    rows = (await session.execute(sqlalchemy.select(models.CinemaPlacement))).scalars().all()
    result: dict[schemas.CinemaPlacementSlotLiteral, str | None] = {
        "dot_home": None,
        "amm_home": None,
        "book_one": None,
        "academy_lead": None,
    }
    for row in rows:
        if row.slot not in models.VALID_PLACEMENT_SLOTS or not row.work_id:
            continue
        work = works_by_id.get(row.work_id)
        if work is None:
            continue
        if released_only and (
            work.lifecycle_state != "released" or work.live_release_number is None
        ):
            continue
        result[row.slot] = work.slug  # type: ignore[index]
    return result


async def public_catalog(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    public_origin: str,
) -> schemas.PublicCinemaCatalogRead:
    works = (
        (
            await session.execute(
                sqlalchemy.select(models.CinemaWork)
                .where(models.CinemaWork.lifecycle_state == "released")
                .order_by(models.CinemaWork.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    if not works:
        return schemas.PublicCinemaCatalogRead(
            works=[],
            placements={
                "dot_home": None,
                "amm_home": None,
                "book_one": None,
                "academy_lead": None,
            },
        )

    work_ids = [w.id for w in works]
    releases = (
        (
            await session.execute(
                sqlalchemy.select(models.CinemaRelease).where(
                    models.CinemaRelease.work_id.in_(work_ids),
                    models.CinemaRelease.withdrawn_at.is_(None),
                    models.CinemaRelease.published_at.is_not(None),
                )
            )
        )
        .scalars()
        .all()
    )

    release_lookup: dict[tuple[str, int], models.CinemaRelease] = {
        (r.work_id, r.release_number): r for r in releases
    }

    public_works: list[schemas.PublicCinemaFilmRead] = []
    released_works_by_id: dict[str, models.CinemaWork] = {}
    for work in works:
        if work.live_release_number is None:
            continue
        rel = release_lookup.get((work.id, work.live_release_number))
        if rel is None:
            continue
        released_works_by_id[work.id] = work
        public_works.append(_serialize_public_film(work, rel, public_origin))

    placements = await _placements_map(session, released_works_by_id, released_only=True)
    return schemas.PublicCinemaCatalogRead(works=public_works, placements=placements)


async def studio_workspace(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    public_origin: str,
) -> schemas.StudioCinemaWorkspaceRead:
    works = (
        (
            await session.execute(
                sqlalchemy.select(models.CinemaWork).order_by(models.CinemaWork.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    releases = (await session.execute(sqlalchemy.select(models.CinemaRelease))).scalars().all()
    releases_by_work: dict[str, list[models.CinemaRelease]] = {}
    for rel in releases:
        releases_by_work.setdefault(rel.work_id, []).append(rel)

    works_by_id = {w.id: w for w in works}
    placements = await _placements_map(session, works_by_id, released_only=True)
    return schemas.StudioCinemaWorkspaceRead(
        works=[
            _serialize_studio_work(w, releases_by_work.get(w.id, []), public_origin) for w in works
        ],
        placements=placements,
    )


async def _get_work_or_raise(
    session: sqlalchemy.ext.asyncio.AsyncSession, work_id: str
) -> models.CinemaWork:
    work = await session.get(models.CinemaWork, work_id)
    if work is None:
        raise CinemaNotFoundError("Film work not found.")
    return work


async def _releases_for_work(
    session: sqlalchemy.ext.asyncio.AsyncSession, work_id: str
) -> list[models.CinemaRelease]:
    rows = (
        (
            await session.execute(
                sqlalchemy.select(models.CinemaRelease).where(
                    models.CinemaRelease.work_id == work_id
                )
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def create_work(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    payload: schemas.CinemaWorkWrite,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    existing = (
        await session.execute(
            sqlalchemy.select(models.CinemaWork).where(models.CinemaWork.slug == payload.slug)
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise CinemaConflictError(f"A film with slug '{payload.slug}' already exists.")

    now = datetime.datetime.now(datetime.UTC)
    work = models.CinemaWork(
        slug=payload.slug,
        surface=payload.surface,
        kind=payload.kind,
        eyebrow=payload.eyebrow.strip(),
        title=payload.title.strip(),
        short_title=(payload.shortTitle or payload.title).strip()[:160],
        lead=payload.lead.strip(),
        description=payload.description.strip(),
        content_note=payload.contentNote.strip() if payload.contentNote else None,
        companion_label=payload.companionLabel.strip() if payload.companionLabel else None,
        companion_to=payload.companionTo.strip() if payload.companionTo else None,
        ai_disclosure=payload.aiDisclosure.strip(),
        youtube_url=payload.youtubeUrl.strip() if payload.youtubeUrl else None,
        chapters_json=[c.model_dump(exclude_none=True) for c in payload.chapters],
        sources_json=[s.model_dump(exclude_none=True) for s in payload.sources],
        next_actions_json=[a.model_dump(exclude_none=True) for a in payload.nextActions],
        lifecycle_state="draft",
        live_release_number=None,
        updated_by=actor_id,
        updated_at=now,
    )
    session.add(work)
    await session.commit()
    await session.refresh(work)
    return _serialize_studio_work(work, [], public_origin)


async def update_work(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    payload: schemas.CinemaWorkPatch,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    fields = payload.model_fields_set

    if "slug" in fields and payload.slug and payload.slug != work.slug:
        conflict = (
            await session.execute(
                sqlalchemy.select(models.CinemaWork).where(models.CinemaWork.slug == payload.slug)
            )
        ).scalar_one_or_none()
        if conflict is not None:
            raise CinemaConflictError(f"A film with slug '{payload.slug}' already exists.")
        work.slug = payload.slug

    if "surface" in fields and payload.surface is not None:
        work.surface = payload.surface
    if "kind" in fields and payload.kind is not None:
        work.kind = payload.kind
    if "eyebrow" in fields and payload.eyebrow is not None:
        work.eyebrow = payload.eyebrow.strip()
    if "title" in fields and payload.title is not None:
        work.title = payload.title.strip()
        if "shortTitle" not in fields:
            work.short_title = work.title[:160]
    if "shortTitle" in fields:
        work.short_title = (payload.shortTitle or work.title).strip()[:160]
    if "lead" in fields and payload.lead is not None:
        work.lead = payload.lead.strip()
    if "description" in fields and payload.description is not None:
        work.description = payload.description.strip()
    if "contentNote" in fields:
        work.content_note = payload.contentNote.strip() if payload.contentNote else None
    if "companionLabel" in fields:
        work.companion_label = payload.companionLabel.strip() if payload.companionLabel else None
    if "companionTo" in fields:
        work.companion_to = payload.companionTo.strip() if payload.companionTo else None
    if "aiDisclosure" in fields and payload.aiDisclosure is not None:
        work.ai_disclosure = payload.aiDisclosure.strip()
    if "youtubeUrl" in fields:
        work.youtube_url = payload.youtubeUrl.strip() if payload.youtubeUrl else None
    if "chapters" in fields and payload.chapters is not None:
        work.chapters_json = [c.model_dump(exclude_none=True) for c in payload.chapters]
    if "sources" in fields and payload.sources is not None:
        work.sources_json = [s.model_dump(exclude_none=True) for s in payload.sources]
    if "nextActions" in fields and payload.nextActions is not None:
        work.next_actions_json = [a.model_dump(exclude_none=True) for a in payload.nextActions]

    work.updated_by = actor_id
    work.updated_at = datetime.datetime.now(datetime.UTC)
    await session.commit()
    await session.refresh(work)
    releases = await _releases_for_work(session, work.id)
    return _serialize_studio_work(work, releases, public_origin)


async def _assign_placement_slot(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    slot: str,
    work_id: str | None,
    actor_id: str,
) -> None:
    if slot not in models.VALID_PLACEMENT_SLOTS:
        raise CinemaValidationError(f"Unknown placement slot '{slot}'.")
    now = datetime.datetime.now(datetime.UTC)
    row = await session.get(models.CinemaPlacement, slot)
    if row is None:
        row = models.CinemaPlacement(
            slot=slot,
            work_id=work_id,
            updated_by=actor_id,
            updated_at=now,
        )
        session.add(row)
    else:
        row.work_id = work_id
        row.updated_by = actor_id
        row.updated_at = now


async def upload_and_create_release(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    video_bytes: bytes,
    poster_bytes: bytes | None,
    poster_ext: str | None,
    captions_text: str | None,
    publish: bool,
    placement_slot: str | None,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    releases = await _releases_for_work(session, work.id)
    next_number = max((r.release_number for r in releases), default=0) + 1

    bundle = await asyncio.to_thread(
        packager.package_uploaded_film,
        video_bytes=video_bytes,
        poster_bytes=poster_bytes,
        poster_ext=poster_ext,
        captions_text=captions_text,
        existing_chapters=list(work.chapters_json or []),
    )

    prefix = f"films/{work.slug}/v{next_number}"
    store = storage.get_object_store()
    for rel_name, data in bundle.files.items():
        key = f"{prefix}/{rel_name}"
        await store.put_bytes(key, data)

    manifest_payload: dict[str, object] = {
        "slug": work.slug,
        "version": next_number,
        "durationSeconds": bundle.duration_seconds,
        "width": bundle.width,
        "height": bundle.height,
        "hasHls": bundle.has_hls,
        "hasCaptions": bundle.has_captions,
        "hasChaptersVtt": bundle.has_chapters_vtt,
        "posterFilename": bundle.poster_filename,
    }
    await store.put_json(f"{prefix}/manifest.json", manifest_payload)

    if not work.chapters_json and bundle.probed_chapters:
        work.chapters_json = bundle.probed_chapters

    now = datetime.datetime.now(datetime.UTC)
    release = models.CinemaRelease(
        work_id=work.id,
        release_number=next_number,
        duration_seconds=bundle.duration_seconds,
        width=bundle.width,
        height=bundle.height,
        object_prefix=prefix,
        has_hls=bundle.has_hls,
        has_captions=bundle.has_captions,
        has_chapters_vtt=bundle.has_chapters_vtt,
        poster_filename=bundle.poster_filename,
        manifest_json=manifest_payload,
        published_at=now if publish else None,
        withdrawn_at=None,
        created_by=actor_id,
    )
    session.add(release)

    if publish:
        work.lifecycle_state = "released"
        work.live_release_number = next_number
        if placement_slot:
            await _assign_placement_slot(
                session, slot=placement_slot, work_id=work.id, actor_id=actor_id
            )
    elif placement_slot:
        raise CinemaValidationError(
            "A film release must be published before assigning it to a live placement slot."
        )

    work.updated_by = actor_id
    work.updated_at = now
    await session.commit()
    await session.refresh(work)
    updated_releases = await _releases_for_work(session, work.id)
    return _serialize_studio_work(work, updated_releases, public_origin)


async def register_packaged_release(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    payload: schemas.RegisterPackagedReleaseInput,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    releases = await _releases_for_work(session, work.id)
    existing_numbers = {r.release_number for r in releases}
    release_number = (
        payload.releaseNumber
        if payload.releaseNumber is not None
        else max(existing_numbers, default=0) + 1
    )
    if release_number in existing_numbers:
        raise CinemaConflictError(f"Release v{release_number} already exists for '{work.slug}'.")

    prefix = f"films/{work.slug}/v{release_number}"
    now = datetime.datetime.now(datetime.UTC)
    manifest_payload: dict[str, object] = {
        "slug": work.slug,
        "version": release_number,
        "durationSeconds": payload.durationSeconds,
        "width": payload.width,
        "height": payload.height,
        "hasHls": payload.hasHls,
        "hasCaptions": payload.hasCaptions,
        "hasChaptersVtt": payload.hasChaptersVtt,
        "posterFilename": payload.posterFilename,
    }
    if payload.chapters and not work.chapters_json:
        work.chapters_json = [c.model_dump(exclude_none=True) for c in payload.chapters]

    release = models.CinemaRelease(
        work_id=work.id,
        release_number=release_number,
        duration_seconds=payload.durationSeconds,
        width=payload.width,
        height=payload.height,
        object_prefix=prefix,
        has_hls=payload.hasHls,
        has_captions=payload.hasCaptions,
        has_chapters_vtt=payload.hasChaptersVtt,
        poster_filename=payload.posterFilename,
        manifest_json=manifest_payload,
        published_at=now if payload.publish else None,
        withdrawn_at=None,
        created_by=actor_id,
    )
    session.add(release)

    if payload.publish:
        work.lifecycle_state = "released"
        work.live_release_number = release_number
        if payload.placementSlot:
            await _assign_placement_slot(
                session,
                slot=payload.placementSlot,
                work_id=work.id,
                actor_id=actor_id,
            )
    elif payload.placementSlot:
        raise CinemaValidationError(
            "A film release must be published before assigning it to a live placement slot."
        )

    work.updated_by = actor_id
    work.updated_at = now
    await session.commit()
    await session.refresh(work)
    updated_releases = await _releases_for_work(session, work.id)
    return _serialize_studio_work(work, updated_releases, public_origin)


async def attach_release_poster(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    release_number: int,
    poster_bytes: bytes,
    poster_ext: str,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    rel = (
        await session.execute(
            sqlalchemy.select(models.CinemaRelease).where(
                models.CinemaRelease.work_id == work.id,
                models.CinemaRelease.release_number == release_number,
            )
        )
    ).scalar_one_or_none()
    if rel is None:
        raise CinemaNotFoundError(f"Release v{release_number} not found.")

    clean_ext = (poster_ext or ".webp").lower()
    if not clean_ext.startswith("."):
        clean_ext = f".{clean_ext}"
    if clean_ext == ".jpeg":
        clean_ext = ".jpg"
    if clean_ext not in {".webp", ".jpg", ".png", ".svg"}:
        raise CinemaValidationError("Poster must be .webp, .jpg, .png, or .svg.")

    poster_filename = f"poster{clean_ext}"
    store = storage.get_object_store()
    await store.put_bytes(f"{rel.object_prefix}/{poster_filename}", poster_bytes)

    rel.poster_filename = poster_filename
    manifest_payload = dict(rel.manifest_json or {})
    manifest_payload["posterFilename"] = poster_filename
    rel.manifest_json = manifest_payload
    await store.put_json(f"{rel.object_prefix}/manifest.json", manifest_payload)

    work.updated_by = actor_id
    work.updated_at = datetime.datetime.now(datetime.UTC)
    await session.commit()
    await session.refresh(work)
    releases = await _releases_for_work(session, work.id)
    return _serialize_studio_work(work, releases, public_origin)


async def attach_release_captions(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    release_number: int,
    captions_text: str,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    rel = (
        await session.execute(
            sqlalchemy.select(models.CinemaRelease).where(
                models.CinemaRelease.work_id == work.id,
                models.CinemaRelease.release_number == release_number,
            )
        )
    ).scalar_one_or_none()
    if rel is None:
        raise CinemaNotFoundError(f"Release v{release_number} not found.")

    vtt = packager.normalize_captions_to_vtt(captions_text)
    if not vtt:
        raise CinemaValidationError("Captions file contained no valid WebVTT or SRT cues.")

    store = storage.get_object_store()
    await store.put_bytes(f"{rel.object_prefix}/captions.en.vtt", vtt.encode("utf-8"))

    rel.has_captions = True
    manifest_payload = dict(rel.manifest_json or {})
    manifest_payload["hasCaptions"] = True
    rel.manifest_json = manifest_payload
    await store.put_json(f"{rel.object_prefix}/manifest.json", manifest_payload)

    work.updated_by = actor_id
    work.updated_at = datetime.datetime.now(datetime.UTC)
    await session.commit()
    await session.refresh(work)
    releases = await _releases_for_work(session, work.id)
    return _serialize_studio_work(work, releases, public_origin)


async def publish_release(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    release_number: int,
    placement_slot: str | None = None,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    rel = (
        await session.execute(
            sqlalchemy.select(models.CinemaRelease).where(
                models.CinemaRelease.work_id == work.id,
                models.CinemaRelease.release_number == release_number,
            )
        )
    ).scalar_one_or_none()
    if rel is None:
        raise CinemaNotFoundError(f"Release v{release_number} not found.")

    now = datetime.datetime.now(datetime.UTC)
    rel.published_at = now
    rel.withdrawn_at = None
    work.lifecycle_state = "released"
    work.live_release_number = release_number
    if placement_slot:
        await _assign_placement_slot(
            session, slot=placement_slot, work_id=work.id, actor_id=actor_id
        )
    work.updated_by = actor_id
    work.updated_at = now
    await session.commit()
    await session.refresh(work)
    releases = await _releases_for_work(session, work.id)
    return _serialize_studio_work(work, releases, public_origin)


async def withdraw_work(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    actor_id: str,
    public_origin: str,
) -> schemas.StudioCinemaWorkRead:
    work = await _get_work_or_raise(session, work_id)
    now = datetime.datetime.now(datetime.UTC)
    releases = await _releases_for_work(session, work.id)
    for rel in releases:
        if rel.published_at is not None and rel.withdrawn_at is None:
            rel.withdrawn_at = now

    # Clear any live placement slots pointing to this work (L7 reversibility).
    await session.execute(
        sqlalchemy.update(models.CinemaPlacement)
        .where(models.CinemaPlacement.work_id == work.id)
        .values(work_id=None, updated_by=actor_id, updated_at=now)
    )

    work.lifecycle_state = "withdrawn"
    work.live_release_number = None
    work.updated_by = actor_id
    work.updated_at = now
    await session.commit()
    await session.refresh(work)
    return _serialize_studio_work(work, releases, public_origin)


async def update_placements(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    placements: dict[schemas.CinemaPlacementSlotLiteral, str | None],
    actor_id: str,
) -> dict[schemas.CinemaPlacementSlotLiteral, str | None]:
    works = (await session.execute(sqlalchemy.select(models.CinemaWork))).scalars().all()
    works_by_slug = {w.slug: w for w in works}
    works_by_id = {w.id: w for w in works}

    for slot, slug in placements.items():
        if slot not in models.VALID_PLACEMENT_SLOTS:
            raise CinemaValidationError(f"Unknown placement slot '{slot}'.")
        if not slug:
            await _assign_placement_slot(session, slot=slot, work_id=None, actor_id=actor_id)
            continue
        target = works_by_slug.get(slug.strip().lower())
        if target is None:
            raise CinemaValidationError(f"Unknown film slug '{slug}'.")
        if target.lifecycle_state != "released" or target.live_release_number is None:
            raise CinemaValidationError(
                f"Film '{slug}' must be published before placing it on '{slot}'."
            )
        await _assign_placement_slot(session, slot=slot, work_id=target.id, actor_id=actor_id)

    await session.commit()
    return await _placements_map(session, works_by_id, released_only=True)


async def resolve_public_release_object_key(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    slug: str,
    release_number: int,
    asset_path: str,
) -> str:
    clean_asset = validate_delivery_asset_path(asset_path)
    work = (
        await session.execute(
            sqlalchemy.select(models.CinemaWork).where(models.CinemaWork.slug == slug)
        )
    ).scalar_one_or_none()
    if work is None or work.lifecycle_state != "released":
        raise CinemaNotFoundError("Film not found.")

    rel = (
        await session.execute(
            sqlalchemy.select(models.CinemaRelease).where(
                models.CinemaRelease.work_id == work.id,
                models.CinemaRelease.release_number == release_number,
                models.CinemaRelease.published_at.is_not(None),
                models.CinemaRelease.withdrawn_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if rel is None:
        raise CinemaNotFoundError("Film release not found.")
    return f"{rel.object_prefix.strip('/')}/{clean_asset}"


async def resolve_studio_preview_object_key(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    work_id: str,
    release_number: int,
    asset_path: str,
) -> str:
    clean_asset = validate_delivery_asset_path(asset_path)
    work = await _get_work_or_raise(session, work_id)
    rel = (
        await session.execute(
            sqlalchemy.select(models.CinemaRelease).where(
                models.CinemaRelease.work_id == work.id,
                models.CinemaRelease.release_number == release_number,
            )
        )
    ).scalar_one_or_none()
    if rel is None:
        raise CinemaNotFoundError("Film release not found.")
    return f"{rel.object_prefix.strip('/')}/{clean_asset}"
