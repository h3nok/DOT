import { Copy, Download } from "lucide-react";
import { useState } from "react";

import { ShareActions } from "../../../attention-os/share";
import { pageUrl } from "../../../content/pageUrl";

export function PublicationSharing({ title, path, distributionTools = false }: {
  title: string;
  path: string;
  distributionTools?: boolean;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const url = pageUrl(path);
  const packageText = `${title}\n\n${url}\n`;

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied.");
    } catch {
      setMessage("Clipboard unavailable. Select and copy the address below.");
    }
  }

  function download() {
    const blobUrl = URL.createObjectURL(new Blob([packageText], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = "publication-sharing.txt";
    anchor.click();
    URL.revokeObjectURL(blobUrl);
  }

  return (
    <section aria-label="Share publication" className="publication-sharing">
      <h3 className="text-sm font-semibold">Share this publication</h3>
      <ShareActions url={url} title={title} />
      {distributionTools && <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => void copy(packageText)} className="dot-pill"><Copy className="h-4 w-4" aria-hidden="true" />Copy title and link</button>
          <button type="button" onClick={download} className="dot-pill"><Download className="h-4 w-4" aria-hidden="true" />Export sharing text</button>
      </div>}
      {message && <p role="status" className="mt-3 text-xs text-muted-foreground">{message}</p>}
    </section>
  );
}
