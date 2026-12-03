import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchDictationStatus,
  transcribeDictation,
  type DictationStatus,
} from "../../../services/OrchestratorDictationService";
import { spokenToText, type DictationEngine } from "./dictationText";

interface RecognitionResult { isFinal: boolean; 0: { transcript: string } }
interface RecognitionEvent { resultIndex: number; results: ArrayLike<RecognitionResult> }
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionConstructor = new () => Recognition;

const recognitionConstructor = (): RecognitionConstructor | null => {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
};

const recorderType = (): string | null => {
  if (typeof MediaRecorder === "undefined") return null;
  return ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"].find(type => MediaRecorder.isTypeSupported(type)) ?? null;
};

const BROWSER_ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access was declined. Allow it in the browser’s site settings to dictate.",
  "service-not-allowed": "This browser does not allow speech recognition here.",
  "audio-capture": "No microphone was found.",
  network: "The browser’s speech service could not be reached.",
};

export type DictationPhase = "idle" | "listening" | "transcribing";

export interface DictationControls {
  /** undefined while the orchestrator is being asked. */
  status: DictationStatus | null | undefined;
  localReady: boolean;
  browserReady: boolean;
  phase: DictationPhase;
  engine: DictationEngine | null;
  interim: string;
  error: string | null;
  start: (engine: DictationEngine) => Promise<void>;
  stop: () => void;
}

/**
 * Dictation that prefers the author's own orchestrator. Local recordings are
 * cut into short segments so text arrives while the author keeps speaking.
 */
export function useDictation({ onText, prompt, language }: {
  onText: (text: string, engine: DictationEngine) => void;
  prompt?: string;
  language?: string;
}): DictationControls {
  const [status, setStatus] = useState<DictationStatus | null | undefined>(undefined);
  const [phase, setPhase] = useState<DictationPhase>("idle");
  const [engine, setEngine] = useState<DictationEngine | null>(null);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const listening = useRef(false);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const segmentTimer = useRef<number | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);

  useEffect(() => {
    const abort = new AbortController();
    void fetchDictationStatus(abort.signal).then(value => { if (!abort.signal.aborted) setStatus(value); });
    return () => abort.abort();
  }, []);

  const release = useCallback(() => {
    if (segmentTimer.current) window.clearTimeout(segmentTimer.current);
    segmentTimer.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    recorder.current = null;
  }, []);

  useEffect(() => () => {
    listening.current = false;
    recognition.current?.abort();
    if (recorder.current?.state === "recording") recorder.current.stop();
    release();
  }, [release]);

  const settle = useCallback(() => {
    if (!listening.current && pending.current === 0) { setPhase("idle"); setEngine(null); }
  }, []);

  const transcribe = useCallback((audio: Blob) => {
    if (audio.size < 2_000) return;
    pending.current += 1;
    if (!listening.current) setPhase("transcribing");
    queue.current = queue.current
      .then(() => transcribeDictation(audio, { prompt, language }))
      .then(text => { const value = spokenToText(text.trim(), "local"); if (value.trim()) onTextRef.current(value, "local"); })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "A passage could not be transcribed."))
      .finally(() => { pending.current -= 1; settle(); });
  }, [language, prompt, settle]);

  const recordSegment = useCallback((mimeType: string, seconds: number) => {
    if (!stream.current) return;
    const chunks: Blob[] = [];
    const next = new MediaRecorder(stream.current, { mimeType });
    recorder.current = next;
    next.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    next.onstop = () => {
      transcribe(new Blob(chunks, { type: mimeType }));
      if (listening.current) recordSegment(mimeType, seconds);
      else { release(); settle(); }
    };
    next.start();
    segmentTimer.current = window.setTimeout(() => { if (next.state === "recording") next.stop(); }, seconds * 1000);
  }, [release, settle, transcribe]);

  const startLocal = useCallback(async () => {
    const mimeType = recorderType();
    if (!mimeType || !navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot record audio for local dictation.");
    stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    listening.current = true;
    setEngine("local"); setPhase("listening");
    recordSegment(mimeType, Math.max(5, Math.min(status?.max_seconds ?? 30, 20)));
  }, [recordSegment, status?.max_seconds]);

  const startBrowser = useCallback(() => {
    const Constructor = recognitionConstructor();
    if (!Constructor) throw new Error("This browser has no speech recognition.");
    const next = new Constructor();
    next.continuous = true;
    next.interimResults = true;
    next.lang = language || document.documentElement.lang || navigator.language;
    next.onresult = event => {
      let heard = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) {
          const value = spokenToText(result[0].transcript.trim(), "browser");
          if (value.trim()) onTextRef.current(value, "browser");
        } else heard += result[0].transcript;
      }
      setInterim(heard);
    };
    next.onerror = event => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      listening.current = false;
      setError(BROWSER_ERRORS[event.error] ?? "Browser dictation stopped unexpectedly.");
    };
    // Browsers end recognition after a pause; keep listening until the author stops.
    next.onend = () => {
      if (listening.current) { try { next.start(); return; } catch { listening.current = false; } }
      recognition.current = null; setInterim(""); setPhase("idle"); setEngine(null);
    };
    recognition.current = next;
    listening.current = true;
    setEngine("browser"); setPhase("listening");
    next.start();
  }, [language]);

  const start = useCallback(async (requested: DictationEngine) => {
    if (listening.current) return;
    setError(null); setInterim("");
    try {
      if (requested === "local") await startLocal(); else startBrowser();
    } catch (reason) {
      listening.current = false; release(); setPhase("idle"); setEngine(null);
      const name = reason instanceof DOMException ? reason.name : "";
      setError(name === "NotAllowedError" ? BROWSER_ERRORS["not-allowed"] : reason instanceof Error ? reason.message : "Dictation could not start.");
    }
  }, [release, startBrowser, startLocal]);

  const stop = useCallback(() => {
    if (!listening.current) return;
    listening.current = false;
    if (segmentTimer.current) window.clearTimeout(segmentTimer.current);
    if (recognition.current) { recognition.current.stop(); return; }
    if (recorder.current?.state === "recording") { setPhase("transcribing"); recorder.current.stop(); }
    else { release(); settle(); }
  }, [release, settle]);

  return {
    status,
    localReady: Boolean(status?.local) && recorderType() !== null,
    browserReady: recognitionConstructor() !== null,
    phase,
    engine,
    interim,
    error,
    start,
    stop,
  };
}
