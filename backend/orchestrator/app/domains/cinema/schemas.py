"""Pydantic schemas for first-party cinema Studio and public catalog endpoints."""

from __future__ import annotations

import typing

import pydantic

import app.domains.cinema.models as models

CinemaSurfaceLiteral = typing.Literal["dot", "amm", "both"]
CinemaKindLiteral = typing.Literal["Trailer", "Visual essay", "Short story"]
CinemaLifecycleLiteral = typing.Literal["draft", "released", "withdrawn"]
CinemaPlacementSlotLiteral = typing.Literal["dot_home", "amm_home", "book_one", "academy_lead"]


class CinemaChapterItem(pydantic.BaseModel):
    id: str = pydantic.Field(min_length=1, max_length=64)
    number: str = pydantic.Field(min_length=1, max_length=16)
    title: str = pydantic.Field(min_length=1, max_length=200)
    subtitle: str | None = pydantic.Field(default=None, max_length=200)
    start: float = pydantic.Field(ge=0)
    end: float = pydantic.Field(ge=0)


class CinemaSourceItem(pydantic.BaseModel):
    label: str = pydantic.Field(min_length=1, max_length=240)
    detail: str = pydantic.Field(default="", max_length=400)
    href: str = pydantic.Field(min_length=1, max_length=512)
    external: bool | None = None


class CinemaNextActionItem(pydantic.BaseModel):
    label: str = pydantic.Field(min_length=1, max_length=200)
    to: str = pydantic.Field(min_length=1, max_length=512)
    primary: bool | None = None


class CinemaCompanionLink(pydantic.BaseModel):
    label: str
    to: str


class CinemaWorkWrite(pydantic.BaseModel):
    slug: str = pydantic.Field(
        min_length=2,
        max_length=models.MAX_SLUG_LENGTH,
        pattern=models.SLUG_PATTERN,
    )
    surface: CinemaSurfaceLiteral = "dot"
    kind: CinemaKindLiteral = "Visual essay"
    eyebrow: str = pydantic.Field(default="", max_length=240)
    title: str = pydantic.Field(min_length=1, max_length=240)
    shortTitle: str | None = pydantic.Field(default=None, max_length=160)
    lead: str = pydantic.Field(default="", max_length=1000)
    description: str = pydantic.Field(default="", max_length=4000)
    contentNote: str | None = pydantic.Field(default=None, max_length=1000)
    companionLabel: str | None = pydantic.Field(default=None, max_length=240)
    companionTo: str | None = pydantic.Field(default=None, max_length=240)
    aiDisclosure: str = pydantic.Field(default="", max_length=1000)
    youtubeUrl: str | None = pydantic.Field(default=None, max_length=512)
    chapters: list[CinemaChapterItem] = pydantic.Field(default_factory=list, max_length=64)
    sources: list[CinemaSourceItem] = pydantic.Field(default_factory=list, max_length=64)
    nextActions: list[CinemaNextActionItem] = pydantic.Field(default_factory=list, max_length=12)


class CinemaWorkPatch(pydantic.BaseModel):
    slug: str | None = pydantic.Field(
        default=None,
        min_length=2,
        max_length=models.MAX_SLUG_LENGTH,
        pattern=models.SLUG_PATTERN,
    )
    surface: CinemaSurfaceLiteral | None = None
    kind: CinemaKindLiteral | None = None
    eyebrow: str | None = pydantic.Field(default=None, max_length=240)
    title: str | None = pydantic.Field(default=None, min_length=1, max_length=240)
    shortTitle: str | None = pydantic.Field(default=None, max_length=160)
    lead: str | None = pydantic.Field(default=None, max_length=1000)
    description: str | None = pydantic.Field(default=None, max_length=4000)
    contentNote: str | None = pydantic.Field(default=None, max_length=1000)
    companionLabel: str | None = pydantic.Field(default=None, max_length=240)
    companionTo: str | None = pydantic.Field(default=None, max_length=240)
    aiDisclosure: str | None = pydantic.Field(default=None, max_length=1000)
    youtubeUrl: str | None = pydantic.Field(default=None, max_length=512)
    chapters: list[CinemaChapterItem] | None = pydantic.Field(default=None, max_length=64)
    sources: list[CinemaSourceItem] | None = pydantic.Field(default=None, max_length=64)
    nextActions: list[CinemaNextActionItem] | None = pydantic.Field(default=None, max_length=12)


class RegisterPackagedReleaseInput(pydantic.BaseModel):
    """Used by the single-film dev-box publish CLI after local ffmpeg + R2/store upload."""

    releaseNumber: int | None = pydantic.Field(default=None, ge=1)
    durationSeconds: float = pydantic.Field(gt=0)
    width: int = pydantic.Field(default=1920, ge=64, le=8192)
    height: int = pydantic.Field(default=1080, ge=64, le=8192)
    hasHls: bool = True
    hasCaptions: bool = False
    hasChaptersVtt: bool = False
    posterFilename: str = pydantic.Field(
        default="poster.webp",
        pattern=r"^poster\.(?:webp|jpg|jpeg|png|svg)$",
    )
    publish: bool = True
    placementSlot: CinemaPlacementSlotLiteral | None = None
    chapters: list[CinemaChapterItem] | None = None


class StudioCinemaReleaseRead(pydantic.BaseModel):
    id: str
    releaseNumber: int
    durationSeconds: float
    width: int
    height: int
    posterUrl: str
    captionsUrl: str | None
    chaptersVttUrl: str | None
    streamBaseUrl: str | None
    hasHls: bool
    publishedAt: str | None
    withdrawnAt: str | None


class StudioCinemaWorkRead(pydantic.BaseModel):
    id: str
    slug: str
    surface: CinemaSurfaceLiteral
    kind: CinemaKindLiteral
    eyebrow: str
    title: str
    shortTitle: str
    lead: str
    description: str
    contentNote: str | None
    companionLabel: str | None
    companionTo: str | None
    aiDisclosure: str
    youtubeUrl: str | None
    lifecycleState: CinemaLifecycleLiteral
    liveReleaseNumber: int | None
    updatedAt: str | None
    chapters: list[CinemaChapterItem]
    sources: list[CinemaSourceItem]
    nextActions: list[CinemaNextActionItem]
    releases: list[StudioCinemaReleaseRead]


class StudioCinemaWorkspaceRead(pydantic.BaseModel):
    works: list[StudioCinemaWorkRead]
    placements: dict[CinemaPlacementSlotLiteral, str | None]


class CinemaPlacementsWrite(pydantic.BaseModel):
    placements: dict[CinemaPlacementSlotLiteral, str | None]


class CinemaPlacementsRead(pydantic.BaseModel):
    placements: dict[CinemaPlacementSlotLiteral, str | None]


class PublicCinemaFilmRead(pydantic.BaseModel):
    id: str
    slug: str
    version: int
    surface: CinemaSurfaceLiteral
    kind: CinemaKindLiteral
    eyebrow: str
    title: str
    shortTitle: str
    lead: str
    description: str
    durationSeconds: float
    width: int
    height: int
    posterUrl: str
    posterAlt: str
    captionsUrl: str | None
    chaptersVttUrl: str | None
    streamBaseUrl: str
    hasHls: bool
    contentNote: str | None = None
    companionLink: CinemaCompanionLink | None = None
    aiDisclosure: str
    youtubeUrl: str | None = None
    chapters: list[CinemaChapterItem]
    sources: list[CinemaSourceItem]
    nextActions: list[CinemaNextActionItem]


class PublicCinemaCatalogRead(pydantic.BaseModel):
    works: list[PublicCinemaFilmRead]
    placements: dict[CinemaPlacementSlotLiteral, str | None]
