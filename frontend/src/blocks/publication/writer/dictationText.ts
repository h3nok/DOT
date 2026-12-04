/**
 * Turning spoken words into manuscript text. Pure so it can be tested without
 * a microphone, and shared by the local (Whisper) and browser engines.
 */

export type DictationEngine = "local" | "browser";

// Only unambiguous, multi-word commands: a writer may well write the word "period".
const STRUCTURE: Array<[RegExp, string]> = [
  [/[ \t]*\bnew paragraph\b[.,;:!?]?[ \t]*/gi, "\n\n"],
  [/[ \t]*\bnew line\b[.,;:!?]?[ \t]*/gi, "\n"],
];

// Whisper punctuates on its own; browser engines usually do not.
const PUNCTUATION: Array<[RegExp, string]> = [
  [/\s*\bquestion mark\b/gi, "?"],
  [/\s*\bexclamation (?:mark|point)\b/gi, "!"],
  [/\s*\bfull stop\b/gi, "."],
  [/\s*\bcomma\b/gi, ","],
];

const SENTENCE_END = /[.!?…]["'”’)\]]*\s*$/;

function capitalizeSentences(text: string): string {
  return text.replace(/([.!?…]["'”’)\]]*\s+|\n+)([a-z])/g, (_match, gap: string, letter: string) => `${gap}${letter.toUpperCase()}`);
}

/** Apply spoken commands and tidy spacing within one utterance. */
export function spokenToText(spoken: string, engine: DictationEngine): string {
  let text = spoken.replace(/[ \t]+/g, " ");
  for (const [pattern, replacement] of STRUCTURE) text = text.replace(pattern, replacement);
  if (engine === "browser") {
    for (const [pattern, replacement] of PUNCTUATION) text = text.replace(pattern, replacement);
  }
  text = text.replace(/[ \t]+([,.;:!?])/g, "$1").replace(/[ \t]*\n[ \t]*/g, "\n");
  return engine === "browser" ? capitalizeSentences(text) : text;
}

/**
 * Fit dictated text between what comes before and after the cursor: a space
 * where words would otherwise touch, a capital where a sentence begins.
 */
export function fitDictation(before: string, text: string, after: string): string {
  let insert = text.replace(/^[ \t]+/, "");
  if (!insert.trim() && !insert.includes("\n")) return "";
  const startsSentence = !before.trim() || SENTENCE_END.test(before) || /\n\s*$/.test(before);
  if (startsSentence) insert = insert.replace(/^(\s*)([a-z])/, (_m, gap: string, letter: string) => `${gap}${letter.toUpperCase()}`);
  if (before && !/\s$/.test(before) && /^[\p{L}\p{N}"'“‘(]/u.test(insert)) insert = ` ${insert}`;
  if (after && /^[\p{L}\p{N}]/u.test(after) && !/\s$/.test(insert)) insert = `${insert} `;
  return insert;
}
