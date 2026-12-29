import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import AMM from "../../../content/amm.json";
import { AmmMark } from "../../amm/AmmMark";
import { DoWordmark } from "../../../shared/DoWordmark";
import { PageShell } from "../../../shared/PageShell";
import { AppearanceControl } from "../../../organism";
import "./studio-shell.css";

export type StudioPublication = "dot" | "amm";

const DESKS = [
  { to: "/studio", label: "Overview", active: (path: string) => path === "/studio" || /^\/studio\/pub_/.test(path) },
  { to: "/studio/writing", label: "Writing", active: (path: string) => path.startsWith("/studio/writing") },
  { to: "/studio/films", label: "Films", active: (path: string) => path.startsWith("/studio/films") },
  { to: "/studio/pages/dot", label: "Pages", active: (path: string) => path.startsWith("/studio/pages") },
  { to: "/studio/newsletter", label: "Newsletter", active: (path: string) => path.startsWith("/studio/newsletter") },
  { to: "/studio/inbox", label: "Inbox", active: (path: string) => path.startsWith("/studio/inbox") },
  { to: "/studio/people", label: "People", active: (path: string) => path.startsWith("/studio/people") },
];

/** The Studio's one header: the header and every page below it share a single edge. */
export function StudioHeader({
  publication = "dot",
  showNav = true,
}: {
  publication?: StudioPublication;
  showNav?: boolean;
}) {
  const { pathname } = useLocation();
  return (
    <header className="studio-header">
      <div className="studio-header-inner dot-page-container dot-page-wide">
        <div className="studio-header-brand">
          {publication === "amm" ? (
            <Link to="/amm" aria-label={`${AMM.title} — Home`} className="studio-amm-brand">
              <AmmMark kindle />
              <span>AMM</span>
            </Link>
          ) : (
            <Link to="/" aria-label="DOT — Home" className="do-wordmark-link"><DoWordmark /></Link>
          )}
          <span aria-hidden="true">/</span>
          <Link to="/studio" className="studio-header-title">Studio</Link>
        </div>
        {showNav ? (
          <nav className="studio-nav" aria-label="Studio">
            {DESKS.map(desk => (
              <Link key={desk.to} to={desk.to} aria-current={desk.active(pathname) ? "page" : undefined}>{desk.label}</Link>
            ))}
          </nav>
        ) : <div />}
        <div className="studio-header-controls"><AppearanceControl placement="inline" /></div>
      </div>
    </header>
  );
}

/** Every Studio page: one container, one header, one rhythm (ADR-0045, ADR-0061). */
export function StudioShell({
  children,
  publication = "dot",
  className = "",
}: {
  children: ReactNode;
  publication?: StudioPublication;
  className?: string;
}) {
  return (
    <PageShell
      wide
      header={<StudioHeader publication={publication} />}
      className={`studio-frame studio-scope ${className}`.trim()}
    >
      {children}
    </PageShell>
  );
}

/** One title scale for the whole workspace, with an optional action aligned to the title. */
export function StudioMasthead({ eyebrow, title, lede, actions, children }: {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="studio-masthead">
      <div className="studio-masthead-copy">
        <p className="dot-label">{eyebrow}</p>
        <h1 className="studio-title">{title}</h1>
        {lede && <p className="studio-lede">{lede}</p>}
        {children}
      </div>
      {actions && <div className="studio-masthead-actions">{actions}</div>}
    </header>
  );
}
