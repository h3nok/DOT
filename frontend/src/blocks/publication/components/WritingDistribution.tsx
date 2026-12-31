import { WritingConnections } from "./WritingConnections";
import { useEffect, useState } from "react";
import { fetchWritingDelivery } from "../../../services/OrchestratorWritingService";
import { fetchDistributionCopies, recordDistributionCopy, shareReleasedWritingOnLinkedIn, type DistributionCopy, type DistributionPlatform } from "../../../services/OrchestratorDistributionService";
import { writingExport } from "./writingExport";

const platforms: { id: DistributionPlatform; label: string; editor: string; openLabel: string; note: string }[] = [
  { id: "linkedin", label: "LinkedIn", editor: "https://www.linkedin.com/article/new/", openLabel: "Open LinkedIn editor", note: "Share the native link directly, copy an announcement post built from your marked key lines, or paste the complete piece into a LinkedIn article." },
  { id: "substack", label: "Substack", editor: "https://substack.com/home", openLabel: "Open Substack dashboard", note: "Open your publication dashboard and choose New post. Paste the complete formatted piece, then choose separately whether to send it to Substack subscribers." },
  { id: "medium", label: "Medium", editor: "https://medium.com/p/import", openLabel: "Open Medium editor", note: "Import the original URL in Medium to retain its source and canonical link, or paste the complete formatted piece. For a new release, allow up to 15 minutes for the site's importable HTML to rebuild." },
  { id: "youtube", label: "YouTube", editor: "https://studio.youtube.com/", openLabel: "Open YouTube Studio", note: "Copy ready-to-paste YouTube show notes and a pinned comment pointing viewers back to this piece, Book One or AMM, cited sources, and email signup." },
  { id: "x", label: "X", editor: "https://x.com/compose/post", openLabel: "Open X composer", note: "Copy a concise announcement or a numbered thread built strictly from your summary and marked key lines, pointing back to the canonical piece." },
  { id: "bluesky", label: "Bluesky", editor: "https://bsky.app/", openLabel: "Open Bluesky", note: "Copy a concise announcement or a numbered thread built strictly from your summary and marked key lines, pointing back to the canonical piece." },
];

export function WritingDistribution({ workId, number, reference = workId, automaticResult }: {
  workId: string;
  number: number;
  /** The readable address its copies point back to. */
  reference?: string;
  automaticResult?: DistributionCopy | null;
}) {
  const [piece, setPiece] = useState<ReturnType<typeof writingExport> | null>(null);
  const [copies, setCopies] = useState<DistributionCopy[]>([]);
  const [platform, setPlatform] = useState<DistributionPlatform>("substack");
  const [externalUrl, setExternalUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setPiece(null); setError(null); setMessage(null); setCopies([]);
    void fetchWritingDelivery(workId, number, abort.signal).then((source) => {
      if (!abort.signal.aborted) setPiece(writingExport(workId, number, source, reference));
    }).catch(() => { if (!abort.signal.aborted) setError("The published text could not be loaded for distribution. Your publication is still available at its own link."); });
    void fetchDistributionCopies(workId, number, abort.signal).then((entries) => {
      if (!abort.signal.aborted) setCopies(entries);
    }).catch(() => { /* Full-text export remains available without copy records. */ });
    return () => abort.abort();
  }, [workId, number, reference, attempt]);

  function remember(copy: DistributionCopy) {
    setCopies((entries) => [...entries.filter((entry) => entry.platform !== copy.platform), copy]);
  }
  useEffect(() => { if (automaticResult) remember(automaticResult); }, [automaticResult]);

  async function copy() {
    if (!piece) return;
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([piece.html], { type: "text/html" }), "text/plain": new Blob([piece.text], { type: "text/plain" }) })]);
        setMessage("Complete formatted piece copied. Paste it into the external editor and review before publishing.");
      } else {
        await navigator.clipboard.writeText(piece.text);
        setMessage("Complete piece copied as plain text. Review formatting in the external editor.");
      }
    } catch { setMessage("Clipboard unavailable. Download the complete piece below, or select the text in the export preview."); }
  }
  async function copyPlain(value: string, successText: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(successText);
    } catch {
      setMessage("Clipboard unavailable. Select and copy the text in the preview below.");
    }
  }
  function download(format: "html" | "md") {
    if (!piece) return;
    const url = URL.createObjectURL(new Blob([format === "html" ? piece.document : piece.markdown], { type: format === "html" ? "text/html;charset=utf-8" : "text/markdown;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `writing-version-${number}.${format}`; anchor.click(); URL.revokeObjectURL(url);
  }
  async function share() {
    setBusy(true); setError(null);
    try { remember(await shareReleasedWritingOnLinkedIn(workId, number)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The LinkedIn result could not be confirmed. Check your account before trying again."); }
    finally { setBusy(false); }
  }
  async function record() {
    setBusy(true); setError(null);
    try { remember(await recordDistributionCopy(workId, number, platform, externalUrl.trim())); setMessage("Published copy link saved for this version."); setExternalUrl(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The external link could not be saved."); }
    finally { setBusy(false); }
  }
  const selected = platforms.find((entry) => entry.id === platform)!;
  const linkedin = copies.find((entry) => entry.platform === "linkedin") ?? automaticResult;
  const shortPlatform = platform === "x" || platform === "bluesky";
  const openHref = !piece
    ? selected.editor
    : platform === "x"
      ? `https://x.com/intent/tweet?text=${encodeURIComponent(piece.shortPost)}`
      : platform === "bluesky"
        ? `https://bsky.app/intent/compose?text=${encodeURIComponent(piece.shortPost)}`
        : selected.editor;

  return <section aria-label={`Distribute published version ${number}`} className="mt-8 space-y-5">
    <div className="border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl">Distribute &amp; announce version {number}</h2>
        <a href={`/studio/newsletter?work=${encodeURIComponent(workId)}`} className="dot-pill">Send to reader list</a>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">These copies and announcement posts use the exact published version. Editing your draft does not change them.</p>
      {linkedin?.status === "published" && <p role="status" className="mt-3 text-sm">Shared on LinkedIn. <a href={linkedin.external_url!} target="_blank" rel="noopener noreferrer" className="underline">Open post</a></p>}
      {linkedin?.status === "recorded" && <p className="mt-3 text-sm">LinkedIn copy recorded. <a href={linkedin.external_url!} className="underline">Open copy</a></p>}
      {linkedin?.status === "failed" && <p role="status" className="mt-3 text-sm">The piece is published here. LinkedIn rejected the share; check the connection before retrying.</p>}
      {(linkedin?.status === "needs_review" || linkedin?.status === "sending") && <p role="status" className="mt-3 text-sm">The piece is published here. Check LinkedIn before sharing again; the external result has not been confirmed. If it appeared, save its link below.</p>}
      {error && <p role="alert" className="mt-3 text-sm">{error} {!piece && <button type="button" onClick={() => setAttempt((value) => value + 1)} className="underline">Try again</button>}</p>}
      {!piece ? !error && <p role="status" className="mt-4 text-sm">Preparing the published text…</p> : <>
        <nav aria-label="External publishing platforms" className="mt-5 flex flex-wrap gap-2">{platforms.map((entry) => <button key={entry.id} type="button" aria-pressed={platform === entry.id} aria-current={platform === entry.id ? "page" : undefined} onClick={() => { setPlatform(entry.id); setExternalUrl(""); setMessage(null); }} className={`dot-pill ${platform === entry.id ? "ring-2 ring-[color:var(--organism-accent-strong)] font-semibold" : ""}`}>{entry.label}</button>)}</nav>
        <p className="mt-4 text-sm text-muted-foreground">{selected.note}</p>
        {platform === "linkedin" && <details><summary className="min-h-11 cursor-pointer py-3 text-sm">LinkedIn connection</summary><WritingConnections connectionOnly /></details>}
        <div className="mt-4 flex flex-wrap gap-3">
          {platform === "youtube" ? (
            <>
              <button type="button" onClick={() => void copyPlain(piece.youtubeDescription, "YouTube description copied. Paste it into YouTube Studio and add chapter timestamps once uploaded.")} className="dot-pill">Copy YouTube description</button>
              <button type="button" onClick={() => void copyPlain(piece.youtubePinnedComment, "Pinned comment copied.")} className="dot-pill">Copy pinned comment</button>
            </>
          ) : shortPlatform ? (
            <>
              <button type="button" onClick={() => void copyPlain(piece.shortPost, `${selected.label} announcement copied.`)} className="dot-pill">Copy announcement post</button>
              <button type="button" onClick={() => void copyPlain(piece.threadText, `${selected.label} key-line thread copied.`)} className="dot-pill">Copy key-line thread</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => void copy()} className="dot-pill">Copy complete piece</button>
              {platform === "linkedin" && (
                <button type="button" onClick={() => void copyPlain(piece.linkedinPost, "LinkedIn announcement post copied.")} className="dot-pill">Copy announcement post</button>
              )}
            </>
          )}
          <a href={openHref} target="_blank" rel="noopener noreferrer" className="dot-pill">{selected.openLabel}</a>
          {platform === "linkedin" && (!linkedin || linkedin.status === "failed") && <button type="button" disabled={busy} onClick={() => void share()} className="dot-pill">Share released link on LinkedIn</button>}
        </div>
        {platform === "youtube" ? (
          <details className="mt-4"><summary className="min-h-11 cursor-pointer py-3 text-sm">Inspect YouTube description &amp; links</summary><label className="mt-2 block text-sm">YouTube show notes<textarea readOnly value={piece.youtubeDescription} className="mt-2 min-h-56 w-full border border-border bg-background p-3 font-mono text-sm" /></label><label className="mt-4 block text-sm">Pinned comment<textarea readOnly value={piece.youtubePinnedComment} className="mt-2 min-h-24 w-full border border-border bg-background p-3 font-mono text-sm" /></label></details>
        ) : shortPlatform ? (
          <details className="mt-4"><summary className="min-h-11 cursor-pointer py-3 text-sm">Inspect announcement &amp; key-line thread</summary><label className="mt-2 block text-sm">Single announcement post<textarea readOnly value={piece.shortPost} className="mt-2 min-h-28 w-full border border-border bg-background p-3 font-mono text-sm" /></label><label className="mt-4 block text-sm">Numbered thread (from your marked key lines)<textarea readOnly value={piece.threadText} className="mt-2 min-h-52 w-full border border-border bg-background p-3 font-mono text-sm" /></label></details>
        ) : (
          <details className="mt-4"><summary className="min-h-11 cursor-pointer py-3 text-sm">Export and inspect the complete piece</summary><div className="mt-2 flex flex-wrap gap-3"><button type="button" onClick={() => download("html")} className="dot-pill">Download HTML</button><button type="button" onClick={() => download("md")} className="dot-pill">Download Markdown</button></div>{platform === "linkedin" && <label className="mt-4 block text-sm">LinkedIn announcement post<textarea readOnly value={piece.linkedinPost} className="mt-2 min-h-40 w-full border border-border bg-background p-3 font-mono text-sm" /></label>}<label className="mt-4 block text-sm">Complete published text<textarea readOnly value={piece.markdown} className="mt-2 min-h-64 w-full border border-border bg-background p-3 font-mono text-sm" /></label></details>
        )}
        <form onSubmit={(event) => { event.preventDefault(); void record(); }} className="mt-5 border-t border-border pt-5"><label className="block text-sm">Published {selected.label} {platform === "youtube" ? "video" : shortPlatform ? "post" : "copy"} URL<input type="url" required value={externalUrl} maxLength={2048} onChange={(event) => setExternalUrl(event.target.value)} placeholder="https://…" className="mt-2 min-h-11 w-full rounded border border-border bg-background px-3 text-base" /></label><button type="submit" disabled={busy || !externalUrl.trim()} className="dot-pill mt-3">Save published copy link</button></form>
        {copies.filter((copy) => copy.platform !== "linkedin" && copy.external_url).map((copy) => <p key={copy.platform} className="mt-3 text-sm">{platforms.find((entry) => entry.id === copy.platform)?.label} copy recorded: <a href={copy.external_url!} target="_blank" rel="noopener noreferrer" className="break-all underline">Open copy</a></p>)}
      </>}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </div>
  </section>;
}
