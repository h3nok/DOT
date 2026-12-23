"""Readable public addresses for writing (ADR-0066).

A piece is known inside the kernel by its id. Readers share an address made of words, chosen
once at first release and changeable by the author. An address is never recycled: the ones a
piece used before keep opening it.
"""

from __future__ import annotations

import collections.abc
import datetime
import re
import unicodedata

import fastapi
import sqlalchemy as sa
import sqlalchemy.exc
from sqlalchemy.ext.asyncio import AsyncSession

import app.domains.academy.models as models
import app.domains.academy.policy as policy
import app.domains.academy.schemas as schemas
import app.domains.academy.service as service

LONGEST = 80
_Address = models.AcademyPublicAddress


def slug(text: str) -> str:
    """A title's words as an address, cut at a whole word; empty when it has no Latin letters."""
    plain = unicodedata.normalize("NFKD", re.sub(r"['’‘]", "", text))
    words = re.findall(r"[a-z0-9]+", plain.encode("ascii", "ignore").decode().lower())
    out = ""
    for word in words:
        longer = f"{out}-{word}" if out else word[:LONGEST]
        if len(longer) > LONGEST:
            break
        out = longer
    return out


def _newest_first() -> tuple:
    return (_Address.chosen_at.desc(), _Address.id.desc())


async def of_work(session: AsyncSession, work_id: str) -> list[str]:
    """Every address of a piece: the one in use first."""
    return list(
        await session.scalars(
            sa.select(_Address.address)
            .where(_Address.work_id == work_id)
            .order_by(*_newest_first())
        )
    )


async def of_works(
    session: AsyncSession, work_ids: collections.abc.Collection[str]
) -> dict[str, list[str]]:
    found: dict[str, list[str]] = {}
    if not work_ids:
        return found
    rows = await session.execute(
        sa.select(_Address.work_id, _Address.address)
        .where(_Address.work_id.in_(work_ids))
        .order_by(*_newest_first())
    )
    for work_id, address in rows:
        found.setdefault(work_id, []).append(address)
    return found


async def resolve(session: AsyncSession, reference: str, *, space_slug: str) -> str:
    """The work a public reference names. An id, or a word no piece uses, is returned unchanged."""
    if reference.startswith("awork_"):
        return reference
    work_id = await session.scalar(
        sa.select(_Address.work_id).where(
            _Address.space_slug == space_slug, _Address.address == reference
        )
    )
    return work_id or reference


async def public_reference(session: AsyncSession, work_id: str) -> str:
    """What a link to this piece should carry: its address, or its id while it has none."""
    return next(iter(await of_work(session, work_id)), work_id)


def _choose(session: AsyncSession, *, space_slug: str, work_id: str, address: str) -> None:
    session.add(
        _Address(
            space_slug=space_slug,
            work_id=work_id,
            address=address,
            chosen_at=datetime.datetime.now(datetime.UTC),
        )
    )


async def give_first_address(
    session: AsyncSession, *, space_slug: str, work_id: str, title: str
) -> None:
    """At first release a piece takes its title's words, unless the author already chose.

    Runs in the release's own transaction. A title that yields no words, or a rare race for the
    same words, leaves the piece at its id: a release never fails over its address.
    """
    base = slug(title)
    if len(base) < 3 or await of_work(session, work_id):
        return
    taken = set(
        await session.scalars(
            sa.select(_Address.address).where(
                _Address.space_slug == space_slug, _Address.address.startswith(base[:70])
            )
        )
    )
    candidates = (base, *(f"{base[:76].rstrip('-')}-{number}" for number in range(2, 100)))
    address = next((candidate for candidate in candidates if candidate not in taken), None)
    if address is None:
        return
    try:
        async with session.begin_nested():
            _choose(session, space_slug=space_slug, work_id=work_id, address=address)
    except sqlalchemy.exc.IntegrityError:
        return


async def read(session: AsyncSession, *, work_id: str, actor_id: str) -> schemas.AddressRead:
    await service.get_work(session, work_id=work_id, actor_id=actor_id)
    current, *former = await of_work(session, work_id) or [None]
    return schemas.AddressRead(address=current, former=former)


async def choose(
    session: AsyncSession, *, work_id: str, actor_id: str, address: str
) -> schemas.AddressRead:
    work = await service.get_work(session, work_id=work_id, actor_id=actor_id)
    authority = await policy.require_authority(
        session,
        space_id=work.academy_space_id,
        actor_id=actor_id,
        action="update_work",
        program_id=work.program_id,
    )
    if work.kind != "essay":
        raise fastapi.HTTPException(409, "Only a piece of writing has a public address to choose.")
    space = await session.get(models.AcademySpace, work.academy_space_id)
    held = await session.scalar(
        sa.select(_Address).where(_Address.space_slug == space.slug, _Address.address == address)
    )
    taken = fastapi.HTTPException(409, "Another piece uses or once used this address.")
    if held is not None and held.work_id != work.id:
        raise taken
    if held is None:
        _choose(session, space_slug=space.slug, work_id=work.id, address=address)
    else:
        held.chosen_at = datetime.datetime.now(datetime.UTC)
    await service._record(  # noqa: SLF001
        session,
        space_id=work.academy_space_id,
        aggregate_type="work",
        aggregate_id=work.id,
        event_type="academy.work.addressed",
        actor_id=actor_id,
        policy_revision_id=authority.policy_revision_id,
        payload={"address": address},
    )
    try:
        await session.commit()
    except sqlalchemy.exc.IntegrityError:
        await session.rollback()
        raise taken from None
    current, *former = await of_work(session, work.id)
    return schemas.AddressRead(address=current, former=former)
