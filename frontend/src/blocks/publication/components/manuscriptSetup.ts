import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { defaultHighlightStyle, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { searchKeymap } from "@codemirror/search";
import { EditorState, type Extension } from "@codemirror/state";
import { drawSelection, dropCursor, highlightSpecialChars, keymap, rectangularSelection } from "@codemirror/view";

/*
 * A manuscript is prose, not code. CodeMirror's `basicSetup` is a code editor's kit: line
 * numbers, fold arrows, a shaded current line, bracket matching, auto-closed brackets and
 * quotes, and word completion. That set the author's page with a programmer's chrome.
 * This keeps what writing needs (undo history, selection, the drag-and-drop caret, visible
 * special characters, and in-editor search, which finds text beyond the visible lines) and
 * leaves the page bare, as the design system's surfaces are (shared/design-system/tokens.css).
 */
export const manuscriptSetup: Extension = [
  highlightSpecialChars(),
  history(),
  drawSelection(),
  dropCursor(),
  EditorState.allowMultipleSelections.of(true),
  indentOnInput(),
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  rectangularSelection(),
  keymap.of([...defaultKeymap, ...searchKeymap, ...historyKeymap]),
];
