/**
 * What changed since the last save, paragraph by paragraph and then word by
 * word inside each rewritten paragraph. Paragraph-level matching keeps a long
 * chapter cheap to compare; word-level detail is computed only where needed.
 */

export type DiffPart = { kind: "same" | "added" | "removed"; text: string };
export type ParagraphChange =
  | { kind: "added" | "removed"; text: string }
  | { kind: "changed"; parts: DiffPart[] };

function lcsPairs<T>(a: T[], b: T[]): Array<[number, number]> {
  const cols = b.length + 1;
  const table = new Uint32Array((a.length + 1) * cols);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * cols + j] = a[i] === b[j] ? table[(i + 1) * cols + j + 1] + 1 : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { pairs.push([i, j]); i += 1; j += 1; }
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i += 1;
    else j += 1;
  }
  return pairs;
}

const MAX_WORD_TOKENS = 1500;

export function diffWords(before: string, after: string): DiffPart[] {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  if (a.length > MAX_WORD_TOKENS || b.length > MAX_WORD_TOKENS) {
    return [{ kind: "removed", text: before }, { kind: "added", text: after }];
  }
  const parts: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text; else parts.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  for (const [ai, bj] of lcsPairs(a, b)) {
    while (i < ai) push("removed", a[i++]);
    while (j < bj) push("added", b[j++]);
    push("same", a[ai]);
    i = ai + 1;
    j = bj + 1;
  }
  while (i < a.length) push("removed", a[i++]);
  while (j < b.length) push("added", b[j++]);
  return parts;
}

const paragraphs = (value: string) => value.split(/\n{2,}/).map(part => part.trim()).filter(Boolean);

export function diffManuscript(saved: string, current: string): ParagraphChange[] {
  const a = paragraphs(saved);
  const b = paragraphs(current);
  const changes: ParagraphChange[] = [];
  let i = 0;
  let j = 0;
  const flush = (ai: number, bj: number) => {
    const removed = a.slice(i, ai);
    const added = b.slice(j, bj);
    const paired = Math.min(removed.length, added.length);
    for (let k = 0; k < paired; k += 1) changes.push({ kind: "changed", parts: diffWords(removed[k], added[k]) });
    removed.slice(paired).forEach(text => changes.push({ kind: "removed", text }));
    added.slice(paired).forEach(text => changes.push({ kind: "added", text }));
  };
  for (const [ai, bj] of lcsPairs(a, b)) { flush(ai, bj); i = ai + 1; j = bj + 1; }
  flush(a.length, b.length);
  return changes;
}
