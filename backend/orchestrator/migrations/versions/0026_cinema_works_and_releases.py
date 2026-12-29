"""First-party cinema works, immutable releases, and surface placement slots (ADR-0070).

Revision ID: 0026_cinema_works_and_releases
Revises: 0025_distribution_platforms
"""

from __future__ import annotations

import alembic.op as op
import sqlalchemy as sa

revision = "0026_cinema_works_and_releases"
down_revision = "0025_distribution_platforms"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "cinema_works",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("slug", sa.String(length=96), nullable=False),
        sa.Column("surface", sa.String(length=16), nullable=False, server_default="dot"),
        sa.Column("kind", sa.String(length=32), nullable=False, server_default="Visual essay"),
        sa.Column("eyebrow", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("short_title", sa.String(length=160), nullable=False),
        sa.Column("lead", sa.Text(), nullable=False, server_default=""),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("content_note", sa.Text(), nullable=True),
        sa.Column("companion_label", sa.String(length=240), nullable=True),
        sa.Column("companion_to", sa.String(length=240), nullable=True),
        sa.Column("ai_disclosure", sa.Text(), nullable=False, server_default=""),
        sa.Column("youtube_url", sa.String(length=512), nullable=True),
        sa.Column("chapters_json", sa.JSON(), nullable=False),
        sa.Column("sources_json", sa.JSON(), nullable=False),
        sa.Column("next_actions_json", sa.JSON(), nullable=False),
        sa.Column("lifecycle_state", sa.String(length=24), nullable=False, server_default="draft"),
        sa.Column("live_release_number", sa.Integer(), nullable=True),
        sa.Column("updated_by", sa.String(length=64), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("surface IN ('dot', 'amm', 'both')", name="ck_cinema_works_surface"),
        sa.CheckConstraint(
            "kind IN ('Trailer', 'Visual essay', 'Short story')",
            name="ck_cinema_works_kind",
        ),
        sa.CheckConstraint(
            "lifecycle_state IN ('draft', 'released', 'withdrawn')",
            name="ck_cinema_works_lifecycle",
        ),
    )
    op.create_index("ix_cinema_works_slug", "cinema_works", ["slug"], unique=True)
    op.create_index(
        "ix_cinema_works_lifecycle_state", "cinema_works", ["lifecycle_state"], unique=False
    )

    op.create_table(
        "cinema_releases",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column(
            "work_id",
            sa.String(length=64),
            sa.ForeignKey("cinema_works.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("release_number", sa.Integer(), nullable=False),
        sa.Column("duration_seconds", sa.Float(), nullable=False, server_default="0"),
        sa.Column("width", sa.Integer(), nullable=False, server_default="1920"),
        sa.Column("height", sa.Integer(), nullable=False, server_default="1080"),
        sa.Column("object_prefix", sa.String(length=256), nullable=False),
        sa.Column("has_hls", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("has_captions", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("has_chapters_vtt", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "poster_filename",
            sa.String(length=64),
            nullable=False,
            server_default="poster.webp",
        ),
        sa.Column("manifest_json", sa.JSON(), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", sa.String(length=64), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("work_id", "release_number", name="uq_cinema_releases_work_number"),
    )
    op.create_index("ix_cinema_releases_work_id", "cinema_releases", ["work_id"], unique=False)

    op.create_table(
        "cinema_placements",
        sa.Column("slot", sa.String(length=32), primary_key=True),
        sa.Column(
            "work_id",
            sa.String(length=64),
            sa.ForeignKey("cinema_works.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("updated_by", sa.String(length=64), nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=True,
        ),
        sa.CheckConstraint(
            "slot IN ('dot_home', 'amm_home', 'book_one', 'academy_lead')",
            name="ck_cinema_placements_slot",
        ),
    )
    op.create_index("ix_cinema_placements_work_id", "cinema_placements", ["work_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_cinema_placements_work_id", table_name="cinema_placements")
    op.drop_table("cinema_placements")
    op.drop_index("ix_cinema_releases_work_id", table_name="cinema_releases")
    op.drop_table("cinema_releases")
    op.drop_index("ix_cinema_works_lifecycle_state", table_name="cinema_works")
    op.drop_index("ix_cinema_works_slug", table_name="cinema_works")
    op.drop_table("cinema_works")
