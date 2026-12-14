import { useState } from "react";
import { X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { SITE_DISCLOSURE } from "../content/siteDisclosure";
import { useSiteContent } from "../content/editable/SiteContentProvider";
import "./site-construction-notice.css";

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
  const message = isAmm
    ? resolve("amm.disclosure.banner", SITE_DISCLOSURE.ammBanner)
    : resolve("dot.home.construction-notice", SITE_DISCLOSURE.homeBanner);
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
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        dismiss();
      }}
    >
      <p className="site-construction-notice__copy">
        <span>{message}</span>{" "}
        <Link to={SITE_DISCLOSURE.href} onClick={dismiss}>
          {linkLabel}
        </Link>
      </p>
      <button
        type="button"
        className="site-construction-notice__dismiss"
        onClick={dismiss}
        aria-label="Dismiss construction notice"
      >
        <X aria-hidden="true" />
        <span>Dismiss</span>
      </button>
    </aside>
  );
}
