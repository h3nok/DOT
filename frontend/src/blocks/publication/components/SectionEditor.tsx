import {
  Check,
  Clock3,
  Eye,
  FilePenLine,
  Loader2,
  Save,
  SplitSquareHorizontal,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import BookMarkdown from "../../../attention-os/reader/BookMarkdown";
import {
  claimStatementMarkdown,
  editorialFormMarkdown,
  type ClaimLevel,
  type EditorialFormId,
} from "../../../attention-os/reader/editorialGrammar";
import {
  fetchPublicationSectionBody,
  setPublicationSectionBody,
  type PublicationSectionRead,
  updatePublicationSection,
} from "../../../services/OrchestratorPublicationService";
import { EditorialToolbar, type InlineFormat } from "./EditorialToolbar";
import {
  MarkdownManuscriptEditor,
  type MarkdownManuscriptEditorHandle,
} from "./MarkdownManuscriptEditor";
import {
  insertMarkdownBlock,
  prefixMarkdownLines,
  wrapMarkdownSelection,
  type MarkdownEdit,
} from "./markdownEditing";
import { FocusFrame, WriterTools } from "../writer/WriterTools";
import { AmmButton } from "../../amm/AmmControls";
import { wordStats } from "../writer/proseLens";
import {
  clearDraftRecovery,
  hasRecoverableDiff,
  readDraftRecovery,
  writeDraftRecovery,
  type DraftRecoverySnapshot,
} from "../writer/localDraftRecovery";

type EditorMode = "write" | "preview" | "split";

interface SectionEditorProps {
  section: PublicationSectionRead | null;
  onRefresh: () => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
}

const modeButton = "editor-view-option";

export function SectionEditor({ section, onRefresh, onDirtyChange }: SectionEditorProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [savedTitle, setSavedTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [savedSubtitle, setSavedSubtitle] = useState("");
  const [focus, setFocus] = useState(false);
  const [savedBody, setSavedBody] = useState("");
  const [mode, setMode] = useState<EditorMode>("write");
  const [loadingBody, setLoadingBody] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [recoverable, setRecoverable] = useState<DraftRecoverySnapshot | null>(null);
  const editorRef = useRef<MarkdownManuscriptEditorHandle>(null);

  useEffect(() => {
    if (!section) {
      setTitle("");
      setBody("");
      setSavedTitle("");
      setSubtitle("");
      setSavedSubtitle("");
      setSavedBody("");
      setRecoverable(null);
      return;
    }

    const abort = new AbortController();
    const sectionTitle = section.title;
    const sectionSubtitle = section.meta?.subtitle ?? "";
    setTitle(sectionTitle);
    setSavedTitle(sectionTitle);
    setSubtitle(sectionSubtitle);
    setSavedSubtitle(sectionSubtitle);
    setRecoverable(null);
    setLoadingBody(true);
    setError(null);
    setSaveState("idle");

    void fetchPublicationSectionBody(section.id, undefined, abort.signal)
      .then((content) => {
        setBody(content);
        setSavedBody(content);
        const snapshot = readDraftRecovery(`section:${section.id}`);
        setRecoverable(
          hasRecoverableDiff(snapshot, { title: sectionTitle, summary: sectionSubtitle, body: content })
            ? snapshot
            : null,
        );
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "The draft could not be opened.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoadingBody(false);
      });

    return () => abort.abort();
  }, [section]);

  const dirty = title !== savedTitle || subtitle !== savedSubtitle || body !== savedBody;
  // Book sections carry their reader metadata (kind, part, subtitle) from the release.
  const bookSection = Boolean(section?.meta?.kind);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    const protectDraft = (event: BeforeUnloadEvent) => event.preventDefault();
    const protectNavigation = (event: MouseEvent) => {
      if (
        (event.target as Element | null)?.closest("a[href]") &&
        !window.confirm("Leave without saving this section?")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", protectDraft);
    document.addEventListener("click", protectNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", protectDraft);
      document.removeEventListener("click", protectNavigation, true);
    };
  }, [dirty]);

  useEffect(() => {
    if (!section || !dirty) return;
    const timer = window.setTimeout(() => {
      writeDraftRecovery(`section:${section.id}`, {
        title,
        summary: subtitle,
        body,
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [body, dirty, section, subtitle, title]);

  const handleSave = useCallback(async () => {
    if (!section || isSaving || !dirty) return;
    if (!title.trim()) {
      setError("A section title is required.");
      return;
    }
    if (body !== savedBody && !body.trim()) {
      setError("A manuscript section cannot be saved empty.");
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      setSaveState("idle");
      if (body !== savedBody) {
        await setPublicationSectionBody(section.id, body);
      }
      const stats = wordStats(body);
      // Reading times travel with the section so a released edition reports them exactly.
      await updatePublicationSection(section.id, {
        ...(title !== savedTitle ? { title: title.trim() } : {}),
        meta: {
          ...(section.meta ?? {}),
          ...(bookSection ? { subtitle: subtitle.trim() || null } : {}),
          word_count: stats.words,
          core_word_count: stats.coreWords,
          depth_passages: stats.depthPassages,
          reading_time_minutes: stats.readingMinutes,
          complete_reading_time_minutes: stats.completeReadingMinutes,
        },
      });
      setTitle(title.trim());
      setSavedTitle(title.trim());
      setSubtitle(subtitle.trim());
      setSavedSubtitle(subtitle.trim());
      setSavedBody(body);
      setSaveState("saved");
      clearDraftRecovery(`section:${section.id}`);
      setRecoverable(null);
      await onRefresh();
    } catch (reason: unknown) {
      setSaveState("error");
      setError(reason instanceof Error ? reason.message : "The draft could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }, [body, bookSection, dirty, isSaving, onRefresh, savedBody, savedTitle, section, subtitle, title]);

  useEffect(() => {
    const saveFromKeyboard = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === "s") {
        event.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", saveFromKeyboard);
    return () => window.removeEventListener("keydown", saveFromKeyboard);
  }, [handleSave]);

  const applyEdit = (edit: MarkdownEdit) => {
    setBody(edit.value);
    setSaveState("idle");
    requestAnimationFrame(() => {
      editorRef.current?.setSelection(edit.selectionStart, edit.selectionEnd);
    });
  };

  const selection = () => {
    const range = editorRef.current?.getSelection();
    return {
      start: range?.start ?? body.length,
      end: range?.end ?? body.length,
    };
  };

  const applyInlineFormat = (format: InlineFormat) => {
    const { start, end } = selection();
    if (format === "bold") {
      applyEdit(wrapMarkdownSelection(body, start, end, "**", "**", "emphasis"));
    } else if (format === "italic") {
      applyEdit(wrapMarkdownSelection(body, start, end, "*", "*", "emphasis"));
    } else {
      applyEdit(wrapMarkdownSelection(body, start, end, "[", "](https://)", "link text"));
    }
  };

  const applyEditorialForm = (form: EditorialFormId) => {
    const { start, end } = selection();
    const selected = body.slice(start, end);
    applyEdit(
      insertMarkdownBlock(body, start, end, editorialFormMarkdown(form, selected)),
    );
  };

  const applyClaimLevel = (level: ClaimLevel) => {
    const { start, end } = selection();
    const selected = body.slice(start, end);
    applyEdit(
      insertMarkdownBlock(body, start, end, claimStatementMarkdown(level, selected)),
    );
  };

  const stats = useMemo(() => wordStats(body), [body]);
  const words = stats.words;
  const readingMinutes = stats.readingMinutes;

  if (!section) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-muted-foreground">
        <div>
          <FilePenLine className="mx-auto h-5 w-5" aria-hidden="true" />
          <p className="mt-3 text-sm text-foreground">Choose a section</p>
          <p className="mt-1 text-xs">Its working draft will open here.</p>
        </div>
      </div>
    );
  }

  const writingVisible = mode !== "preview";
  const previewVisible = mode !== "write";

  return (
    <section className="book-surface publication-studio__editor flex h-full min-w-0 flex-col bg-background text-foreground">
      <header className="appearance-ui-chrome shadow-none! flex min-h-14 shrink-0 flex-wrap items-center gap-3 border-b border-[color:var(--public-rule)] px-4 py-2 sm:px-5">
        <input
          type="text"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setSaveState("idle");
          }}
          className="min-w-48 flex-1 bg-transparent font-serif text-xl font-semibold outline-none placeholder:text-muted-foreground/50"
          placeholder="Section title"
          aria-label="Section title"
        />
        {bookSection && (
          <input
            type="text"
            value={subtitle}
            onChange={(event) => {
              setSubtitle(event.target.value);
              setSaveState("idle");
            }}
            maxLength={200}
            className="order-last w-full bg-transparent font-serif text-sm italic text-muted-foreground outline-none placeholder:text-muted-foreground/50"
            placeholder="Subtitle (optional)"
            aria-label="Section subtitle"
          />
        )}
        <div className="editor-view-choice" role="group" aria-label="Editor view">
          <button type="button" className={modeButton} aria-pressed={mode === "write"} onClick={() => setMode("write")}>
            <FilePenLine className="h-3.5 w-3.5" aria-hidden="true" />
            Manuscript
          </button>
          <button type="button" className={modeButton} aria-pressed={mode === "preview"} onClick={() => setMode("preview")}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Reader
          </button>
          <button type="button" className={`${modeButton} editor-view-split`} aria-pressed={mode === "split"} onClick={() => setMode("split")}>
            <SplitSquareHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Both
          </button>
        </div>
      </header>

      {recoverable && (
        <div className="writing-recovery-bar mx-4 mt-3 sm:mx-5" role="region" aria-label="Unsaved local backup">
          <span>An unsaved local backup from this browser is newer than the loaded section.</span>
          <div className="writing-actions">
            <button
              type="button"
              className="dot-pill"
              onClick={() => {
                setTitle(recoverable.title);
                if (bookSection) setSubtitle(recoverable.summary);
                setBody(recoverable.body);
                setSaveState("idle");
                setRecoverable(null);
              }}
            >
              Restore unsaved edits
            </button>
            <button
              type="button"
              className="writing-text-button"
              onClick={() => {
                clearDraftRecovery(recoverable.key);
                setRecoverable(null);
              }}
            >
              Dismiss backup
            </button>
          </div>
        </div>
      )}

      <div className={`grid min-h-0 flex-1 ${mode === "split" ? "lg:grid-cols-2" : "grid-cols-1"}`}>
        {writingVisible && (
          <FocusFrame key={section.id} active={focus} onExit={() => setFocus(false)} className={`flex min-h-0 min-w-0 flex-col ${mode === "split" ? "border-r border-[color:var(--public-rule)]" : ""}`}>
            <EditorialToolbar
              disabled={loadingBody}
              onInlineFormat={applyInlineFormat}
              onHeading={() => {
                const { start, end } = selection();
                applyEdit(prefixMarkdownLines(body, start, end, "## ", "Heading"));
              }}
              onQuote={() => {
                const { start, end } = selection();
                applyEdit(prefixMarkdownLines(body, start, end, "> ", "Quoted passage"));
              }}
              onEquation={() => {
                const { start, end } = selection();
                const equation = body.slice(start, end) || "S_{t + 1} = F(S_t, x_t, a_t, \\Delta_t)";
                applyEdit(insertMarkdownBlock(body, start, end, `$$\n${equation}\n$$`));
              }}
              onEditorialForm={applyEditorialForm}
              onClaimLevel={applyClaimLevel}
            />
            <WriterTools
              editor={editorRef}
              value={body}
              fileSizeUnit="bytes"
              savedValue={savedBody}
              focus={focus}
              onFocusChange={setFocus}
              disabled={loadingBody || isSaving}
            />
            <div className="relative min-h-0 flex-1">
              {loadingBody ? (
                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span className="sr-only">Opening section draft</span>
                </div>
              ) : (
                <MarkdownManuscriptEditor
                  ref={editorRef}
                  value={body}
                  onChange={(value) => {
                    setBody(value);
                    setSaveState("idle");
                  }}
                />
              )}
            </div>
          </FocusFrame>
        )}

        {previewVisible && (
          <div className="min-h-0 min-w-0 overflow-y-auto bg-[color:var(--book-paper)]">
            <article className="book-reader mx-auto w-full max-w-[760px] px-6 pb-20 pt-10 sm:px-10 lg:px-12">
              <header className="border-b border-border/70 pb-8 text-center">
                <div className="mb-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 font-mono dot-micro uppercase text-muted-foreground">
                  <span className="text-[color:var(--book-cinnabar)]">Draft reader</span>
                  <span aria-hidden="true">·</span>
                  <span>{words.toLocaleString()} words</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3 w-3" aria-hidden="true" />
                    {readingMinutes} min
                  </span>
                </div>
                <h1 className="book-reading-heading mx-auto max-w-[18ch] text-balance font-serif text-4xl font-semibold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
                  {title || "Untitled section"}
                </h1>
              </header>
              <BookMarkdown content={body || "*This section has no text yet.*"} />
            </article>
          </div>
        )}
      </div>

      <footer className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[color:var(--public-rule)] px-4 py-2 dot-micro text-muted-foreground sm:px-5">
        <div className="flex items-center gap-3 font-mono uppercase">
          <span>
            {words.toLocaleString()} words · {readingMinutes} min read
            {stats.depthPassages > 0 && ` · ${stats.depthPassages} depth passage${stats.depthPassages === 1 ? "" : "s"} (${stats.completeReadingMinutes} min complete)`}
          </span>
          <span>{section.status}</span>
          {dirty && <span className="text-[color:var(--book-cinnabar)]">Unsaved</span>}
          {saveState === "saved" && (
            <span className="inline-flex items-center gap-1 font-semibold text-[color:var(--organism-accent-strong)]">
              <Check className="h-3 w-3" aria-hidden="true" /> Saved
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {error && (
            <span className="max-w-sm text-right text-destructive" role="alert">
              {error}
            </span>
          )}
          <AmmButton
            variant="primary"
            className="editor-save"
            onClick={() => void handleSave()}
            disabled={isSaving || loadingBody || !dirty}
            icon={isSaving ? <Loader2 className="animate-spin" /> : <Save />}
            label="Save revision"
          />
        </div>
      </footer>
    </section>
  );
}
