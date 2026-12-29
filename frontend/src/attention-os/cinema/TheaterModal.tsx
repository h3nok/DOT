import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Play, X } from "lucide-react";

import { formatDuration } from "../../blocks/films/filmTime";
import {
  cinemaRoute,
  findCinemaFilm,
  type CinemaFilm,
} from "../../content/cinema/catalog";
import { CinemaEmblem, CinemaPlayer } from "./CinemaPlayer";
import "./cinema.css";

export interface TheaterModalProps {
  film: CinemaFilm;
  open: boolean;
  onClose: () => void;
}

/**
 * Native top-layer modal theater (`<dialog closedby="any">`, ADR-0070).
 *
 * Uses browser-native `showModal()` focus containment, top-layer velvet backdrop,
 * `Esc` / mobile-back dismissal, and automatic focus restoration to the trigger,
 * with a pointer-bounds light-dismiss fallback for browsers without `closedBy`.
 */
export function TheaterModal({ film, open, onClose }: TheaterModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      } else if (!dialog.open) {
        dialog.setAttribute("open", "");
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Reset returnValue and notify parent when closed via Esc, backdrop, or form submit.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  // Progressive-enhancement fallback where HTMLDialogElement.prototype.closedBy is unsupported.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (
      !dialog ||
      typeof HTMLDialogElement === "undefined" ||
      "closedBy" in HTMLDialogElement.prototype
    ) {
      return;
    }
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    const onDown = (event: PointerEvent) => {
      pressedOutside = event.target === dialog && isOutside(event);
    };
    const onUp = (event: PointerEvent) => {
      if (pressedOutside && event.target === dialog && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const closedByAttr = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-cinema-surface={film.surface}
      className="cinema-theater"
      {...closedByAttr}
    >
      <div className="cinema-theater-frame">
        <header className="cinema-theater-header">
          <div className="cinema-theater-titles">
            <div className="cinema-theater-kicker-row">
              <CinemaEmblem surface={film.surface} />
              <p className="cinema-theater-eyebrow">{film.eyebrow}</p>
            </div>
            <h1 id={titleId} className="cinema-theater-title">
              {film.title}
            </h1>
          </div>

          <div className="cinema-theater-controls">
            <Link
              to={cinemaRoute(film.slug)}
              className="cinema-theater-room-link"
              onClick={() => dialogRef.current?.close()}
            >
              <span>Screening room</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <form method="dialog">
              <button
                type="submit"
                value="close"
                className="cinema-theater-close"
                aria-label="Close theater"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Close</span>
              </button>
            </form>
          </div>
        </header>

        {open && <CinemaPlayer film={film} autoStart />}
      </div>
    </dialog>
  );
}

export interface SectionTrailerTriggerProps {
  filmSlug: string;
  label?: string;
  showDuration?: boolean;
  variant?: "inline" | "pill" | "amm";
  className?: string;
}

/**
 * Zero-idle-cost threshold trigger for section heroes (`/`, `/amm`, `/book/...`).
 * Mounts no `<video>` element until the reader opens the theater (ADR-0070).
 */
export function SectionTrailerTrigger({
  filmSlug,
  label = "Watch the trailer",
  showDuration = true,
  variant = "inline",
  className = "",
}: SectionTrailerTriggerProps) {
  const [open, setOpen] = useState(false);
  const film = findCinemaFilm(filmSlug);
  if (!film) return null;

  const durationText = showDuration
    ? ` (${formatDuration(film.durationSeconds)})`
    : "";

  return (
    <>
      <button
        type="button"
        data-variant={variant}
        className={`cinema-trailer-trigger ${className}`.trim()}
        onClick={() => setOpen(true)}
      >
        <span className="cinema-trailer-dot" aria-hidden="true">
          <Play className="h-3 w-3 fill-current" />
        </span>
        <span>
          {label}
          {durationText}
        </span>
      </button>

      {open && (
        <TheaterModal film={film} open={open} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
