import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { DoWordmark } from "./DoWordmark";
import { SiteNav } from "./SiteNav";
import { AppearanceControl } from "../organism/AppearanceControl";
import "./page-shell.css";

export type PageShellMeasure = "reading" | "default" | "wide";

export interface PageHeaderProps {
  backTo?: string;
  backLabel?: string;
  right?: ReactNode;
  controls?: ReactNode;
}

export function PageHeader({
  backTo = "/",
  backLabel = "DOT",
  right,
  controls = <AppearanceControl placement="inline" />,
}: PageHeaderProps) {
  const [scrolled, setScrolled] = useState(() =>
    typeof window !== "undefined" ? window.scrollY > 8 : false,
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="site-page-header" data-scrolled={scrolled ? "true" : undefined}>
      <div className="site-page-header-inner dot-page-container">
        <Link
          to={backTo}
          aria-label={backTo === "/" && backLabel === "DOT" ? "DOT — Home" : undefined}
          className="site-page-header-brand do-wordmark-link"
        >
          {backTo !== "/" && <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
          {backLabel === "DOT" ? (
            <DoWordmark emerge />
          ) : (
            <span>{backLabel}</span>
          )}
        </Link>
        <SiteNav />
        {right && (
          <nav aria-label="Page context" className="site-page-header-context">
            {right}
          </nav>
        )}
        {controls && <div className="site-page-header-controls">{controls}</div>}
      </div>
    </header>
  );
}

export interface PageShellProps {
  children: ReactNode;
  header?: ReactNode;
  /** Rendered after <main>, so a page's closing footer is its own landmark. */
  footer?: ReactNode;
  className?: string;
  /** Preferred measure token; `wide` remains supported as an alias for `measure="wide"`. */
  measure?: PageShellMeasure;
  wide?: boolean;
  /** Pages with their own, more specific skip link turn this one off. */
  skipLink?: boolean;
}

export function PageShell({
  children,
  header,
  footer,
  className = "",
  measure,
  wide = false,
  skipLink = true,
}: PageShellProps) {
  const resolvedMeasure: PageShellMeasure = measure ?? (wide ? "wide" : "default");
  const isWide = resolvedMeasure === "wide";
  return (
    <div
      className="site-page-shell"
      data-page-width={resolvedMeasure === "default" ? undefined : resolvedMeasure}
    >
      {header && skipLink && (
        <a href="#main-content" className="site-page-skip">
          Skip to content
        </a>
      )}
      {header}
      {/* The scroll margin also clears a second row of page-context controls. */}
      <main
        id="main-content"
        className={`site-page-main dot-page-container ${isWide ? "dot-page-wide" : ""} ${className}`.trim()}
      >
        {children}
      </main>
      {footer}
    </div>
  );
}
