import { useState } from "react";
import { X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { SITE_DISCLOSURE } from "../content/siteDisclosure";
import HOME_RELEASED from "../content/home.json";
import { useSiteContent } from "../content/editable/SiteContentProvider";
import { useDotCopy } from "../content/editable/useDotCopy";
import "./site-construction-notice.css";
import { DotButton } from "./DotButton";

export const CONSTRUCTION_NOTICE_STORAGE_KEY = "dot.construction-notice.dismissed";
const DISMISSED_VALUE = "v1";

function isDismissed(): boolean {
  try {
    return window.localStorage.getItem(CONSTRUCTION_NOTICE_STORAGE_KEY) === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

function persistDismissal(): void {
  try {
    window.localStorage.setItem(CONSTRUCTION_NOTICE_STORAGE_KEY, DISMISSED_VALUE);
  } catch {
    // Still dismisses cleanly for the current visit when storage is unavailable.
  }
}

/**
 * First-time visitor disclosure (L1, L7, L9): calm, non-modal card announcing
 * active construction and AI-assisted production with one-click dismissal stored
 * only in the reader's browser. Permanent disclosure remains in the footer and /terms.
 */
export function SiteConstructionNotice() {
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(isDismissed);
  const { resolve } = useSiteContent();
  const dotMessage = useDotCopy("home", HOME_RELEASED).constructionNotice;

  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const hiddenRoute =
    cleanPath === "/terms" ||
    cleanPath === "/support" ||
    cleanPath.startsWith("/book/digital-organism-theory") ||
    cleanPath.startsWith("/studio") ||
    cleanPath.startsWith("/_preview");

  if (dismissed || hiddenRoute) return null;

  const isAmm =
    cleanPath === "/amm" ||
    cleanPath.startsWith("/amm/") ||
    cleanPath.startsWith("/essays/amm-");
  const ammMessage = resolve("amm.disclosure.banner", SITE_DISCLOSURE.ammBanner);
  // A piece at /writing/ may belong to either space and only its page knows which, so both
  // wordings are here and the page's own shell shows the right one.
  const shared = cleanPath.startsWith("/writing/");
  // Someone reading a piece gets the notice above it, never over the lines.
  const reading = /^\/(?:writing|essays)\/./.test(cleanPath);
  const linkLabel = isAmm
    ? resolve("amm.disclosure.linklabel", SITE_DISCLOSURE.linkLabel)
    : SITE_DISCLOSURE.linkLabel;

  const dismiss = () => {
    setDismissed(true);
    persistDismissal();
  };

  return (
    <aside
      aria-label="Site construction and AI disclosure"
      className="site-construction-notice"
      data-place={reading ? "above" : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        dismiss();
      }}
    >
      <p className="site-construction-notice__copy">
        {shared
          ? <><span data-space="dot">{dotMessage}</span><span data-space="amm">{ammMessage}</span></>
          : <span>{isAmm ? ammMessage : dotMessage}</span>}{" "}
        <Link to={SITE_DISCLOSURE.href} onClick={dismiss}>
          {linkLabel}
        </Link>
      </p>
      <DotButton variant="quiet" className="site-construction-notice__dismiss" onClick={dismiss} aria-label="Dismiss construction notice" icon={<X />} label="Dismiss" short="" />
    </aside>
  );
}
