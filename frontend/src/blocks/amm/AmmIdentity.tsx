import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { NucleusMark } from "../../dot/NucleusMark";
import { PageShell } from "../../shared/PageShell";
import { SiteNav } from "../../shared/SiteNav";
import AMM from "../../content/amm.json";
import { author } from "../../content/author";
import { useAmmContent } from "../../content/editable/useAmmContent";
import { OwnerEditLink } from "../publication/components/OwnerEditLink";
import { AmmMark } from "./AmmMark";
import "./amm-flame.css";
import "./amm.css";
import "./amm-interactions.css";
import "./amm-money.css";
import { DotButton } from "../../shared/DotButton";

export { AmmMark } from "./AmmMark";

/** The masthead: the publication's name, the way back to Digital Organism Theory, and the reader's appearance control. */
function AmmHeader() {
  const { dot } = useAmmContent();
  return (
    <header className="amm-header">
      <div className="amm-container amm-header-inner">
        <Link to="/amm" className="amm-brand" aria-label={`${AMM.title} — Home`}>
          <AmmMark kindle />
          <span className="amm-brand-name"><span>American</span><strong>Millennial Manifesto</strong></span>
        </Link>
        <div className="amm-header-tools">
          <DotButton house="dot" variant="quiet" to={dot.route} icon={<NucleusMark size="100%" reducedMotion />} label="Digital Organism Theory" short="DOT" aria-label="Digital Organism Theory — Home" />
          <div className="amm-appearance"><AppearanceControl placement="inline" /></div>
        </div>
      </div>
    </header>
  );
}

function AmmFooter() {
  const { dot, movement, power, inquiry, disclosure } = useAmmContent();
  return (
    <footer className="amm-footer amm-container">
      <div className="amm-footer-signature"><AmmMark /><div><strong>The American Millennial Manifesto</strong><p>Manifesto and writing by <Link to="/about">Henok Ghebrechristos</Link>.</p><p className="amm-footer-lineage"><Link to={dot.route}>{dot.footer}</Link> <a href={movement.href} rel="noopener">{movement.footer}</a></p><p className="amm-footer-disclosure">{disclosure.footer} <Link to={disclosure.href}>{disclosure.linkLabel}</Link></p></div></div>
      <nav aria-label="AMM footer">
        <div className="amm-footer-primary">
          <Link to="/amm/editions">Editions</Link>
          <Link to={power.figuresRoute}>{power.figuresNav}</Link>
          <Link to={inquiry.route}>{inquiry.eyebrow}</Link>
          <Link to="/amm/editions#amm-subscribe">Reader list</Link>
          <Link to="/amm/membership">Free membership</Link>
          <Link to="/">Digital Organism Theory</Link>
        </div>
        <div className="amm-footer-utility">
          <Link to="/contact?purpose=writing">Correspondence <ArrowUpRight aria-hidden="true" /></Link>
          <a href={movement.href} rel="noopener">4Us <ArrowUpRight aria-hidden="true" /></a>
          <a href={AMM.feed}>RSS</a>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </div>
      </nav>
    </footer>
  );
}

export function AmmShell({ children, reading = false, footer = true }: { children: ReactNode; reading?: boolean; footer?: boolean }) {
  const { pathname } = useLocation();
  useEffect(() => {
    // Reuse the prerendered icon. React 19 metadata hoisting does not adopt
    // static tags, so the shell owns this override and removes it on departure.
    const icon = document.head.querySelector<HTMLLinkElement>('link[rel="icon"][href="/amm/mark.svg"]') ?? document.createElement("link");
    icon.rel = "icon"; icon.type = "image/svg+xml"; icon.href = "/amm/mark.svg";
    document.head.append(icon);
    const feed = document.head.querySelector<HTMLLinkElement>('link[rel="alternate"][type="application/rss+xml"]') ?? document.createElement("link");
    feed.rel = "alternate"; feed.type = "application/rss+xml";
    feed.href = AMM.feed; feed.title = AMM.title;
    if (!feed.isConnected) document.head.append(feed);
    return () => {
      icon.remove();
      feed.href = "/feed.xml";
      feed.title = `Writing by ${author.name}`;
    };
  }, []);
  return (
    <div className={`amm-shell${reading ? " amm-shell--reading" : ""}${pathname.replace(/\/+$/, "") === "/amm" ? " amm-shell--home" : ""}`}>
      <a className="amm-skip" href="#amm-main">Skip to content</a>
      <SiteNav />
      <PageShell wide skipLink={false} className={reading ? "amm-reader" : "amm-page"} header={<AmmHeader />} footer={footer ? <AmmFooter /> : undefined}>
        <div id="amm-main" tabIndex={-1}>{["/amm", "/amm/editions", "/amm/figures", "/amm/inquiry"].includes(pathname.replace(/\/+$/, "")) && <OwnerEditLink to="/studio/pages/amm" label="Edit this page" />}{children}</div>
      </PageShell>
    </div>
  );
}
