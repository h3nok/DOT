import { keyLineRanges, keyLinesForExport, withoutKeyLineMarks } from "../../../attention-os/reader/keyLines";
import { exportArtworkMarkdown } from "../writing/manuscriptMedia";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { author } from "../../../content/author";
import { pageUrl } from "../../../content/pageUrl";
import { openingWords } from "../../../content/publications/sharePreview";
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

function extractHeadings(markdown: string): string[] {
  return [...markdown.matchAll(/^#{2,3}\s+(.+)$/gm)]
    .map((match) => withoutKeyLineMarks(match[1]).replace(/[*_`[\]]/g, "").trim())
    .filter(Boolean);
}

function extractKeyLines(markdown: string): string[] {
  return keyLineRanges(markdown)
    .map((range: { text: string }) => withoutKeyLineMarks(range.text).replace(/[*_`[\]]/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function fitPost(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars - 1);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > maxChars * 0.6 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

export function writingExport(workId: string, number: number, source: { delivery: WritingDelivery; body: string }, reference = workId) {
  const manifest = source.delivery.manifest;
  if (!manifest || source.delivery.withdrawn || manifest.release.number !== number) throw new Error("Only the selected public release can be exported.");
  const url = pageUrl(writingRoute(reference, number));
  const canonicalPieceUrl = pageUrl(`/writing/${encodeURIComponent(reference)}`);
  const isAmm = manifest.presentation?.series === "The American Millennial Manifesto";
  const signupUrl = isAmm ? `${SITE_URL}/amm/editions#amm-subscribe` : `${SITE_URL}/readers`;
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
  const headings = extractHeadings(source.body);
  const markedLines = [...new Set(extractKeyLines(source.body))];
  const leadSummary = manifest.summary?.trim() || openingWords(source.body);
  const sourceUrls = [
    ...entries.flatMap(({ sources: claimSources }) => claimSources.map((item) => sourceHref(item.external_uri)).filter(Boolean)),
    ...generalSources.map((item) => sourceHref(item.external_uri)).filter(Boolean),
  ];
  const uniqueSourceUrls = [...new Set(sourceUrls)].slice(0, 8);
  const youtubeDescription = [
    manifest.title,
    manifest.summary ? `\n${manifest.summary}` : "",
    `\nRead the full piece (free, no account): ${canonicalPieceUrl}`,
    isAmm
      ? `Explore The American Millennial Manifesto: ${SITE_URL}/amm`
      : `Read Book One — Consciousness: A Digital Organism (free web & PDF): ${SITE_URL}/book/digital-organism-theory`,
    `Receive new writing & film dispatches by email: ${signupUrl}`,
    headings.length > 0 ? `\nSections covered:\n${headings.map((heading) => `• ${heading}`).join("\n")}` : "",
    uniqueSourceUrls.length > 0 ? `\nSources & references:\n${uniqueSourceUrls.map((href) => `• ${href}`).join("\n")}` : "",
    `\nWritten by ${author.name} · ${SITE_URL}`,
  ].filter(Boolean).join("\n") + "\n";

  const youtubePinnedComment = [
    `Read the full piece & sources (free, no account): ${canonicalPieceUrl}`,
    `Receive new writing & film dispatches by email: ${signupUrl}`,
  ].join("\n");

  const linkedinPost = [
    manifest.title,
    leadSummary ? `\n${leadSummary}` : "",
    markedLines.length > 0
      ? `\n${markedLines.slice(0, 4).map((line) => `“${line}”`).join("\n\n")}`
      : "",
    `\nFull piece (free, no account): ${canonicalPieceUrl}`,
    `Email dispatches: ${signupUrl}`,
  ].filter(Boolean).join("\n");

  const shortLead = markedLines[0] ? `“${markedLines[0]}”` : leadSummary;
  const shortBudget = Math.max(80, 275 - canonicalPieceUrl.length - 2);
  const shortBody = fitPost([manifest.title, shortLead].filter(Boolean).join(" — "), shortBudget);
  const shortPost = `${shortBody}\n${canonicalPieceUrl}`;

  const threadSegments = [
    [manifest.title, leadSummary].filter(Boolean).join("\n\n"),
    ...markedLines.slice(0, 5).map((line) => `“${line}”`),
    `Read the full piece (free, no account):\n${canonicalPieceUrl}\n\nEmail dispatches:\n${signupUrl}`,
  ];
  const threadText = threadSegments
    .map((segment, index) => `${index + 1}/${threadSegments.length} ${fitPost(segment, 265)}`)
    .join("\n\n");

  return {
    title: manifest.title,
    summary: manifest.summary,
    url,
    canonicalPieceUrl,
    markdown: `# ${manifest.title}\n\n${manifest.summary ? `${manifest.summary}\n\n` : ""}${markdown}`,
    html,
    document,
    text: `${manifest.title}\n\n${manifest.summary ? `${manifest.summary}\n\n` : ""}${complete(withoutKeyLineMarks(manuscript))}`,
    youtubeDescription,
    youtubePinnedComment,
    linkedinPost,
    shortPost,
    threadText,
  };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
