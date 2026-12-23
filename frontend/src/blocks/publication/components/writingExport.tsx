import { keyLinesForExport, withoutKeyLineMarks } from "../../../attention-os/reader/keyLines";
import { exportArtworkMarkdown } from "../writing/manuscriptMedia";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { author } from "../../../content/author";
import { pageUrl } from "../../../content/pageUrl";
import { writingRoute, type WritingDelivery } from "../../../services/OrchestratorWritingService";
import { groupClaimSources, claimOriginLabel, sourceHref, type LedgerSource } from "../../../content/publications/claimLedger.js";

const SITE_URL = import.meta.env.VITE_SITE_URL || "https://dotheory.org";

// Claim notes are plain text, even when a selected passage contains Markdown.
function noteText(value: string, indent: string) {
  return value.replace(/([\\`*_~[\]<>#!|&])/g, "\\$1").replace(/\r?\n/g, `  \n${indent}`);
}

function referenceLine(source: LedgerSource, indent: string) {
  const href = sourceHref(source.external_uri);
  const text = href ? `<${href}>` : noteText(source.external_uri, indent);
  return [text, source.locator && noteText(source.locator, indent), source.relation !== "cites" && source.relation].filter(Boolean).join(" — ");
}

export function writingExport(workId: string, number: number, source: { delivery: WritingDelivery; body: string }, reference = workId) {
  const manifest = source.delivery.manifest;
  if (!manifest || source.delivery.withdrawn || manifest.release.number !== number) throw new Error("Only the selected public release can be exported.");
  const url = pageUrl(writingRoute(reference, number));
  const { entries, generalSources } = groupClaimSources(manifest.claims, manifest.sources);
  const claims = entries.map(({ claim, sources }) => [
    `- ${noteText(withoutKeyLineMarks(claim.statement), "  ")} (${claim.epistemic_level} · ${claimOriginLabel(claim.origin)})`,
    ...sources.map(source => `  - ${referenceLine(source, "    ")}`),
  ].join("\n")).join("\n");
  const sources = generalSources.map(source => `- ${referenceLine(source, "  ")}`).join("\n");
  const banner = manifest.presentation?.cover;
  const cover = banner && manifest.assets?.find(asset => asset.path === banner.path);
  const manuscript = exportArtworkMarkdown(source.body, manifest.assets, window.location.origin);
  const coverMarkdown = banner && cover ? `![${banner.alt.replace(/[[\]\\]/g, "\\$&")}](${new URL(cover.src, window.location.origin).href})${banner.caption ? `\n\n${banner.caption}` : ""}` : "";
  const complete = (body: string) => [coverMarkdown, body, `Originally published by ${author.name}: ${url}`, `Published version ${number}.`, ...(claims ? ["## Claim ledger", claims] : []), ...(sources ? ["## Sources", sources] : [])].join("\n\n") + "\n";
  // Key lines travel as bold and quotations: the places a piece is pasted into do not know the mark.
  const markdown = complete(keyLinesForExport(manuscript));
  const transformUrl = (value: string) => {
    const safe = defaultUrlTransform(value);
    return safe.startsWith("/") && !safe.startsWith("//") ? new URL(safe, SITE_URL).href : safe;
  };
  const bodyHtml = renderToStaticMarkup(<ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} urlTransform={transformUrl}>{markdown}</ReactMarkdown>);
  const html = renderToStaticMarkup(<><h1>{manifest.title}</h1>{manifest.summary && <p>{manifest.summary}</p>}<div dangerouslySetInnerHTML={{ __html: bodyHtml }} /></>);
  const document = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(manifest.title)}</title><link rel="canonical" href="${escapeHtml(url)}"></head><body>${html}</body></html>\n`;
  return { title: manifest.title, summary: manifest.summary, url, markdown: `# ${manifest.title}\n\n${manifest.summary ? `${manifest.summary}\n\n` : ""}${markdown}`, html, document, text: `${manifest.title}\n\n${manifest.summary ? `${manifest.summary}\n\n` : ""}${complete(withoutKeyLineMarks(manuscript))}` };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
