from __future__ import annotations

import fastapi
import sqlalchemy.ext.asyncio

import app.auth.dependencies
import app.core.security
import app.db.session
import app.domains.sitecontent.schemas as schemas
import app.domains.sitecontent.service as sitecontent_service
import app.integrations.site_rebuild as site_rebuild

# Published copy is read by every visitor before they have any session, so the
# read path is unauthenticated and carries no tenant binding (ADR-0011).
public_router = fastapi.APIRouter(prefix="/v1/site-content", tags=["site-content"])

# Writes are the steward's alone. This is the author's own voice on the public
# surfaces; member role is not sufficient (ADR-0021).
router = fastapi.APIRouter(prefix="/v1/site-content", tags=["site-content"])

_limiter = app.core.security.make_limiter()


# Only the site steward may change public copy.
require_steward = app.auth.dependencies.require_steward


@public_router.get("", response_model=schemas.SiteContentPublic)
@_limiter.limit("120/minute")
async def get_published_content(
    request: fastapi.Request,
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.SiteContentPublic:
    return schemas.SiteContentPublic(blocks=await sitecontent_service.published_blocks(session))


@router.get("/drafts", response_model=schemas.SiteContentDrafts)
async def get_drafts(
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.SiteContentDrafts:
    return schemas.SiteContentDrafts(blocks=await sitecontent_service.all_blocks(session))


@router.put("/{key}", response_model=schemas.SiteContentValue)
@_limiter.limit("60/minute")
async def put_block(
    request: fastapi.Request,
    key: str,
    payload: schemas.SiteContentWrite,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.SiteContentValue:
    try:
        result = await sitecontent_service.write_block(
            session,
            key=key,
            value=payload.value,
            publish=payload.publish,
            actor_id=steward.actor_id,
            check_version="expected_updated_at" in payload.model_fields_set,
            expected_updated_at=payload.expected_updated_at,
        )
    except sitecontent_service.ContentConflictError as exc:
        raise fastapi.HTTPException(status_code=409, detail=str(exc)) from exc
    except sitecontent_service.InvalidContentKeyError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc
    if payload.publish:
        background_tasks.add_task(site_rebuild.trigger_rebuild, "site_content_publish")
    return result


@router.post("/{key}/publish", response_model=schemas.SiteContentValue)
@_limiter.limit("60/minute")
async def publish_block(
    request: fastapi.Request,
    key: str,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> schemas.SiteContentValue:
    try:
        result = await sitecontent_service.publish_block(
            session,
            key=key,
            actor_id=steward.actor_id,
        )
    except sitecontent_service.InvalidContentKeyError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc
    if result is None:
        raise fastapi.HTTPException(status_code=404, detail="No such content block.")
    background_tasks.add_task(site_rebuild.trigger_rebuild, "site_content_publish")
    return result


@router.delete("/{key}", status_code=fastapi.status.HTTP_204_NO_CONTENT)
@_limiter.limit("60/minute")
async def revert_block(
    request: fastapi.Request,
    key: str,
    background_tasks: fastapi.BackgroundTasks,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
    session: sqlalchemy.ext.asyncio.AsyncSession = fastapi.Depends(app.db.session.get_session),
) -> fastapi.Response:
    """Restore the released wording by removing the override."""

    try:
        await sitecontent_service.revert_block(session, key=key)
    except sitecontent_service.InvalidContentKeyError as exc:
        raise fastapi.HTTPException(status_code=400, detail=str(exc)) from exc
    background_tasks.add_task(site_rebuild.trigger_rebuild, "site_content_revert")
    return fastapi.Response(status_code=fastapi.status.HTTP_204_NO_CONTENT)
