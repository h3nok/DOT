"""First-party cinema works, immutable releases, and surface placement slots (ADR-0070)."""

from __future__ import annotations

import datetime

import sqlalchemy
import sqlalchemy.orm

import app.db.models

SLUG_PATTERN = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
MAX_SLUG_LENGTH = 96

VALID_SURFACES = ("dot", "amm", "both")
VALID_KINDS = ("Trailer", "Visual essay", "Short story")
VALID_LIFECYCLES = ("draft", "released", "withdrawn")
VALID_PLACEMENT_SLOTS = ("dot_home", "amm_home", "book_one", "academy_lead")


class CinemaWork(app.db.models.Base, app.db.models.TimestampMixin):
    """One first-party film work (trailer, visual essay, or short story)."""

    __tablename__ = "cinema_works"
    __table_args__ = (
        sqlalchemy.CheckConstraint(
            "surface IN ('dot', 'amm', 'both')",
            name="ck_cinema_works_surface",
        ),
        sqlalchemy.CheckConstraint(
            "kind IN ('Trailer', 'Visual essay', 'Short story')",
            name="ck_cinema_works_kind",
        ),
        sqlalchemy.CheckConstraint(
            "lifecycle_state IN ('draft', 'released', 'withdrawn')",
            name="ck_cinema_works_lifecycle",
        ),
    )

    id: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(64),
        primary_key=True,
        default=lambda: app.db.models.make_id("cin"),
    )
    slug: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(MAX_SLUG_LENGTH), nullable=False, unique=True, index=True
    )
    surface: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(16), nullable=False, default="dot"
    )
    kind: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(32), nullable=False, default="Visual essay"
    )
    eyebrow: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(240), nullable=False, default=""
    )
    title: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(240), nullable=False
    )
    short_title: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(160), nullable=False
    )
    lead: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Text, nullable=False, default=""
    )
    description: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Text, nullable=False, default=""
    )
    content_note: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(sqlalchemy.Text)
    companion_label: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(240)
    )
    companion_to: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(240)
    )
    ai_disclosure: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Text, nullable=False, default=""
    )
    youtube_url: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(512)
    )
    chapters_json: sqlalchemy.orm.Mapped[list[dict[str, object]]] = sqlalchemy.orm.mapped_column(
        sqlalchemy.JSON, nullable=False, default=list
    )
    sources_json: sqlalchemy.orm.Mapped[list[dict[str, object]]] = sqlalchemy.orm.mapped_column(
        sqlalchemy.JSON, nullable=False, default=list
    )
    next_actions_json: sqlalchemy.orm.Mapped[list[dict[str, object]]] = (
        sqlalchemy.orm.mapped_column(sqlalchemy.JSON, nullable=False, default=list)
    )
    lifecycle_state: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(24), nullable=False, default="draft", index=True
    )
    live_release_number: sqlalchemy.orm.Mapped[int | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Integer
    )
    updated_by: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(64)
    )


class CinemaRelease(app.db.models.Base, app.db.models.TimestampMixin):
    """Immutable versioned media bundle (`films/<slug>/v<release_number>/`)."""

    __tablename__ = "cinema_releases"
    __table_args__ = (
        sqlalchemy.UniqueConstraint(
            "work_id", "release_number", name="uq_cinema_releases_work_number"
        ),
    )

    id: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(64),
        primary_key=True,
        default=lambda: app.db.models.make_id("crl"),
    )
    work_id: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.ForeignKey("cinema_works.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    release_number: sqlalchemy.orm.Mapped[int] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Integer, nullable=False
    )
    duration_seconds: sqlalchemy.orm.Mapped[float] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Float, nullable=False, default=0.0
    )
    width: sqlalchemy.orm.Mapped[int] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Integer, nullable=False, default=1920
    )
    height: sqlalchemy.orm.Mapped[int] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Integer, nullable=False, default=1080
    )
    object_prefix: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(256), nullable=False
    )
    has_hls: sqlalchemy.orm.Mapped[bool] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Boolean, nullable=False, default=False
    )
    has_captions: sqlalchemy.orm.Mapped[bool] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Boolean, nullable=False, default=False
    )
    has_chapters_vtt: sqlalchemy.orm.Mapped[bool] = sqlalchemy.orm.mapped_column(
        sqlalchemy.Boolean, nullable=False, default=False
    )
    poster_filename: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(64), nullable=False, default="poster.webp"
    )
    manifest_json: sqlalchemy.orm.Mapped[dict[str, object]] = sqlalchemy.orm.mapped_column(
        sqlalchemy.JSON, nullable=False, default=dict
    )
    published_at: sqlalchemy.orm.Mapped[datetime.datetime | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.DateTime(timezone=True)
    )
    withdrawn_at: sqlalchemy.orm.Mapped[datetime.datetime | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.DateTime(timezone=True)
    )
    created_by: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(64)
    )


class CinemaPlacement(app.db.models.Base):
    """Explicit steward-controlled surface slot (`dot_home`, `amm_home`, `book_one`, etc.)."""

    __tablename__ = "cinema_placements"
    __table_args__ = (
        sqlalchemy.CheckConstraint(
            "slot IN ('dot_home', 'amm_home', 'book_one', 'academy_lead')",
            name="ck_cinema_placements_slot",
        ),
    )

    slot: sqlalchemy.orm.Mapped[str] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(32), primary_key=True
    )
    work_id: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.ForeignKey("cinema_works.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    updated_by: sqlalchemy.orm.Mapped[str | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.String(64)
    )
    updated_at: sqlalchemy.orm.Mapped[datetime.datetime | None] = sqlalchemy.orm.mapped_column(
        sqlalchemy.DateTime(timezone=True),
        server_default=sqlalchemy.func.now(),
    )
