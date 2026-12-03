"""Private steward dictation: speech in, text out, nothing kept.

The engine is the optional ``faster-whisper`` package, loaded inside this
process so audio never leaves the orchestrator's own infrastructure. Uploads
live in a private temporary directory only for the length of one transcription;
neither audio nor transcript is persisted or logged (zero retention).
"""

from __future__ import annotations

import asyncio
import collections.abc
import functools
import logging
import pathlib
import re
import shutil
import tempfile
import threading
import time
import types
import typing

import app.domains.dictation.schemas as schemas
import app.settings

logger: logging.Logger = logging.getLogger("dot_orchestrator.dictation")

ENGINE_NAME: str = "faster-whisper"

#: Accepted upload types, mapped to the suffix the audio decoder sniffs from.
CONTENT_TYPES: dict[str, str] = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mp4": ".m4a",
    "audio/mpeg": ".mp3",
}

_LANGUAGE_RE: re.Pattern[str] = re.compile(schemas.LANGUAGE_PATTERN)
_WHITESPACE_RE: re.Pattern[str] = re.compile(r"\s+")

#: (audio file, language hint, vocabulary prompt, max seconds) -> (text, seconds).
Transcriber = collections.abc.Callable[
    [pathlib.Path, str | None, str | None, int], tuple[str, float | None]
]

#: Tests replace this to stand in for the engine; None means "use faster-whisper".
_transcriber: Transcriber | None = None

_model_lock: threading.Lock = threading.Lock()
_models: dict[tuple[str, str, str], typing.Any] = {}
# One transcription at a time: the model is CPU-heavy and has one steward.
_transcribe_lock: threading.Lock = threading.Lock()


class DictationUnavailableError(RuntimeError):
    """The local engine is disabled, not installed, or could not load."""


class InvalidDictationRequestError(ValueError):
    """The upload or its hints failed server-side validation."""


class UnsupportedAudioTypeError(InvalidDictationRequestError):
    """The upload is not one of the accepted audio media types."""


class DictationTooLargeError(InvalidDictationRequestError):
    """The recording exceeds the configured byte or duration ceiling."""


class DictationTooLongError(DictationTooLargeError):
    """The recording exceeds the configured duration ceiling."""


class DictationFailedError(RuntimeError):
    """The engine could not decode or transcribe the audio."""


@functools.cache
def _faster_whisper() -> types.ModuleType | None:
    try:
        import faster_whisper  # noqa: PLC0415 - optional dependency, imported lazily
    except ImportError:
        return None
    return faster_whisper


def _active_transcriber() -> Transcriber | None:
    if _transcriber is not None:
        return _transcriber
    if _faster_whisper() is None:
        return None
    return _whisper_transcribe


def engine_status() -> schemas.DictationStatus:
    settings: app.settings.Settings = app.settings.get_settings()
    local: bool = settings.DICTATION_ENABLED and _active_transcriber() is not None
    return schemas.DictationStatus(
        local=local,
        engine=ENGINE_NAME if local else None,
        model=settings.DICTATION_MODEL if local else None,
        max_seconds=settings.DICTATION_MAX_SECONDS,
        max_bytes=settings.DICTATION_MAX_BYTES,
    )


def media_type(content_type: str | None) -> str:
    """Return the bare, lowercase media type, dropping parameters like codecs."""

    return (content_type or "").split(";", 1)[0].strip().lower()


def suffix_for(content_type: str | None) -> str:
    suffix: str | None = CONTENT_TYPES.get(media_type(content_type))
    if suffix is None:
        raise UnsupportedAudioTypeError(
            "Unsupported audio type. Send one of: " + ", ".join(CONTENT_TYPES) + "."
        )
    return suffix


def ensure_available() -> Transcriber:
    transcriber: Transcriber | None = _active_transcriber()
    if not app.settings.get_settings().DICTATION_ENABLED or transcriber is None:
        raise DictationUnavailableError("Local dictation is not installed on this orchestrator.")
    return transcriber


def validate_language(language: str | None) -> str | None:
    if language is None:
        return None
    if not _LANGUAGE_RE.match(language):
        raise InvalidDictationRequestError("Language must be a two-letter lowercase code.")
    return language


def validate_prompt(prompt: str | None) -> str | None:
    if prompt is None:
        return None
    cleaned: str = prompt.strip()
    if len(cleaned) > schemas.MAX_PROMPT_LENGTH:
        raise InvalidDictationRequestError(
            f"Prompt must be at most {schemas.MAX_PROMPT_LENGTH} characters."
        )
    return cleaned or None


def _load_model(settings: app.settings.Settings) -> typing.Any:
    key: tuple[str, str, str] = (
        settings.DICTATION_MODEL,
        settings.DICTATION_DEVICE,
        settings.DICTATION_COMPUTE_TYPE,
    )
    with _model_lock:
        model: typing.Any = _models.get(key)
        if model is None:
            module: types.ModuleType | None = _faster_whisper()
            if module is None:
                raise DictationUnavailableError("faster-whisper is not installed.")
            try:
                model = module.WhisperModel(
                    settings.DICTATION_MODEL,
                    device=settings.DICTATION_DEVICE,
                    compute_type=settings.DICTATION_COMPUTE_TYPE,
                )
            except Exception as exc:
                logger.warning(
                    "dictation.model_load_failed",
                    extra={"model": settings.DICTATION_MODEL, "error": type(exc).__name__},
                )
                raise DictationUnavailableError("The dictation model could not load.") from exc
            _models[key] = model
        return model


def _whisper_transcribe(
    path: pathlib.Path, language: str | None, prompt: str | None, max_seconds: int
) -> tuple[str, float | None]:
    model: typing.Any = _load_model(app.settings.get_settings())
    segments, info = model.transcribe(
        str(path),
        language=language,
        initial_prompt=prompt,
        vad_filter=True,
    )
    duration: float | None = getattr(info, "duration", None)
    # Segments decode lazily, so an overlong recording is refused before the work.
    if duration is not None and duration > max_seconds:
        raise DictationTooLongError(f"Recording must be at most {max_seconds} seconds.")
    return " ".join(segment.text for segment in segments), duration


def _transcribe_bytes(
    audio: bytes,
    suffix: str,
    language: str | None,
    prompt: str | None,
    transcriber: Transcriber,
    settings: app.settings.Settings,
) -> tuple[str, float | None]:
    temp_root: str | None = settings.DICTATION_TEMP_DIR or None
    # mkdtemp is owner-only (0700); the file inside lives for one call.
    private_dir: str = tempfile.mkdtemp(prefix="dot-dictation-", dir=temp_root)
    path: pathlib.Path | None = None
    try:
        with tempfile.NamedTemporaryFile(dir=private_dir, suffix=suffix, delete=False) as handle:
            path = pathlib.Path(handle.name)
            handle.write(audio)
        with _transcribe_lock:
            return transcriber(path, language, prompt, settings.DICTATION_MAX_SECONDS)
    finally:
        if path is not None:
            path.unlink(missing_ok=True)
        shutil.rmtree(private_dir, ignore_errors=True)


async def transcribe(
    audio: bytes,
    *,
    content_type: str,
    language: str | None = None,
    prompt: str | None = None,
) -> schemas.DictationTranscript:
    settings: app.settings.Settings = app.settings.get_settings()
    suffix: str = suffix_for(content_type)
    transcriber: Transcriber = ensure_available()
    if not audio:
        raise InvalidDictationRequestError("No audio was received.")
    if len(audio) > settings.DICTATION_MAX_BYTES:
        raise DictationTooLargeError("Recording is too large.")
    language = validate_language(language)
    prompt = validate_prompt(prompt)

    started: float = time.monotonic()
    try:
        raw_text, seconds = await asyncio.to_thread(
            _transcribe_bytes, audio, suffix, language, prompt, transcriber, settings
        )
    except (DictationUnavailableError, DictationTooLongError):
        raise
    except Exception as exc:
        # Only the failure's type is logged; its message may echo the upload.
        logger.warning(
            "dictation.failed",
            extra={"bytes": len(audio), "error": type(exc).__name__},
        )
        raise DictationFailedError("The audio could not be transcribed.") from exc

    # Sizes and timings only: transcript text and audio bytes are never logged.
    logger.info(
        "dictation.transcribed",
        extra={
            "bytes": len(audio),
            "audio_seconds": seconds,
            "elapsed_seconds": round(time.monotonic() - started, 3),
        },
    )
    text: str = _WHITESPACE_RE.sub(" ", raw_text).strip()
    return schemas.DictationTranscript(text=text, seconds=seconds)
