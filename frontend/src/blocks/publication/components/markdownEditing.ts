export interface MarkdownEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
  /** The edit set several stretches at once: leave them selected, so the same act can undo it. */
  keepSelection?: true;
}

function withBlockSpacing(
  source: string,
  start: number,
  end: number,
  block: string,
): MarkdownEdit {
  const prefix = source.slice(0, start);
  const suffix = source.slice(end);
  const before = prefix.length > 0 && !prefix.endsWith("\n\n") ? (prefix.endsWith("\n") ? "\n" : "\n\n") : "";
  const after = suffix.length > 0 && !suffix.startsWith("\n\n") ? (suffix.startsWith("\n") ? "\n" : "\n\n") : "";
  const insertion = `${before}${block}${after}`;
  const contentOffset = insertion.indexOf(block) + block.length;

  return {
    value: `${prefix}${insertion}${suffix}`,
    selectionStart: start + contentOffset,
    selectionEnd: start + contentOffset,
  };
}

export function insertMarkdownBlock(
  source: string,
  start: number,
  end: number,
  block: string,
): MarkdownEdit {
  return withBlockSpacing(source, start, end, block);
}

export function wrapMarkdownSelection(
  source: string,
  start: number,
  end: number,
  before: string,
  after: string,
  fallback: string,
): MarkdownEdit {
  const selected = source.slice(start, end) || fallback;
  const value = `${source.slice(0, start)}${before}${selected}${after}${source.slice(end)}`;
  const selectionStart = start + before.length;
  return {
    value,
    selectionStart,
    selectionEnd: selectionStart + selected.length,
  };
}

export function prefixMarkdownLines(
  source: string,
  start: number,
  end: number,
  prefix: string,
  fallback: string,
): MarkdownEdit {
  const selected = source.slice(start, end) || fallback;
  const transformed = selected
    .split("\n")
    .map((line) => `${prefix}${line}`)
    .join("\n");
  const edit = withBlockSpacing(source, start, end, transformed);
  const insertionStart = edit.value.indexOf(transformed, start);
  return {
    ...edit,
    selectionStart: insertionStart + prefix.length,
    selectionEnd: insertionStart + transformed.length,
  };
}

/** True when pasted text is a single HTTP/HTTPS URL with no whitespace. */
export function isStandaloneHttpUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Wrap selected prose in a Markdown link when pasting a standalone URL over a
 * non-empty text selection; return null to let ordinary paste proceed.
 */
export function pasteUrlOverSelection(
  source: string,
  selectionStart: number,
  selectionEnd: number,
  pastedText: string,
): MarkdownEdit | null {
  if (selectionEnd <= selectionStart) return null;
  if (!isStandaloneHttpUrl(pastedText)) return null;
  const selected = source.slice(selectionStart, selectionEnd);
  if (!selected.trim() || /\n/.test(selected) || isStandaloneHttpUrl(selected)) return null;
  const before = source.slice(0, selectionStart);
  const after = source.slice(selectionEnd);
  if (before.endsWith("](") || before.endsWith("[") || after.startsWith("](")) return null;

  const url = pastedText.trim();
  const replacement = `[${selected}](${url})`;
  const cursor = selectionStart + replacement.length;
  return {
    value: `${before}${replacement}${after}`,
    selectionStart: cursor,
    selectionEnd: cursor,
  };
}

function insideMaskedRegion(beforeCursor: string): boolean {
  const frontMatter = /^---\n[\s\S]*?(?:\n---(?=\n|$)|$)/.exec(beforeCursor);
  if (frontMatter && frontMatter[0].length === beforeCursor.length && !beforeCursor.endsWith("---")) {
    return true;
  }
  const fenceMatches = beforeCursor.match(/^(?:```|~~~)/gm);
  if (fenceMatches && fenceMatches.length % 2 === 1) return true;
  const mathMatches = beforeCursor.match(/\$\$/g);
  if (mathMatches && mathMatches.length % 2 === 1) return true;
  const currentLine = beforeCursor.slice(beforeCursor.lastIndexOf("\n") + 1);
  const backticks = currentLine.match(/`/g);
  if (backticks && backticks.length % 2 === 1) return true;
  return false;
}

/**
 * Detect whether typing `-` right after `beforeCursor` should turn `--` into
 * an em-dash `—` in running prose while leaving `---` rules and code untouched.
 */
export function shouldConvertDoubleHyphenToEmDash(beforeCursor: string): boolean {
  if (!beforeCursor.endsWith("-") || beforeCursor.endsWith("--")) return false;
  if (insideMaskedRegion(beforeCursor)) return false;
  const lineStart = beforeCursor.lastIndexOf("\n") + 1;
  const lineBeforeSecondHyphen = beforeCursor.slice(lineStart, -1);
  if (!lineBeforeSecondHyphen.trim()) return false;
  const charBeforeHyphen = beforeCursor.at(-2) ?? "";
  return /[\p{L}\p{N}"”’')\].,;:!?]/u.test(charBeforeHyphen);
}

/**
 * Restore `---` when the user types a third hyphen immediately after an auto-
 * converted `—` (or wants a triple-hyphen delimiter).
 */
export function shouldExpandEmDashPlusHyphen(beforeCursor: string): boolean {
  if (!beforeCursor.endsWith("—")) return false;
  return !insideMaskedRegion(beforeCursor);
}
