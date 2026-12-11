import { useState } from "react";
import { Check, Link2 } from "lucide-react";

/**
 * Copies a public page or a screen within it. If the clipboard is refused, the
 * address is shown as selectable text.
 */
export function ShareLink({ target, url, labels }: ({
  target: string;
  url?: never;
} | {
  url: string;
  target?: never;
}) & {
  labels: { action: string; done?: string; unavailable?: string };
}) {
  const { action, done = "Link copied.", unavailable = "Select the address to copy it." } = labels;
  const [state, setState] = useState<"idle" | "done" | { address: string }>("idle");
  const copy = async () => {
    const address = url ?? `${window.location.origin}${window.location.pathname}#${target}`;
    try {
      await navigator.clipboard.writeText(address);
      setState("done");
    } catch {
      setState({ address });
    }
  };
  return (
    <span className="inq-share">
      <button type="button" className="inq-share-button" onClick={copy}>
        {state === "done" ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
        <span>{action}</span>
      </button>
      <span role="status" aria-live="polite" className="inq-share-status">
        {state === "done" ? done : typeof state === "object" ? <>{unavailable} <span className="inq-share-address">{state.address}</span></> : ""}
      </span>
    </span>
  );
}
