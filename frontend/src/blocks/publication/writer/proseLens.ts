/**
 * A line editor's lens. It points at passages worth a second look and never
 * rewrites them: every word stays the author's.
 */

export type LensKind = "long-sentence" | "repetition" | "filler" | "passive" | "hedge";

export interface LensFinding {
  kind: LensKind;
  start: number;
  end: number;
  excerpt: string;
  note: string;
}

export const LENS_LABELS: Record<LensKind, string> = {
  "long-sentence": "Long sentence",
  repetition: "Repeated word",
  filler: "Filler",
  passive: "Passive voice",
  hedge: "Hedge",
};

const LONG_SENTENCE_WORDS = 40;
const REPEAT_WINDOW = 40;
const FILLERS = ["very", "really", "just", "actually", "basically", "quite", "rather", "somewhat", "simply", "literally"];
const HEDGES = ["perhaps", "arguably", "it seems", "in a sense", "sort of", "kind of", "to some extent"];
// Common words whose repetition is rarely a problem.
const STOP = new Set(("the a an and or but of to in on at by for with from as is are was were be been being it its this that these those " +
  "i you he she we they me him her us them my your his our their not no so if then than there here what which who whom whose " +
  "when where why how all any each more most other some such can could would should will may might must do does did has have had").split(" "));
const IRREGULAR_PARTICIPLES = "made|taken|given|seen|known|shown|done|written|told|found|held|kept|left|built|brought|thought|bought|caught|taught|felt|meant|paid|said|sold|sent|spent|lost|won|born|borne|driven|forgotten|hidden|chosen|broken|spoken|stolen|frozen";
const PASSIVE = new RegExp(`\\b(?:is|are|was|were|be|been|being)\\s+(?:\\w+ly\\s+)?(?:\\w+ed|${IRREGULAR_PARTICIPLES})\\b`, "gi");

/** Ranges that are not prose: front matter, code, math, comments, link targets. */
function maskNonProse(text: string): string {
  const blank = (match: string) => match.replace(/[^\n]/g, " ");
  return text
    .replace(/^---\n[\s\S]*?\n---(?=\n|$)/, blank)
    .replace(/```[\s\S]*?```/g, blank)
    .replace(/\$\$[\s\S]*?\$\$/g, blank)
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/`[^`\n]*`/g, blank)
    .replace(/\]\([^)\n]*\)/g, blank)
    .replace(/^:::.*$/gm, blank);
}

function excerpt(text: string, start: number, end: number, limit = 90): string {
  const value = text.slice(start, end).replace(/\s+/g, " ").trim();
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}

export function readProse(source: string): LensFinding[] {
  const text = maskNonProse(source);
  const findings: LensFinding[] = [];

  for (const sentence of text.matchAll(/[^.!?\n]+(?:[.!?]+|$)/gm)) {
    const words = sentence[0].match(/[\p{L}\p{N}’'-]+/gu) ?? [];
    if (words.length > LONG_SENTENCE_WORDS && sentence.index !== undefined) {
      const start = sentence.index + (sentence[0].length - sentence[0].trimStart().length);
      const end = sentence.index + sentence[0].trimEnd().length;
      findings.push({ kind: "long-sentence", start, end, excerpt: excerpt(source, start, end), note: `${words.length} words. Read it aloud; does it hold one breath?` });
    }
  }

  const seen = new Map<string, number>();
  let index = 0;
  for (const word of text.matchAll(/[\p{L}’']+/gu)) {
    const lower = word[0].toLowerCase().replace(/[’']s$/, "");
    if (word.index === undefined || lower.length < 4 || STOP.has(lower)) { index += 1; continue; }
    const last = seen.get(lower);
    if (last !== undefined && index - last <= REPEAT_WINDOW) {
      findings.push({ kind: "repetition", start: word.index, end: word.index + word[0].length, excerpt: word[0], note: `“${word[0]}” appears again within ${index - last} words.` });
    }
    seen.set(lower, index);
    index += 1;
  }

  for (const filler of FILLERS) {
    for (const match of text.matchAll(new RegExp(`\\b${filler}\\b`, "gi"))) {
      if (match.index === undefined) continue;
      findings.push({ kind: "filler", start: match.index, end: match.index + match[0].length, excerpt: match[0], note: "Does the sentence need it?" });
    }
  }
  for (const hedge of HEDGES) {
    for (const match of text.matchAll(new RegExp(`\\b${hedge.replace(/ /g, "\\s+")}\\b`, "gi"))) {
      if (match.index === undefined) continue;
      findings.push({ kind: "hedge", start: match.index, end: match.index + match[0].length, excerpt: match[0], note: "Is this uncertainty a claim level? Name it if so." });
    }
  }
  for (const match of text.matchAll(PASSIVE)) {
    if (match.index === undefined) continue;
    findings.push({ kind: "passive", start: match.index, end: match.index + match[0].length, excerpt: match[0], note: "Who acts here? Passive voice can hide the agent." });
  }

  return findings.sort((a, b) => a.start - b.start || a.end - b.end);
}

export interface WordStats {
  words: number;
  coreWords: number;
  depthPassages: number;
  readingMinutes: number;
  completeReadingMinutes: number;
}

const WORDS_PER_MINUTE = 220;
const countWords = (value: string) => (value.match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu) ?? []).length;

/** Word counts that agree with the reader: depth passages fold away from the core (ADR-0036). */
export function wordStats(source: string): WordStats {
  const lines = source.replace(/^---\n[\s\S]*?\n---(?=\n|$)/, "").split("\n");
  let depth = false;
  let depthPassages = 0;
  let core = 0;
  let all = 0;
  for (const line of lines) {
    if (/^:::[ \t]+depth\b/.test(line)) { depth = true; depthPassages += 1; continue; }
    if (depth && /^:::[ \t]*$/.test(line)) { depth = false; continue; }
    const count = countWords(line.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\]\([^)]*\)/g, "]"));
    all += count;
    if (!depth) core += count;
  }
  return {
    words: all,
    coreWords: core,
    depthPassages,
    readingMinutes: Math.max(1, Math.ceil(core / WORDS_PER_MINUTE)),
    completeReadingMinutes: Math.max(1, Math.ceil(all / WORDS_PER_MINUTE)),
  };
}
