import { Link } from "react-router-dom";

import { authorByline, authorProfiles } from "../content/author";
import { ESSAYS_PUBLISHED, FEED_URL } from "../content/essays/essays";
import newsletter from "../content/newsletter.json";
import { SITE_DISCLOSURE } from "../content/site.config";
import { DoWordmark } from "./DoWordmark";

// Quiet, but legible: full muted text clears WCAG AA contrast in both themes,
// and a 24px row keeps wrapped links from crowding each other on a phone.
const LINK =
  "inline-flex min-h-6 items-center text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline";

/**
 * The closing line of every public page that ends (ADR-0033): who wrote it, and
 * the few places a reader can go next. Plain text links in a fixed order —
 * nothing counted, nothing ranked, and no funding ask (ADR-0022).
 *
 * Writing is the common archive. Academy holds films and living theory work.
 * RSS carries writing released here.
 */
export function SiteColophon({
  essaysPublished = ESSAYS_PUBLISHED,
  variant = "publication",
}: {
  essaysPublished?: boolean;
  variant?: "publication" | "personal";
}) {
  return (
    <footer className="site-colophon dot-page-container py-12">
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
        <DoWordmark compact />
        <p className="text-xs leading-relaxed text-muted-foreground">
          {variant === "personal" ? (
            <>{authorByline} · Independent builder.</>
          ) : (
            <>Written by {authorByline} · offered as a construction, not a revelation.
            No ads, no profiling, no data sales.</>
          )}
        </p>
        <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
          {SITE_DISCLOSURE.notice}{" "}
          <Link to={SITE_DISCLOSURE.href} className="underline underline-offset-4 transition-colors hover:text-foreground">
            {SITE_DISCLOSURE.linkLabel}
          </Link>
        </p>
        <nav
          aria-label="Site"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs"
        >
          <Link to="/about" className={LINK}>
            About
          </Link>
          <Link to="/blog" className={LINK}>Writing</Link>
          <Link to="/academy" className={LINK}>Academy</Link>
          <Link to="/amm" className={LINK}>AMM</Link>
          <Link to="/contact" className={LINK}>Contact</Link>
          <Link to="/publications" className={LINK}>Books</Link>
          {essaysPublished && (
            <a href={FEED_URL} className={LINK}>
              RSS
            </a>
          )}
          <Link to="/readers" className={LINK}>
            Reader list
          </Link>
          <Link to="/privacy" className={LINK}>
            Privacy
          </Link>
          <Link to="/terms" className={LINK}>
            Terms
          </Link>
        </nav>
        <nav
          aria-label="Elsewhere"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs"
        >
          {authorProfiles().map((profile) => (
            <a key={profile.href} href={profile.href} className={LINK} rel="noreferrer me">
              {profile.label}
            </a>
          ))}
          <a href={newsletter.url} className={LINK} rel="noreferrer">
            AMM on LinkedIn
          </a>
        </nav>
      </div>
    </footer>
  );
}

export default SiteColophon;
