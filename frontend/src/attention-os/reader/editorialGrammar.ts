export type EditorialFormId =
  | "epistemic-key"
  | "claim-boundary"
  | "working-definition"
  | "distinction"
  | "model-statement"
  | "open-question"
  | "plain-language"
  | "cadence"
  | "said-and-done"
  | "ask-yourself";

export interface EditorialFormDefinition {
  id: EditorialFormId;
  label: string;
  purpose: string;
  /** The label must be a line of its own, so a quotation that opens with these words stays a quotation. */
  ownLine?: boolean;
}

export const EDITORIAL_FORMS: readonly EditorialFormDefinition[] = [
  {
    id: "working-definition",
    label: "Working definition",
    purpose: "Define a term without pretending the definition is final.",
  },
  {
    id: "distinction",
    label: "Keep this distinction",
    purpose: "Separate ideas a reader may otherwise collapse together.",
  },
  {
    id: "model-statement",
    label: "Model statement",
    purpose: "State one part of the framework in its cleanest form.",
  },
  {
    id: "claim-boundary",
    label: "Claim boundary",
    purpose: "Say precisely what the passage does and does not establish.",
  },
  {
    id: "open-question",
    label: "Open question",
    purpose: "Keep an unresolved question visible to the reader.",
  },
  {
    id: "plain-language",
    label: "In plain language",
    purpose: "Restate a dense idea in ordinary language.",
  },
  {
    id: "epistemic-key",
    label: "Epistemic key",
    purpose: "Orient the reader to several kinds of claims at once.",
  },
  {
    id: "cadence",
    label: "The model in one movement",
    purpose: "Give a sequence or synthesis deliberate visual rhythm.",
  },
  {
    id: "said-and-done",
    label: "Said and done",
    purpose: "What is said, then what is done, set side by side.",
    ownLine: true,
  },
  {
    id: "ask-yourself",
    label: "Ask yourself",
    purpose: "A question the reader answers before reading on.",
    ownLine: true,
  },
] as const;

/** The callouts an essay or letter uses, in menu order. Book One's other forms stay with the book. */
export const WRITING_CALLOUTS: readonly EditorialFormId[] = [
  "working-definition",
  "plain-language",
  "said-and-done",
  "ask-yourself",
];

const editorialFormById = new Map(
  EDITORIAL_FORMS.map((definition) => [definition.id, definition]),
);

export type ClaimLevel =
  | "observation"
  | "model"
  | "hypothesis"
  | "speculation";

export interface ClaimLevelDefinition {
  id: ClaimLevel;
  label: string;
  purpose: string;
}

export const CLAIM_LEVELS: readonly ClaimLevelDefinition[] = [
  {
    id: "observation",
    label: "Observation",
    purpose: "A reported pattern in experience or evidence.",
  },
  {
    id: "model",
    label: "Model",
    purpose: "A practical explanatory structure.",
  },
  {
    id: "hypothesis",
    label: "Hypothesis",
    purpose: "A proposition that still requires testing.",
  },
  {
    id: "speculation",
    label: "Speculation",
    purpose: "An explicitly tentative extension of the theory.",
  },
] as const;

export function editorialFormFromText(
  text: string,
): EditorialFormId | undefined {
  const normalized = text.trim().toLocaleLowerCase();
  return EDITORIAL_FORMS.find((definition) => {
    const label = definition.label.toLocaleLowerCase();
    if (!normalized.startsWith(label)) return false;
    return !definition.ownLine || /^:?[ \t]*(?:\n|$)/.test(normalized.slice(label.length));
  })?.id;
}

/**
 * The label that opens a post's callout, and how much of the text it takes. A post is written by
 * hand, so only a label that stands on its own names a callout; a quotation that happens to begin
 * with the same words stays a quotation, whole.
 */
export function calloutLabel(quoted: string): { form: EditorialFormId; length: number } | undefined {
  const opening = /^\s*\*\*([^*\n]+)\*\*:?[ \t]*\n?/.exec(quoted) ?? /^\s*([^\n]+)(?:\n|$)/.exec(quoted);
  const label = opening?.[1].trim().replace(/[:.]$/, "").toLocaleLowerCase();
  const form = EDITORIAL_FORMS.find((definition) => definition.label.toLocaleLowerCase() === label);
  return form && { form: form.id, length: opening![0].length };
}

export function editorialFormMarkdown(
  id: EditorialFormId,
  content = "",
): string {
  const definition = editorialFormById.get(id);
  if (!definition) return content;
  // Said and done names its two sides in the text itself, so they still read apart where the page's layout is lost.
  const words = id === "said-and-done" ? saidAndDone(content) : content.trim();
  const quotedContent = words
    .split("\n")
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n");

  return [
    `> **${definition.label}**`,
    ">",
    words ? quotedContent : "> ",
  ].join("\n");
}

function saidAndDone(content: string): string {
  const [said = "", ...done] = content.trim().split(/\n[ \t]*\n/);
  // An empty side keeps its space: bold only closes before one, so the words can follow at once.
  return `**Said:** ${said.trim()}\n\n**Done:** ${done.join("\n\n").trim()}`;
}

export function claimStatementMarkdown(
  level: ClaimLevel,
  content = "",
): string {
  const definition = CLAIM_LEVELS.find((candidate) => candidate.id === level);
  if (!definition) return content;
  return `**${definition.label}:**${content.trim() ? ` ${content.trim()}` : " "}`;
}

export function claimLevelFromLabel(label: string | null): ClaimLevel | undefined {
  if (!label) return undefined;
  const normalized = label.replace(/:$/, "").trim().toLocaleLowerCase();
  return CLAIM_LEVELS.find(
    (definition) => definition.label.toLocaleLowerCase() === normalized,
  )?.id;
}

/** Authored, numbered statements retain their exact label and reference code. */
export function numberedClaimStatement(text: string) {
  const match = text.match(/^((Observation|Definition|Bridge boundary|Ontological hypothesis|Architectural hypothesis)\s+[—–-]\s+(DOT-[A-Z]\d+):)\s+([\s\S]+)$/);
  if (!match) return null;
  const label = match[2];
  const kind = label === "Bridge boundary" ? "boundary" : label === "Definition" ? "definition" : label === "Observation" ? "observation" : "hypothesis";
  return {
    prefix: match[1], id: match[3], kind,
    claimLevel: kind === "observation" || kind === "hypothesis" ? kind : undefined,
  };
}
