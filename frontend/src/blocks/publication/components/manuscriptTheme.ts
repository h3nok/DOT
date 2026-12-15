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
  "&.cm-focused::after": {
    content: '""',
    position: "absolute",
    insetBlockStart: 0,
    insetInline: 0,
    borderBlockStart: `var(--focus-ring-width) solid ${accent}`,
    zIndex: 1,
    pointerEvents: "none",
  },
  ".cm-scroller": {
    overflow: "auto", fontFamily: "var(--book-reading-font, var(--font-serif))",
    fontSize: "calc(1.0625rem * var(--reading-scale, 1))", lineHeight: "1.75",
  },
  ".cm-content": {
    minHeight: "100%", maxWidth: "var(--reading-measure, 45rem)", marginInline: "auto",
    padding: "1.25rem clamp(.75rem, 3vw, 2rem) 5rem", caretColor: ink,
  },
  ".cm-line": { padding: "0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: ink },
  ".cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--public-blue) 28%, var(--background))",
  },
  ".cm-content ::selection, .cm-content::selection": { backgroundColor: "Highlight", color: "HighlightText" },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--foreground) 4%, transparent)" },
  ".cm-gutters": {
    backgroundColor: paper, border: "none", borderRight: "1px solid var(--border)", color: secondary,
    fontFamily: "var(--font-mono, monospace)", fontSize: ".75em",
  },
  ".cm-activeLineGutter": { backgroundColor: "var(--muted)", color: ink },
  ".cm-foldGutter span": { color: secondary },
  ".cm-panels, .cm-tooltip": { backgroundColor: paper, color: ink, borderColor: "var(--border)" },
  ".cm-panels .cm-textfield, .cm-panels .cm-button, .cm-foldPlaceholder": {
    background: "var(--muted)", color: ink, border: "1px solid var(--border)", borderRadius: ".25rem",
  },
  ".cm-searchMatch, .cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "color-mix(in srgb, var(--public-rust) 18%, transparent)", outline: "1px solid " + accent,
  },
});
