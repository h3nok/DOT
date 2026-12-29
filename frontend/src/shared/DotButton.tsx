import { useId, useRef, type ComponentProps, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import "./dot-button.css";

/** Filled for the one thing a screen is for, edged for an alternative, bare words for the rest. */
export type ActionWeight = "primary" | "secondary" | "quiet";
export type ActionState = "idle" | "working" | "done";

interface ActionContent {
  label: string;
  description?: string;
  icon?: ReactNode;
  /** On a command, shown as given. On a link it only asks for the mark: the primitive draws where the link really goes. */
  endIcon?: ReactNode;
  className?: string;
  variant?: ActionWeight;
  /** `lead` is the action a page opens with, set to stand beside its title. One on a page. */
  size?: "lead";
  /**
   * What the action asks of the reader, said before they press: "26 min". `null` means it is not
   * known yet, and holds its place so nothing moves when it is.
   */
  asks?: string | null;
  /** The house an action leads to, when it is not the one it stands in: the way from AMM back to DOT. */
  house?: "dot" | "amm";
  /** What a narrow screen shows instead of the label. Empty leaves the icon alone; the name stays whole. */
  short?: string;
}

interface CommandFeedback {
  /** Where a command stands. The button keeps its width, stays focused, and cannot be sent twice. */
  state?: ActionState;
  workingLabel?: string;
  doneLabel?: string;
}

type Own = keyof ActionContent | keyof CommandFeedback;
type NativeProps<T> = Omit<T, Own | "children" | "aria-labelledby" | "aria-describedby">;
type NoFeedback = { [K in keyof CommandFeedback]?: never };

export type DotButtonProps = ActionContent & (
  | (NativeProps<ComponentProps<"button">> & CommandFeedback & { to?: never; href?: never })
  | (NativeProps<ComponentProps<typeof Link>> & NoFeedback & { to: string; href?: never; disabled?: never })
  | (NativeProps<ComponentProps<"a">> & NoFeedback & { href: string; to?: never; disabled?: never })
);

/** The way a link leads: onward within this site, down this page, or out of it. Its shaft lengthens as the reader reaches for it. */
function Way({ href, target }: { href?: string; target?: string }) {
  const leads = target === "_blank" || /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(href ?? "") ? "out" : href?.startsWith("#") ? "down" : "on";
  return (
    <svg className="dot-way" data-leads={leads} viewBox="0 0 20 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <g><path className="dot-way__shaft" d="M2.5 8h11" /><path d="m9.5 3.75 4.25 4.25-4.25 4.25" /></g>
    </svg>
  );
}

const done = <svg className="dot-done" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path pathLength="1" d="m3 8.5 3.25 3.25L13 4.75" /></svg>;

/** Longer than the seam takes to open, so it only ever changes its place while fully open or fully shut. */
const SEAM_OPEN_MS = 400;

/** The seam opens where the pointer comes in and closes where it leaves. */
function touch(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  if (!box.width) return;
  const at = Math.min(100, Math.max(0, ((event.clientX - box.left) / box.width) * 100));
  event.currentTarget.style.setProperty("--action-touch", `${at.toFixed(1)}%`);
}

/**
 * The one action primitive: a native button for a command, a real link for a place. It says what it
 * asks for before it is pressed, answers where it is touched, and says what happened in the same place.
 * Its description and what it asks for are separate from the accessible name; icons are decorative.
 */
export function DotButton({
  label,
  description,
  icon,
  endIcon,
  className = "",
  variant = "primary",
  size,
  asks,
  house,
  short,
  state,
  workingLabel = "Working…",
  doneLabel = "Done",
  ...props
}: DotButtonProps) {
  const id = useId();
  const enteredAt = useRef(0);
  const link = props.to !== undefined || props.href !== undefined;
  const current = state ?? "idle";
  const describedBy = [description && `${id}-description`, asks && `${id}-asks`].filter(Boolean).join(" ") || undefined;
  // A caller may say more than the label shows ("Share: The Painting"); a shortened label is still said whole.
  const spoken = props["aria-label"] ?? (short === undefined ? undefined : label);
  const { onPointerEnter, onPointerLeave } = props as { onPointerEnter?: (event: PointerEvent<HTMLElement>) => void; onPointerLeave?: (event: PointerEvent<HTMLElement>) => void };
  const attributes = {
    className: `dot-button ${className}`.trim(),
    // The words on the button are its name. It is spelled out only when more than the label is inside it.
    "aria-label": spoken,
    "aria-labelledby": !spoken && describedBy ? `${id}-${current}` : undefined,
    "aria-describedby": describedBy,
    "data-variant": variant,
    "data-size": size,
    "data-house": house,
    "data-description": description ? "true" : undefined,
    onPointerEnter: (event: PointerEvent<HTMLElement>) => { enteredAt.current = event.timeStamp; if (current === "idle") touch(event); onPointerEnter?.(event); },
    onPointerLeave: (event: PointerEvent<HTMLElement>) => { if (current === "idle" && event.timeStamp - enteredAt.current > SEAM_OPEN_MS) touch(event); onPointerLeave?.(event); },
  };
  const content = (
    <>
      {/* Under a changing label the icon belongs to the resting words, so the pair stays together and centred. */}
      {icon && state === undefined && <span className="dot-button__icon" aria-hidden="true">{icon}</span>}
      <span className="dot-button__copy">
        {/* Every label a command can carry shares one cell, so it is as wide as its longest from the start. */}
        {state === undefined ? <strong id={`${id}-idle`}>{short === undefined ? label : <><span className="dot-button__full">{label}</span><span className="dot-button__short">{short}</span></>}</strong> : (
          <span className="dot-button__labels">
            {([["idle", label], ["working", workingLabel], ["done", doneLabel]] as const).map(([name, text]) => (
              <strong key={name} id={`${id}-${name}`} data-current={name === current || undefined} aria-hidden={name === current ? undefined : true}>{name === "done" ? done : name === "idle" && icon}{text}</strong>
            ))}
          </span>
        )}
        {description && <span id={`${id}-description`}>{description}</span>}
      </span>
      {asks !== undefined && <span className="dot-button__asks" id={`${id}-asks`} data-known={asks ? true : undefined}>{asks}</span>}
      {endIcon && (
        <span className="dot-button__end-icon" aria-hidden="true">
          {link ? <Way href={props.href} target={props.target} /> : endIcon}
        </span>
      )}
    </>
  );

  if (props.to !== undefined) {
    return <Link {...props} {...attributes} data-directional="true">{content}</Link>;
  }
  if (props.href !== undefined) {
    return <a {...props} {...attributes} data-directional="true">{content}</a>;
  }
  const button = props as ComponentProps<"button">;
  if (state === undefined) return <button {...button} {...attributes} type={button.type ?? "button"}>{content}</button>;
  const settled = current === "idle";
  return (
    <>
      <button
        {...button}
        {...attributes}
        type={button.type ?? "button"}
        data-state={current}
        aria-busy={current === "working" || undefined}
        // Not `disabled`: that would drop a keyboard reader's place while they wait.
        aria-disabled={settled ? undefined : true}
        onClick={(event: MouseEvent<HTMLButtonElement>) => { if (settled) button.onClick?.(event); else event.preventDefault(); }}
      >{content}</button>
      {/* Polite, but not a second "status": the page keeps its own for what matters more. */}
      <span className="dot-button__said" aria-live="polite" aria-atomic="true">{current === "working" ? workingLabel : current === "done" ? doneLabel : ""}</span>
    </>
  );
}

type IconButtonProps = Omit<ComponentProps<"button">, "children" | "aria-label" | "aria-labelledby"> & {
  /** What it does, said to a screen reader and shown on hover: an icon alone is never enough. */
  label: string;
  icon: ReactNode;
  variant?: Exclude<ActionWeight, "primary">;
};

/** The same action with only an icon to show: bare on a page, edged when it floats over one. Always a full touch target. */
export function DotIconButton({ label, icon, variant = "quiet", className = "", title = label, type = "button", ...props }: IconButtonProps) {
  return (
    <button {...props} type={type} title={title} aria-label={label} data-variant={variant} className={`dot-button dot-button--icon ${className}`.trim()}>
      <span className="dot-button__icon" aria-hidden="true">{icon}</span>
    </button>
  );
}
