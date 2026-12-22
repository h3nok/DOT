import { EditorView } from "codemirror";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { Compartment } from "@codemirror/state";
import { manuscriptSetup } from "./manuscriptSetup";
import { manuscriptTheme, manuscriptHighlighting } from "./manuscriptTheme";
import { manuscriptLive } from "./manuscriptLive";
import { manuscriptPalette, pointedAtWords, type MarkEdit } from "./manuscriptPalette";
import { toggleKeyLine } from "./manuscriptMarks";
import {
  pasteUrlOverSelection,
  prefixMarkdownLines,
  shouldConvertDoubleHyphenToEmDash,
  shouldExpandEmDashPlusHyphen,
  wrapMarkdownSelection,
  type MarkdownEdit,
} from "./markdownEditing";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

export interface MarkdownManuscriptEditorHandle {
  focus: () => void;
  getSelection: () => { start: number; end: number };
  setSelection: (start: number, end: number) => void;
  /**
   * Replace the selection with text built from its surroundings, as one
   * undoable edit that leaves the cursor after the insertion.
   */
  insertAtSelection: (build: (before: string, after: string) => string, userEvent?: "input.dictation" | "input.paste") => void;
  /** Apply one of the author's marks to the selection or the cursor's sentence, as one undoable edit. False when it has no place there. */
  applyMark: (edit: MarkEdit) => boolean;
}

interface MarkdownManuscriptEditorProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  /** Offer key lines, held lines and callouts, for pages the Reader sets (essays, letters, book sections). */
  marks?: boolean;
  /** Whether the page shows key lines and callouts. Plain page copy does not, so there their signs stay in view. */
  showsMarks?: boolean;
}

function applyMark(view: EditorView, edit: MarkEdit): boolean {
  const source = view.state.doc.toString();
  const { from, to } = view.state.selection.main;
  const marked = edit(source, from, to);
  // Leave the cursor at the end of the words, so the mark is seen and the same key takes it off again.
  if (marked.value !== source) applyMinimalEdit(view, source, marked.keepSelection ? marked : { ...marked, selectionStart: marked.selectionEnd }, "input.format");
  view.focus();
  return marked.value !== source;
}

function applyMinimalEdit(
  view: EditorView,
  current: string,
  edit: MarkdownEdit,
  userEvent: string,
) {
  let start = 0;
  const maxPrefix = Math.min(current.length, edit.value.length);
  while (start < maxPrefix && current.charCodeAt(start) === edit.value.charCodeAt(start)) {
    start += 1;
  }
  let endCurrent = current.length;
  let endNext = edit.value.length;
  while (
    endCurrent > start &&
    endNext > start &&
    current.charCodeAt(endCurrent - 1) === edit.value.charCodeAt(endNext - 1)
  ) {
    endCurrent -= 1;
    endNext -= 1;
  }
  view.dispatch({
    changes: { from: start, to: endCurrent, insert: edit.value.slice(start, endNext) },
    selection: { anchor: edit.selectionStart, head: edit.selectionEnd },
    scrollIntoView: true,
    userEvent,
  });
}

function dispatchFormattingKey(event: KeyboardEvent, view: EditorView): boolean {
  if (event.isComposing || event.keyCode === 229) return false;
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return false;
  const key = event.key.toLowerCase();
  const { from, to } = view.state.selection.main;
  const docText = view.state.doc.toString();

  if (!event.shiftKey && key === "b") {
    event.preventDefault();
    applyMinimalEdit(
      view,
      docText,
      wrapMarkdownSelection(docText, from, to, "**", "**", "text"),
      "input.format",
    );
    return true;
  }
  if (!event.shiftKey && key === "i") {
    event.preventDefault();
    applyMinimalEdit(
      view,
      docText,
      wrapMarkdownSelection(docText, from, to, "*", "*", "text"),
      "input.format",
    );
    return true;
  }
  if (!event.shiftKey && key === "k") {
    event.preventDefault();
    const edit = wrapMarkdownSelection(docText, from, to, "[", "](https://)", "link text");
    if (to > from) {
      const urlStart = edit.selectionEnd + 2;
      applyMinimalEdit(
        view,
        docText,
        { ...edit, selectionStart: urlStart, selectionEnd: urlStart + "https://".length },
        "input.format",
      );
    } else {
      applyMinimalEdit(view, docText, edit, "input.format");
    }
    return true;
  }
  if (event.shiftKey && key === "h") {
    event.preventDefault();
    applyMinimalEdit(
      view,
      docText,
      prefixMarkdownLines(docText, from, to, "## ", "Heading"),
      "input.format",
    );
    return true;
  }
  if (event.shiftKey && (key === "." || event.key === ">")) {
    event.preventDefault();
    applyMinimalEdit(
      view,
      docText,
      prefixMarkdownLines(docText, from, to, "> ", "Quoted passage"),
      "input.format",
    );
    return true;
  }
  return false;
}

/**
 * A lossless Markdown workbench. CodeMirror owns editing mechanics, while the
 * stored value remains the same Markdown consumed by BookMarkdown. There is no
 * HTML/JSON conversion layer between the author's draft and the released text.
 */
export const MarkdownManuscriptEditor = forwardRef<
  MarkdownManuscriptEditorHandle,
  MarkdownManuscriptEditorProps
>(function MarkdownManuscriptEditor(
  { value, onChange, ariaLabel = "Manuscript Markdown editor", marks = false, showsMarks = true },
  forwardedRef,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // Text this editor reported upward. A render can commit an older one of these while the
  // author keeps typing; writing it back would erase keystrokes and echo forever.
  const emitted = useRef(new Set<string>());
  const applyingProp = useRef(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const editorThemeMode = new Compartment();
    const root = document.documentElement;
    let dark = root.classList.contains("dark");
    const view = new EditorView({
      doc: value,
      parent: host,
      extensions: [
        manuscriptSetup,
        markdown({ base: markdownLanguage }),
        EditorView.lineWrapping,
        // Room around the line being typed. Words chosen with the pointer are in view already, and the palette needs the edges.
        EditorView.scrollMargins.of((view) => (pointedAtWords(view.state) ? null : { top: 64, bottom: 136 })),
        EditorView.inputHandler.of((view, from, to, text) => {
          if (text !== "-" || from !== to) return false;
          const before = view.state.doc.sliceString(0, from);
          if (shouldConvertDoubleHyphenToEmDash(before)) {
            view.dispatch(
              { changes: { from, to, insert: "-" }, selection: { anchor: from + 1 }, userEvent: "input.type" },
              { changes: { from: from - 1, to: from + 1, insert: "—" }, selection: { anchor: from }, userEvent: "input.type.compose" },
            );
            return true;
          }
          if (shouldExpandEmDashPlusHyphen(before)) {
            view.dispatch(
              { changes: { from, to, insert: "-" }, selection: { anchor: from + 1 }, userEvent: "input.type" },
              { changes: { from: from - 1, to: from + 1, insert: "---" }, selection: { anchor: from + 2 }, userEvent: "input.type.compose" },
            );
            return true;
          }
          return false;
        }),
        EditorView.domEventHandlers({
          keydown: (event, view) => {
            if (marks && !event.isComposing && (event.metaKey || event.ctrlKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === "e") {
              event.preventDefault();
              applyMark(view, toggleKeyLine);
              return true;
            }
            return dispatchFormattingKey(event, view);
          },
          paste: (event, view) => {
            const pasted = event.clipboardData?.getData("text/plain");
            if (!pasted) return false;
            const { from, to } = view.state.selection.main;
            if (to <= from) return false;
            const docText = view.state.doc.toString();
            const edit = pasteUrlOverSelection(docText, from, to, pasted);
            if (!edit) return false;
            event.preventDefault();
            applyMinimalEdit(view, docText, edit, "input.paste");
            return true;
          },
        }),
        EditorView.contentAttributes.of({
          "aria-label": ariaLabel,
          tabindex: "0",
          spellcheck: "true",
          autocapitalize: "sentences",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !applyingProp.current) {
            const text = update.state.doc.toString();
            emitted.current.add(text);
            if (emitted.current.size > 64) emitted.current.delete(emitted.current.values().next().value!);
            onChangeRef.current(text);
          }
        }),
        editorThemeMode.of(EditorView.darkTheme.of(dark)),
        manuscriptHighlighting,
        manuscriptLive(showsMarks),
        marks ? manuscriptPalette({ apply: applyMark }) : [],
        manuscriptTheme,
      ],
    });
    viewRef.current = view;
    const appearance = new MutationObserver(() => {
      const next = root.classList.contains("dark");
      if (next === dark) return;
      dark = next;
      view.dispatch({ effects: editorThemeMode.reconfigure(EditorView.darkTheme.of(dark)) });
    });
    appearance.observe(root, { attributes: true, attributeFilter: ["class"] });

    return () => {
      appearance.disconnect();
      view.destroy();
      viewRef.current = null;
    };
    // The document is synchronized by the effect below. Rebuilding an editor
    // for each keystroke would discard history and selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ariaLabel, marks, showsMarks]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) {
      emitted.current.clear();
      return;
    }
    if (emitted.current.has(value)) return;

    const cursor = Math.min(view.state.selection.main.head, value.length);
    applyingProp.current = true;
    try {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        selection: { anchor: cursor },
      });
    } finally {
      applyingProp.current = false;
    }
    emitted.current.clear();
  }, [value]);

  useImperativeHandle(
    forwardedRef,
    () => ({
      focus: () => viewRef.current?.focus(),
      getSelection: () => {
        const range = viewRef.current?.state.selection.main;
        return range
          ? { start: Math.min(range.from, range.to), end: Math.max(range.from, range.to) }
          : { start: value.length, end: value.length };
      },
      setSelection: (start, end) => {
        const view = viewRef.current;
        if (!view) return;
        const documentLength = view.state.doc.length;
        const anchor = Math.max(0, Math.min(start, documentLength));
        const head = Math.max(0, Math.min(end, documentLength));
        view.dispatch({
          selection: { anchor, head },
          scrollIntoView: true,
        });
        view.focus();
      },
      insertAtSelection: (build, userEvent = "input.dictation") => {
        const view = viewRef.current;
        if (!view) return;
        const { from, to } = view.state.selection.main;
        const doc = view.state.doc;
        const text = build(doc.sliceString(Math.max(0, from - 200), from), doc.sliceString(to, Math.min(doc.length, to + 40)));
        if (!text) return;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
          scrollIntoView: true,
          userEvent,
        });
      },
      applyMark: (edit) => (viewRef.current ? applyMark(viewRef.current, edit) : false),
    }),
    [value.length],
  );

  return <div ref={hostRef} className="studio-markdown-editor h-full min-h-0" />;
});
