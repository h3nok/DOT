"""Give released writing a readable address (ADR-0066).

Pieces already released take the words of their current title, so a link that carried an id
gains a readable twin without the author doing anything. The id keeps working.
"""

from __future__ import annotations

import datetime
import re
import unicodedata
import uuid

import alembic.op as op
import sqlalchemy as sa

revision = "0024_public_addresses"
down_revision = "0023_open_free_membership"
branch_labels = None
depends_on = None


def _slug(text: str) -> str:
    plain = unicodedata.normalize("NFKD", re.sub(r"['’‘]", "", text))
    out = ""
    for word in re.findall(r"[a-z0-9]+", plain.encode("ascii", "ignore").decode().lower()):
        longer = f"{out}-{word}" if out else word[:80]
        if len(longer) > 80:
            break
        out = longer
    return out


def first_addresses(released: list[tuple[str, str, str]]) -> list[tuple[str, str, str]]:
    """(space, work, title) in release order → (space, work, address); no two in a space agree."""
    taken: set[tuple[str, str]] = set()
    out = []
    for space_slug, work_id, title in released:
        base = _slug(title)
        if len(base) < 3:
            continue
        address, number = base, 2
        while (space_slug, address) in taken:
            address, number = f"{base[:76].rstrip('-')}-{number}", number + 1
        taken.add((space_slug, address))
        out.append((space_slug, work_id, address))
    return out


def upgrade() -> None:
    table = op.create_table(
        "academy_public_addresses",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("space_slug", sa.String(128), nullable=False),
        sa.Column("address", sa.String(80), nullable=False),
        sa.Column("work_id", sa.String(64), nullable=False, index=True),
        sa.Column("chosen_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("space_slug", "address"),
    )
    rows = (
        op.get_bind()
        .execute(
            sa.text(
                "select space_slug, work_id, title, release_number, manifest "
                "from academy_release_projections where kind = 'essay' "
                "order by released_at, release_number"
            ).columns(manifest=sa.JSON())
        )
        .all()
    )
    current: dict[str, tuple[str, str, str]] = {}
    for space_slug, work_id, title, _number, manifest in rows:
        if (manifest or {}).get("release", {}).get("visibility", "public") == "public":
            current[work_id] = (space_slug, work_id, title)
    now = datetime.datetime.now(datetime.UTC)
    found = [
        {
            "id": f"aaddr_{uuid.uuid4().hex}",
            "space_slug": space_slug,
            "work_id": work_id,
            "address": address,
            "chosen_at": now,
        }
        for space_slug, work_id, address in first_addresses(list(current.values()))
    ]
    if found:
        op.bulk_insert(table, found)


def downgrade() -> None:
    op.drop_table("academy_public_addresses")
