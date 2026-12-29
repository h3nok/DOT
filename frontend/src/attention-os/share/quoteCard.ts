import type { Shared } from "./shared";

const WIDTH = 1200;
const HEIGHT = 630;
const PAD_X = 88;
const MAX_QUOTE_CHARS = 340;

function trimQuote(raw: string): string {
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (normalized.length <= MAX_QUOTE_CHARS) return normalized;
  const cut = normalized.slice(0, MAX_QUOTE_CHARS - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > MAX_QUOTE_CHARS * 0.65 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    const consumedWords = lines.join(" ").split(/\s+/).filter(Boolean).length;
    const rest = words.slice(consumedWords).join(" ");
    if (ctx.measureText(rest).width <= maxWidth) {
      lines.push(rest);
    } else {
      let fitted = rest;
      while (fitted.length > 4 && ctx.measureText(`${fitted}…`).width > maxWidth) {
        fitted = fitted.slice(0, -1).trimEnd();
      }
      lines.push(`${fitted}…`);
    }
  }
  return lines;
}

/**
 * Draws a 1200×630 signature-palette quote card locally in the browser and downloads it as a PNG.
 * Zero network calls, zero third-party services, zero tracking (L5, L7, L9).
 */
export async function downloadQuoteCard(
  quote: string,
  piece: Pick<Shared, "title" | "author">,
  url: string,
): Promise<boolean> {
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    return false;
  }
  if (!ctx || typeof ctx.fillText !== "function" || typeof ctx.measureText !== "function") return false;

  const isAmm = /\/amm(\/|$)|manifesto/i.test(`${url} ${piece.title}`);
  const paper = "#f6f1e7";
  const ink = "#232525";
  const muted = "#5e5a53";
  const accent = isAmm ? "#8e2e24" : "#285c4b";
  const hairline = "#ded6c6";

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Outer editorial hairline frame
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, WIDTH - 72, HEIGHT - 72);

  // Top signature accent rule & series label
  ctx.fillStyle = accent;
  ctx.fillRect(PAD_X, 82, 56, 4);
  ctx.font = '600 17px ui-monospace, "JetBrains Mono", Menlo, monospace';
  ctx.fillStyle = accent;
  ctx.fillText(
    isAmm ? "THE AMERICAN MILLENNIAL MANIFESTO" : "DIGITAL ORGANISM THEORY",
    PAD_X + 74,
    90,
  );

  // Quotation body
  const cleanQuote = `“${trimQuote(quote)}”`;
  const fontSize = cleanQuote.length > 210 ? 34 : cleanQuote.length > 130 ? 40 : 46;
  const lineHeight = Math.round(fontSize * 1.38);
  ctx.font = `500 ${fontSize}px "Source Serif 4", Georgia, Cambria, serif`;
  ctx.fillStyle = ink;
  const lines = wrapLines(ctx, cleanQuote, WIDTH - PAD_X * 2, 6);
  const startY = 168;
  lines.forEach((line, index) => {
    ctx.fillText(line, PAD_X, startY + index * lineHeight);
  });

  // Footer hairline + attribution + canonical domain
  ctx.fillStyle = hairline;
  ctx.fillRect(PAD_X, HEIGHT - 134, WIDTH - PAD_X * 2, 1);

  ctx.font = '600 22px "Source Serif 4", Georgia, serif';
  ctx.fillStyle = ink;
  const attribution = `${piece.author} · ${piece.title}`;
  const fittedAttribution = wrapLines(ctx, attribution, WIDTH - PAD_X * 2, 1)[0] ?? attribution;
  ctx.fillText(fittedAttribution, PAD_X, HEIGHT - 92);

  ctx.font = '400 17px ui-monospace, "JetBrains Mono", Menlo, monospace';
  ctx.fillStyle = muted;
  const displayAddress = url.replace(/^https?:\/\//, "").replace(/#.*$/, "").replace(/\/$/, "");
  ctx.fillText(displayAddress, PAD_X, HEIGHT - 60);

  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob((result) => resolve(result), "image/png");
    } else {
      resolve(null);
    }
  });
  if (!blob) return false;

  const slug = piece.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "passage";
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `${slug}-quote.png`;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
  return true;
}
