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
    scrollbarColor: "color-mix(in oklab, var(--foreground) 26%, transparent) transparent",
  },
  ".cm-content": {
    minHeight: "100%", maxWidth: "var(--reading-measure, 45rem)", marginInline: "auto",
    padding: "1.5rem clamp(1rem, 3.5vw, 2.5rem) 8rem", caretColor: ink,
  },
  ".cm-line": { padding: "0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: ink },
  ".cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--public-blue) 28%, var(--background))",
  },
  ".cm-content ::selection, .cm-content::selection": { backgroundColor: "Highlight", color: "HighlightText" },
  ".cm-activeLine": {
    backgroundColor: "color-mix(in oklab, var(--foreground) 2.2%, transparent)",
    borderRadius: ".35rem",
  },
  ".cm-gutters": {
    backgroundColor: "transparent", border: "none", color: secondary,
    fontFamily: "var(--font-mono, monospace)", fontSize: ".72em",
    paddingInline: ".35rem .5rem",
  },
  ".cm-foldGutter": { width: "0", overflow: "hidden" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: ink, fontWeight: "600" },
  ".cm-foldGutter span": { color: secondary },
  ".cm-panels": {
    backgroundColor: "color-mix(in oklab, var(--foreground) 3.5%, var(--background))",
    color: ink,
    border: "none",
    boxShadow: "inset 0 1px 0 color-mix(in oklab, var(--foreground) 8%, transparent)",
  },
  ".cm-tooltip": {
    backgroundColor: paper,
    color: ink,
    border: "1px solid color-mix(in oklab, var(--foreground) 10%, transparent)",
    borderRadius: "var(--primitive-radius-sm, .35rem)",
    boxShadow: "var(--shadow-editorial)",
  },
  ".cm-panels .cm-textfield, .cm-panels .cm-button, .cm-foldPlaceholder": {
    background: "color-mix(in oklab, var(--foreground) 4%, var(--background))",
    color: ink,
    border: "1px solid color-mix(in oklab, var(--foreground) 12%, transparent)",
    borderRadius: "var(--primitive-radius-sm, .35rem)",
  },
  ".cm-panels .cm-textfield:focus-visible, .cm-panels .cm-button:focus-visible": {
    outline: "var(--focus-ring-width, 2px) solid " + accent,
    outlineOffset: "1px",
  },
  ".cm-searchMatch, .cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "color-mix(in srgb, var(--public-rust) 18%, transparent)", outline: "1px solid " + accent,
  },
});
