"""OTP sign-in and session management — orchestrator-native auth domain."""

from __future__ import annotations

import datetime
import hashlib
import logging
import os
import secrets
import time

import bcrypt
import httpx
import jwt
import sqlalchemy
import sqlalchemy.ext.asyncio

import app.db.models
import app.settings

logger: logging.Logger = logging.getLogger("dot_orchestrator.auth")

_CODE_TTL_SECONDS = 10 * 60  # 10 minutes
_RESEND_COOLDOWN_SECONDS = 45
_MAX_ATTEMPTS = 5
_SESSION_TTL_SECONDS = 7 * 24 * 3600  # 7 days
_INVITE_TTL_SECONDS = 14 * 24 * 3600  # 14 days
_ALGORITHM = "HS256"


# ── Helpers ───────────────────────────────────────────────────────────────────


def _hash_email(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode()).hexdigest()


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now_utc() -> datetime.datetime:
    return datetime.datetime.now(datetime.UTC)


def as_utc(value: datetime.datetime) -> datetime.datetime:
    """SQLite returns naive datetimes; every stored time is UTC."""
    return value if value.tzinfo else value.replace(tzinfo=datetime.UTC)


def owner_emails() -> set[str]:
    """Addresses treated as the steward on sign-in (``DOT_OWNER_EMAILS``)."""
    return {
        e.strip().lower()
        for e in os.environ.get("DOT_OWNER_EMAILS", "henok@sullix.com,nkenok@gmail.com").split(",")
        if e.strip()
    }


def _is_owner_email(email: str) -> bool:
    return email.strip().lower() in owner_emails()


async def verified_owner_address(
    session: sqlalchemy.ext.asyncio.AsyncSession, member_id: str
) -> str | None:
    """Resolve the signed-in owner's configured address without storing it on the account."""
    member = await session.get(app.db.models.Member, member_id)
    if not member or member.role != "owner" or member.status != "active":
        return None
    return next(
        (
            email
            for email in owner_emails()
            if secrets.compare_digest(member.email_hash, _hash_email(email))
        ),
        None,
    )


def _admission_error() -> str:
    return (
        "Sign-in is not available for this account."
        if app.settings.get_settings().OPEN_MEMBERSHIP_ENABLED
        else "Membership is by invitation."
    )


async def _can_sign_in(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    email: str,
    invite_token: str | None = None,
) -> bool:
    """Verify admission policy without ever overriding an account suspension."""
    if _is_owner_email(email):
        return True
    email_hash = _hash_email(email)
    existing: app.db.models.Member | None = await session.scalar(
        sqlalchemy.select(app.db.models.Member).where(app.db.models.Member.email_hash == email_hash)
    )
    if existing is not None and existing.status == "suspended":
        return False
    if app.settings.get_settings().OPEN_MEMBERSHIP_ENABLED:
        return True
    if os.environ.get("ORCHESTRATOR_ENVIRONMENT", "development") not in {"production", "staging"}:
        return True
    if existing is not None:
        return True
    if invite_token:
        invite_check = await check_invite(session, invite_token)
        if invite_check.get("valid"):
            return True
    return False


def _mint_session_jwt(member: app.db.models.Member, email: str) -> str:
    settings: app.settings.Settings = app.settings.get_settings()
    now = int(time.time())
    payload = {
        "sub": member.id,
        "owner_id": member.id,
        "role": member.role,
        "scopes": ["member"] if member.role == "member" else ["member", "owner:write"],
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "iat": now,
        "exp": now + _SESSION_TTL_SECONDS,
        # is_owner is informational; authorization uses role/scopes.
        "is_owner": _is_owner_email(email),
        "session_version": member.session_version or 0,
    }
    return jwt.encode(payload, settings.SERVICE_AUTH_SECRET, algorithm=_ALGORITHM)


def email_delivery_available() -> bool:
    """Production needs a real provider key; development logs codes to the console."""
    api_key: str = os.environ.get("RESEND_API_KEY", "").strip()
    if api_key and api_key != "disabled":
        return True
    return os.environ.get("ORCHESTRATOR_ENVIRONMENT", "development") not in {
        "production",
        "staging",
    }


async def send_code_email(email: str, code: str, *, purpose: str = "signin") -> bool:
    """Send via Resend; fall back to console log in dev.

    Shared with the join queue (ADR-0019) and the reader list (ADR-0025), which
    need the same delivery but must each say what they are: someone confirming a
    mailing list is not signing in, and is not asking to be let in either.
    """
    copy: dict[str, tuple[str, str]] = {
        "join": (
            f"Confirm your DOT request: {code}",
            "Confirm the address for your request to join DOT",
        ),
        "reader": (
            f"Confirm your reader list subscription: {code}",
            "Confirm your address for new writing from Henok Ghebrechristos",
        ),
        "reader_all_amm": (
            f"Confirm your writing and AMM subscriptions: {code}",
            "Confirm your address for new writing from Henok Ghebrechristos and "
            "The American Millennial Manifesto",
        ),
        "reader_amm": (
            f"Confirm your AMM subscription: {code}",
            "Confirm your address for The American Millennial Manifesto",
        ),
        "reader_amm_all": (
            f"Confirm your AMM and writing subscriptions: {code}",
            "Confirm your address for The American Millennial Manifesto and Henok’s other writing",
        ),
    }
    subject, lead = copy.get(purpose, (f"Your DOT code: {code}", "Your sign-in code for DOT"))
    api_key: str = os.environ.get("RESEND_API_KEY", "").strip()
    delivery_configured = bool(api_key and api_key != "disabled")
    environment = os.environ.get("ORCHESTRATOR_ENVIRONMENT", "development")
    if not delivery_configured and environment in {"production", "staging"}:
        logger.warning("[OTP] Email delivery is unavailable for %s", purpose)
        return False
    if not delivery_configured:
        logger.info("[OTP] DEV CODE (%s) for %s: %s", purpose, email, code)
        return True
    from_addr: str = os.environ.get("EMAIL_FROM", "DOT <onboarding@resend.dev>")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r: httpx.Response = await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "from": from_addr,
                    "to": [email],
                    "subject": subject,
                    "html": (
                        f'<div style="font-family:ui-sans-serif,system-ui,sans-serif;'
                        f'max-width:420px;margin:0 auto;padding:24px">'
                        f'<p style="font-size:14px;color:#555">{lead}</p>'
                        f'<p style="font-size:34px;font-weight:700;letter-spacing:8px;'
                        f'margin:12px 0;color:#111">{code}</p>'
                        f'<p style="font-size:12px;color:#999">Expires in 10 minutes. '
                        f"If you did not request this, you can ignore it.</p></div>"
                    ),
                },
            )
        return r.status_code in (200, 201)
    except httpx.HTTPError as exc:
        logger.error("[OTP] Resend send failed: %s", exc)
        return False


# ── OTP request ───────────────────────────────────────────────────────────────


async def request_otp(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    email: str,
    invite_token: str | None = None,
) -> dict:
    email_hash: str = _hash_email(email)
    now: datetime.datetime = _now_utc()

    if not email_delivery_available():
        logger.warning("[OTP] Email delivery is unavailable for signin")
        return {
            "ok": False,
            "error": "Email sign-in is not available yet: the site cannot send codes.",
            "status": 503,
        }

    if not await _can_sign_in(session, email, invite_token):
        return {
            "ok": False,
            "error": _admission_error(),
            "status": 403,
        }

    # Enforce cooldown: reject if an unused code was issued within the window.
    recent: app.db.models.OtpCode | None = await session.scalar(
        sqlalchemy.select(app.db.models.OtpCode)
        .where(
            app.db.models.OtpCode.email_hash == email_hash,
            app.db.models.OtpCode.used_at.is_(None),
            app.db.models.OtpCode.purpose == "signin",
        )
        .order_by(app.db.models.OtpCode.created_at.desc())
        .limit(1)
        .with_for_update()
    )
    if recent:
        elapsed: float = (now - recent.created_at.replace(tzinfo=datetime.UTC)).total_seconds()
        if elapsed < _RESEND_COOLDOWN_SECONDS:
            wait = int(_RESEND_COOLDOWN_SECONDS - elapsed)
            return {
                "ok": False,
                "error": f"Please wait {wait}s before requesting another code.",
                "status": 429,
            }

    # Invalidate prior active codes.
    await session.execute(
        sqlalchemy.update(app.db.models.OtpCode)
        .where(
            app.db.models.OtpCode.email_hash == email_hash,
            app.db.models.OtpCode.used_at.is_(None),
            app.db.models.OtpCode.purpose == "signin",
        )
        .values(used_at=now)
    )

    code: str = f"{secrets.randbelow(1_000_000):06d}"
    code_hash = bcrypt.hashpw(code.encode(), bcrypt.gensalt()).decode()

    session.add(
        app.db.models.OtpCode(
            email_hash=email_hash,
            code_hash=code_hash,
            purpose="signin",
            expires_at=now + datetime.timedelta(seconds=_CODE_TTL_SECONDS),
        )
    )
    await session.commit()

    sent: bool = await send_code_email(email, code)
    if not sent:
        return {"ok": False, "error": "Could not send code. Try again.", "status": 502}

    result: dict = {"ok": True, "expires_in": _CODE_TTL_SECONDS}
    if not os.environ.get("RESEND_API_KEY"):
        result["dev_code"] = code
    return result


# ── OTP verify ────────────────────────────────────────────────────────────────


async def verify_otp(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    email: str,
    code: str,
    display_name: str | None,
    invite_token: str | None = None,
) -> dict:
    email_hash: str = _hash_email(email)
    now: datetime.datetime = _now_utc()

    if not await _can_sign_in(session, email, invite_token):
        return {
            "ok": False,
            "error": _admission_error(),
            "status": 403,
        }

    record: app.db.models.OtpCode | None = await session.scalar(
        sqlalchemy.select(app.db.models.OtpCode)
        .where(
            app.db.models.OtpCode.email_hash == email_hash,
            app.db.models.OtpCode.used_at.is_(None),
            app.db.models.OtpCode.expires_at > now,
            app.db.models.OtpCode.purpose == "signin",
        )
        .order_by(app.db.models.OtpCode.created_at.desc())
        .limit(1)
        .with_for_update()
    )
    if not record:
        return {"ok": False, "error": "Code expired. Request a new one.", "status": 400}

    if record.attempts >= _MAX_ATTEMPTS:
        record.used_at = now
        await session.commit()
        return {"ok": False, "error": "Too many attempts. Request a new code.", "status": 429}

    if not bcrypt.checkpw(code.encode(), record.code_hash.encode()):
        record.attempts += 1
        await session.commit()
        remaining: int = max(_MAX_ATTEMPTS - record.attempts, 0)
        return {"ok": False, "error": f"Incorrect code. {remaining} attempts left.", "status": 400}

    # Correct — consume the code.
    record.used_at = now

    # Upsert member.
    member: app.db.models.Member | None = await session.scalar(
        sqlalchemy.select(app.db.models.Member).where(app.db.models.Member.email_hash == email_hash)
    )
    if member:
        member.last_signed_in_at = now
        if member.status == "closed":
            member.status = "active"
        if display_name and not member.display_name:
            member.display_name = display_name
    else:
        role: str = "owner" if _is_owner_email(email) else "member"
        member = app.db.models.Member(
            email_hash=email_hash,
            display_name=display_name,
            role=role,
            last_signed_in_at=now,
        )
        session.add(member)

    await session.commit()
    await session.refresh(member)

    if invite_token:
        await accept_invite(session, invite_token, member.id)

    token: str = _mint_session_jwt(member, email)
    return {
        "ok": True,
        "token": token,
        "user": {
            "id": member.id,
            "display_name": member.display_name,
            "role": member.role,
            "is_owner": _is_owner_email(email),
        },
    }


async def close_membership(session: sqlalchemy.ext.asyncio.AsyncSession, member_id: str) -> bool:
    """End membership immediately; newsletter consent and owned work are separate."""
    member = await session.get(app.db.models.Member, member_id)
    if member is None or member.role != "member":
        return False
    # Match verification's lock order: code first, then member. Holding a
    # member lock while waiting for its code could deadlock a concurrent login.
    await session.execute(
        sqlalchemy.update(app.db.models.OtpCode)
        .where(
            app.db.models.OtpCode.email_hash == member.email_hash,
            app.db.models.OtpCode.purpose == "signin",
            app.db.models.OtpCode.used_at.is_(None),
        )
        .values(used_at=_now_utc())
    )
    await session.refresh(member, with_for_update=True)
    member.status = "closed"
    member.session_version += 1
    member.display_name = None
    await session.commit()
    return True


# ── Invite issuance ───────────────────────────────────────────────────────────


async def issue_invite(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    issued_by_id: str,
) -> dict:
    raw_token: str = secrets.token_urlsafe(32)
    token_hash: str = _hash_token(raw_token)
    expires_at: datetime.datetime = _now_utc() + datetime.timedelta(seconds=_INVITE_TTL_SECONDS)

    invite = app.db.models.InviteCode(
        token_hash=token_hash,
        issued_by=issued_by_id,
        expires_at=expires_at,
    )
    session.add(invite)
    await session.flush()
    invite_id: str = invite.id
    await session.commit()
    return {"id": invite_id, "token": raw_token, "expires_at": expires_at.isoformat()}


def invite_url(raw_token: str) -> str:
    """The link an invited person opens. The token stays in the fragment, so it is
    never sent to the static host or written to its logs."""
    site: str = app.settings.get_settings().FRONTEND_URL.rstrip("/")
    return f"{site}/invite#{raw_token}"


def _invite_status(invite: app.db.models.InviteCode) -> str:
    if invite.accepted_at:
        return "accepted"
    if invite.revoked_at:
        return "revoked"
    return "open" if as_utc(invite.expires_at) > _now_utc() else "expired"


async def list_invites(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    issued_by_id: str,
) -> list[dict]:
    """The invitations this member issued. The tokens themselves were never kept."""

    rows = await session.execute(
        sqlalchemy.select(app.db.models.InviteCode, app.db.models.Member.display_name)
        .outerjoin(
            app.db.models.Member, app.db.models.Member.id == app.db.models.InviteCode.accepted_by
        )
        .where(app.db.models.InviteCode.issued_by == issued_by_id)
        .order_by(app.db.models.InviteCode.created_at.desc())
    )
    return [
        {
            "id": invite.id,
            "status": _invite_status(invite),
            "accepted_by": accepted_by,
            "created_at": invite.created_at,
            "expires_at": invite.expires_at,
        }
        for invite, accepted_by in rows.all()
    ]


async def revoke_invite(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    invite_id: str,
    issued_by_id: str,
) -> bool:
    """Close an open invitation. Only its issuer may, and only before it is used."""

    invite: app.db.models.InviteCode | None = await session.scalar(
        sqlalchemy.select(app.db.models.InviteCode).where(
            app.db.models.InviteCode.id == invite_id,
            app.db.models.InviteCode.issued_by == issued_by_id,
            app.db.models.InviteCode.accepted_at.is_(None),
        )
    )
    if invite is None:
        return False
    invite.revoked_at = invite.revoked_at or _now_utc()
    await session.commit()
    return True


# ── The steward's view of members ─────────────────────────────────────────────


async def list_members(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    *,
    email: str | None = None,
) -> list[dict]:
    """Who holds an account, or the one holding this address.

    Addresses are stored only as a blind index, so a member can be found by someone
    who already knows theirs and can never be listed by it. Sign-in times are left
    out: when someone was last here is not the steward's to watch (L9).
    """

    query = sqlalchemy.select(app.db.models.Member).order_by(app.db.models.Member.created_at.asc())
    if email is not None:
        query = query.where(app.db.models.Member.email_hash == _hash_email(email))
    members = (await session.scalars(query)).all()

    inviter_ids = {member.invited_by for member in members if member.invited_by}
    inviters = await session.execute(
        sqlalchemy.select(app.db.models.Member.id, app.db.models.Member.display_name).where(
            app.db.models.Member.id.in_(inviter_ids)
        )
    )
    inviter_names: dict[str, str | None] = {row.id: row.display_name for row in inviters.all()}
    return [
        {
            "id": member.id,
            "display_name": member.display_name,
            "role": member.role,
            "status": member.status,
            "invited_by": inviter_names.get(member.invited_by or ""),
            "joined_at": member.created_at,
        }
        for member in members
    ]


async def set_member_status(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    member_id: str,
    status: str,
) -> dict:
    """Suspend or restore. Reversible, and it keeps everything the member owns."""

    member: app.db.models.Member | None = await session.get(app.db.models.Member, member_id)
    if member is None:
        return {"ok": False, "error": "That member no longer exists.", "status": 404}
    if member.role != "member":
        return {"ok": False, "error": "The site owner cannot be suspended.", "status": 409}
    member.status = status
    await session.commit()
    return {"ok": True, "status": status}


async def accept_invite(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    raw_token: str,
    member_id: str,
) -> bool:
    token_hash: str = _hash_token(raw_token)
    now: datetime.datetime = _now_utc()
    invite: app.db.models.InviteCode | None = await session.scalar(
        sqlalchemy.select(app.db.models.InviteCode).where(
            app.db.models.InviteCode.token_hash == token_hash,
            app.db.models.InviteCode.accepted_at.is_(None),
            app.db.models.InviteCode.revoked_at.is_(None),
            app.db.models.InviteCode.expires_at > now,
        )
    )
    if not invite:
        return False
    invite.accepted_by = member_id
    invite.accepted_at = now
    member: app.db.models.Member | None = await session.get(app.db.models.Member, member_id)
    if member is not None and member.invited_by is None and member.id != invite.issued_by:
        member.invited_by = invite.issued_by
    await session.commit()
    return True


async def check_invite(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    raw_token: str,
) -> dict:
    """Report whether a token is still open, without revealing who it was for."""

    token_hash: str = _hash_token(raw_token)
    now: datetime.datetime = _now_utc()
    invite: app.db.models.InviteCode | None = await session.scalar(
        sqlalchemy.select(app.db.models.InviteCode).where(
            app.db.models.InviteCode.token_hash == token_hash,
            app.db.models.InviteCode.accepted_at.is_(None),
            app.db.models.InviteCode.revoked_at.is_(None),
            app.db.models.InviteCode.expires_at > now,
        )
    )
    if not invite:
        return {"valid": False}
    issuer: app.db.models.Member | None = (
        await session.get(app.db.models.Member, invite.issued_by) if invite.issued_by else None
    )
    return {
        "valid": True,
        "invited_by": issuer.display_name if issuer else None,
        "expires_at": invite.expires_at.isoformat(),
    }


async def list_circle(
    session: sqlalchemy.ext.asyncio.AsyncSession,
    owner_id: str,
) -> dict:
    """Members who joined through this member's invites."""

    rows: sqlalchemy.Result[
        tuple[app.db.models.InviteCode, app.db.models.Member]
    ] = await session.execute(
        sqlalchemy.select(app.db.models.InviteCode, app.db.models.Member)
        .join(app.db.models.Member, app.db.models.Member.id == app.db.models.InviteCode.accepted_by)
        .where(
            app.db.models.InviteCode.issued_by == owner_id,
            app.db.models.InviteCode.accepted_at.is_not(None),
        )
        .order_by(app.db.models.InviteCode.accepted_at.asc())
    )
    members: list[dict] = [
        {
            "display_name": member.display_name,
            "joined_at": invite.accepted_at.isoformat() if invite.accepted_at else None,
        }
        for invite, member in rows.all()
    ]
    return {"owner_id": owner_id, "count": len(members), "members": members}
