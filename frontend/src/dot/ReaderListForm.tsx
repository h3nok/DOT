import { Check, Mail } from "lucide-react";
import React, { useEffect, useId, useRef, useState } from "react";

import READERS_RELEASED from "../content/readers.json";
import { useAmmContent } from "../content/editable/useAmmContent";
import { useReaderList, type ReaderSource, type ReaderPublication } from "./useReaderList";
import { useDotCopy } from "../content/editable/useDotCopy";
import { DotButton } from "../shared/DotButton";
import "./reader-list-form.css";

/**
 * ReaderListForm — "tell me when there is more", at the end of the reading path.
 *
 * The open door of ADR-0025, and deliberately not the invite queue: someone who
 * just finished Book One is not asking to be admitted to anything, and routing
 * them into a queue would tell them they are waiting on a decision that was
 * never about them.
 *
 * What it refuses to do is as load-bearing as what it does. No subscriber count
 * and no "join N readers" (L5 — a public counter invites comparison). No
 * urgency, no scarcity, no second ask if they decline. The confirmation step is
 * not friction to be optimised away: without it this is a list anyone can put
 * anyone else on.
 *
 * When the server is unreachable or the list is closed it renders nothing. A
 * dead form at the end of a book is worse than no form, and the reader has just
 * finished reading — this is the wrong moment to explain our infrastructure.
 */

interface ReaderListFormProps {
  /** Where the address was offered, for the steward's coarse sense of reach. */
  source?: ReaderSource;
  publication?: ReaderPublication;
  /** Stack submit button full-width beneath the input (suited to dedicated signup cards). */
  stacked?: boolean;
  /**
   * Shown instead of the form once the list is known to be closed. Defaults to
   * nothing, which suits the end of a book; a page that exists only for the
   * list has to say something.
   */
  fallback?: React.ReactNode;
  /** A status failure is not evidence that the steward closed the list. */
  unavailableFallback?: React.ReactNode;
  /** An explicit loading state for the dedicated list page; book endings stay quiet. */
  loadingFallback?: React.ReactNode;
}

export const ReaderListForm: React.FC<ReaderListFormProps> = ({
  source = "book",
  publication = "all",
  stacked = false,
  fallback = null,
  unavailableFallback = null,
  loadingFallback = null,
}) => {
  const AMM = useAmmContent();
  const READERS = useDotCopy("readers", READERS_RELEASED);
  const { available, availabilityError, subscribe, confirm } = useReaderList(publication);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"form" | "confirm" | "done">("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [includeAll, setIncludeAll] = useState(false);
  const [includeAmm, setIncludeAmm] = useState(false);
  const [leaveToken, setLeaveToken] = useState<string | null>(null);
  const choice = publication === "amm"
    ? { publication, include_all: includeAll }
    : includeAmm
      ? { publication: "all" as const, include_amm: true }
      : undefined;
  const emailId = useId();
  const codeId = useId();
  const headingId = useId();
  const emailInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const previousStage = useRef(stage);

  useEffect(() => {
    if (stage === "confirm") codeInput.current?.focus();
    if (stage === "form" && previousStage.current === "confirm") emailInput.current?.focus();
    previousStage.current = stage;
  }, [stage]);

  if (availabilityError) return <>{unavailableFallback}</>;
  if (available === false) return <>{fallback}</>;
  if (available !== true) return <>{loadingFallback}</>;

  const submitEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const { accepted, error: failed } = await (choice ? subscribe(email.trim(), source, choice) : subscribe(email.trim(), source));
    setBusy(false);
    if (failed || !accepted) {
      setError(failed ?? "That did not go through. Try again.");
      return;
    }
    setDevCode(accepted.dev_code ?? null);
    setStage("confirm");
  };

  const submitCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const { error: failed, token } = await (choice ? confirm(email.trim(), code.trim(), choice) : confirm(email.trim(), code.trim()));
    setBusy(false);
    if (failed) {
      setError(failed);
      return;
    }
    setStage("done");
    setLeaveToken(token ?? null);
  };

  const controlsClass = stacked
    ? "reader-list-controls"
    : "reader-list-controls reader-list-controls--inline";

  return (
    <section
      className="reader-list-form"
      data-house={publication === "amm" ? "amm" : "dot"}
      aria-busy={busy}
    >
      {stage === "done" ? (
        <div className="reader-list-done" role="status">
          <span className="reader-list-done-badge" aria-hidden="true">
            <Check />
          </span>
          <div>
            <h2 className="reader-list-heading">
              {publication === "amm" ? "You’re subscribed to AMM." : "You’re on the reader list."}
            </h2>
            <p className="reader-list-lede">
              {publication === "amm"
                ? `You’ll receive AMM editions${includeAll ? " and Henok’s other writing" : ""}.`
                : `You’ll receive occasional emails about new writing${includeAmm ? " and AMM editions" : ""}.`}{" "}
              Every message carries a link that removes you in one click, with no account and no questions.
            </p>
            {leaveToken && (
              <a
                className="reader-list-leave-link"
                href={`/readers/leave${publication === "amm" ? "?publication=amm" : ""}#${leaveToken}`}
              >
                Unsubscribe
              </a>
            )}
          </div>
        </div>
      ) : (
        <>
          <p className="reader-list-step">
            <span className="reader-list-step-dot" aria-hidden="true" />
            <span>{stage === "confirm" ? "Step 2 of 2 · Confirm code" : "Step 1 of 2 · Email"}</span>
          </p>
          <h2 id={headingId} className="reader-list-heading">
            {stage === "confirm" ? "Check your email." : publication === "amm" ? AMM.signupTitle : READERS.formTitle}
          </h2>
          <p className="reader-list-lede">
            {stage === "confirm" ? (
              <>
                Enter the six-digit code sent to <strong>{email}</strong>.
              </>
            ) : publication === "amm" ? (
              AMM.signupDescription
            ) : (
              READERS.formDescription
            )}
          </p>

          {stage === "form" ? (
            <form onSubmit={submitEmail} aria-labelledby={headingId} className="reader-list-stage-form">
              <div className="reader-list-field-group">
                <label htmlFor={emailId} className="reader-list-label">
                  Email address
                </label>
                <div className={controlsClass}>
                  <input
                    id={emailId}
                    ref={emailInput}
                    name="email"
                    type="email"
                    required
                    disabled={busy}
                    autoComplete="email"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="send"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@example.com"
                    className="reader-list-field"
                  />
                  {!stacked && (
                    <DotButton
                      house={publication === "amm" ? "amm" : undefined}
                      type="submit"
                      className="reader-list-submit shrink-0"
                      state={busy ? "working" : "idle"}
                      label={publication === "amm" ? "Subscribe by email" : "Send me a code"}
                      workingLabel="Sending the code…"
                      icon={<Mail />}
                    />
                  )}
                </div>
              </div>

              {publication === "amm" && (
                <label className="reader-list-option">
                  <input
                    type="checkbox"
                    name="include_all"
                    checked={includeAll}
                    disabled={busy}
                    onChange={(event) => setIncludeAll(event.target.checked)}
                  />
                  <span>Also send me Henok’s other writing (optional).</span>
                </label>
              )}
              {publication === "all" && (
                <label className="reader-list-option">
                  <input
                    type="checkbox"
                    name="include_amm"
                    checked={includeAmm}
                    disabled={busy}
                    onChange={(event) => setIncludeAmm(event.target.checked)}
                  />
                  <span>Also send me The American Millennial Manifesto (optional).</span>
                </label>
              )}

              {stacked && (
                <DotButton
                  house={publication === "amm" ? "amm" : undefined}
                  type="submit"
                  className="reader-list-submit"
                  state={busy ? "working" : "idle"}
                  label={publication === "amm" ? "Subscribe by email" : "Send me a code"}
                  workingLabel="Sending the code…"
                  icon={<Mail />}
                />
              )}
            </form>
          ) : (
            <form onSubmit={submitCode} aria-labelledby={headingId} className="reader-list-stage-form">
              <div className="reader-list-field-group">
                <label htmlFor={codeId} className="reader-list-label">
                  Confirmation code
                </label>
                <div className={controlsClass}>
                  <input
                    id={codeId}
                    ref={codeInput}
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="done"
                    pattern="[0-9]{6}"
                    maxLength={12}
                    required
                    disabled={busy}
                    value={code}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
                      setCode(digits);
                      if (error) setError(null);
                    }}
                    placeholder="6-digit code"
                    className="reader-list-field reader-list-field--code"
                  />
                  <DotButton
                    house={publication === "amm" ? "amm" : undefined}
                    type="submit"
                    className="reader-list-submit shrink-0"
                    state={busy ? "working" : "idle"}
                    label="Confirm"
                    workingLabel="Confirming…"
                  />
                </div>
              </div>
            </form>
          )}

          {stage === "confirm" && (
            <div className="reader-list-confirm-help">
              <p>
                Nothing is sent until you confirm. If the code has expired, request a fresh one.
                {devCode ? ` Development code: ${devCode}.` : ""}
              </p>
              <DotButton
                variant="quiet"
                disabled={busy}
                onClick={() => {
                  setStage("form");
                  setCode("");
                  setError(null);
                  setDevCode(null);
                }}
                label="Change address or request a new code"
              />
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="reader-list-error">
          {error}
        </p>
      )}
    </section>
  );
};
