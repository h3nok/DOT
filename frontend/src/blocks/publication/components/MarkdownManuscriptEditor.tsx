import { basicSetup, EditorView } from "codemirror";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { Compartment } from "@codemirror/state";
import { manuscriptTheme, manuscriptHighlighting } from "./manuscriptTheme";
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
}

interface MarkdownManuscriptEditorProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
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
  { value, onChange, ariaLabel = "Manuscript Markdown editor" },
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
        basicSetup,
        markdown({ base: markdownLanguage }),
        EditorView.lineWrapping,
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
  }, [ariaLabel]);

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
    }),
    [value.length],
  );

  return <div ref={hostRef} className="studio-markdown-editor h-full min-h-0" />;
});
