import { useEffect, useRef, useState } from "react";
import { ShareLink } from "../../../attention-os/inquiry/ShareLink";
import AMM from "../../../content/amm.json";
import { WRITING_RELEASE_META, WRITING_RSS_NAMESPACE, writingSnapshotId } from "../../../content/publications/writingSnapshot";
import { publicationRoute } from "./publicationBridge";
import "../../../attention-os/inquiry/inquiry.css";

type Check = "ready" | "waiting" | "unavailable";
type State = Check | "idle" | "checking";

const details: Record<State, string> = {
  idle: "Check that the public page, share preview metadata, and RSS carry this version.",
  checking: "Checking the public release…",
  ready: "The public page, share preview metadata, and RSS match this version.",
  waiting: "The public page, share preview metadata, or RSS has yet to catch up with this version. Check again after a successful site build.",
  unavailable: "The public site could not be checked. Try again.",
};

function matchesUrl(value: string | undefined | null, url: URL) {
  if (!value) return false;
  const normalize = (address: URL) => address.origin + address.pathname.replace(/\/$/, "");
  try { return normalize(new URL(value, url)) === normalize(url); }
  catch { return false; }
}

function pageMatches(text: string, url: URL, snapshot: string): boolean {
  const headEnd = text.indexOf("</head>");
  if (headEnd < 0) return false;
  // Parse only metadata, without loading any of the edition's artwork.
  const document = new DOMParser().parseFromString(text.slice(0, headEnd), "text/html");
  const meta = (attribute: string, value: string) => document.querySelector(`head meta[${attribute}="${value}"]`)?.getAttribute("content");
  const image = meta("property", "og:image")?.trim();
  if (!image || !URL.canParse(image) || !/^https?:\/\//i.test(image)) return false;
  return meta("name", WRITING_RELEASE_META) === snapshot
    && matchesUrl(document.querySelector('link[rel="canonical"]')?.getAttribute("href"), url)
    && matchesUrl(meta("property", "og:url"), url)
    && !!meta("property", "og:title")?.trim()
    && !!meta("property", "og:description")?.trim();
}

function feedMatches(text: string, url: URL, snapshot: string): boolean {
  const document = new DOMParser().parseFromString(text, "application/xml");
  return document.documentElement.localName === "rss" && [...document.querySelectorAll("channel > item")].some(item => (
    matchesUrl(item.querySelector("link")?.textContent, url)
      && item.getElementsByTagNameNS(WRITING_RSS_NAMESPACE, "release")[0]?.textContent === snapshot
  ));
}

async function check(url: URL, snapshot: string, amm: boolean, signal: AbortSignal): Promise<Check> {
  const targets = [url, new URL("/feed.xml", url)];
  if (amm) targets.push(new URL(AMM.feed, url));
  const results = await Promise.all(targets.map(async (target, index): Promise<Check> => {
    try {
      const response = await fetch(target, { cache: "no-store", credentials: "omit", signal });
      if (response.status === 404) return "waiting";
      if (!response.ok) return "unavailable";
      const text = await response.text();
      const matches = index === 0 ? pageMatches(text, url, snapshot) : feedMatches(text, url, snapshot);
      return matches ? "ready" : "waiting";
    } catch { return "unavailable"; }
  }));
  if (results.includes("unavailable")) return "unavailable";
  return results.includes("waiting") ? "waiting" : "ready";
}

export function WritingShareReadiness({ workId, slug, version, series }: {
  workId: string;
  slug: string;
  version: number;
  series?: string;
}) {
  const route = publicationRoute({ work_id: workId, work_slug: slug });
  const url = new URL(`${route}/`, window.location.origin);
  const [state, setState] = useState<State>("idle");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);

  async function verify() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setState("checking");
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const result = await check(url, writingSnapshotId(workId, version), series === AMM.series, controller.signal);
      if (pending.current === controller) setState(result);
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) pending.current = null;
    }
  }

  return <section className="writing-share-readiness" aria-label="Share readiness">
    <h3>{state === "ready" ? "Ready to share" : "Share readiness"}</h3>
    <p className="writing-hint" role="status">{details[state]}</p>
    <div className="writing-actions">
      <button type="button" className="dot-pill" disabled={state === "checking"} onClick={() => void verify()}>
        {state === "idle" ? "Check public release" : "Check again"}
      </button>
      {state === "ready" && <ShareLink url={url.href} labels={{ action: "Copy public link" }} />}
    </div>
  </section>;
}
