import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { BloomSurface } from "./BloomSurface";
import { DirectSupportSurface } from "./DirectSupportSurface";
import { SupportChoices } from "./SupportChoices";
import { DIRECT_SUPPORT_METHODS, SUPPORT_PAYMENT_LINK } from "./supportLink";
import { formatAmount, parseSupportAmount, useSupport } from "./useSupport";

interface SupportSurfaceProps {
  origin?: { x: number; y: number };
  reducedMotion?: boolean;
  titleAs?: "h1" | "h2";
  initialPurpose?: "author" | "lumen";
  /** Where the reader came from, so author support names what stays free. */
  context?: "amm";
  onClose: () => void;
}

type ReturnState = "idle" | "checking" | "paid" | "processing" | "expired" | "cancelled" | "failed";

function readCheckoutReturn(): { state: ReturnState; sessionId: string | null } {
  if (typeof window === "undefined") return { state: "idle", sessionId: null };
  const query = new URLSearchParams(window.location.search);
  if (query.get("support") === "cancelled") return { state: "cancelled", sessionId: null };
  if (query.get("support") === "thanks" && query.get("session_id")) {
    return { state: "checking", sessionId: query.get("session_id") };
  }
  return { state: "idle", sessionId: null };
}

export const SupportSurface: React.FC<SupportSurfaceProps> = (props) => {
  const checkoutReturn = useMemo(readCheckoutReturn, []);
  const [cardCheckout, setCardCheckout] = useState(checkoutReturn.state !== "idle");
  if (DIRECT_SUPPORT_METHODS.length && !cardCheckout) {
    return <DirectSupportSurface {...props} methods={DIRECT_SUPPORT_METHODS} onCard={() => setCardCheckout(true)} />;
  }
  return <StripeSupportSurface {...props} onDirectSupport={DIRECT_SUPPORT_METHODS.length ? () => setCardCheckout(false) : undefined} />;
};

const StripeSupportSurface: React.FC<SupportSurfaceProps & { onDirectSupport?: () => void }> = ({
  origin,
  reducedMotion = false,
  titleAs,
  initialPurpose = "lumen",
  context,
  onClose,
  onDirectSupport,
}) => {
  const {
    options, loading, available: configured, error: optionsError,
    createCheckout, getCheckoutStatus,
  } = useSupport();
  const authorSupport = initialPurpose === "author";
  const stillFree = context === "amm" ? "Every AMM edition stays free to read" : "The complete book and PDF remain free";
  const primaryClass = context === "amm"
    ? "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--control-radius,0.45rem)] bg-[#8e2e24] px-4 py-3 text-sm font-semibold text-[#fff8ed] transition-colors hover:bg-[#74241c] disabled:opacity-50 dark:hover:bg-[#9d3529]"
    : "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--control-radius,0.45rem)] bg-[#285c4b] px-4 py-3 text-sm font-semibold text-[#f7faf8] transition-colors hover:bg-[#1e483a] disabled:opacity-50 dark:hover:bg-[#316f5b]";
  const available = configured && (!authorSupport || options?.purposes.some((purpose) => purpose.id === "author"));
  const checkoutReturn = useMemo(readCheckoutReturn, []);
  const [returnState, setReturnState] = useState<ReturnState>(checkoutReturn.state);
  const [selectedTier, setSelectedTier] = useState(authorSupport ? "custom" : "seed");
  const [selectedPurpose, setSelectedPurpose] = useState<string>(initialPurpose);
  const [customAmount, setCustomAmount] = useState(authorSupport ? "20" : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const directChoice = onDirectSupport && <button type="button" onClick={onDirectSupport} className="min-h-11 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">Back to direct support methods</button>;
  const common = { titleAs, origin, reducedMotion, zIndex: 58, onClose, footer: directChoice };

  useEffect(() => {
    if (checkoutReturn.state !== "checking" || !checkoutReturn.sessionId) return;
    let active = true;
    void getCheckoutStatus(checkoutReturn.sessionId).then((status) => {
      if (active) setReturnState(status);
    }).catch((cause: unknown) => {
      if (!active) return;
      setReturnState("failed");
      setError(cause instanceof Error ? cause.message : "Could not verify the contribution.");
    });
    return () => { active = false; };
  }, [checkoutReturn, getCheckoutStatus]);

  const submit = async () => {
    setError(null);
    const customAmountMinor = selectedTier === "custom" ? parseSupportAmount(customAmount) : undefined;
    if (selectedTier === "custom") {
      if (customAmountMinor === null || customAmountMinor === undefined) {
        setError("Enter an amount with up to two decimal places.");
        return;
      }
      if (!options || customAmountMinor < options.min_custom_minor || customAmountMinor > options.max_custom_minor) {
        setError(options
          ? `Choose between ${formatAmount(options.min_custom_minor, options.currency)} and ${formatAmount(options.max_custom_minor, options.currency)}. Reading and the PDF remain free.`
          : "Support details are unavailable.");
        return;
      }
    }
    setBusy(true);
    const { checkout, error: failure } = await createCheckout({
      tier: selectedTier,
      purpose: selectedPurpose,
      customAmountMinor: customAmountMinor ?? undefined,
    });
    if (failure || !checkout) {
      setBusy(false);
      setError(failure ?? "Support is unavailable right now.");
      return;
    }
    window.location.assign(checkout.checkout_url);
  };

  if (loading || returnState === "checking") {
    return (
      <BloomSurface {...common} kicker="support" title="Checking payment status"
        description="Confirming the payment with Stripe." size="sm">
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      </BloomSurface>
    );
  }

  if (returnState === "paid" || returnState === "processing" || returnState === "expired" || returnState === "failed") {
    const content = {
      paid: {
        kicker: "support", title: "Payment confirmed",
        description: "Stripe confirmed the payment and issues the receipt.",
      },
      processing: {
        kicker: "support", title: "Payment pending",
        description: "Stripe has not confirmed the payment yet. This can take a few minutes.",
      },
      expired: {
        kicker: "support", title: "Checkout expired",
        description: "No payment was made.",
      },
      failed: {
        kicker: "support", title: "Payment status unavailable",
        description: "Do not pay again. Check the Stripe receipt, or contact the author.",
      },
    }[returnState];
    return (
      <BloomSurface {...common} kicker={content.kicker} title={content.title} description={content.description} size="sm">
        <div className="flex flex-col items-center gap-4 py-7 text-center">
          {returnState === "paid" && <Check className="h-7 w-7 text-[color:var(--organism-accent-strong)]" aria-hidden="true" />}
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Payments do not affect access or what is shown.
            {" "}{stillFree}.
          </p>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        </div>
      </BloomSurface>
    );
  }

  if (!available && SUPPORT_PAYMENT_LINK && !authorSupport) {
    return (
      <BloomSurface {...common} kicker="support" title="Support the work"
        description="DOT carries no advertising. It is funded by voluntary contributions." size="sm"
        footer={
          <div>
            <a href={SUPPORT_PAYMENT_LINK} target="_blank" rel="noopener noreferrer"
              className={primaryClass}>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              Continue to Stripe
            </a>
            {directChoice}
          </div>
        }>
        <div className="flex flex-col gap-4 py-1 text-sm leading-relaxed text-muted-foreground">
          <p>Contributions fund Minty, the Book One reader, and hosting.</p>
          <p>Contributions do not grant access or affect what is shown. Reading remains free.</p>
          <p className="dot-meta leading-5 text-muted-foreground/80">Stripe processes the payment and issues the receipt. Payments are one-time, and no list of contributors is published. <a href="/terms" className="underline underline-offset-4 hover:text-foreground">Terms and refunds</a></p>
        </div>
      </BloomSurface>
    );
  }

  if (!available) {
    return (
      <BloomSurface {...common} kicker="support" title="Card payments unavailable"
        description="Card checkout is not set up yet." size="sm">
        <p className="pt-4 text-sm leading-relaxed text-muted-foreground">
          This page will accept optional, one-time payments to the author. A payment is
          not a charitable donation and grants no access. The book and PDF remain free.
        </p>
        <p className="py-4 text-xs leading-relaxed text-muted-foreground">
          <a href="/terms" className="underline underline-offset-4 hover:text-foreground">Terms and refunds</a>
        </p>
        {optionsError && <p role="alert" className="text-xs text-destructive">{optionsError}</p>}
      </BloomSurface>
    );
  }

  return (
    <BloomSurface {...common} kicker="support"
      title={authorSupport ? "Support the author" : "Support the work"}
      description={authorSupport
        ? `A voluntary contribution supports independent writing and research. ${stillFree}, with no account required.`
        : "A voluntary, one-time payment to the author. It funds Minty, the Book One reader, and hosting. It is not a charitable donation."}
      size="md"
      footer={
        <div>
        <button type="button" disabled={busy} onClick={() => void submit()}
          className={primaryClass}>
          {busy
            ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            : <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
          Continue to Stripe
        </button>
        {directChoice}
        </div>
      }>
      {returnState === "cancelled" && <p className="mb-4 border-y border-border/40 py-3 text-xs text-muted-foreground">Checkout was cancelled. No payment was made.</p>}
      {options && <SupportChoices options={options} reducedMotion={reducedMotion}
        authorSupport={authorSupport} selectedPurpose={selectedPurpose} onPurposeChange={setSelectedPurpose}
        selectedTier={selectedTier} onTierChange={setSelectedTier} customAmount={customAmount} onAmountChange={setCustomAmount} />}
      <p className="dot-meta mt-4 leading-5 text-muted-foreground/80">
        Stripe hosts checkout and issues the receipt. DOT keeps the verified amount,
        purpose, status, and only a one-way hash of the receipt email. No recurring charge.{" "}
        <a href="/terms" className="underline underline-offset-4 hover:text-foreground">Terms and refunds</a>
      </p>
      {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
    </BloomSurface>
  );
};

export default SupportSurface;
