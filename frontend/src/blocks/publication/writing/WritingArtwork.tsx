import { useState, type DragEvent } from "react";
import { Download, ImagePlus, Trash2 } from "lucide-react";
import { emptyPresentation, type WritingDraft } from "../../../services/OrchestratorWritingService";
import { manuscriptImages } from "../../../attention-os/reader/manuscriptTree";
import { importArtwork } from "./manuscriptMedia";
import { DotButton, DotIconButton } from "../../../shared/DotButton";

export function WritingArtwork({ draft, disabled, onChange, onInsert, onImport, onBusy }: {
  draft: WritingDraft; disabled: boolean; onChange: (draft: Partial<WritingDraft>) => void;
  onInsert: (markdown: string) => void; onImport: (urls: string[]) => void; onBusy: (busy: boolean) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  // Shown beside the button, not at the top of the page, where a long manuscript hides it.
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const presentation = draft.presentation ?? emptyPresentation();
  const cover = presentation.cover;
  async function add(files: File[]) {
    if (!files.length) return;
    setLoading(true); onBusy(true); setNotice(null);
    try {
      const { assets, notes } = await importArtwork(files, draft);
      onImport(assets.map(asset => asset.src)); onChange({ assets: [...(draft.assets ?? []), ...assets] });
      const placed = new Set(manuscriptImages(draft.body).map(image => image.path));
      const next = assets.every(asset => placed.has(asset.path)) ? "Your text already places it; Preview shows it in place."
        : "Describe it below, then choose Insert in text to place it at your cursor. Preview shows it in place.";
      setNotice({ error: false, text: [`Attached ${assets.map(asset => asset.path).join(", ")}.`, ...notes, next].join(" ") });
    }
    catch (error) { setNotice({ error: true, text: error instanceof Error ? error.message : "The images could not be attached." }); }
    finally { setLoading(false); onBusy(false); }
  }
  async function download(src: string, path: string) {
    try {
      const response = await fetch(src, { credentials: "include" });
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = path.split("/").at(-1) ?? path; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setNotice({ error: true, text: "This image could not be downloaded. Your saved artwork is unchanged." }); }
  }
  function dropImages(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled || loading) return;
    const files = Array.from(event.dataTransfer?.files ?? []).filter(file => /\.(png|jpe?g|webp)$/i.test(file.name));
    if (files.length) void add(files);
  }
  return <section
    className="writing-artwork"
    aria-label="Post images"
    data-drop-active={dragging || undefined}
    onDragOver={event => {
      if (disabled || loading || !event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      if (!dragging) setDragging(true);
    }}
    onDragLeave={event => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      setDragging(false);
    }}
    onDrop={dropImages}
  >
    <div className="writing-section-heading"><div><h2>Images</h2><p>Banner and inline artwork. Drag and drop or choose PNG, JPEG or WebP; up to 750 KB each, 4 MB total.</p></div>
      <label className="dot-button" data-variant="secondary"><ImagePlus aria-hidden="true" />{loading ? "Adding images…" : "Add images"}<input aria-label="Add images" type="file" accept=".png,.jpg,.jpeg,.webp" multiple disabled={disabled || loading} className="sr-only" onChange={event => { void add(Array.from(event.target.files ?? [])); event.target.value = ""; }} /></label>
    </div>
    {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "writing-error" : "writing-message"}>{notice.text}</p>}
    {!draft.assets?.length && <p className="writing-hint">Attach the files named in your Markdown, or add an image and insert it below. A 1600 × 900 banner works well.</p>}
    <div className="writing-artwork-grid">{draft.assets?.map(asset => <fieldset disabled={disabled || loading} className="writing-artwork-card" key={asset.path}>
      <img src={asset.src} alt="" width={asset.width} height={asset.height} />
      <div className="writing-artwork-controls"><p className="writing-filename">{asset.path}</p><p className="writing-hint">{asset.width} × {asset.height} · {Math.ceil(asset.bytes / 1000)} KB</p>
        <label>Description for insertion<input value={descriptions[asset.path] ?? ""} maxLength={300} onChange={event => setDescriptions(value => ({ ...value, [asset.path]: event.target.value }))} /></label>
        <div className="writing-actions"><DotButton variant="secondary" disabled={!descriptions[asset.path]?.trim()} onClick={() => { onInsert(`![${descriptions[asset.path].replace(/[[\]\\]/g, "\\$&")}](${asset.path})`); setNotice({ error: false, text: `Inserted ${asset.path} at your cursor. Preview shows the image.` }); }} label="Insert in text" />
          <DotButton variant="secondary" aria-pressed={cover?.path === asset.path} onClick={() => onChange({ presentation: { ...presentation, cover: cover?.path === asset.path ? null : { path: asset.path, alt: descriptions[asset.path] ?? "", caption: "" } } })} label={cover?.path === asset.path ? "Remove banner" : "Use as banner"} />
          <DotIconButton variant="secondary" label={`Download ${asset.path}`} icon={<Download />} onClick={() => void download(asset.src, asset.path)} />
          <DotIconButton variant="secondary" label={`Remove ${asset.path}`} icon={<Trash2 />} onClick={() => onChange({ assets: draft.assets?.filter(item => item.path !== asset.path) })} />
        </div>
      </div>
    </fieldset>)}</div>
    {cover && <fieldset disabled={disabled} className="writing-banner-settings"><legend>Banner · {cover.path}</legend>
      <label>Banner description<input maxLength={300} value={cover.alt} onChange={event => onChange({ presentation: { ...presentation, cover: { ...cover, alt: event.target.value } } })} /></label>
      <label>Banner caption <span>(optional)</span><input maxLength={400} value={cover.caption} onChange={event => onChange({ presentation: { ...presentation, cover: { ...cover, caption: event.target.value } } })} /></label>
    </fieldset>}
  </section>;
}
