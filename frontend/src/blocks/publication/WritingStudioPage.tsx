import { Download, Eye, FilePenLine, Mail, Plus, Save, Upload, ArrowRight, ArrowUpRight, Check, Bold, Italic, Heading2, Link2, TextQuote } from "lucide-react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AmmButton } from "../amm/AmmControls";
import "../amm/amm-flame.css";
import AMM from "../../content/amm.json";
import ammLibrary from "../../content/amm-library.json";
import { importPublishedEssay, proposeChapterOneRevision, CHAPTER_ONE_PROPOSAL } from "./writing/importPublishedEssay";
import {
  createWritingWork, emptyClaim, emptyPresentation, fetchWritingDelivery, fetchWritingDraft, fetchWritingReleases, fetchWritingWorkspace, fetchWritingWorks, isSignedOut, releaseSavedWriting, saveWritingSnapshot, withdrawWritingRelease,
  type WritingClaim, type WritingDraft, type WritingWork, type WritingWorkspace,
} from "../../services/OrchestratorWritingService";
import { SignIn } from "../../dot/SignIn";
import { StudioMasthead, StudioShell } from "./studio/StudioShell";
import { WritingDistribution } from "./components/WritingDistribution";
import { WritingClaimsEditor } from "./components/WritingClaimsEditor";
import { MarkdownManuscriptEditor, type MarkdownManuscriptEditorHandle } from "./components/MarkdownManuscriptEditor";
import { ManuscriptMarks } from "./components/ManuscriptMarks";
import { findUnmarked } from "./components/manuscriptMarks";
import { withoutKeyLineMarks } from "../../attention-os/reader/keyLines";
import { insertMarkdownBlock, prefixMarkdownLines, wrapMarkdownSelection, type MarkdownEdit } from "./components/markdownEditing";
import { importManuscript, exportManuscript, downloadText, writingSlug } from "./writing/manuscriptFile";
import { MANUSCRIPT_IMPORT_TYPES, readManuscriptFile } from "./writing/manuscriptText";
import { hasClaimNote, writingReadiness } from "./writing/manuscriptMedia";
import { DraftClaimLedger } from "./writing/ClaimLedger";
import { WritingPost } from "./writing/WritingPost";
import { WritingArtwork } from "./writing/WritingArtwork";
import { HomeFeatureToggle } from "./writing/HomeFeatureToggle";
import { WritingSharing } from "./writing/WritingSharing";
import { FocusFrame, WriterTools } from "./writer/WriterTools";
import {
  clearDraftRecovery,
  hasRecoverableDiff,
  latestUnsavedPiece,
  newPieceKey,
  readDraftRecovery,
  writeDraftRecovery,
  type DraftRecoverySnapshot,
} from "./writer/localDraftRecovery";
import "./writing/writing-desk.css";

const emptyDraft = (): WritingDraft => ({ title: "", summary: "", body: "", presentation: emptyPresentation(), assets: [] });
const steps = [{ label: "Import", icon: Upload }, { label: "Edit", icon: FilePenLine }, { label: "Preview", icon: Eye }, { label: "Publish", icon: ArrowRight }];
const signature = (draft: WritingDraft, claims: WritingClaim[]) => JSON.stringify({ draft, claims });

export default function WritingStudioPage() {
  const [search] = useSearchParams();
  const initialDraft = (): WritingDraft => ({ ...emptyDraft(), presentation: { ...emptyPresentation(), ...(search.get("series") === "amm" ? { series: AMM.series, format: "letter" as const } : {}) } });
  const [workspace, setWorkspace] = useState<WritingWorkspace | null>(null);
  const [works, setWorks] = useState<WritingWork[]>([]);
  const [workId, setWorkId] = useState<string | null>(null);
  const [openedManuscript, setOpenedManuscript] = useState("");
  const [slug, setSlug] = useState("");
  const [draft, setDraft] = useState<WritingDraft>(initialDraft);
  const [saved, setSaved] = useState<WritingDraft>(initialDraft);
  const [claims, setClaims] = useState<WritingClaim[]>([emptyClaim()]);
  const [savedClaims, setSavedClaims] = useState<WritingClaim[]>([emptyClaim()]);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const [reviewed, setReviewed] = useState("");
  const [released, setReleased] = useState<{ id?: string; number: number; series?: string } | null>(null);
  const [libraryFilter, setLibraryFilter] = useState<"all" | "released" | "draft" | "amm">("all");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [withdrawReason, setWithdrawReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [focus, setFocus] = useState(false);
  const [claimHint, setClaimHint] = useState("");
  const [recoverable, setRecoverable] = useState<DraftRecoverySnapshot | null>(null);
  const [newKey, setNewKey] = useState(newPieceKey);
  const [signedOut, setSignedOut] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [wideLibrary] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const editor = useRef<MarkdownManuscriptEditorHandle>(null);
  const blobUrls = useRef(new Set<string>());
  const saveAttempt = useRef<{ signature: string; id: string } | null>(null);
  const sourceOpened = useRef(false);
  const offered = useRef(false);
  const currentSignature = useMemo(() => signature(draft, claims), [draft, claims]);
  const savedSignature = useMemo(() => signature(saved, savedClaims), [saved, savedClaims]);
  const dirty = currentSignature !== savedSignature;
  const recoveryKey = workId ? `writing:work:${workId}` : openedManuscript ? `writing:slug:${openedManuscript}` : (draft.title.trim() || draft.body.trim()) ? newKey : null;
  const issues = useMemo(() => step === 3 ? writingReadiness(draft, claims) : [], [step, draft, claims]);
  const presentation = draft.presentation ?? emptyPresentation();
  const isAmm = search.get("series") === "amm" || ammLibrary.some(item => item.slug === search.get("source")) || presentation.series === AMM.series;
  const revising = Boolean(workId || openedManuscript);
  const canSave = !!workspace && !busy && !!draft.title.trim() && !!draft.body.trim() && (dirty || !saved.revisionId);
  const canPublish = step === 3 && !busy && !dirty && !!saved.revisionId && !issues.length && approved && reviewed === currentSignature;

  useEffect(() => {
    const abort = new AbortController();
    void fetchWritingWorkspace(abort.signal).then(async next => {
      const entries = await fetchWritingWorks(next.id, abort.signal);
      if (abort.signal.aborted) return;
      setWorkspace(next); setWorks(entries.filter(entry => entry.kind === "essay"));
    }).catch((reason: unknown) => { if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "The writing workspace is unavailable."); });
    return () => abort.abort();
  }, []);
  const openSourceRef = useRef<(slug: string) => Promise<void>>(async () => {});
  const openWorkRef = useRef<(work: WritingWork) => Promise<void>>(async () => {});
  useEffect(() => {
    if (!workspace || sourceOpened.current) return;
    const requestedWork = search.get("work");
    if (requestedWork) {
      sourceOpened.current = true;
      const work = works.find(entry => entry.id === requestedWork);
      if (work) void openWorkRef.current(work);
      else setError("This manuscript is not available in your writing workspace.");
      return;
    }
    const source = search.get("source");
    if (source && ammLibrary.some(item => item.slug === source)) {
      sourceOpened.current = true;
      void openSourceRef.current(source);
      return;
    }
    // Opened for a new piece: offer one that was written here and lost before its first save.
    if (!offered.current) setRecoverable(latestUnsavedPiece(newKey));
    offered.current = true;
  }, [workspace, search, works, newKey]);
  useEffect(() => {
    const urls = blobUrls.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const protectLink = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("href")?.startsWith("#") || link.hasAttribute("download") || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!window.confirm("Leave with unsaved changes? Save privately or download your Markdown to keep them.")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", protect);
    document.addEventListener("click", protectLink, true);
    return () => { window.removeEventListener("beforeunload", protect); document.removeEventListener("click", protectLink, true); };
  }, [dirty]);
  useEffect(() => {
    if (!dirty || !recoveryKey) return;
    const timer = window.setTimeout(() => {
      writeDraftRecovery(recoveryKey, {
        title: draft.title,
        summary: draft.summary,
        body: draft.body,
        claims: claims.filter(hasClaimNote),
        baseRevisionId: saved.revisionId ?? null,
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [dirty, recoveryKey, draft.title, draft.summary, draft.body, claims, saved.revisionId]);

  function change(update: Partial<WritingDraft>) { setDraft(value => ({ ...value, ...update })); setApproved(false); setMessage(null); setClaimHint(""); }
  function fail(reason: unknown, fallback: string, signedOutText = "You have been signed out. Sign in, then try again.") {
    // Focused writing covers the page, so it steps aside for the reason.
    setFocus(false);
    setSignedOut(isSignedOut(reason));
    setError(isSignedOut(reason) ? signedOutText : reason instanceof Error ? reason.message : fallback);
  }
  function go(next: number) { setStep(next); setClaimHint(""); if (next === 2) setReviewed(currentSignature); }
  function guard(action: () => void) { if (dirty) setPending(() => action); else action(); }
  function exportDraft() { downloadText(exportManuscript(draft, claims, slug || writingSlug(draft.title) || undefined), `${slug || writingSlug(draft.title) || "writing-draft"}.md`); }
  async function open(work: WritingWork | null) {
    setBusy(true); setError(null); setClaimHint("");
    try {
      const content = work ? await fetchWritingDraft(work.id) : null;
      const published = work ? await fetchWritingDelivery(work.id).catch(() => null) : null;
      const releaseHistory = work ? await fetchWritingReleases(work.id).catch(() => []) : [];
      const activeRelease = releaseHistory.find((entry) => entry.release_status === "released");
      const manifest = published?.delivery.manifest;
      const { claims: declared, ...text } = content ?? initialDraft();
      const next = { ...emptyDraft(), ...text };
      const nextClaims = declared?.length ? declared : [emptyClaim()];
      setDraft(next); setSaved(next); setClaims(nextClaims); setSavedClaims(nextClaims);
      setWorkId(work?.id ?? null); setSlug(work?.canonical_slug ?? ""); setApproved(false); setReviewed("");
      setOpenedManuscript(work?.canonical_slug ?? "");
      setWithdrawReason("");
      setReleased(manifest ? { id: activeRelease?.id ?? work?.latest_release_id ?? undefined, number: manifest.release.number, series: manifest.presentation?.series } : null);
      if (work) {
        const snapshot = readDraftRecovery(`writing:work:${work.id}`);
        setRecoverable(hasRecoverableDiff(snapshot, next) ? snapshot : null);
      } else {
        const key = newPieceKey();
        setNewKey(key); setRecoverable(latestUnsavedPiece(key));
      }
      setMessage(null); setStep(work ? 1 : 0); saveAttempt.current = null;
    } catch (reason) { fail(reason, "The saved text could not be opened."); }
    finally { setBusy(false); }
  }
  openWorkRef.current = open;
  async function save() {
    if (!canSave) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      let id = workId;
      if (!id) {
        const canonical = slug || writingSlug(draft.title) || `writing-${crypto.randomUUID()}`;
        const created = await createWritingWork(workspace!.id, canonical);
        id = created.id; setWorkId(id); setSlug(canonical); setWorks(entries => [...entries, created]);
      }
      const attemptSignature = JSON.stringify({ id, currentSignature, base: saved.revisionId ?? null });
      if (saveAttempt.current?.signature !== attemptSignature) saveAttempt.current = { signature: attemptSignature, id: crypto.randomUUID() };
      const revision = await saveWritingSnapshot(id, draft, claims, saveAttempt.current.id, saved.revisionId ?? null);
      const next = { ...draft, revisionId: revision.id, revisionNumber: revision.revision_number,
        assets: draft.assets?.map(({ data_base64: _upload, ...asset }) => ({ ...asset, source_revision_id: revision.id })),
      };
      setDraft(next); setSaved(next); setSavedClaims(claims.map(claim => ({ ...claim }))); setApproved(false);
      setWorks(entries => entries.map(entry => entry.id === id ? {
        ...entry,
        latest_title: draft.title.trim() || entry.latest_title,
        latest_summary: draft.summary.trim() || null,
        latest_revision_number: revision.revision_number,
        series: draft.presentation?.series || entry.series,
        format: draft.presentation?.format || entry.format,
      } : entry));
      if (recoveryKey) clearDraftRecovery(recoveryKey);
      clearDraftRecovery(`writing:work:${id}`);
      clearDraftRecovery(newKey);
      setRecoverable(null);
      setMessage(`Revision ${revision.revision_number} saved privately. Text, settings, images and claim notes are together.`);
    } catch (reason) { fail(reason, "The draft could not be saved. Your changes remain here.", "You have been signed out, so this was not saved. Your words are still here: sign in and they will be saved."); }
    finally { setBusy(false); }
  }
  function restore() {
    if (!recoverable) return;
    const { title, summary, body, claims: notes, key } = recoverable;
    setDraft(value => ({ ...(workId || openedManuscript ? value : initialDraft()), title, summary, body }));
    if (notes) setClaims(notes.length ? notes : [emptyClaim()]);
    // The restored words keep their own backup until they are saved.
    if (!workId && !openedManuscript) setNewKey(key);
    setApproved(false); setRecoverable(null); setStep(1);
    setMessage("Your unsaved words are back. Save privately to keep them.");
  }
  function forget() {
    if (!recoverable) return;
    clearDraftRecovery(recoverable.key);
    setRecoverable(workId || openedManuscript ? null : latestUnsavedPiece(newKey));
  }
  async function openSource(source: string) {
    const existing = works.find(work => work.canonical_slug === source);
    setBusy(true); setError(null); setClaimHint("");
    try {
      if (existing && await fetchWritingDraft(existing.id)) { await open(existing); return; }
      const next = await importPublishedEssay(source);
      setDraft(next); setSaved(emptyDraft()); setClaims([emptyClaim()]); setSavedClaims([emptyClaim()]);
      setWorkId(existing?.id ?? null); setSlug(source); setReleased(null); setApproved(false); setReviewed(""); setStep(1);
      setOpenedManuscript(source);
      const snapshot = readDraftRecovery(`writing:slug:${source}`);
      setRecoverable(hasRecoverableDiff(snapshot, next) ? snapshot : null);
      setMessage("Original text and artwork opened. Save privately to begin editing; publishing will update the existing reading address.");
      saveAttempt.current = null;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The source could not be opened."); }
    finally { setBusy(false); }
  }
  openSourceRef.current = openSource;
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); void saveRef.current(); } };
    window.addEventListener("keydown", shortcut); return () => window.removeEventListener("keydown", shortcut);
  }, []);
  async function publish() {
    if (!canPublish || !workId || !saved.revisionId) return;
    setBusy(true); setError(null);
    try {
      const release = await releaseSavedWriting(workId, saved.revisionId);
      setReleased({ id: release.id, number: release.release_number, series: saved.presentation?.series });
      setWithdrawReason("");
      setWorks(entries => entries.map(entry => entry.id === workId ? {
        ...entry,
        lifecycle_state: "released",
        latest_release_id: release.id ?? entry.latest_release_id,
        latest_release_number: release.release_number,
      } : entry));
      setApproved(false);
      setMessage(`Version ${release.release_number} is published on this website.`);
    }
    catch (reason) { fail(reason, "Publication could not be confirmed. Your private revision is saved; retrying will not duplicate the release."); }
    finally { setBusy(false); }
  }
  async function withdraw() {
    if (!workId || !released || !withdrawReason.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      let targetId = released.id;
      if (!targetId) {
        const history = await fetchWritingReleases(workId);
        targetId = history.find(entry => entry.release_number === released.number && entry.release_status === "released")?.id;
      }
      if (!targetId) throw new Error("The active release record could not be located for withdrawal.");
      await withdrawWritingRelease(targetId, withdrawReason.trim());
      const withdrawnNumber = released.number;
      setReleased(null);
      setWithdrawReason("");
      setWorks(entries => entries.map(entry => entry.id === workId ? { ...entry, lifecycle_state: "withdrawn", latest_release_id: null } : entry));
      setMessage(`Version ${withdrawnNumber} has been withdrawn from public reading. Your private draft remains intact here.`);
    } catch (reason) {
      fail(reason, "Withdrawal could not be completed.");
    } finally {
      setBusy(false);
    }
  }
  async function importFile(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    try {
      const text = await readManuscriptFile(file, true);
      const imported = importManuscript(text, file.name, revising ? { draft, claims } : { draft: initialDraft() });
      guard(() => {
        if (!revising) {
          setSlug(imported.slug); setSaved(initialDraft()); setSavedClaims([emptyClaim()]); setReleased(null);
        }
        setDraft(imported.draft);
        setClaims(imported.claims.length ? imported.claims : [emptyClaim()]);
        setApproved(false); setReviewed(""); setError(null);
        setMessage(revising ? "Revised manuscript imported. Review the text and claims, then save your private revision." : "Manuscript imported. Add its images, then save your private draft."); setStep(1);
      });
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The file could not be read."); }
    finally { setBusy(false); }
  }
  function edit(transform: (start: number, end: number) => MarkdownEdit) {
    const selection = editor.current?.getSelection() ?? { start: draft.body.length, end: draft.body.length };
    const result = transform(selection.start, selection.end); change({ body: result.value });
    requestAnimationFrame(() => editor.current?.setSelection(result.selectionStart, result.selectionEnd));
  }
  function insert(markdown: string) { edit((start, end) => insertMarkdownBlock(draft.body, start, end, markdown)); }
  function findPassage(statement: string) {
    const from = editor.current?.getSelection().end ?? 0;
    const passage = findUnmarked(draft.body, statement, from);
    if (!passage || !editor.current) return false;
    editor.current.setSelection(passage.from, passage.to);
    return true;
  }
  function markClaim() {
    const selection = editor.current?.getSelection();
    const statement = selection ? withoutKeyLineMarks(draft.body.slice(selection.start, selection.end)).replaceAll("==", "").trim() : "";
    if (!statement || statement.length > 10000) {
      setClaimHint(statement ? "Select a passage of 10,000 characters or fewer." : "Select a passage in the manuscript, then choose Mark as claim.");
      editor.current?.focus();
      return;
    }
    let index = claims.findIndex(claim => claim.statement.trim() === statement);
    if (index === -1) {
      const placeholder = claims.findIndex(claim => !hasClaimNote(claim));
      index = placeholder === -1 ? claims.length : placeholder;
      if (index >= 100) { setClaimHint("This manuscript has reached its limit of 100 claim notes."); return; }
      const next = [...claims];
      next[index] = { ...emptyClaim(), statement };
      setClaims(next);
      setApproved(false);
      setMessage(null);
    }
    setClaimHint("");
    setFocus(false);
    requestAnimationFrame(() => document.getElementById(`writing-claim-level-${index}`)?.focus());
  }

  return <StudioShell publication={isAmm ? "amm" : "dot"}>
    <div className="writing-desk">
      {isAmm ? (
        <StudioMasthead
          eyebrow="Private workspace · AMM"
          title="AMM writing studio"
          actions={<>
            <AmmButton variant="secondary" to="/amm" label="AMM" />
            <AmmButton variant="secondary" to="/studio/newsletter" label="AMM newsletter" />
          </>}
        />
      ) : (
        <StudioMasthead
          eyebrow="Writing · Essays and letters"
          title="Writing studio"
          actions={<AmmButton variant="secondary" to="/blog" target="_blank" rel="noreferrer" label="Public blog" endIcon={<ArrowUpRight />} />}
        />
      )}
      {import.meta.env.DEV && <p className="writing-environment">Development preview · drafts and publication use the API configured for this preview.</p>}
      {error && !workspace && <p role="alert" className="writing-error">{error}</p>}
      {!workspace ? <p role="status">{error ? "The workspace could not be opened. Reload after signing in to retry." : "Opening your workspace…"}</p> : <div className="writing-desk-layout">
        <aside className="writing-library"><details open={wideLibrary || !(search.has("work") || search.has("source"))}><summary>Your writing</summary><button type="button" className="dot-pill" disabled={busy} onClick={() => guard(() => void open(null))}><Plus aria-hidden="true" />New writing</button>
          {works.length > 1 && (
            <div className="writing-library-controls">
              <input
                type="search"
                aria-label="Filter your writing"
                value={libraryQuery}
                onChange={event => setLibraryQuery(event.target.value)}
                placeholder="Search title or slug…"
              />
              <div className="writing-library-filters" role="group" aria-label="Filter by status">
                {([
                  ["all", "All"],
                  ["released", "Published"],
                  ["draft", "Drafts"],
                  ["amm", "AMM"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={libraryFilter === key}
                    onClick={() => setLibraryFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!works.length && <p className="writing-hint">Your saved drafts will appear here.</p>}
          <ul>{works.filter(work => {
            if (libraryFilter === "released" && work.lifecycle_state !== "released") return false;
            if (libraryFilter === "draft" && work.lifecycle_state === "released") return false;
            if (libraryFilter === "amm" && work.series !== AMM.series && !work.canonical_slug.startsWith("amm-")) return false;
            const q = libraryQuery.trim().toLowerCase();
            if (!q) return true;
            const hay = `${work.latest_title ?? ""} ${work.canonical_slug} ${work.public_address ?? ""}`.toLowerCase();
            return hay.includes(q);
          }).map(work => {
            const label = work.latest_title?.trim() || work.canonical_slug.replaceAll("-", " ");
            const status = work.lifecycle_state === "released"
              ? (work.latest_release_number ? `Published · v${work.latest_release_number}` : "Published")
              : work.lifecycle_state === "withdrawn"
                ? "Withdrawn"
                : (work.latest_revision_number ? `Saved work · rev ${work.latest_revision_number}` : "Saved work");
            return <li key={work.id}><button type="button" disabled={busy} aria-current={workId === work.id ? "page" : undefined} onClick={() => guard(() => void open(work))}>{label}<span>{status}{work.series === AMM.series ? " · AMM" : ""}</span></button></li>;
          })}</ul>
        </details><details className="writing-source-library" open={wideLibrary && (search.get("series") === "amm" || !!search.get("source"))}><summary>AMM manuscripts</summary><p className="writing-hint">Open the existing work to revise it. Published versions stay intact.</p><ul>{ammLibrary.map(item => <li key={item.slug}><button type="button" disabled={busy} onClick={() => guard(() => void openSource(item.slug))}>{item.title}<span>{works.some(work => work.canonical_slug === item.slug) ? "Open saved work" : item.revision ? "Original · revision requested" : "Open source manuscript"}</span></button></li>)}</ul></details></aside>
        <div className="writing-workbench" aria-busy={busy}>
          <nav className="writing-pipeline" aria-label="Publishing steps">{steps.map(({ label, icon: Icon }, index) => <button type="button" key={label} disabled={busy} aria-label={`${index + 1}. ${label}`} aria-current={step === index ? "step" : undefined} onClick={() => go(index)}><span className="writing-step-icon"><Icon aria-hidden="true" /></span><span>{label}</span></button>)}</nav>
          {recoverable && step < 2 && (
            <div className="writing-recovery-bar" role="region" aria-label="Unsaved local backup">
              <span>{workId || openedManuscript
                ? "This browser holds words for this piece that were never saved."
                : `This browser holds a piece you never saved${recoverable.title.trim() ? `: “${recoverable.title.trim()}”` : ""}.`} Images are not part of it.</span>
              <div className="writing-actions">
                <button type="button" className="dot-pill" disabled={busy} onClick={() => guard(restore)}>Restore unsaved edits</button>
                <button type="button" className="writing-text-button" disabled={busy} onClick={forget}>Delete backup</button>
              </div>
            </div>
          )}
          <div className="writing-step-content">
            {step === 0 && <section className="writing-import">
              <Upload aria-hidden="true" /><h2>{revising ? "Bring in a revised manuscript." : "Start with your Markdown."}</h2>
              <p>{revising ? `Import revised text for “${draft.title}” and update any settings included in the file.` : "Open a Markdown or plain-text file, or restore a DOT draft backup."}</p>
              <div className="writing-actions">
                <label className="dot-reading-action writing-primary">Import manuscript
                  <input aria-label="Import manuscript" type="file" accept={MANUSCRIPT_IMPORT_TYPES} disabled={busy} className="sr-only"
                    onChange={event => { void importFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
                </label>
                <button type="button" className="dot-pill" disabled={busy} onClick={() => go(1)}>{revising ? "Return to editor" : "Write a blank draft"}</button>
              </div>
              <button type="button" className="writing-text-button" onClick={() => downloadText(exportManuscript(initialDraft(), [emptyClaim()]), "writing-template.md")}>Download Markdown template</button>
              <p className="writing-hint">Up to 2 MB. Attach image files in Edit. Saving a private revision and publishing it are separate steps.</p>
            </section>}
            {step === 1 && <div>
              {slug === "amm-chapter-one-the-leech" && <details className="writing-revision-brief"><summary>Chapter One · editorial revision</summary><p>Your direction: examine Western imperial history, white supremacy as an institutional ideology, and private power operating beyond the state. Preserve the original as an earlier edition.</p><blockquote>{CHAPTER_ONE_PROPOSAL}</blockquote><p>This proposed replacement changes two framing passages only. Review the rest of the chapter and its historical claims before releasing a new version.</p><button type="button" className="dot-pill" disabled={busy} onClick={() => { try { change({ body: proposeChapterOneRevision(draft.body) }); setMessage("Two framing passages revised in this private draft. Review the full chapter and claim notes before publication."); } catch (reason) { setError(reason instanceof Error ? reason.message : "Edit the current text directly."); } }}>Apply proposed framing to this draft</button></details>}
              <fieldset disabled={busy} className="writing-fields writing-title-field"><label>Title<input value={draft.title} maxLength={256} onChange={event => change({ title: event.target.value })} /></label></fieldset>
              <div className="writing-manuscript" inert={busy || undefined}><FocusFrame key={openedManuscript} active={focus} onExit={() => setFocus(false)}><div className="writing-format-tools" role="group" aria-label="Manuscript formatting">
                <button type="button" aria-label="Heading" onClick={() => edit((start, end) => prefixMarkdownLines(draft.body, start, end, "## ", "Heading"))}><Heading2 /></button><ManuscriptMarks editor={editor} disabled={busy} /><button type="button" aria-label="Bold" onClick={() => edit((start, end) => wrapMarkdownSelection(draft.body, start, end, "**", "**", "text"))}><Bold /></button><button type="button" aria-label="Italic" onClick={() => edit((start, end) => wrapMarkdownSelection(draft.body, start, end, "*", "*", "text"))}><Italic /></button><button type="button" aria-label="Link" onClick={() => edit((start, end) => wrapMarkdownSelection(draft.body, start, end, "[", "](https://)", "link text"))}><Link2 /></button>
                <button type="button" className="writing-mark-claim" onClick={markClaim}><TextQuote aria-hidden="true" />Mark as claim</button>
              </div>{claimHint && <p className="writing-claim-hint" role="status">{claimHint}</p>}<WriterTools marks fileSizeUnit="characters" editor={editor} value={draft.body} savedValue={saved.revisionId ? saved.body : undefined} focus={focus} onFocusChange={setFocus} disabled={busy} /><div className="writing-editor"><MarkdownManuscriptEditor ref={editor} value={draft.body} ariaLabel="Manuscript" marks onChange={body => change({ body })} /></div></FocusFrame></div>
              <WritingClaimsEditor claims={claims} onFindPassage={findPassage} onChange={value => { setClaims(value); setApproved(false); setMessage(null); }} disabled={busy} />
              <fieldset disabled={busy} className="writing-fields writing-publication-fields"><legend>Publication details</legend><label>Summary <span>(optional · 280 characters)</span><textarea value={draft.summary} maxLength={280} rows={3} onChange={event => change({ summary: event.target.value })} /></label>
                <div className="writing-field-row"><label>Format<select value={presentation.format} onChange={event => change({ presentation: { ...presentation, format: event.target.value as typeof presentation.format } })}><option value="essay">Essay</option><option value="case-study">Case study</option><option value="letter">Letter</option></select></label><label>Series <span>(optional)</span><input list="writing-series" value={presentation.series} maxLength={100} onChange={event => change({ presentation: { ...presentation, series: event.target.value } })} /><datalist id="writing-series"><option value={AMM.series} /></datalist></label></div>
                {!revising && <label>Draft identifier<input value={slug} placeholder={writingSlug(draft.title) || "my-new-piece"} maxLength={150} onChange={event => setSlug(writingSlug(event.target.value))} /><span>Used to find this piece in your workspace.</span></label>}
              </fieldset>
              <WritingArtwork draft={draft} disabled={busy} onChange={change} onInsert={insert} onImport={urls => urls.forEach(url => blobUrls.current.add(url))} onBusy={setBusy} />
            </div>}
            {step === 2 && <section aria-label="Publication preview" className={isAmm ? "book-surface amm-flame-scope" : "book-surface"}><div className="writing-preview-note"><Eye aria-hidden="true" /><p>Private preview of the manuscript and its claim ledger.</p></div><WritingPost draft={draft} facts={[null, "Private draft"]}><DraftClaimLedger claims={claims} /></WritingPost></section>}
            {step === 3 && <section className="writing-publish"><p className="dot-label">A deliberate release</p><h2>Ready for readers?</h2><p>Publish the saved version to your blog. Later edits stay private until you publish another version.</p>
              <ul className="writing-checklist"><li><Check aria-hidden="true" />{saved.revisionId && !dirty ? `Revision ${saved.revisionNumber} saved privately` : "Save your current changes before publishing"}</li><li><Eye aria-hidden="true" />{reviewed === currentSignature ? "Current version opened in Preview" : "Open Preview to review this version"}</li></ul>
              {issues.length > 0 && <div className="writing-readiness"><h3>Before publication</h3><ul>{issues.map(issue => <li key={issue}>{issue}</li>)}</ul><button type="button" className="writing-text-button" onClick={() => go(1)}>Return to Edit</button></div>}
              {claims.some(claim => claim.statement.trim()) && <details className="writing-release-claims"><summary>Review material claims</summary><DraftClaimLedger claims={claims} /></details>}
              <label className="writing-approval"><input type="checkbox" checked={approved} disabled={busy || dirty || !saved.revisionId || !!issues.length || reviewed !== currentSignature} onChange={event => setApproved(event.target.checked)} />I have reviewed this saved version and its material claims, and approve public release.</label>
              {isAmm ? <AmmButton variant="primary" disabled={!canPublish} onClick={() => void publish()} icon={<Upload />} label="Publish on this website" /> : <button type="button" className="dot-reading-action writing-primary" disabled={!canPublish} onClick={() => void publish()}><Upload aria-hidden="true" />Publish on this website</button>}
              <p className="writing-hint">The blog and reader update immediately. Search previews, RSS and the sitemap refresh with the next site build. Publishing here sends no email or social post.</p>
            </section>}
          </div>
          <div className="writing-save-dock">
          {error && <div role="alert" className="writing-error"><p>{error}</p>{signedOut && <button type="button" className="dot-pill" onClick={() => setSignInOpen(true)}>Sign in</button>}</div>}
          <div className="writing-save-bar"><div className="writing-save-state"><span className="writing-state-dot" data-dirty={dirty || undefined} /><span>{busy ? "Working…" : dirty ? "Unsaved changes" : saved.revisionId ? `Saved · revision ${saved.revisionNumber}` : "Private draft"}</span></div><div className="writing-actions">{isAmm ? <AmmButton disabled={busy} onClick={exportDraft} icon={<Download />} label="Download .md" /> : <button type="button" className="dot-pill" disabled={busy} onClick={exportDraft}><Download aria-hidden="true" />Download .md</button>}{isAmm ? <AmmButton variant="primary" disabled={!canSave} onClick={() => void save()} icon={<Save />} label="Save private revision" /> : <button type="button" className="dot-reading-action writing-primary" disabled={!canSave} onClick={() => void save()}><Save aria-hidden="true" />Save private revision</button>}{step > 0 && step < 3 && <button type="button" className="dot-pill" disabled={busy} onClick={() => go(step + 1)}>{steps[step + 1].label}<ArrowRight aria-hidden="true" /></button>}</div></div>
          </div>
          {dirty && <button type="button" disabled={busy} className="writing-text-button mt-4" onClick={() => setPending(() => () => { if (recoveryKey) clearDraftRecovery(recoveryKey); clearDraftRecovery(newKey); setRecoverable(null); setDraft(saved); setClaims(savedClaims); setApproved(false); setMessage(null); })}>Discard unsaved changes</button>}
          {message && <p role="status" className="writing-message">{message}</p>}
          {workId && released && <section className="writing-release">
            <WritingSharing key={workId} workId={workId} slug={slug} version={released.number} series={released.series}>{reference => <>
              <section className="writing-announce-bar" aria-labelledby="writing-announce-title">
                <div>
                  <h2 id="writing-announce-title">Announce by email</h2>
                  <p className="writing-hint">Prepare an email dispatch for this exact published version ({released.number}). You will preview and approve before sending.</p>
                </div>
                <div className="writing-actions">
                  {(!released.series || released.series === AMM.series) && (
                    <Link to={`/studio/newsletter?work=${encodeURIComponent(workId)}&list=amm`} className="dot-pill">
                      <Mail aria-hidden="true" />Email AMM subscribers
                    </Link>
                  )}
                  <Link to={`/studio/newsletter?work=${encodeURIComponent(workId)}&list=all`} className="dot-pill">
                    <Mail aria-hidden="true" />Email All-writing reader list
                  </Link>
                </div>
              </section>
              <HomeFeatureToggle workId={workId} />
              {(!released.series || released.series === AMM.series) && <HomeFeatureToggle workId={workId} surface="amm" />}
              <WritingDistribution workId={workId} reference={reference} number={released.number} automaticResult={null} />
              <details className="writing-withdraw">
                <summary>Withdraw version {released.number} from public reading</summary>
                <p className="writing-hint">Withdrawing replaces the public page with a transparent withdrawal notice while keeping your private draft intact here.</p>
                <form onSubmit={(event) => { event.preventDefault(); void withdraw(); }} className="writing-withdraw-form">
                  <label>Withdrawal reason
                    <input
                      value={withdrawReason}
                      maxLength={280}
                      required
                      placeholder="e.g., Correction pending in next edition"
                      onChange={event => setWithdrawReason(event.target.value)}
                    />
                  </label>
                  <button type="submit" className="dot-pill" disabled={busy || !withdrawReason.trim()}>
                    Withdraw version {released.number}
                  </button>
                </form>
              </details>
            </>}</WritingSharing>
          </section>}
        </div>
      </div>}
      {signInOpen && <SignIn onClose={() => setSignInOpen(false)} onSignedIn={() => { setSignInOpen(false); setSignedOut(false); setError(null); void saveRef.current(); }} />}
      <AlertDialog.Root open={!!pending} onOpenChange={open => { if (!open) setPending(null); }}><AlertDialog.Portal><AlertDialog.Overlay className="fixed inset-0 z-[80] bg-background/80" /><AlertDialog.Content className="appearance-ui-panel fixed left-1/2 top-1/2 z-[81] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded border border-border p-6"><AlertDialog.Title className="font-serif text-xl">Leave these unsaved changes?</AlertDialog.Title><AlertDialog.Description className="mt-3 text-sm">Save privately or download your Markdown before replacing this draft. Download attached images separately if you need a local copy.</AlertDialog.Description><div className="writing-actions mt-5"><AlertDialog.Cancel className="dot-pill">Keep editing</AlertDialog.Cancel><button type="button" className="dot-pill" onClick={exportDraft}>Download .md</button><AlertDialog.Action className="dot-pill" onClick={() => { pending?.(); setPending(null); }}>Discard and continue</AlertDialog.Action></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>
    </div>
  </StudioShell>;
}
