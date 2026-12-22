import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { GitCompareArrows, ListTree, Loader2, Maximize2, Mic, MicOff, Minimize2, ScanText, Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { AmmButton } from "../../amm/AmmControls";
import type { MarkdownManuscriptEditorHandle } from "../components/MarkdownManuscriptEditor";
import { fitDictation } from "./dictationText";
import { paragraphAt, useReadAloud } from "./useReadAloud";
import { useDictation } from "./useDictation";
import { ChangesPanel, KeyLinesPanel, LensPanel } from "./WriterPanels";
import { InsertManuscriptFile } from "./InsertManuscriptFile";
import "./writer-tools.css";

/** Words Whisper should expect; it otherwise hears “Big C” as “bigsy”. */
export const WRITER_VOCABULARY =
  "Digital Organism Theory, DOT, Big C, Little c, RF₀, Reality Stream, Avatar, Canvas, Painting, Intent, Character, T × E, the Leech, the Host, American Millennial Manifesto.";

// Consent to a third-party speech service lasts for this page session only.
let browserSpeechAccepted = false;

interface WriterToolsProps {
  editor: RefObject<MarkdownManuscriptEditorHandle | null>;
  value: string;
  /** The last saved text, for “Changes”. Omit when nothing has been saved. */
  savedValue?: string;
  focus: boolean;
  onFocusChange: (focus: boolean) => void;
  vocabulary?: string;
  disabled?: boolean;
  fileSizeUnit?: "bytes" | "characters";
  /** The editor offers key lines, so their outline is worth a panel. */
  marks?: boolean;
}

type Panel = "lines" | "lens" | "changes" | null;

/** Dictate, listen back, read with a line editor’s lens, compare, and focus. */
export function WriterTools({ editor, value, savedValue, focus, onFocusChange, vocabulary = WRITER_VOCABULARY, disabled = false, fileSizeUnit, marks = false }: WriterToolsProps) {
  const [panel, setPanel] = useState<Panel>(null);
  const [askBrowser, setAskBrowser] = useState(false);
  const insert = useCallback((text: string) => {
    editor.current?.insertAtSelection((before, after) => fitDictation(before, text, after));
  }, [editor]);
  const dictation = useDictation({ onText: insert, prompt: vocabulary });
  const listen = useReadAloud();
  const { stop: stopDictation } = dictation;

  useEffect(() => { if (disabled) stopDictation(); }, [disabled, stopDictation]);

  const dictate = () => {
    if (dictation.phase === "listening") { dictation.stop(); return; }
    if (dictation.localReady) { void dictation.start("local"); return; }
    if (!dictation.browserReady) return;
    if (browserSpeechAccepted) void dictation.start("browser"); else setAskBrowser(true);
  };
  const readBack = () => {
    if (listen.speaking) { listen.stop(); return; }
    const selection = editor.current?.getSelection() ?? { start: 0, end: 0 };
    const range = selection.start === selection.end ? paragraphAt(value, selection.start) : selection;
    listen.speak(value.slice(range.start, range.end));
  };
  const toggle = (next: Exclude<Panel, null>) => setPanel(current => current === next ? null : next);
  const changed = savedValue !== undefined && savedValue !== value;
  const dictationUnavailable = dictation.status !== undefined && !dictation.localReady && !dictation.browserReady;
  const listening = dictation.phase === "listening";

  const statusText = dictation.error
    ?? (listening ? (dictation.engine === "local" ? "Listening · transcribed privately on your server. Say “new paragraph” to break." : "Listening · your browser’s speech service. Say “new paragraph” to break.")
      : dictation.phase === "transcribing" ? "Transcribing the last passage…" : "");

  return <div className="writer-tools">
    <div className="writer-toolbar" role="toolbar" aria-label="Writing tools">
      {fileSizeUnit && <InsertManuscriptFile editor={editor} value={value} sizeUnit={fileSizeUnit} disabled={disabled} />}
      <ToolButton
        label={listening ? "Stop dictation" : "Dictate"}
        icon={dictation.phase === "transcribing" ? <Loader2 className="writer-spin" /> : listening ? <MicOff /> : <Mic />}
        pressed={listening}
        live={listening}
        disabled={disabled || dictation.status === undefined || dictationUnavailable}
        title={dictationUnavailable ? "Dictation needs local transcription (make install-dictation) or a browser with speech recognition." : dictation.localReady ? "Dictate privately: audio is transcribed on your own server and never stored." : "Dictate with your browser’s speech service."}
        onClick={dictate}
      />
      <ToolButton
        label={listen.speaking ? "Stop listening" : "Listen"}
        icon={listen.speaking ? <Square /> : <Volume2 />}
        pressed={listen.speaking}
        disabled={disabled || !listen.available}
        title={listen.available ? "Hear the selection, or the paragraph at the cursor, in an on-device voice." : "No on-device voice is installed in this browser."}
        onClick={readBack}
      />
      {marks && <ToolButton label="Key lines" icon={<ListTree />} pressed={panel === "lines"} disabled={disabled} title="Read your marked lines on their own, as a reader can." onClick={() => toggle("lines")} />}
      <ToolButton label="Lens" icon={<ScanText />} pressed={panel === "lens"} disabled={disabled} title="Point out long sentences, repetition, filler, hedges, and passive voice." onClick={() => toggle("lens")} />
      {savedValue !== undefined && <ToolButton label="Changes" icon={<GitCompareArrows />} pressed={panel === "changes"} disabled={disabled || !changed} title={changed ? "Compare with the last save." : "No changes since the last save."} onClick={() => toggle("changes")} />}
      <ToolButton label={focus ? "Leave focus" : "Focus"} icon={focus ? <Minimize2 /> : <Maximize2 />} pressed={focus} title={focus ? "Return to the studio (Esc)." : "Write with nothing else on the screen."} onClick={() => onFocusChange(!focus)} />
    </div>
    <p className="writer-status" role={dictation.error ? "alert" : "status"} aria-live="polite">{statusText}</p>
    {listening && dictation.interim && <p className="writer-interim" aria-hidden="true">{dictation.interim}</p>}
    {panel === "lines" && <KeyLinesPanel value={value} onSelect={(start, end) => editor.current?.setSelection(start, end)} />}
    {panel === "lens" && <LensPanel value={value} onSelect={(start, end) => editor.current?.setSelection(start, end)} />}
    {panel === "changes" && savedValue !== undefined && <ChangesPanel saved={savedValue} current={value} />}

    <AlertDialog.Root open={askBrowser} onOpenChange={setAskBrowser}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[95] bg-background/70" />
        <AlertDialog.Content className="studio-scope writer-consent fixed left-1/2 top-1/2 z-[96] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[var(--control-radius)] p-6">
          <p className="dot-label dot-micro">Dictation</p>
          <AlertDialog.Title className="dot-section-heading mt-2">Dictate through your browser?</AlertDialog.Title>
          <AlertDialog.Description className="dot-lede mt-3">
            Local dictation is not installed on your orchestrator, so your browser would send your voice to its own speech service (Google in Chrome and Edge, Apple in Safari). Nothing is sent until you start, and it stops when you stop.
          </AlertDialog.Description>
          <p className="dot-caption mt-3">To keep audio on your own infrastructure, run <code>make install-dictation</code> where the orchestrator runs.</p>
          <div className="writer-consent-actions">
            <AlertDialog.Cancel asChild><AmmButton variant="quiet" label="Not now" /></AlertDialog.Cancel>
            <AlertDialog.Action asChild><AmmButton variant="primary" label="Use browser dictation" onClick={() => { browserSpeechAccepted = true; void dictation.start("browser"); }} /></AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </div>;
}

function ToolButton({ label, icon, pressed, live, disabled, title, onClick }: { label: string; icon: ReactNode; pressed?: boolean; live?: boolean; disabled?: boolean; title: string; onClick: () => void }) {
  return <button type="button" className="writer-tool" aria-pressed={pressed} disabled={disabled} title={title} onClick={onClick}>
    <span aria-hidden="true">{icon}</span><span>{label}</span>{live && <span className="writer-live" aria-hidden="true" />}
  </button>;
}

/**
 * Keeps one element mounted so the editor inside keeps its history and
 * selection; focus only changes how that element is laid out.
 */
export function FocusFrame({ active, onExit, className = "", children }: { active: boolean; onExit: () => void; className?: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const exit = useRef(onExit);
  exit.current = onExit;
  useEffect(() => {
    const panel = frame.current;
    if (!active || !panel) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.querySelector<HTMLElement>('[contenteditable="true"]')?.focus({ preventScroll: true });
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") { event.preventDefault(); exit.current(); return; }
      if (event.key !== "Tab") return;
      const stops = Array.from(panel.querySelectorAll<HTMLElement>(
        'button, a[href], input, textarea, select, [contenteditable="true"], [tabindex]',
      )).filter(node => node.tabIndex >= 0 && !node.matches(":disabled") && !!node.getClientRects().length);
      const first = stops[0], last = stops.at(-1);
      const wrapTo = event.shiftKey && document.activeElement === first ? last
        : !event.shiftKey && document.activeElement === last ? first : null;
      if (wrapTo) { event.preventDefault(); wrapTo.focus(); }
    };
    panel.addEventListener("keydown", handleKey);
    return () => {
      panel.removeEventListener("keydown", handleKey);
      document.body.style.overflow = overflow;
      if (opener?.isConnected && panel.contains(document.activeElement)) opener.focus({ preventScroll: true });
    };
  }, [active]);
  return <div ref={frame} className={`writer-focus-frame ${className}`} data-focus={active || undefined} role={active ? "dialog" : undefined} aria-modal={active || undefined} aria-label={active ? "Focused writing" : undefined}>{children}</div>;
}
