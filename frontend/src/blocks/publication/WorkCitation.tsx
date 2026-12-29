import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";

import {
  formatWorkBibTeX,
  formatWorkReference,
  type WorkCitationInput,
} from "../../content/publications/citation";

type CitationFormat = "reference" | "bibtex";

export function WorkCitation({
  work,
  markdownCopy,
  downloadFilename,
}: {
  work: WorkCitationInput;
  markdownCopy?: string | null;
  downloadFilename?: string;
}) {
  const [format, setFormat] = useState<CitationFormat>("reference");
  const [status, setStatus] = useState<"" | "copied" | "failed" | "downloaded">("");
  const accessed = useMemo(() => new Date(), []);

  const reference = formatWorkReference(work);
  const citation = format === "reference" ? reference : formatWorkBibTeX(work, accessed);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2400);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copyCitation() {
    try {
      await navigator.clipboard.writeText(citation);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  function downloadMarkdown() {
    if (!markdownCopy) return;
    const blob = new Blob([markdownCopy], { type: "text/markdown;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = downloadFilename || "dotheory-reading-copy.md";
    anchor.click();
    URL.revokeObjectURL(href);
    setStatus("downloaded");
  }

  return (
    <>
      <details className="work-citation mt-8 border-t border-border/70 pt-3 print:hidden">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-foreground">
          {markdownCopy ? "Cite or keep a Markdown copy" : "Cite this piece"}
        </summary>
        <div className="mt-3 space-y-3 pb-2">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Citation format">
            {(["reference", "bibtex"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={format === item}
                onClick={() => setFormat(item)}
                className={`dot-pill min-h-9 px-3 py-1 text-xs ${format === item ? "font-semibold ring-1 ring-[color:var(--organism-accent-strong)]" : ""}`}
              >
                {item === "reference" ? "Reference" : "BibTeX"}
              </button>
            ))}
          </div>

          <pre className="min-w-0 overflow-x-auto whitespace-pre-wrap break-words rounded border border-border/70 bg-background/60 p-3 font-mono text-xs leading-relaxed text-foreground">
            {citation}
          </pre>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void copyCitation()}
              className="dot-pill inline-flex min-h-10 items-center gap-2 px-3.5 py-1.5 text-xs font-medium"
            >
              {status === "copied" ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {status === "copied"
                ? "Copied"
                : `Copy ${format === "bibtex" ? "BibTeX" : "reference"}`}
            </button>
            {markdownCopy && (
              <button
                type="button"
                onClick={downloadMarkdown}
                className="dot-pill inline-flex min-h-10 items-center gap-2 px-3.5 py-1.5 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Markdown (.md)
              </button>
            )}
            <span role="status" className={status === "failed" ? "text-xs text-muted-foreground" : "sr-only"}>
              {status === "copied"
                ? "Citation copied to the clipboard."
                : status === "downloaded"
                  ? "Portable Markdown copy downloaded."
                  : status === "failed"
                    ? "Clipboard unavailable. Select the citation text above."
                    : ""}
            </span>
          </div>
        </div>
      </details>

      {/* Printed copies carry their exact provenance and canonical address off-site. */}
      <p className="mt-6 hidden border-t border-border pt-3 font-mono dot-micro leading-relaxed print:block">
        {reference}
      </p>
    </>
  );
}
