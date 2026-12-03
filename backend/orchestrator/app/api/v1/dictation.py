from __future__ import annotations

import fastapi

import app.auth.dependencies
import app.core.security
import app.domains.dictation.schemas as schemas
import app.domains.dictation.service as dictation_service
import app.settings

# Dictation is the steward's private writing aid, not a member feature. Audio is
# transcribed by an engine on this orchestrator; neither audio nor text is kept.
router = fastapi.APIRouter(prefix="/v1/dictation", tags=["dictation"])

_limiter = app.core.security.make_limiter()

require_steward = app.auth.dependencies.require_steward

_NO_STORE: dict[str, str] = {"Cache-Control": "no-store"}


async def _read_bounded_body(request: fastapi.Request, max_bytes: int) -> bytes:
    """Read the raw body, refusing it as soon as it passes ``max_bytes``."""

    too_large = fastapi.HTTPException(
        status_code=fastapi.status.HTTP_413_CONTENT_TOO_LARGE,
        detail=f"Recording must be at most {max_bytes} bytes.",
        headers=_NO_STORE,
    )
    declared: str | None = request.headers.get("content-length")
    if declared is not None and declared.isdigit() and int(declared) > max_bytes:
        raise too_large
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > max_bytes:
            raise too_large
    return bytes(body)


@router.get("/status", response_model=schemas.DictationStatus)
async def get_status(
    response: fastapi.Response,
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
) -> schemas.DictationStatus:
    response.headers.update(_NO_STORE)
    return dictation_service.engine_status()


@router.post("/transcribe", response_model=schemas.DictationTranscript)
@_limiter.limit("30/minute")
async def transcribe(
    request: fastapi.Request,
    response: fastapi.Response,
    language: str | None = fastapi.Query(default=None, pattern=schemas.LANGUAGE_PATTERN),
    prompt: str | None = fastapi.Query(default=None, max_length=schemas.MAX_PROMPT_LENGTH),
    steward: app.auth.dependencies.OwnerContext = fastapi.Depends(require_steward),
) -> schemas.DictationTranscript:
    content_type: str = request.headers.get("content-type", "")
    try:
        dictation_service.suffix_for(content_type)
        dictation_service.ensure_available()
        audio: bytes = await _read_bounded_body(
            request, app.settings.get_settings().DICTATION_MAX_BYTES
        )
        result: schemas.DictationTranscript = await dictation_service.transcribe(
            audio, content_type=content_type, language=language, prompt=prompt
        )
    except dictation_service.UnsupportedAudioTypeError as exc:
        raise fastapi.HTTPException(
            status_code=fastapi.status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=str(exc),
            headers=_NO_STORE,
        ) from exc
    except dictation_service.DictationTooLargeError as exc:
        raise fastapi.HTTPException(
            status_code=fastapi.status.HTTP_413_CONTENT_TOO_LARGE,
            detail=str(exc),
            headers=_NO_STORE,
        ) from exc
    except dictation_service.InvalidDictationRequestError as exc:
        raise fastapi.HTTPException(
            status_code=fastapi.status.HTTP_400_BAD_REQUEST, detail=str(exc), headers=_NO_STORE
        ) from exc
    except dictation_service.DictationUnavailableError as exc:
        raise fastapi.HTTPException(
            status_code=fastapi.status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers=_NO_STORE,
        ) from exc
    except dictation_service.DictationFailedError as exc:
        raise fastapi.HTTPException(
            status_code=fastapi.status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
            headers=_NO_STORE,
        ) from exc
    response.headers.update(_NO_STORE)
    return result
