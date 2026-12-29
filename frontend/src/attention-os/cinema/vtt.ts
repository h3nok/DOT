export interface VttCue {
  index: number;
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(raw: string): number {
  const parts = raw.trim().split(":");
  if (parts.length === 3) {
    const hours = Number.parseInt(parts[0], 10);
    const mins = Number.parseInt(parts[1], 10);
    const secs = Number.parseFloat(parts[2].replace(",", "."));
    return hours * 3600 + mins * 60 + secs;
  }
  if (parts.length === 2) {
    const mins = Number.parseInt(parts[0], 10);
    const secs = Number.parseFloat(parts[1].replace(",", "."));
    return mins * 60 + secs;
  }
  return 0;
}

export function parseWebVtt(vttText: string): VttCue[] {
  const normalized = vttText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: VttCue[] = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim());
    if (!lines.length || lines[0].startsWith("WEBVTT") || lines[0].startsWith("NOTE")) {
      continue;
    }
    const arrowIndex = lines.findIndex((line) => line.includes("-->"));
    if (arrowIndex === -1) continue;

    const [startRaw, endAndSettings] = lines[arrowIndex].split("-->");
    const endRaw = (endAndSettings ?? "").trim().split(/\s+/)[0] ?? "";
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    const text = lines
      .slice(arrowIndex + 1)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;

    cues.push({
      index: cues.length,
      start,
      end,
      text,
    });
  }

  return cues;
}
