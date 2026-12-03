"""Private steward dictation.

What these pin: only the steward can reach the engine; the upload is validated
before any audio is buffered or decoded; audio exists on disk only while the
engine reads it; and the transcript is returned once, uncached and unlogged.
"""

from __future__ import annotations

import collections.abc
import logging
import pathlib
import types

import fastapi.testclient
import pytest

import app.api.v1.dictation as dictation_router
import app.auth.dependencies
import app.domains.dictation.service as dictation_service
import app.settings

STEWARD = app.auth.dependencies.OwnerContext(owner_id="owner_1", actor_id="owner_1", role="owner")
MEMBER = app.auth.dependencies.OwnerContext(owner_id="member_1", actor_id="member_1", role="member")

AUDIO = b"\x1a\x45\xdf\xa3" + b"\x00" * 60


@pytest.fixture(autouse=True)
def _isolate_engine(monkeypatch: pytest.MonkeyPatch) -> None:
    dictation_router._limiter._storage.reset()  # noqa: SLF001
    # Whatever is installed on the developer's machine, the default here is "missing".
    monkeypatch.setattr(dictation_service, "_faster_whisper", lambda: None)
    monkeypatch.setattr(dictation_service, "_transcriber", None)
    monkeypatch.setattr(dictation_service, "_models", {})


@pytest.fixture()
def temp_root(monkeypatch: pytest.MonkeyPatch, tmp_path: pathlib.Path) -> pathlib.Path:
    root: pathlib.Path = tmp_path / "dictation"
    root.mkdir()
    monkeypatch.setenv("ORCHESTRATOR_DICTATION_TEMP_DIR", str(root))
    app.settings.get_settings.cache_clear()
    return root


@pytest.fixture()
def as_steward(
    client: fastapi.testclient.TestClient, temp_root: pathlib.Path
) -> collections.abc.Generator[fastapi.testclient.TestClient, None, None]:
    client.app.dependency_overrides[dictation_router.require_steward] = lambda: STEWARD
    yield client
    client.app.dependency_overrides.pop(dictation_router.require_steward, None)


def _install_fake(
    monkeypatch: pytest.MonkeyPatch, text: str = "  hello\n  world  ", seconds: float = 2.5
) -> list[dict[str, object]]:
    calls: list[dict[str, object]] = []

    def fake(
        path: pathlib.Path, language: str | None, prompt: str | None, max_seconds: int
    ) -> tuple[str, float | None]:
        calls.append(
            {
                "path": path,
                "existed": path.exists(),
                "content": path.read_bytes(),
                "mode": path.parent.stat().st_mode & 0o777,
                "language": language,
                "prompt": prompt,
            }
        )
        return text, seconds

    monkeypatch.setattr(dictation_service, "_transcriber", fake)
    return calls


def test_anonymous_callers_are_refused(client: fastapi.testclient.TestClient) -> None:
    assert client.get("/v1/dictation/status").status_code == 401
    response = client.post(
        "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": "audio/webm"}
    )
    assert response.status_code == 401


def test_members_cannot_use_dictation(
    client: fastapi.testclient.TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = _install_fake(monkeypatch)
    client.app.dependency_overrides[app.auth.dependencies.require_owner] = lambda: MEMBER
    try:
        status = client.get("/v1/dictation/status")
        response = client.post(
            "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": "audio/webm"}
        )
    finally:
        client.app.dependency_overrides.pop(app.auth.dependencies.require_owner, None)

    assert status.status_code == 403
    assert response.status_code == 403
    assert calls == []


def test_status_reports_no_local_engine_when_missing(
    as_steward: fastapi.testclient.TestClient,
) -> None:
    response = as_steward.get("/v1/dictation/status")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "local": False,
        "engine": None,
        "model": None,
        "max_seconds": 600,
        "max_bytes": 12 * 1024 * 1024,
    }


def test_status_reports_the_local_engine_when_present(
    as_steward: fastapi.testclient.TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _install_fake(monkeypatch)

    body = as_steward.get("/v1/dictation/status").json()

    assert body["local"] is True
    assert body["engine"] == "faster-whisper"
    assert body["model"] == "base.en"


def test_transcribe_is_unavailable_without_the_engine(
    as_steward: fastapi.testclient.TestClient,
) -> None:
    response = as_steward.post(
        "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": "audio/webm"}
    )

    assert response.status_code == 503
    assert response.json()["detail"] == "Local dictation is not installed on this orchestrator."


def test_disabled_dictation_is_unavailable_even_with_an_engine(
    as_steward: fastapi.testclient.TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = _install_fake(monkeypatch)
    monkeypatch.setenv("ORCHESTRATOR_DICTATION_ENABLED", "false")
    app.settings.get_settings.cache_clear()

    response = as_steward.post(
        "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": "audio/webm"}
    )

    assert response.status_code == 503
    assert as_steward.get("/v1/dictation/status").json()["local"] is False
    assert calls == []


@pytest.mark.parametrize("content_type", ["text/plain", "video/webm", "application/json", ""])
def test_unsupported_audio_types_are_refused(
    as_steward: fastapi.testclient.TestClient,
    monkeypatch: pytest.MonkeyPatch,
    content_type: str,
) -> None:
    calls = _install_fake(monkeypatch)

    response = as_steward.post(
        "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": content_type}
    )

    assert response.status_code == 415
    assert calls == []


def test_empty_recordings_are_refused(
    as_steward: fastapi.testclient.TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = _install_fake(monkeypatch)

    response = as_steward.post(
        "/v1/dictation/transcribe", content=b"", headers={"Content-Type": "audio/ogg"}
    )

    assert response.status_code == 400
    assert calls == []


def test_oversized_recordings_are_refused(
    as_steward: fastapi.testclient.TestClient,
    monkeypatch: pytest.MonkeyPatch,
    temp_root: pathlib.Path,
) -> None:
    calls = _install_fake(monkeypatch)
    monkeypatch.setenv("ORCHESTRATOR_DICTATION_MAX_BYTES", "16")
    app.settings.get_settings.cache_clear()

    declared = as_steward.post(
        "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": "audio/wav"}
    )

    def chunks() -> collections.abc.Iterator[bytes]:
        yield AUDIO[:10]
        yield AUDIO[10:]

    # A chunked upload declares no length; the stream itself must be capped.
    streamed = as_steward.post(
        "/v1/dictation/transcribe", content=chunks(), headers={"Content-Type": "audio/wav"}
    )

    assert declared.status_code == 413
    assert streamed.status_code == 413
    assert calls == []
    assert list(temp_root.iterdir()) == []


@pytest.mark.parametrize(
    "params",
    [{"language": "EN"}, {"language": "eng"}, {"language": "e1"}, {"prompt": "x" * 401}],
)
def test_malformed_hints_are_refused(
    as_steward: fastapi.testclient.TestClient,
    monkeypatch: pytest.MonkeyPatch,
    params: dict[str, str],
) -> None:
    calls = _install_fake(monkeypatch)

    response = as_steward.post(
        "/v1/dictation/transcribe",
        params=params,
        content=AUDIO,
        headers={"Content-Type": "audio/webm"},
    )

    assert response.status_code in {400, 422}
    assert calls == []


def test_transcription_returns_text_and_keeps_nothing(
    as_steward: fastapi.testclient.TestClient,
    monkeypatch: pytest.MonkeyPatch,
    temp_root: pathlib.Path,
    caplog: pytest.LogCaptureFixture,
) -> None:
    calls = _install_fake(monkeypatch)
    caplog.set_level(logging.INFO, logger="dot_orchestrator.dictation")

    response = as_steward.post(
        "/v1/dictation/transcribe",
        params={"language": "en", "prompt": "  Big C, Little c, RF₀, Canvas, Painting "},
        content=AUDIO,
        headers={"Content-Type": "audio/webm;codecs=opus"},
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {"text": "hello world", "seconds": 2.5}

    [call] = calls
    assert call["existed"] is True
    assert call["content"] == AUDIO
    assert call["mode"] == 0o700
    assert call["language"] == "en"
    assert call["prompt"] == "Big C, Little c, RF₀, Canvas, Painting"
    path = call["path"]
    assert isinstance(path, pathlib.Path)
    assert path.suffix == ".webm"
    assert not path.exists()
    assert list(temp_root.iterdir()) == []

    assert "hello" not in caplog.text
    assert any(getattr(record, "bytes", None) == len(AUDIO) for record in caplog.records)


def test_engine_failure_still_deletes_the_audio(
    as_steward: fastapi.testclient.TestClient,
    monkeypatch: pytest.MonkeyPatch,
    temp_root: pathlib.Path,
) -> None:
    seen: list[pathlib.Path] = []

    def broken(
        path: pathlib.Path, language: str | None, prompt: str | None, max_seconds: int
    ) -> tuple[str, float | None]:
        seen.append(path)
        raise RuntimeError("Invalid data found when processing input")

    monkeypatch.setattr(dictation_service, "_transcriber", broken)

    response = as_steward.post(
        "/v1/dictation/transcribe", content=AUDIO, headers={"Content-Type": "audio/mpeg"}
    )

    assert response.status_code == 422
    assert len(seen) == 1
    assert not seen[0].exists()
    assert list(temp_root.iterdir()) == []


class _FakeWhisperModel:
    instances: list[_FakeWhisperModel] = []

    def __init__(self, model: str, *, device: str, compute_type: str) -> None:
        self.args: tuple[str, str, str] = (model, device, compute_type)
        self.calls: list[dict[str, object]] = []
        _FakeWhisperModel.instances.append(self)

    def transcribe(
        self, path: str, **kwargs: object
    ) -> tuple[collections.abc.Iterator[types.SimpleNamespace], types.SimpleNamespace]:
        self.calls.append({"path": path, **kwargs})
        duration: float = 900.0 if "long" in str(kwargs.get("initial_prompt")) else 3.0
        segments = iter([types.SimpleNamespace(text=" One "), types.SimpleNamespace(text="two.")])
        return segments, types.SimpleNamespace(duration=duration)


@pytest.fixture()
def fake_faster_whisper(monkeypatch: pytest.MonkeyPatch) -> type[_FakeWhisperModel]:
    _FakeWhisperModel.instances = []
    module = types.SimpleNamespace(WhisperModel=_FakeWhisperModel)
    monkeypatch.setattr(dictation_service, "_faster_whisper", lambda: module)
    return _FakeWhisperModel


def test_faster_whisper_adapter_loads_once_and_filters_silence(
    as_steward: fastapi.testclient.TestClient, fake_faster_whisper: type[_FakeWhisperModel]
) -> None:
    for _ in range(2):
        response = as_steward.post(
            "/v1/dictation/transcribe",
            params={"prompt": "Big C"},
            content=AUDIO,
            headers={"Content-Type": "audio/ogg"},
        )
        assert response.status_code == 200
        assert response.json() == {"text": "One two.", "seconds": 3.0}

    [model] = fake_faster_whisper.instances
    assert model.args == ("base.en", "auto", "int8")
    assert model.calls[0]["vad_filter"] is True
    assert model.calls[0]["initial_prompt"] == "Big C"
    assert model.calls[0]["language"] is None


def test_overlong_recordings_are_refused_before_decoding(
    as_steward: fastapi.testclient.TestClient, fake_faster_whisper: type[_FakeWhisperModel]
) -> None:
    response = as_steward.post(
        "/v1/dictation/transcribe",
        params={"prompt": "long"},
        content=AUDIO,
        headers={"Content-Type": "audio/ogg"},
    )

    assert response.status_code == 413
