import type { ComponentProps, HTMLAttributes, ReactNode } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { IntentTone } from "../../attention-os/focus-nav/IntentCard";
import "./editorial.css";

/**
 * Shared editorial page primitives (ADR-0061).
 *
 * Every public and internal surface composes from one typographic hierarchy,
 * unframed hairline sections, finite section navigation (P3), and native
 * reader-controlled disclosures.
 */
export function PageIntro({
  eyebrow,
  title,
  titleClassName = "",
  lede,
  aside,
  actions,
  media,
  ruled = false,
  className = "",
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  titleClassName?: string;
  lede?: ReactNode;
  /** Optional second column aligned to the baseline of the title block. */
  aside?: ReactNode;
  actions?: ReactNode;
  media?: ReactNode;
  ruled?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const main = (
    <div className="public-masthead-copy">
      {media && <div className="public-masthead-media">{media}</div>}
      {eyebrow && <p className="dot-label public-masthead-eyebrow">{eyebrow}</p>}
      <h1 className={`dot-page-heading public-masthead-title ${titleClassName}`.trim()}>{title}</h1>
      {lede && <p className="public-masthead-lede">{lede}</p>}
      {children}
      {actions && <div className="public-masthead-actions">{actions}</div>}
    </div>
  );

  return (
    <header
      className={`public-masthead ${aside ? "public-masthead--split" : ""} ${ruled ? "public-masthead--ruled" : ""} ${className}`.trim()}
    >
      {aside ? (
        <>
          {main}
          <div className="public-masthead-aside">{aside}</div>
        </>
      ) : (
        <>
          {media && <div className="public-masthead-media">{media}</div>}
          {eyebrow && <p className="dot-label public-masthead-eyebrow">{eyebrow}</p>}
          <h1 className={`dot-page-heading public-masthead-title ${titleClassName}`.trim()}>{title}</h1>
          {lede && <p className="public-masthead-lede">{lede}</p>}
          {children}
          {actions && <div className="public-masthead-actions">{actions}</div>}
        </>
      )}
    </header>
  );
}

export function PageSectionNav({
  items,
  label = "On this page",
  numbered = true,
  className = "",
}: {
  items: ReadonlyArray<{ href: string; label: string }>;
  label?: string;
  numbered?: boolean;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={`public-section-nav ${className}`.trim()}>
      {items.map((item, index) => (
        <a key={item.href} href={item.href}>
          {numbered && (
            <span className="public-section-nav__index" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
          )}
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  );
}

export function SectionHeading({ id, eyebrow, title, className = "", children }: {
  id: string;
  eyebrow: string;
  title: string;
  className?: string;
  children?: ReactNode;
}) {
  return <header className={`public-section-heading ${className}`.trim()}>
    <div><p className="dot-label public-section-eyebrow">{eyebrow}</p><h2 id={id} className="dot-section-heading">{title}</h2></div>
    {children}
  </header>;
}

export function EditorialSection({
  id,
  eyebrow,
  title,
  summary,
  actions,
  layout = "stack",
  ruled = true,
  className = "",
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  layout?: "stack" | "split";
  ruled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`public-editorial-section ${layout === "split" ? "public-editorial-section--split" : ""} ${ruled ? "public-editorial-section--ruled" : ""} ${className}`.trim()}
    >
      <SectionHeading id={id} eyebrow={eyebrow} title={title}>
        {summary && <div className="public-section-summary">{summary}</div>}
        {actions}
      </SectionHeading>
      <div className="public-editorial-section__body">{children}</div>
    </section>
  );
}

/**
 * Native `<details>` disclosure with an inline leading marker, 44px touch
 * target, and progressive-enhancement animation that stops under reduced motion
 * or "Hold still". Never places headings inside `<summary>`.
 */
export function EditorialDisclosure({
  summary,
  open,
  className = "",
  children,
}: {
  summary: ReactNode;
  open?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details open={open} className={`public-disclosure ${className}`.trim()}>
      <summary>
        <ChevronRight className="public-disclosure__marker" aria-hidden="true" />
        <span>{summary}</span>
      </summary>
      <div className="public-disclosure__body">{children}</div>
    </details>
  );
}

/** A visual surface; it adds no click handler, focus target, or implied action. */
export function Surface({ as: Tag = "div", tone, variant = "panel", className = "", children, ...props }: HTMLAttributes<HTMLElement> & {
  as?: "div" | "article" | "aside" | "section" | "li";
  tone?: IntentTone;
  variant?: "panel" | "open";
}) {
  return <Tag {...props} className={`public-surface ${className}`.trim()} data-tone={tone} data-surface={variant}>{children}</Tag>;
}

type TextLinkProps = { children: ReactNode; icon?: ReactNode } & (
  | (Omit<ComponentProps<typeof Link>, "children"> & { to: string; href?: never })
  | (Omit<ComponentProps<"a">, "children"> & { href: string; to?: never })
);

/** Secondary navigation stays a real link, with a useful name independent of its icon. */
export function TextLink({ children, icon = <ArrowUpRight />, className = "", ...props }: TextLinkProps) {
  const content = <>{children}{icon && <span aria-hidden="true">{icon}</span>}</>;
  const classes = `public-text-link ${className}`.trim();
  return props.to !== undefined
    ? <Link {...props} className={classes}>{content}</Link>
    : <a {...props} className={classes}>{content}</a>;
}

/**
 * Museum-plate caption & AI/source credit under an artwork or figure (ADR-0061, L7, L10).
 * Pairs one quiet hairline rule with an italic serif reading caption and/or sans credit note.
 */
export function EditorialCaption({
  as: Tag = "figcaption",
  caption,
  credit,
  captionClassName = "",
  creditClassName = "",
  align = "center",
  ruled = true,
  className = "",
}: {
  as?: "figcaption" | "div";
  caption?: ReactNode;
  credit?: ReactNode;
  captionClassName?: string;
  creditClassName?: string;
  align?: "start" | "center";
  ruled?: boolean;
  className?: string;
}) {
  if (!caption && !credit) return null;
  return (
    <Tag
      className={`editorial-caption ${className}`.trim()}
      data-ruled={ruled || undefined}
      data-align={align === "start" ? "start" : undefined}
    >
      {caption && <p className={`editorial-caption__text ${captionClassName}`.trim()}>{caption}</p>}
      {credit && <p className={`editorial-caption__meta ${creditClassName}`.trim()}>{credit}</p>}
    </Tag>
  );
}
