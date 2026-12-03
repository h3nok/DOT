import { useCallback, useEffect, useState } from "react";

/** What a listener should hear: the words, not the Markdown around them. */
export function speakableText(markdown: string): string {
  return markdown
    .replace(/^---\n[\s\S]*?\n---\n?/, "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " (equation) ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^:::.*$/gm, " ")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The paragraph around a cursor, for "listen" without a selection. */
export function paragraphAt(text: string, offset: number): { start: number; end: number } {
  const before = text.lastIndexOf("\n\n", Math.max(0, offset - 1));
  const after = text.indexOf("\n\n", offset);
  return { start: before < 0 ? 0 : before + 2, end: after < 0 ? text.length : after };
}

/**
 * Read prose back with an on-device voice. Remote voices would send the
 * manuscript to a speech service, so only local voices are offered.
 */
export function useReadAloud() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!supported) return;
    const choose = () => {
      const local = window.speechSynthesis.getVoices().filter(item => item.localService);
      const language = (document.documentElement.lang || navigator.language || "en").slice(0, 2);
      setVoice(local.find(item => item.lang.startsWith(language) && item.default) ?? local.find(item => item.lang.startsWith(language)) ?? local[0] ?? null);
    };
    choose();
    window.speechSynthesis.addEventListener("voiceschanged", choose);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", choose);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const stop = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((markdown: string) => {
    if (!supported || !voice) return;
    const text = speakableText(markdown);
    if (!text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [supported, voice]);

  return { available: Boolean(voice), speaking, speak, stop };
}
