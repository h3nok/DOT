import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { sourceHref } from "../../../content/publications/claimLedger.js";
import { parseEvidenceChart } from "../../../attention-os/reader/evidenceChart";
import type { WritingAsset, WritingClaim, WritingDraft } from "../../../services/OrchestratorWritingService";

export const IMAGE_PATH = /^(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_-]*\.(?:png|jpg|jpeg|webp)$/;
interface MarkdownNode { type: string; url?: string; alt?: string; identifier?: string; children?: MarkdownNode[] }

export function manuscriptImages(body: string): Array<{ path: string; alt: string }> {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(body) as MarkdownNode;
  const definitions = new Map<string, string>();
  const images: MarkdownNode[] = [];
  function walk(node: MarkdownNode) {
    if (node.type === "definition" && node.identifier && node.url) definitions.set(node.identifier, node.url);
    if (node.type === "image" || node.type === "imageReference") images.push(node);
    node.children?.forEach(walk);
  }
  walk(tree);
  return images.map(node => ({ path: (node.url ?? definitions.get(node.identifier ?? "") ?? "").replace(/^\.\//, ""), alt: node.alt ?? "" }));
}

export function hasClaimNote(claim: WritingClaim): boolean {
  return !!(claim.statement || claim.level || claim.source || claim.locator || claim.origin !== "author_originated");
}

export function writingReadiness(draft: WritingDraft, claims: WritingClaim[]): string[] {
  const issues: string[] = [];
  if (!draft.title.trim()) issues.push("Add a title.");
  if (!draft.body.trim()) issues.push("Add your manuscript.");
  const tree = unified().use(remarkParse).parse(draft.body);
  for (const node of tree.children) {
    if (node.type === "code" && node.lang === "evidence-chart" && !parseEvidenceChart(node.value)) issues.push("Complete each figure’s title, period, units, values, cited sources, and limits.");
  }
  if (!claims.some(hasClaimNote)) issues.push("Declare the material claims in this piece.");
  for (const [index, claim] of claims.entries()) {
    if (!hasClaimNote(claim)) continue;
    if (!claim.statement.trim() || !claim.level) issues.push(`Finish claim ${index + 1}: statement and level.`);
    if (claim.origin === "sourced" && !sourceHref(claim.source)) issues.push(`Add a valid source URL for claim ${index + 1}.`);
  }
  const assets = new Map((draft.assets ?? []).map(asset => [asset.path, asset]));
  for (const image of manuscriptImages(draft.body)) {
    if (!assets.has(image.path)) issues.push(`Attach ${image.path || "the missing image"}, or remove its image markup.`);
    if (!image.alt.trim()) issues.push(`Describe ${image.path} inside ![...].`);
  }
  const cover = draft.presentation?.cover;
  if (cover) {
    const asset = assets.get(cover.path);
    if (!asset) issues.push(`Attach the banner: ${cover.path}.`);
    else if (asset.width < 1200 || asset.width / asset.height < 1.5 || asset.width / asset.height > 2.2) issues.push("Use a landscape banner at least 1200 px wide; 1600 × 900 works well.");
    if (!cover.alt.trim()) issues.push("Describe the banner image.");
  }
  return [...new Set(issues)];
}

export function imageMap(assets: WritingAsset[] = []) {
  return Object.fromEntries(assets.flatMap(asset => [asset.path, `./${asset.path}`].map(path => [path, { src: asset.src, width: asset.width, height: asset.height }])));
}

const MAX_IMAGE_BYTES = 750_000;
const MAX_TOTAL_BYTES = 4_000_000;
const MAX_SOURCE_BYTES = 40_000_000;
const MAX_EDGE = 6000;
const FIT_EDGE = 2400;
const MEDIA_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

const slugPart = (text: string) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9_-]+/g, "-").replace(/^[-_]+|[-_]+$/g, "");

/** A publishable path from whatever a camera, phone or screenshot tool named the file. */
export function artworkPath(name: string): string {
  const segments = name.split("/").filter(Boolean);
  const file = segments.pop() ?? "";
  const dot = file.lastIndexOf(".");
  const stem = slugPart(dot > 0 ? file.slice(0, dot) : file) || "image";
  return [...segments.map(slugPart).filter(Boolean), `${stem}.${dot > 0 ? file.slice(dot + 1).toLowerCase() : ""}`].join("/");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be opened. Choose a PNG, JPEG or WebP file."));
    image.src = src;
  });
}

/** Reduce an oversized image in the browser so it fits the publication limit. */
async function fitImage(image: HTMLImageElement, sourceType: string): Promise<{ blob: Blob; width: number; height: number } | null> {
  const types = sourceType === "image/jpeg" ? ["image/jpeg"] : ["image/webp", "image/jpeg"];
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  for (let edge = Math.min(longest, FIT_EDGE); edge >= Math.min(640, longest); edge = Math.floor(edge * 0.75)) {
    const width = Math.max(1, Math.round(image.naturalWidth * edge / longest));
    const height = Math.max(1, Math.round(image.naturalHeight * edge / longest));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    for (const type of types) {
      context.clearRect(0, 0, width, height);
      // JPEG has no transparency: paint paper first so clear areas do not turn black.
      if (type === "image/jpeg") { context.fillStyle = "#fff"; context.fillRect(0, 0, width, height); }
      context.drawImage(image, 0, 0, width, height);
      for (const quality of [0.86, 0.76, 0.66]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
        // A browser that cannot write this type silently returns PNG; skip it.
        if (blob?.type === type && blob.size <= MAX_IMAGE_BYTES) return { blob, width, height };
      }
    }
  }
  return null;
}

export interface ImportedArtwork { assets: WritingAsset[]; notes: string[] }

export async function importArtwork(files: File[], draft: WritingDraft): Promise<ImportedArtwork> {
  const current = draft.assets ?? [];
  if (current.length + files.length > 16) throw new Error("Keep at most 16 images in one post.");
  const wanted = [...new Set([...manuscriptImages(draft.body).map(image => image.path), ...(draft.presentation?.cover ? [draft.presentation.cover.path] : [])])];
  const imported: WritingAsset[] = [];
  const notes: string[] = [];
  try {
    for (const file of files) {
      const extension = /\.(png|jpe?g|webp)$/i.exec(file.name)?.[1].toLowerCase();
      if (!extension || file.size > MAX_SOURCE_BYTES) throw new Error(`${file.name}: choose a PNG, JPEG or WebP image under 40 MB.`);
      const safe = artworkPath(file.webkitRelativePath || file.name);
      const matches = wanted.filter(path => [file.name, safe.split("/").at(-1)].includes(path.split("/").at(-1)));
      let path = matches.length === 1 ? matches[0] : safe;
      let blob: Blob = file;
      const source = URL.createObjectURL(file);
      let width: number, height: number;
      try {
        const image = await loadImage(source);
        width = image.naturalWidth; height = image.naturalHeight;
        if (file.size > MAX_IMAGE_BYTES || width > MAX_EDGE || height > MAX_EDGE) {
          const fitted = await fitImage(image, MEDIA_TYPES[extension]);
          if (!fitted) throw new Error(`${file.name} could not be reduced under 750 KB. Export a smaller copy and add it again.`);
          ({ blob, width, height } = fitted);
          if (MEDIA_TYPES[path.split(".").at(-1) ?? ""] !== blob.type) path = path.replace(/\.[a-z]+$/, `.${EXTENSIONS[blob.type]}`);
          notes.push(`${file.name} was reduced to ${width} × ${height} (${Math.ceil(blob.size / 1000)} KB) to fit the 750 KB limit.`);
        }
      } finally { URL.revokeObjectURL(source); }
      if (!IMAGE_PATH.test(path)) throw new Error(`Rename ${file.name} using letters, numbers, hyphens or underscores.`);
      if ([...current, ...imported].some(asset => asset.path === path)) throw new Error(`${path} is already attached. Remove it before adding a replacement.`);
      const data = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (const byte of data) binary += String.fromCharCode(byte);
      imported.push({ path, src: URL.createObjectURL(blob), width, height, bytes: blob.size, data_base64: btoa(binary) });
    }
    if ([...current, ...imported].reduce((total, asset) => total + asset.bytes, 0) > MAX_TOTAL_BYTES) throw new Error("Images must total at most 4 MB per post. Remove one before adding more.");
    return { assets: imported, notes };
  } catch (error) {
    imported.forEach(asset => URL.revokeObjectURL(asset.src));
    throw error;
  }
}

/** Resolve artwork for portable copies without rewriting the author's prose. */
export function exportArtworkMarkdown(body: string, assets: WritingAsset[] = [], origin: string): string {
  const targets = new Map(assets.map(asset => [asset.path, new URL(asset.src, origin).href]));
  type PositionedNode = MarkdownNode & { title?: string; position?: { start: { offset: number }; end: { offset: number } }; children?: PositionedNode[] };
  const tree = unified().use(remarkParse).use(remarkGfm).parse(body) as PositionedNode;
  const edits: Array<{ start: number; end: number; value: string }> = [];
  function walk(node: PositionedNode) {
    const src = targets.get((node.url ?? "").replace(/^\.\//, ""));
    if (src && node.position && (node.type === "image" || node.type === "definition")) {
      const label = (node.type === "image" ? node.alt ?? "" : node.identifier ?? "").replace(/[[\]\\]/g, "\\$&");
      const title = node.title ? ` ${JSON.stringify(node.title)}` : "";
      edits.push({ start: node.position.start.offset, end: node.position.end.offset, value: node.type === "image" ? `![${label}](${src}${title})` : `[${label}]: ${src}${title}` });
    }
    node.children?.forEach(walk);
  }
  walk(tree);
  return edits.sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.value + text.slice(edit.end), body);
}
