from __future__ import annotations

import pydantic

#: The writer's vocabulary hint, passed to the engine as its initial prompt.
MAX_PROMPT_LENGTH: int = 400
#: ISO 639-1 language hint, e.g. "en".
LANGUAGE_PATTERN: str = "^[a-z]{2}$"


class DictationStatus(pydantic.BaseModel):
    """Whether private, on-infrastructure dictation is available here."""

    local: bool
    engine: str | None = None
    model: str | None = None
    max_seconds: int
    max_bytes: int


class DictationTranscript(pydantic.BaseModel):
    """Transcribed text, returned once and never stored."""

    text: str
    #: Duration of the recorded audio, when the engine reports it.
    seconds: float | None = None
