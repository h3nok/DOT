import { useId, useRef, useState, type Ref } from "react";
import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import "./explainer.css";
import "./artwork.css";
import { DotIconButton } from "../../shared/DotButton";

export interface ExplainerImage {
  sources?: readonly { type: string; srcset: string }[];
  fallback: string;
  /** Full-resolution image, loaded only when the reader opens the viewer. */
  full?: string;
  title: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  caption?: string;
}

interface ArtworkGuide {
  action: string;
  caption: string;
  credit: string;
  points: readonly { label: string; meaning: string; x: number; y: number }[];
}

/** Frameless artwork with a reader-controlled, keyboard-accessible detail view. */
export function Artwork({ image, priority = false, imageRef, guide }: {
  image: ExplainerImage;
  priority?: boolean;
  imageRef?: Ref<HTMLImageElement>;
  guide?: ArtworkGuide;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState(0);
  const showGuide = guide && !expanded;
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const open = () => {
    setSelected(0);
    setLoading(true);
    setFailed(false);
    setOpened(true);
    dialog.current?.showModal();
  };
  return <figure className="explainer-artwork">
    <button type="button" className="explainer-artwork-open" onClick={open} aria-label={guide?.action ?? `Inspect ${image.title}`} aria-haspopup="dialog">
      <picture>
        {image.sources?.map(source => <source key={source.type} type={source.type} srcSet={source.srcset} sizes={image.sizes ?? "100vw"} />)}
        <img ref={imageRef} src={image.fallback} alt={image.alt} width={image.width} height={image.height} decoding="async" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} />
      </picture>
      <span className="explainer-artwork-hint"><Maximize2 aria-hidden="true" /> {guide?.action ?? "Inspect illustration"}</span>
    </button>
    {image.caption && <figcaption>{image.caption}</figcaption>}
    <dialog ref={dialog} className="explainer-art-dialog" data-guided={showGuide || undefined} aria-labelledby={title} onClose={() => { setOpened(false); setExpanded(false); }}>
      <div className="explainer-art-toolbar">
        <h2 id={title}>{image.title}</h2>
        <button type="button" aria-pressed={expanded} onClick={() => { setExpanded(value => !value); viewport.current?.scrollTo(0, 0); }}>
          {expanded ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />} {expanded ? "Fit image" : "Zoom in"}
        </button>
        <DotIconButton label="Close illustration" icon={<X />} onClick={() => dialog.current?.close()} />
      </div>
      <div ref={viewport} className="explainer-art-viewport" data-expanded={expanded || undefined} tabIndex={0} aria-label="Illustration. When zoomed, scroll to inspect details.">
        {opened && <>
          {loading && <p className="explainer-art-status" role="status">Loading illustration…</p>}
          {failed ? <p className="explainer-art-status" role="status">The full-size image could not load. <a href={image.fallback} target="_blank" rel="noreferrer">Open the smaller image</a></p> :
            <div className="explainer-art-plate" style={showGuide ? { width: `min(100cqw, ${100 * image.width / image.height}cqh)` } : undefined}>
              <img src={image.full ?? image.fallback} alt={image.alt} width={image.width} height={image.height} decoding="async" onLoad={() => setLoading(false)} onError={() => { setLoading(false); setFailed(true); }} />
              {showGuide && !loading && guide.points.map(({ label, x, y }, index) =>
                <button type="button" key={index} className="explainer-art-pin" style={{ left: `${x}%`, top: `${y}%` }}
                  aria-label={`${index + 1}. ${label}`} aria-pressed={selected === index} onClick={() => setSelected(index)}>
                  <span>{index + 1}</span>
                </button>)}
            </div>}
        </>}
      </div>
      {opened && showGuide && <div className="explainer-art-guide">
        <p className="explainer-art-intro">{guide.caption}</p>
        <div className="explainer-art-key">
          {guide.points.map(({ label }, index) =>
            <button type="button" key={index} aria-pressed={selected === index} onClick={() => setSelected(index)}>
              <span aria-hidden="true">{index + 1}</span>{label}
            </button>)}
        </div>
        <div className="explainer-art-meaning" aria-live="polite" aria-atomic="true">
          <h3>{guide.points[selected].label}</h3>
          <p>{guide.points[selected].meaning}</p>
        </div>
      </div>}
      <p className="explainer-art-caption">{guide?.credit ?? image.caption ?? image.alt}</p>
    </dialog>
  </figure>;
}
