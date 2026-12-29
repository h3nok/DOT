"""Tests for the optional non-blocking GitHub Pages static-rebuild trigger."""

from __future__ import annotations

import httpx
import pytest

import app.integrations.site_rebuild as site_rebuild
import app.settings


@pytest.fixture(autouse=True)
def clean_rebuild_state(monkeypatch: pytest.MonkeyPatch):
    site_rebuild.reset_cooldown()
    cfg = app.settings.get_settings()
    monkeypatch.setattr(cfg, "GITHUB_PAGES_REPO", "")
    monkeypatch.setattr(cfg, "GITHUB_PAGES_WORKFLOW", "deploy-gh-pages.yml")
    monkeypatch.setattr(cfg, "GITHUB_PAGES_REF", "main")
    monkeypatch.setattr(cfg, "GITHUB_PAGES_TOKEN", "")


async def test_unconfigured_or_invalid_repo_makes_no_network_request(monkeypatch):
    assert site_rebuild.is_configured() is False
    assert await site_rebuild.trigger_rebuild("academy_release") is False

    cfg = app.settings.get_settings()
    monkeypatch.setattr(cfg, "GITHUB_PAGES_REPO", "../invalid/repo")
    monkeypatch.setattr(cfg, "GITHUB_PAGES_TOKEN", "ghp_synthetic")
    assert site_rebuild.is_configured() is False
    assert await site_rebuild.trigger_rebuild("academy_release") is False


async def test_dispatches_once_within_cooldown_and_never_raises_on_error(monkeypatch):
    cfg = app.settings.get_settings()
    monkeypatch.setattr(cfg, "GITHUB_PAGES_REPO", "h3nok/DOT")
    monkeypatch.setattr(cfg, "GITHUB_PAGES_TOKEN", "ghp_synthetic")

    calls: list[tuple[str, dict]] = []
    should_fail = False

    class Client:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, **kwargs):
            calls.append((url, kwargs))
            if should_fail:
                raise httpx.ConnectTimeout("synthetic")
            return httpx.Response(204)

    monkeypatch.setattr(site_rebuild.httpx, "AsyncClient", Client)

    assert await site_rebuild.trigger_rebuild("academy_release") is True
    assert len(calls) == 1
    assert (
        calls[0][0]
        == "https://api.github.com/repos/h3nok/DOT/actions/workflows/deploy-gh-pages.yml/dispatches"
    )
    assert calls[0][1]["json"] == {"ref": "main"}

    # Cooldown suppresses rapid duplicate rebuild triggers.
    assert await site_rebuild.trigger_rebuild("site_content_publish") is False
    assert len(calls) == 1

    # After cooldown reset, a network failure returns False cleanly without raising.
    site_rebuild.reset_cooldown()
    should_fail = True
    assert await site_rebuild.trigger_rebuild("academy_withdraw") is False
    assert len(calls) == 2
