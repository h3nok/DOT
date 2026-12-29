"""Optional non-blocking GitHub Pages workflow_dispatch trigger on public releases.

Static HTML, share cards, RSS feeds, and /stored/ snapshots rebuild every 15
minutes on schedule. When configured in production, triggering a workflow
dispatch immediately after a public release or copy publish narrows that window
to ~90 seconds before an author shares a link externally — while never blocking
or failing the author's transaction if unset or unreachable.
"""

from __future__ import annotations

import logging
import re
import time

import httpx

import app.settings

logger = logging.getLogger("dot_orchestrator.site_rebuild")

_REPO_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_WORKFLOW_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+$")
_COOLDOWN_SECONDS = 60.0
_last_dispatched_at: float = 0.0


def reset_cooldown() -> None:
    global _last_dispatched_at
    _last_dispatched_at = 0.0


def is_configured() -> bool:
    cfg = app.settings.get_settings()
    return bool(
        cfg.GITHUB_PAGES_TOKEN.strip()
        and cfg.GITHUB_PAGES_REF.strip()
        and _REPO_PATTERN.fullmatch(cfg.GITHUB_PAGES_REPO.strip())
        and _WORKFLOW_PATTERN.fullmatch(cfg.GITHUB_PAGES_WORKFLOW.strip())
    )


async def trigger_rebuild(reason: str) -> bool:
    global _last_dispatched_at
    if not is_configured():
        return False
    now = time.monotonic()
    if _last_dispatched_at > 0 and (now - _last_dispatched_at) < _COOLDOWN_SECONDS:
        return False

    cfg = app.settings.get_settings()
    repo = cfg.GITHUB_PAGES_REPO.strip()
    workflow = cfg.GITHUB_PAGES_WORKFLOW.strip()
    ref = cfg.GITHUB_PAGES_REF.strip()
    url = f"https://api.github.com/repos/{repo}/actions/workflows/{workflow}/dispatches"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(
                url,
                headers={
                    "Authorization": f"Bearer {cfg.GITHUB_PAGES_TOKEN.strip()}",
                    "Accept": "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28",
                },
                json={"ref": ref},
            )
        if response.status_code == 204:
            _last_dispatched_at = time.monotonic()
            logger.info("Triggered static site rebuild (%s) for %s@%s", reason, repo, ref)
            return True
        logger.warning(
            "Static site rebuild dispatch (%s) returned HTTP %s", reason, response.status_code
        )
    except httpx.HTTPError as exc:
        logger.warning("Static site rebuild dispatch (%s) failed: %s", reason, type(exc).__name__)
    return False
