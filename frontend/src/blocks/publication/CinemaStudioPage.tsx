import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Film, Plus, Upload } from "lucide-react";

import {
  CinemaPlayer,
  resetCinemaCatalogCache,
} from "../../attention-os/cinema";
import {
  CINEMA_FILMS,
  CINEMA_PLACEMENT_LABELS,
  cinemaRoute,
  type CinemaChapter,
  type CinemaFilm,
  type CinemaNextAction,
  type CinemaPlacementSlot,
  type CinemaPlacements,
  type CinemaSourceLink,
  type CinemaSurface,
} from "../../content/cinema/catalog";
import {
  fetchStudioCinemaWorkspace,
  publishStudioCinemaRelease,
  saveStudioCinemaWork,
  updateStudioCinemaPlacements,
  uploadStudioCinemaRelease,
  withdrawStudioCinemaWork,
  type CreateOrUpdateCinemaWorkInput,
  type StudioCinemaRelease,
  type StudioCinemaWork,
} from "../../services/OrchestratorCinemaService";
import { DotButton } from "../../shared/DotButton";
import { formatDuration } from "../films/filmTime";
import { StudioMasthead, StudioShell } from "./studio/StudioShell";
import { StudioNotice, StudioSection } from "./studio/StudioParts";
import "./cinema-studio.css";

const PLACEMENT_SLOTS: CinemaPlacementSlot[] = [
  "dot_home",
  "amm_home",
  "book_one",
  "academy_lead",
];

const DEFAULT_DISCLOSURE =
  "Written and directed by Henok Ghebrechristos · Visuals and sound built with AI generation and procedural tools under the author’s direction.";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function serializeChaptersText(chapters: readonly CinemaChapter[]): string {
  return chapters
    .map((ch) =>
      [
        ch.number,
        String(ch.start),
        String(ch.end),
        ch.title,
        ch.subtitle ?? "",
      ]
        .join(" | ")
        .replace(/\s+\|\s*$/, ""),
    )
    .join("\n");
}

function parseChaptersText(raw: string): CinemaChapter[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split("|").map((p) => p.trim());
      const number = parts[0] || String(index).padStart(2, "0");
      const start = Number.parseFloat(parts[1] ?? "0") || 0;
      const end = Math.max(start, Number.parseFloat(parts[2] ?? String(start)) || start);
      const title = parts[3] || `Chapter ${index + 1}`;
      const subtitle = parts[4] || undefined;
      return {
        id: `ch-${number.toLowerCase().replace(/[^a-z0-9]+/g, "") || index}`,
        number,
        title,
        subtitle,
        start,
        end,
      };
    });
}

function serializeSourcesText(sources: readonly CinemaSourceLink[]): string {
  return sources
    .map((s) => `${s.label} | ${s.detail} | ${s.href}`)
    .join("\n");
}

function parseSourcesText(raw: string): CinemaSourceLink[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label = "", detail = "", href = "/"] = line
        .split("|")
        .map((p) => p.trim());
      return {
        label: label || href,
        detail,
        href: href || "/",
        external: /^https?:\/\//i.test(href),
      };
    });
}

function serializeActionsText(actions: readonly CinemaNextAction[]): string {
  return actions
    .map((a) => `${a.label} | ${a.to}${a.primary ? " | primary" : ""}`)
    .join("\n");
}

function parseActionsText(raw: string): CinemaNextAction[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [label = "", to = "/", flag = ""] = line
        .split("|")
        .map((p) => p.trim());
      return {
        label: label || "Continue reading",
        to: to || "/",
        primary: flag.toLowerCase() === "primary" || index === 0,
      };
    });
}

function toPreviewFilm(
  work: StudioCinemaWork,
  release: StudioCinemaRelease,
): CinemaFilm {
  return {
    id: work.id,
    slug: work.slug,
    version: release.releaseNumber,
    surface: work.surface,
    kind: work.kind,
    eyebrow: work.eyebrow,
    title: work.title,
    shortTitle: work.shortTitle,
    lead: work.lead,
    description: work.description,
    durationSeconds: release.durationSeconds,
    width: release.width,
    height: release.height,
    posterUrl: release.posterUrl,
    posterAlt: `${work.title} — preview frame.`,
    captionsUrl: release.captionsUrl,
    chaptersVttUrl: release.chaptersVttUrl,
    streamBaseUrl: release.streamBaseUrl,
    hasHls: release.hasHls,
    contentNote: work.contentNote ?? undefined,
    companionLink:
      work.companionLabel && work.companionTo
        ? { label: work.companionLabel, to: work.companionTo }
        : undefined,
    aiDisclosure: work.aiDisclosure,
    youtubeUrl: work.youtubeUrl ?? undefined,
    chapters: work.chapters,
    sources: work.sources,
    nextActions: work.nextActions,
  };
}

interface WorkFormState {
  title: string;
  shortTitle: string;
  slug: string;
  surface: CinemaSurface;
  kind: "Trailer" | "Visual essay" | "Short story";
  eyebrow: string;
  lead: string;
  description: string;
  contentNote: string;
  companionLabel: string;
  companionTo: string;
  aiDisclosure: string;
  youtubeUrl: string;
  chaptersText: string;
  sourcesText: string;
  actionsText: string;
}

function blankForm(): WorkFormState {
  return {
    title: "",
    shortTitle: "",
    slug: "",
    surface: "dot",
    kind: "Visual essay",
    eyebrow: "Digital Organism Theory",
    lead: "",
    description: "",
    contentNote: "",
    companionLabel: "",
    companionTo: "",
    aiDisclosure: DEFAULT_DISCLOSURE,
    youtubeUrl: "https://www.youtube.com/@dotheory",
    chaptersText: "",
    sourcesText: "",
    actionsText: "Read Book One | /book/digital-organism-theory | primary",
  };
}

function formFromWork(work: StudioCinemaWork): WorkFormState {
  return {
    title: work.title,
    shortTitle: work.shortTitle,
    slug: work.slug,
    surface: work.surface,
    kind: work.kind,
    eyebrow: work.eyebrow,
    lead: work.lead,
    description: work.description,
    contentNote: work.contentNote ?? "",
    companionLabel: work.companionLabel ?? "",
    companionTo: work.companionTo ?? "",
    aiDisclosure: work.aiDisclosure || DEFAULT_DISCLOSURE,
    youtubeUrl: work.youtubeUrl ?? "",
    chaptersText: serializeChaptersText(work.chapters),
    sourcesText: serializeSourcesText(work.sources),
    actionsText: serializeActionsText(work.nextActions),
  };
}

function formFromTemplate(film: CinemaFilm): WorkFormState {
  return {
    title: film.title,
    shortTitle: film.shortTitle,
    slug: film.slug,
    surface: film.surface,
    kind: film.kind,
    eyebrow: film.eyebrow,
    lead: film.lead,
    description: film.description,
    contentNote: film.contentNote ?? "",
    companionLabel: film.companionLink?.label ?? "",
    companionTo: film.companionLink?.to ?? "",
    aiDisclosure: film.aiDisclosure,
    youtubeUrl: film.youtubeUrl ?? "",
    chaptersText: serializeChaptersText(film.chapters),
    sourcesText: serializeSourcesText(film.sources),
    actionsText: serializeActionsText(film.nextActions),
  };
}

export default function CinemaStudioPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedWorkId = searchParams.get("work");
  const isNewMode = searchParams.get("new") === "1";
  const templateSlug = searchParams.get("template");

  const progressId = useId();
  const uploadHeadingId = useId();
  const metaHeadingId = useId();

  const [works, setWorks] = useState<StudioCinemaWork[]>([]);
  const [placements, setPlacements] = useState<CinemaPlacements>({
    dot_home: null,
    amm_home: null,
    book_one: null,
    academy_lead: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [form, setForm] = useState<WorkFormState>(blankForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingPlacements, setSavingPlacements] = useState(false);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [captionsFile, setCaptionsFile] = useState<File | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [publishOnUpload, setPublishOnUpload] = useState(true);
  const [uploadSlot, setUploadSlot] = useState<CinemaPlacementSlot | "">("");
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);

  useEffect(() => {
    document.title = "Films — Studio";
    const abort = new AbortController();
    setLoading(true);
    fetchStudioCinemaWorkspace(abort.signal)
      .then((ws) => {
        setWorks(ws.works);
        setPlacements(ws.placements);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load Studio films.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, []);

  const selectedWork = useMemo(() => {
    if (isNewMode || templateSlug) return null;
    if (requestedWorkId) {
      return works.find((w) => w.id === requestedWorkId) ?? null;
    }
    return works[0] ?? null;
  }, [isNewMode, templateSlug, requestedWorkId, works]);

  useEffect(() => {
    if (selectedWork) {
      setForm(formFromWork(selectedWork));
      setSlugTouched(true);
      return;
    }
    if (templateSlug) {
      const tpl = CINEMA_FILMS.find((f) => f.slug === templateSlug);
      if (tpl) {
        setForm(formFromTemplate(tpl));
        setSlugTouched(true);
        return;
      }
    }
    setForm(blankForm());
    setSlugTouched(false);
  }, [selectedWork, templateSlug]);

  const releasedWorks = useMemo(
    () => works.filter((w) => w.lifecycleState === "released"),
    [works],
  );

  const uncreatedTemplates = useMemo(() => {
    const existingSlugs = new Set(works.map((w) => w.slug));
    return CINEMA_FILMS.filter((f) => !existingSlugs.has(f.slug));
  }, [works]);

  const previewRelease = useMemo(() => {
    if (!selectedWork || selectedWork.releases.length === 0) return null;
    if (selectedWork.liveReleaseNumber !== null) {
      const live = selectedWork.releases.find(
        (r) => r.releaseNumber === selectedWork.liveReleaseNumber,
      );
      if (live) return live;
    }
    return selectedWork.releases[0];
  }, [selectedWork]);

  const upsertWorkInState = (updated: StudioCinemaWork) => {
    setWorks((prev) => {
      const exists = prev.some((w) => w.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((w) => (w.id === updated.id ? updated : w));
    });
    resetCinemaCatalogCache();
  };

  const refreshWorkspacePlacements = async () => {
    try {
      const ws = await fetchStudioCinemaWorkspace();
      setWorks(ws.works);
      setPlacements(ws.placements);
      resetCinemaCatalogCache();
    } catch {
      /* Keep current optimistic state if refresh fails. */
    }
  };

  const handleSavePlacements = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingPlacements(true);
    setError(null);
    setStatusMessage(null);
    try {
      const next = await updateStudioCinemaPlacements(placements);
      setPlacements(next);
      resetCinemaCatalogCache();
      setStatusMessage("Surface placements updated.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save placements.");
    } finally {
      setSavingPlacements(false);
    }
  };

  const handleSaveMetadata = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingMeta(true);
    setError(null);
    setStatusMessage(null);

    const cleanSlug = slugify(form.slug || form.title);
    if (!cleanSlug || cleanSlug.length < 2) {
      setError("Enter a valid film title and URL slug (at least 2 characters).");
      setSavingMeta(false);
      return;
    }

    const payload: CreateOrUpdateCinemaWorkInput = {
      slug: cleanSlug,
      surface: form.surface,
      kind: form.kind,
      eyebrow: form.eyebrow.trim(),
      title: form.title.trim(),
      shortTitle: (form.shortTitle || form.title).trim(),
      lead: form.lead.trim(),
      description: form.description.trim(),
      contentNote: form.contentNote.trim() || null,
      companionLabel: form.companionLabel.trim() || null,
      companionTo: form.companionTo.trim() || null,
      aiDisclosure: form.aiDisclosure.trim() || DEFAULT_DISCLOSURE,
      youtubeUrl: form.youtubeUrl.trim() || null,
      chapters: parseChaptersText(form.chaptersText),
      sources: parseSourcesText(form.sourcesText),
      nextActions: parseActionsText(form.actionsText),
    };

    try {
      const saved = await saveStudioCinemaWork(payload, selectedWork?.id);
      upsertWorkInState(saved);
      setSearchParams({ work: saved.id });
      setStatusMessage(
        selectedWork
          ? `Saved metadata for “${saved.title}”.`
          : `Created “${saved.title}”. Upload an MP4 video release below to publish it.`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save film metadata.");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleUploadRelease = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedWork) return;
    if (!videoFile) {
      setError("Choose an MP4 video file to upload.");
      return;
    }

    setUploading(true);
    setUploadPercent(0);
    setError(null);
    setStatusMessage(null);

    try {
      const updated = await uploadStudioCinemaRelease({
        workId: selectedWork.id,
        videoFile,
        posterFile,
        captionsFile,
        publish: publishOnUpload,
        placementSlot: publishOnUpload ? uploadSlot : "",
        onProgress: setUploadPercent,
      });
      upsertWorkInState(updated);
      if (publishOnUpload && uploadSlot) {
        await refreshWorkspacePlacements();
      }
      setVideoFile(null);
      setCaptionsFile(null);
      setPosterFile(null);
      const latestNum = updated.releases[0]?.releaseNumber ?? 1;
      setStatusMessage(
        publishOnUpload
          ? `Uploaded and published v${latestNum} of “${updated.title}”.`
          : `Uploaded draft v${latestNum} of “${updated.title}”. Preview it above before publishing.`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handlePublishVersion = async (releaseNumber: number) => {
    if (!selectedWork) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await publishStudioCinemaRelease(
        selectedWork.id,
        releaseNumber,
      );
      upsertWorkInState(updated);
      setStatusMessage(`Published v${releaseNumber} of “${updated.title}”.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish version.");
    }
  };

  const handleWithdraw = async () => {
    if (!selectedWork) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await withdrawStudioCinemaWork(selectedWork.id);
      upsertWorkInState(updated);
      await refreshWorkspacePlacements();
      setStatusMessage(
        `Withdrew “${updated.title}” from all public surfaces and placement slots.`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not withdraw film.");
    }
  };

  return (
    <StudioShell>
      <StudioMasthead
        eyebrow="First-party cinema · ADR-0070"
        title="Films & placements"
        lede="Upload finished video releases, preview them privately, publish immutable versions, and choose which film appears on each surface."
        actions={
          <DotButton
            variant="secondary"
            to="/studio/films?new=1"
            icon={<Plus />}
            label="New film"
          />
        }
      />

      {error && (
        <StudioNotice tone="error" className="mt-6">
          <p>{error}</p>
        </StudioNotice>
      )}

      {statusMessage && (
        <StudioNotice tone="status" className="mt-6">
          <p>{statusMessage}</p>
        </StudioNotice>
      )}

      <StudioSection
        id="studio-cinema-placements"
        label="Where trailers & lead films appear"
        title="Surface placement slots"
        lede="Each public threshold reads its assigned slot. Leave a slot empty to hide its trailer button."
      >
        <form
          method="POST"
          action="/v1/cinema/placements"
          aria-labelledby="studio-cinema-placements"
          className="cinema-studio-placements-form"
          onSubmit={(e) => void handleSavePlacements(e)}
        >
          <div className="cinema-studio-slots-grid">
            {PLACEMENT_SLOTS.map((slot) => {
              const meta = CINEMA_PLACEMENT_LABELS[slot];
              const selectId = `placement-slot-${slot}`;
              return (
                <div key={slot} className="cinema-studio-slot-card">
                  <label htmlFor={selectId}>{meta.label}</label>
                  <span className="cinema-studio-slot-route">{meta.route}</span>
                  <p className="cinema-studio-slot-note">{meta.note}</p>
                  <select
                    id={selectId}
                    name={slot}
                    value={placements[slot] ?? ""}
                    className="cinema-studio-select"
                    onChange={(e) =>
                      setPlacements((prev) => ({
                        ...prev,
                        [slot]: e.target.value || null,
                      }))
                    }
                  >
                    <option value="">None (hidden)</option>
                    {releasedWorks.map((w) => (
                      <option key={w.id} value={w.slug}>
                        {w.title} (v{w.liveReleaseNumber})
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div className="cinema-studio-actions">
            <DotButton
              type="submit"
              variant="secondary"
              state={savingPlacements ? "working" : "idle"}
              workingLabel="Saving placements…"
              disabled={savingPlacements || loading}
              label="Save placements"
            />
          </div>
        </form>
      </StudioSection>

      <StudioSection
        id="studio-cinema-catalog"
        label="Releases & screening rooms"
        title="Film library"
        lede="Select a film to upload a new MP4 cut, edit chapters and cited sources, or publish from your workstation with pnpm cinema:publish."
      >
        <div className="cinema-studio-workspace">
          <aside className="cinema-studio-rail" aria-label="Film works">
            {works.length > 0 ? (
              <ul className="cinema-studio-work-list">
                {works.map((work) => {
                  const active = selectedWork?.id === work.id;
                  const status =
                    work.lifecycleState === "released"
                      ? `v${work.liveReleaseNumber} · Live`
                      : work.lifecycleState === "withdrawn"
                        ? "Withdrawn"
                        : "Draft";
                  return (
                    <li key={work.id}>
                      <Link
                        to={`/studio/films?work=${encodeURIComponent(work.id)}`}
                        aria-current={active ? "page" : undefined}
                        className="cinema-studio-work-link"
                      >
                        <span className="cinema-studio-work-title">
                          {work.title}
                        </span>
                        <span className="cinema-studio-work-meta">
                          {status} · {work.kind}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="cinema-studio-hint">
                No films registered yet. Start a new film or prefill one of your prepared masters below.
              </p>
            )}

            {uncreatedTemplates.length > 0 && (
              <div className="cinema-studio-templates">
                <p className="dot-label dot-micro">Prepared templates</p>
                <ul className="cinema-studio-templates-list">
                  {uncreatedTemplates.map((tpl) => (
                    <li key={tpl.slug}>
                      <Link
                        to={`/studio/films?template=${encodeURIComponent(tpl.slug)}`}
                        className="cinema-studio-template-link"
                      >
                        Prefill {tpl.shortTitle}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          <div className="cinema-studio-main">
            {selectedWork && previewRelease && (
              <div className="cinema-studio-panel">
                <div className="cinema-studio-panel-head">
                  <h3 className="cinema-studio-panel-title">
                    Preview · v{previewRelease.releaseNumber}{" "}
                    {selectedWork.lifecycleState === "released" &&
                    selectedWork.liveReleaseNumber ===
                      previewRelease.releaseNumber
                      ? "(Live)"
                      : "(Private draft)"}
                  </h3>
                  <div className="cinema-studio-actions">
                    {selectedWork.lifecycleState === "released" && (
                      <>
                        <DotButton
                          variant="quiet"
                          to={cinemaRoute(selectedWork.slug)}
                          endIcon={<ArrowUpRight />}
                          label="Open screening room"
                        />
                        <DotButton
                          type="button"
                          variant="secondary"
                          onClick={() => void handleWithdraw()}
                          label="Withdraw film"
                        />
                      </>
                    )}
                  </div>
                </div>

                <CinemaPlayer
                  film={toPreviewFilm(selectedWork, previewRelease)}
                />

                <ul
                  className="cinema-studio-releases"
                  aria-label="Uploaded versions"
                >
                  {selectedWork.releases.map((rel) => {
                    const isLive =
                      selectedWork.lifecycleState === "released" &&
                      selectedWork.liveReleaseNumber === rel.releaseNumber;
                    return (
                      <li
                        key={rel.id}
                        className="cinema-studio-release-row"
                      >
                        <div className="cinema-studio-release-info">
                          <strong>Version {rel.releaseNumber}</strong>
                          <span>
                            {formatDuration(rel.durationSeconds)} · {rel.width}×
                            {rel.height}
                          </span>
                          {rel.captionsUrl && <span>· Subtitles</span>}
                          {rel.hasHls && <span>· HLS</span>}
                          {isLive && (
                            <span className="cinema-studio-badge">Live</span>
                          )}
                        </div>
                        {!isLive && (
                          <DotButton
                            type="button"
                            variant="secondary"
                            onClick={() =>
                              void handlePublishVersion(rel.releaseNumber)
                            }
                            label={`Publish v${rel.releaseNumber}`}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {selectedWork && (
              <div className="cinema-studio-panel">
                <h3 id={uploadHeadingId} className="cinema-studio-panel-title">
                  Upload video release for “{selectedWork.title}”
                </h3>
                <form
                  method="POST"
                  action={`/v1/cinema/works/${encodeURIComponent(selectedWork.id)}/upload`}
                  aria-labelledby={uploadHeadingId}
                  className="cinema-studio-form"
                  onSubmit={(e) => void handleUploadRelease(e)}
                >
                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-upload-video">
                      Master video (.mp4) *
                    </label>
                    <input
                      id="cinema-upload-video"
                      name="video"
                      type="file"
                      accept="video/mp4,.mp4,.m4v,.mov"
                      required
                      className="cinema-studio-file"
                      onChange={(e) =>
                        setVideoFile(e.target.files?.[0] ?? null)
                      }
                    />
                    <span className="cinema-studio-hint">
                      Remuxed with fast-start streaming headers and auto-probed for duration and resolution.
                    </span>
                  </div>

                  <div className="cinema-studio-grid-2">
                    <div className="cinema-studio-field">
                      <label htmlFor="cinema-upload-captions">
                        Subtitles (.vtt or .srt, optional)
                      </label>
                      <input
                        id="cinema-upload-captions"
                        name="captions"
                        type="file"
                        accept=".vtt,.srt,text/vtt,text/plain"
                        className="cinema-studio-file"
                        onChange={(e) =>
                          setCaptionsFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </div>

                    <div className="cinema-studio-field">
                      <label htmlFor="cinema-upload-poster">
                        Poster frame (.webp, .jpg, .png, optional)
                      </label>
                      <input
                        id="cinema-upload-poster"
                        name="poster"
                        type="file"
                        accept="image/webp,image/jpeg,image/png,image/svg+xml"
                        className="cinema-studio-file"
                        onChange={(e) =>
                          setPosterFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </div>
                  </div>

                  <div className="cinema-studio-grid-2">
                    <label
                      htmlFor="cinema-upload-publish"
                      className="cinema-studio-choice"
                    >
                      <input
                        id="cinema-upload-publish"
                        name="publish"
                        type="checkbox"
                        checked={publishOnUpload}
                        onChange={(e) => setPublishOnUpload(e.target.checked)}
                      />
                      <span>Publish this version immediately</span>
                    </label>

                    {publishOnUpload && (
                      <div className="cinema-studio-field">
                        <label htmlFor="cinema-upload-slot">
                          Assign to surface slot (optional)
                        </label>
                        <select
                          id="cinema-upload-slot"
                          name="placement_slot"
                          value={uploadSlot}
                          className="cinema-studio-select"
                          onChange={(e) =>
                            setUploadSlot(
                              e.target.value as CinemaPlacementSlot | "",
                            )
                          }
                        >
                          <option value="">Keep current placements</option>
                          {PLACEMENT_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {CINEMA_PLACEMENT_LABELS[slot].label} (
                              {CINEMA_PLACEMENT_LABELS[slot].route})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {uploading && (
                    <div className="cinema-studio-progress-wrap">
                      <label htmlFor={progressId} className="cinema-studio-hint">
                        Uploading &amp; packaging release ({uploadPercent}%)…
                      </label>
                      <progress
                        id={progressId}
                        max={100}
                        value={uploadPercent}
                        className="cinema-studio-progress"
                      />
                    </div>
                  )}

                  <div className="cinema-studio-actions">
                    <DotButton
                      type="submit"
                      variant="primary"
                      icon={<Upload />}
                      state={uploading ? "working" : "idle"}
                      workingLabel="Uploading…"
                      disabled={uploading}
                      label={
                        publishOnUpload
                          ? "Upload & publish release"
                          : "Upload draft release"
                      }
                    />
                  </div>
                </form>
              </div>
            )}

            <div className="cinema-studio-panel">
              <h3 id={metaHeadingId} className="cinema-studio-panel-title">
                {selectedWork
                  ? `Film details · ${selectedWork.title}`
                  : "Create film work"}
              </h3>

              <form
                method="POST"
                action="/v1/cinema/works"
                aria-labelledby={metaHeadingId}
                className="cinema-studio-form"
                onSubmit={(e) => void handleSaveMetadata(e)}
              >
                <div className="cinema-studio-grid-2">
                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-meta-title">Title *</label>
                    <input
                      id="cinema-meta-title"
                      name="title"
                      type="text"
                      required
                      maxLength={240}
                      value={form.title}
                      className="cinema-studio-input"
                      onChange={(e) => {
                        const nextTitle = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          title: nextTitle,
                          slug: slugTouched ? prev.slug : slugify(nextTitle),
                        }));
                      }}
                    />
                  </div>

                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-meta-slug">
                      URL slug (/films/&lt;slug&gt;) *
                    </label>
                    <input
                      id="cinema-meta-slug"
                      name="slug"
                      type="text"
                      required
                      minLength={2}
                      maxLength={96}
                      pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={form.slug}
                      className="cinema-studio-input"
                      onChange={(e) => {
                        setSlugTouched(true);
                        setForm((prev) => ({ ...prev, slug: e.target.value }));
                      }}
                    />
                  </div>
                </div>

                <div className="cinema-studio-grid-2">
                  <fieldset className="cinema-studio-fieldset">
                    <legend>Publication surface</legend>
                    <div className="cinema-studio-radios">
                      {(
                        [
                          ["dot", "DOT"],
                          ["amm", "AMM"],
                          ["both", "DOT · AMM"],
                        ] as const
                      ).map(([val, text]) => (
                        <label
                          key={val}
                          htmlFor={`cinema-surface-${val}`}
                          className="cinema-studio-choice"
                        >
                          <input
                            id={`cinema-surface-${val}`}
                            type="radio"
                            name="surface"
                            value={val}
                            checked={form.surface === val}
                            onChange={() =>
                              setForm((prev) => ({ ...prev, surface: val }))
                            }
                          />
                          <span>{text}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="cinema-studio-fieldset">
                    <legend>Format</legend>
                    <div className="cinema-studio-radios">
                      {(
                        ["Visual essay", "Trailer", "Short story"] as const
                      ).map((kindVal) => {
                        const id = `cinema-kind-${slugify(kindVal)}`;
                        return (
                          <label
                            key={kindVal}
                            htmlFor={id}
                            className="cinema-studio-choice"
                          >
                            <input
                              id={id}
                              type="radio"
                              name="kind"
                              value={kindVal}
                              checked={form.kind === kindVal}
                              onChange={() =>
                                setForm((prev) => ({ ...prev, kind: kindVal }))
                              }
                            />
                            <span>{kindVal}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>

                <div className="cinema-studio-grid-2">
                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-meta-eyebrow">Eyebrow label</label>
                    <input
                      id="cinema-meta-eyebrow"
                      name="eyebrow"
                      type="text"
                      maxLength={240}
                      value={form.eyebrow}
                      className="cinema-studio-input"
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          eyebrow: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-meta-short">Short title</label>
                    <input
                      id="cinema-meta-short"
                      name="shortTitle"
                      type="text"
                      maxLength={160}
                      value={form.shortTitle}
                      className="cinema-studio-input"
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          shortTitle: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="cinema-studio-field">
                  <label htmlFor="cinema-meta-lead">Opening line</label>
                  <input
                    id="cinema-meta-lead"
                    name="lead"
                    type="text"
                    maxLength={1000}
                    value={form.lead}
                    className="cinema-studio-input"
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, lead: e.target.value }))
                    }
                  />
                </div>

                <div className="cinema-studio-field">
                  <label htmlFor="cinema-meta-desc">Synopsis</label>
                  <textarea
                    id="cinema-meta-desc"
                    name="description"
                    maxLength={4000}
                    value={form.description}
                    className="cinema-studio-textarea"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="cinema-studio-grid-2">
                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-meta-note">
                      Content note (optional)
                    </label>
                    <input
                      id="cinema-meta-note"
                      name="contentNote"
                      type="text"
                      maxLength={1000}
                      value={form.contentNote}
                      className="cinema-studio-input"
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          contentNote: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="cinema-studio-field">
                    <label htmlFor="cinema-meta-youtube">
                      YouTube channel or mirror URL (optional)
                    </label>
                    <input
                      id="cinema-meta-youtube"
                      name="youtubeUrl"
                      type="url"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={form.youtubeUrl}
                      className="cinema-studio-input"
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          youtubeUrl: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="cinema-studio-field">
                  <label htmlFor="cinema-meta-disclosure">
                    Authorship &amp; AI disclosure
                  </label>
                  <input
                    id="cinema-meta-disclosure"
                    name="aiDisclosure"
                    type="text"
                    maxLength={1000}
                    value={form.aiDisclosure}
                    className="cinema-studio-input"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        aiDisclosure: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="cinema-studio-field">
                  <label htmlFor="cinema-meta-chapters">
                    Chapters (one per line:{" "}
                    <code>01 | startSec | endSec | Title | Subtitle</code>)
                  </label>
                  <textarea
                    id="cinema-meta-chapters"
                    name="chaptersText"
                    value={form.chaptersText}
                    className="cinema-studio-textarea cinema-studio-textarea--mono"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        chaptersText: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="cinema-studio-field">
                  <label htmlFor="cinema-meta-sources">
                    Cited sources &amp; reading (one per line:{" "}
                    <code>Label | Detail | /path-or-url</code>)
                  </label>
                  <textarea
                    id="cinema-meta-sources"
                    name="sourcesText"
                    value={form.sourcesText}
                    className="cinema-studio-textarea cinema-studio-textarea--mono"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sourcesText: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="cinema-studio-field">
                  <label htmlFor="cinema-meta-actions">
                    End-of-film reading actions (one per line:{" "}
                    <code>Label | /path | primary</code>)
                  </label>
                  <textarea
                    id="cinema-meta-actions"
                    name="actionsText"
                    value={form.actionsText}
                    className="cinema-studio-textarea cinema-studio-textarea--mono"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        actionsText: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="cinema-studio-actions">
                  <DotButton
                    type="submit"
                    variant="primary"
                    icon={<Film />}
                    state={savingMeta ? "working" : "idle"}
                    workingLabel="Saving…"
                    disabled={savingMeta}
                    label={
                      selectedWork ? "Save film details" : "Create film work"
                    }
                  />
                </div>
              </form>
            </div>
          </div>
        </div>
      </StudioSection>
    </StudioShell>
  );
}
