import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./studio-parts.css";

/*
 * The Studio's parts, in the design system (shared/design-system/tokens.css): surfaces are
 * unframed and grouped by space with one hairline above each group; labels are rust mono
 * micro; titles are serif; quiet detail is sans. Every Studio page composes these instead of
 * drawing its own boxes, rules and type, so the whole workspace reads as one place.
 */

/** A group of the page: an optional rust label, a serif heading, a short lede, its content. */
export function StudioSection({ id, label, title, lede, className = "", children }: {
  id: string;
  label?: string;
  title: ReactNode;
  lede?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={`studio-section ${className}`.trim()} aria-labelledby={id}>
      <header className="studio-section-head">
        {label && <p className="dot-label dot-micro studio-section-label">{label}</p>}
        <h2 id={id} className="studio-section-title">{title}</h2>
        {lede && <p className="studio-section-lede">{lede}</p>}
      </header>
      {children}
    </section>
  );
}

/** A fixed sequence (01, 02 …): each step on its own hairline, no box around the row. */
export function StudioSteps({ label, steps }: { label: string; steps: { title: string; detail: string }[] }) {
  return (
    <ol className="studio-steps" aria-label={label}>
      {steps.map((step, index) => (
        <li key={step.title}>
          <span className="studio-step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <strong>{step.title}</strong>
          <p>{step.detail}</p>
        </li>
      ))}
    </ol>
  );
}

export interface StudioIndexItem {
  to: string;
  title: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
}

/** Where to go next: serif title, quiet detail, an arrow; one hairline between rows. */
export function StudioIndex({ items, label, className = "" }: { items: StudioIndexItem[]; label?: string; className?: string }) {
  return (
    <ul className={`studio-desks ${className}`.trim()} aria-label={label}>
      {items.map((item, index) => (
        <li key={`${item.to}-${index}`}>
          <Link to={item.to} className="studio-desk-link" data-icon={item.icon ? "" : undefined}>
            {item.icon && <span className="studio-desk-icon" aria-hidden="true">{item.icon}</span>}
            <span className="studio-desk-copy">
              <strong>{item.title}</strong>
              {item.detail && <small>{item.detail}</small>}
            </span>
            <ArrowRight className="studio-desk-arrow" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A status or a problem: a rule at its start, never a box. Errors are announced at once. */
export function StudioNotice({ tone = "status", className = "", children }: {
  tone?: "status" | "error";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`studio-notice ${className}`.trim()} data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
