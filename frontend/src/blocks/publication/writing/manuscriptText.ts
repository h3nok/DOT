export const MAX_MANUSCRIPT_SIZE = 2_000_000;
export const MANUSCRIPT_TEXT_TYPES = ".md,.markdown,.txt";
export const MANUSCRIPT_IMPORT_TYPES = `${MANUSCRIPT_TEXT_TYPES},.json`;

export async function readManuscriptFile(file: File, allowBackup = false): Promise<string> {
  const accepted = (allowBackup ? MANUSCRIPT_IMPORT_TYPES : MANUSCRIPT_TEXT_TYPES).split(",");
  if (!accepted.some(extension => file.name.toLowerCase().endsWith(extension))) {
    throw new Error(allowBackup ? "Choose a Markdown file, a text file, or a DOT draft backup." : "Choose a .md, .markdown, or .txt file.");
  }
  if (file.size > MAX_MANUSCRIPT_SIZE) throw new Error("Choose a manuscript of 2 MB or less.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le"
    : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  let text: string;
  try { text = new TextDecoder(encoding, { fatal: true }).decode(bytes); }
  catch { throw new Error("Save the manuscript as UTF-8 text and choose it again."); }
  if (text.includes("\0")) throw new Error("Choose a plain-text or Markdown manuscript.");
  if (!text.trim()) throw new Error("The selected file is empty.");
  return text.replace(/\r\n?/g, "\n");
}

export function splitManuscriptMetadata(text: string) {
  if (!/^---[ \t]*\n/.test(text)) return null;
  const start = text.indexOf("\n") + 1;
  // A Markdown thematic break can also open a file. Look for a YAML mapping
  // (or an empty header) before treating this line as publication metadata.
  const first = /^[ \t]*([^#\s][^\n]*)/m.exec(text.slice(start))?.[1].trimEnd();
  if (!first || (first !== "---" && !first.startsWith("{") && !/^[^:]+:(?:\s|$)/.test(first))) return null;
  const close = /^---[ \t]*$/gm;
  close.lastIndex = start;
  const match = close.exec(text);
  if (!match) throw new Error("Close the metadata with a line containing --- before the manuscript.");
  if (match.index - start > 128_000) throw new Error("The metadata is too large. Keep the manuscript below the closing ---.");
  return { header: text.slice(start, match.index), body: text.slice(match.index + match[0].length).replace(/^\n/, "") };
}

export async function readManuscriptFragment(file: File) {
  const source = await readManuscriptFile(file);
  const metadata = /\.txt$/i.test(file.name) ? null : splitManuscriptMetadata(source);
  const text = metadata?.body ?? source;
  if (!text.trim()) throw new Error("The file contains no manuscript text to insert.");
  return { text, hasMetadata: Boolean(metadata) };
}
