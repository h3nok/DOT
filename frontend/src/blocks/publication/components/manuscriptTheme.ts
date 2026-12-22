import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { EditorView } from "codemirror";

const ink = "var(--foreground)";
const secondary = "var(--muted-foreground)";
const paper = "var(--background)";
const accent = "var(--public-rust)";

export const manuscriptHighlighting = syntaxHighlighting(HighlightStyle.define([
  { tag: tags.heading, color: ink, fontWeight: "700" },
  { tag: tags.strong, color: ink, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.link, tags.url], color: "var(--public-blue)", textDecoration: "underline", textUnderlineOffset: ".16em" },
  { tag: tags.monospace, color: ink, fontFamily: "var(--font-mono, monospace)" },
  { tag: [tags.processingInstruction, tags.punctuation, tags.contentSeparator, tags.meta], color: secondary },
]));

export const manuscriptTheme = EditorView.theme({
  "&": { height: "100%", backgroundColor: paper, color: ink },
  "&.cm-focused": { outline: "none" },
  "&::after": {
    content: '""',
    position: "absolute",
    insetBlockStart: 0,
    insetInline: 0,
    borderBlockStart: `var(--focus-ring-width) solid ${accent}`,
    transform: "scaleX(0)",
    transformOrigin: "left",
    transition: "transform var(--motion-base, 240ms) var(--motion-ease, ease)",
    zIndex: 1,
    pointerEvents: "none",
  },
  "&.cm-focused::after": {
    borderBlockStart: `var(--focus-ring-width) solid ${accent}`,
    transform: "scaleX(1)",
  },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "var(--book-reading-font, var(--font-serif))",
    fontSize: "calc(1.0625rem * var(--reading-scale, 1))",
    lineHeight: "1.75",
    scrollbarColor: "var(--public-rule-strong) transparent",
  },
  ".cm-content": {
    minHeight: "100%", maxWidth: "var(--reading-measure, 45rem)", marginInline: "auto",
    padding: "1.5rem clamp(1rem, 3.5vw, 2.5rem) 8rem", caretColor: ink,
  },
  ".cm-line": { padding: "0" },
  /* The page as a reader meets it (manuscriptLive.ts). */
  ".cm-heading": { fontFamily: "var(--font-serif)", lineHeight: "1.3", paddingBlockStart: ".6em" },
  ".cm-heading-2": { fontSize: "1.55em" },
  ".cm-heading-3": { fontSize: "1.2em" },
  ".cm-key-line": { color: accent, fontWeight: "650" },
  ".cm-held-line": { fontSize: "1.5em", lineHeight: "1.35", paddingBlock: ".35em", textWrap: "pretty" },
  ".cm-held-line .cm-key-line": { fontWeight: "550" },
  ".cm-callout, .cm-quote": { paddingInlineStart: "1.75rem" },
  ".cm-callout-label, .cm-callout-label *": { color: accent + " !important", fontFamily: "var(--font-sans, sans-serif)", fontSize: ".8125rem", fontWeight: "650" },
  ".cm-quote": { fontStyle: "italic" },
  ".cm-mark-syntax": { color: secondary, fontWeight: "400", fontStyle: "normal", fontSize: ".85em" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: ink },
  ".cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--public-blue) 28%, var(--background))",
  },
  // The band behind the words is ours, so the words keep their own ink; a forced palette sets both.
  ".cm-content ::selection, .cm-content::selection": { color: "currentColor" },
  "@media (forced-colors: active)": { ".cm-content ::selection, .cm-content::selection": { backgroundColor: "Highlight", color: "HighlightText" } },
  /* The search panel and its fields take the design system's hairline and field edge. */
  ".cm-panels": { backgroundColor: paper, color: ink, border: "none" },
  ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--public-rule)" },
  ".cm-panels.cm-panels-bottom": { borderTop: "1px solid var(--public-rule)" },
  ".cm-tooltip": {
    backgroundColor: paper,
    color: ink,
    border: "1px solid var(--public-rule)",
    borderRadius: "var(--primitive-radius-sm)",
    boxShadow: "var(--shadow-editorial)",
  },
  /* The palette floats, so it keeps an edge; its marks are set the way the page sets them. */
  ".cm-tooltip.cm-mark-palette": { padding: ".25rem", backgroundColor: "var(--surface-floating)", zIndex: 5, maxWidth: "calc(100vw - 2rem)" },
  ".cm-mark-palette-row": { display: "flex", flexWrap: "wrap", alignItems: "center" },
  ".cm-mark-palette-row[hidden]": { display: "none" },
  ".cm-mark-palette-callouts": { borderTop: "1px solid var(--public-rule)", marginTop: ".25rem", paddingTop: ".25rem" },
  ".cm-mark-palette button": { minHeight: "2.75rem", paddingInline: ".7rem", color: ink, fontFamily: "var(--font-sans, sans-serif)", fontSize: ".875rem", lineHeight: "1.2", borderRadius: "var(--primitive-radius-sm)" },
  ".cm-mark-palette button:hover:not(:disabled)": { backgroundColor: "var(--muted)" },
  ".cm-mark-palette button:disabled": { color: "color-mix(in srgb, var(--muted-foreground) 70%, var(--background))", cursor: "default" },
  ".cm-mark-palette button[aria-pressed=true]": { backgroundColor: "var(--muted)", fontWeight: "700" },
  ".cm-mark-palette .cm-palette-key": { color: accent, fontFamily: "var(--font-serif)", fontSize: "1rem", fontWeight: "650" },
  ".cm-mark-palette .cm-palette-held": { fontFamily: "var(--font-serif)", fontSize: "1.1875rem" },
  ".cm-mark-palette .cm-palette-callout": { fontWeight: "600" },
  ".cm-mark-palette .cm-palette-form": { fontFamily: "var(--font-serif)", fontSize: ".9375rem", fontWeight: "600" },
  ".cm-panels .cm-textfield, .cm-panels .cm-button": {
    background: paper,
    color: ink,
    border: "1px solid var(--public-rule-strong)",
    borderRadius: "var(--primitive-radius-sm)",
  },
  ".cm-panels .cm-textfield:focus-visible, .cm-panels .cm-button:focus-visible": {
    outline: "var(--focus-ring-width) solid " + accent,
    outlineOffset: "1px",
  },
  ".cm-searchMatch, .cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "color-mix(in srgb, var(--public-rust) 18%, transparent)", outline: "1px solid " + accent,
  },
});
