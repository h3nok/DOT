import { ArrowRight, Loader2 } from "lucide-react";
import { useRef, useState } from "react";

import { BloomSurface } from "./BloomSurface";
import { useAuth } from "./useAuth";

interface SignInProps {
  origin?: { x: number; y: number };
  reducedMotion?: boolean;
  onClose: () => void;
  /** Present when someone arrives through an invitation link. */
  inviteToken?: string;
  membership?: boolean;
  /** Where to go once signed in. Defaults to reloading the current page. */
  onSignedIn?: () => void;
}

export const SignIn: React.FC<SignInProps> = ({
  origin,
  reducedMotion = false,
  onClose,
  inviteToken,
  membership = false,
  onSignedIn,
}) => {
  const { requestCode, verifyCode } = useAuth();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError(null);
    const result = await requestCode(email.trim(), inviteToken);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not send code.");
      return;
    }
    // In dev mode the code is returned directly.
    if (result.devCode) setCode(result.devCode);
    setStep("code");
    requestAnimationFrame(() => codeRef.current?.focus());
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    const result = await verifyCode(email.trim(), code.trim(), displayName.trim() || undefined, inviteToken);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not verify.");
      if (result.codeAccepted) {
        setCode("");
        setStep("email");
      }
      return;
    }
    // Signed in — reload so every provider picks up the session.
    if (onSignedIn) onSignedIn();
    else window.location.reload();
  };

  const inputClass =
    "min-h-12 w-full rounded-xl border border-border/60 bg-background/80 px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-[color:var(--organism-accent-strong)] focus:ring-2 focus:ring-[color:var(--organism-accent-soft)]";
  const labelClass = "mb-1.5 block text-sm font-medium text-foreground";
  const submitClass = membership
    ? "mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--control-radius,0.45rem)] bg-[#8e2e24] px-5 text-[0.96875rem] font-semibold text-[#fff8ed] transition-colors hover:bg-[#74241c] disabled:opacity-50 dark:hover:bg-[#9d3529]"
    : "mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--control-radius,0.45rem)] bg-foreground px-5 text-[0.96875rem] font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50";

  return (
    <BloomSurface
      kicker={membership ? "Free membership" : "private membership"}
      title={step === "code" ? "Enter your code" : inviteToken ? "Accept your invitation" : membership ? "Join or sign in" : "Sign in"}
      description={
        step === "email"
          ? "A one-time code will be sent to your email."
          : `A six-digit code was sent to ${email}.`
      }
      origin={origin}
      reducedMotion={reducedMotion}
      zIndex={50}
      size="sm"
      onClose={onClose}
    >
      {membership && (
        <p className="mb-4 text-[0.9375rem] leading-relaxed text-muted-foreground">
          Confirm your email to create or open your free account. Newsletter subscription is a separate choice.{" "}
          <a href="/privacy" className="underline underline-offset-4">Privacy</a> ·{" "}
          <a href="/terms" className="underline underline-offset-4">Terms</a>
        </p>
      )}
      {step === "email" ? (
        // The keys keep each step's DOM separate. Reusing a button across steps would
        // turn "Use a different email" into a submit button in the middle of its click.
        <form key="email" onSubmit={handleRequestCode}>
          {(inviteToken || membership) && (
            <div className="mb-3.5">
              <label className={labelClass} htmlFor="signin-name">
                Your name (optional)
              </label>
              <input
                id="signin-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={128}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputClass}
              />
            </div>
          )}
          <div>
            <label className={labelClass} htmlFor="signin-email">
              Email address
            </label>
            <input
              id="signin-email"
              name="email"
              type="email"
              required
              autoFocus
              autoComplete="email"
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="next"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              className={inputClass}
            />
          </div>
          {error && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy || !email.trim()} className={submitClass}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Continue <ArrowRight className="h-4 w-4" /></>}
          </button>
        </form>
      ) : (
        <form key="code" onSubmit={handleVerifyCode}>
          <div>
            <label className={labelClass} htmlFor="signin-code">
              One-time code
            </label>
            <input
              ref={codeRef}
              id="signin-code"
              name="code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={12}
              required
              autoComplete="one-time-code"
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="done"
              placeholder="6-digit code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError(null);
              }}
              className={`${inputClass} font-mono text-lg tracking-[0.22em] placeholder:font-sans placeholder:text-base placeholder:tracking-normal`}
            />
          </div>
          {error && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy || !code.trim()} className={submitClass}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{membership ? "Confirm membership" : "Sign in"} <ArrowRight className="h-4 w-4" /></>}
          </button>
          <button
            type="button"
            onClick={() => { setStep("email"); setCode(""); setError(null); }}
            className="mt-3 min-h-11 w-full rounded-lg text-center text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            Use a different email
          </button>
          <p className="mt-2 text-center text-sm leading-relaxed text-muted-foreground">
            No code yet? Check your spam folder, confirm the spelling of your address, or reach out via{" "}
            <a href="/contact" className="underline underline-offset-4 hover:text-foreground">Contact</a>.
          </p>
        </form>
      )}
    </BloomSurface>
  );
};

export default SignIn;
