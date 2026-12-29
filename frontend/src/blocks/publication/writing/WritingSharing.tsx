import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { FormField } from "../../../attention-os/forms/FormField";
import { ShareActions } from "../../../attention-os/share";
import { manuscriptImages } from "../../../attention-os/reader/manuscriptTree.js";
import { pageUrl } from "../../../content/pageUrl";
import { openingWords } from "../../../content/publications/sharePreview";
import {
  chooseWritingAddress, fetchWritingAddress, fetchWritingDelivery, writingCardUrl, type WritingAddress,
} from "../../../services/OrchestratorWritingService";
import { managedEssay, publicationRoute } from "./publicationBridge";
import { WritingShareReadiness } from "./WritingShareReadiness";
import "./writing-sharing.css";
import { DotButton } from "../../../shared/DotButton";

interface Preview { title: string; description: string; borrowed: boolean; image: { src: string; alt: string } }

/**
 * What a reader meets when someone sends them this piece: its picture, title and first words, and
 * the address they carry. The author sees it here before anyone else does, and can choose the
 * address; one that has been shared keeps working (ADR-0066).
 */
export function WritingSharing({ workId, slug, version, series, children }: {
  workId: string;
  slug: string;
  version: number;
  series?: string;
  /** The rest of the release tools, given the reference their links should carry. */
  children?: (reference: string) => ReactNode;
}) {
  const [address, setAddress] = useState<WritingAddress | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // A chapter that also stands in the site's own library keeps the address it was first printed at.
  const fixed = !!managedEssay(slug);

  useEffect(() => {
    const abort = new AbortController();
    void fetchWritingAddress(workId, abort.signal)
      .then((found) => { if (!abort.signal.aborted) setAddress(found); })
      .catch(() => { /* An older service has no addresses: the id still works everywhere. */ });
    return () => abort.abort();
  }, [workId]);
  useEffect(() => {
    const abort = new AbortController();
    setPreview(null);
    setProblem(null);
    void fetchWritingDelivery(workId, version, abort.signal).then(({ delivery, body }) => {
      if (abort.signal.aborted || !delivery.manifest) return;
      const { title, summary, presentation, assets = [] } = delivery.manifest;
      const shown = presentation?.cover ? { path: presentation.cover.path, alt: presentation.cover.alt } : manuscriptImages(body).find(({ path }) => assets.some((asset) => asset.path === path));
      const art = shown && assets.find((asset) => asset.path === shown.path);
      setPreview({
        title,
        description: summary || openingWords(body),
        borrowed: !summary,
        image: shown && art ? { src: art.src, alt: shown.alt } : { src: writingCardUrl(workId, version), alt: `Card with the title “${title}”` },
      });
    }).catch(() => { if (!abort.signal.aborted) setProblem("The preview could not be loaded. The published piece is not affected."); });
    return () => abort.abort();
  }, [workId, version]);

  const reference = address?.address ?? workId;
  const route = publicationRoute({ work_id: workId, work_slug: slug, address: address?.address });
  const url = pageUrl(route);

  return <>
    <Link to={route} target="_blank" rel="noreferrer">Read released version {version} ↗</Link>
    <section className="writing-sharing" aria-labelledby="writing-sharing-title">
      <h2 id="writing-sharing-title">When someone shares it</h2>
      <p className="writing-hint">This is what a message or a post shows. The picture is your artwork, or a card with the title when the piece has none.</p>
      {problem && <p role="status" className="writing-hint">{problem}</p>}
      {preview && <figure className="share-preview">
        <img src={preview.image.src} alt={preview.image.alt} width={1200} height={630} loading="lazy" decoding="async" />
        <figcaption>
          <span>{new URL(url).host}</span>
          <strong>{preview.title}</strong>
          <span>{preview.description}</span>
        </figcaption>
      </figure>}
      {preview?.borrowed && <p className="writing-hint">There is no summary, so the link shows the opening words. Add a summary in Edit and publish again to change them.</p>}
      {fixed
        ? <p className="writing-hint">Address: {url}</p>
        : address && <AddressForm key={address.address ?? ""} workId={workId} value={address} onChange={setAddress} />}
      {preview && <ShareActions url={url} title={preview.title} />}
    </section>
    <WritingShareReadiness key={route} workId={workId} route={route} version={version} series={series} />
    {children?.(reference)}
  </>;
}

/** Type freely; spaces and capitals become what an address can hold. */
const asAddress = (value: string) => value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-/, "").slice(0, 80);

function AddressForm({ workId, value, onChange }: { workId: string; value: WritingAddress; onChange: (next: WritingAddress) => void }) {
  const [typed, setTyped] = useState(value.address ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const wanted = typed.replace(/-$/, "");
  const base = `${new URL(pageUrl("/")).host}/writing/`;
  async function save() {
    setBusy(true);
    setMessage(null);
    try { onChange(await chooseWritingAddress(workId, wanted)); }
    catch (reason) { setMessage({ error: true, text: reason instanceof Error ? reason.message : "The address could not be changed." }); }
    finally { setBusy(false); }
  }
  return <form className="writing-address" onSubmit={(event) => { event.preventDefault(); void save(); }}>
    <FormField label="Address" hint={`${base}${wanted || "…"}${value.former.length ? ` · Earlier addresses still open it: ${value.former.join(", ")}` : ""}`}>
      {(control) => <input {...control} value={typed} disabled={busy} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(event) => { setTyped(asAddress(event.target.value)); setMessage(null); }} />}
    </FormField>
    <DotButton variant="secondary" type="submit" disabled={wanted.length < 3 || wanted === value.address} state={busy ? "working" : "idle"} label="Use this address" workingLabel="Saving…" />
    {message && <p role={message.error ? "alert" : "status"} className="writing-hint">{message.text}</p>}
  </form>;
}
