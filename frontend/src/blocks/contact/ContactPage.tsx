import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BriefcaseBusiness, Handshake, Lightbulb, Mail, Mic, ShieldCheck, Check } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { author } from "../../content/author";
import CONTACT_RELEASED from "../../content/contact.json";
import { IntentionPicker } from "../../attention-os/intention/IntentionPicker";
import type { IntentTone } from "../../attention-os/focus-nav/IntentCard";
import { FormField } from "../../attention-os/forms/FormField";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { DotButton } from "../../shared/DotButton";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { PageIntro, TextLink } from "../../shared/design-system/Editorial";
import { fetchContactStatus, sendContactMessage, type ContactDraft, type ContactPurpose } from "../../services/OrchestratorContactService";
import { useDotCopy } from "../../content/editable/useDotCopy";
import "./contact.css";

const icons = {
  project: <BriefcaseBusiness />,
  collaboration: <Handshake />,
  writing: <Lightbulb />,
  speaking: <Mic />,
  general: <Mail />,
  privacy: <ShieldCheck />,
};
const empty = (purpose: ContactPurpose): ContactDraft => ({
  purpose,
  name: "",
  email: "",
  organization: "",
  message: "",
  timeline: "",
  budget: "",
  consent: false,
  website: "",
});

export default function ContactPage() {
  const contact = useDotCopy("contact", CONTACT_RELEASED);
  const purposes = contact.purposes.map((item) => ({
    ...item,
    value: item.value as ContactPurpose,
    tone: item.tone as IntentTone,
    icon: icons[item.value as ContactPurpose],
  }));
  const [params] = useSearchParams();
  const selected = params.get("purpose");
  const initial: ContactPurpose = purposes.some((item) => item.value === selected)
    ? (selected as ContactPurpose)
    : "project";
  const [draft, setDraft] = useState(() => empty(initial));
  const [availability, setAvailability] = useState<"loading" | "open" | "closed" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);
  const submission = useRef<{ content: string; key: string } | null>(null);
  const receiptHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `Contact — ${author.name}`;
  }, []);
  useEffect(() => {
    if (selected && Object.prototype.hasOwnProperty.call(icons, selected)) {
      setDraft((previous) =>
        previous.purpose === selected ? previous : { ...previous, purpose: selected as ContactPurpose },
      );
    }
  }, [selected]);
  useEffect(() => {
    const controller = new AbortController();
    setAvailability("loading");
    void fetchContactStatus(controller.signal)
      .then((status) => setAvailability(status.available ? "open" : "closed"))
      .catch(() => {
        if (!controller.signal.aborted) setAvailability("error");
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    if (receipt) receiptHeading.current?.focus();
  }, [receipt]);
  const update = (field: keyof ContactDraft, value: string | boolean) =>
    setDraft((previous) => ({ ...previous, [field]: value }));

  const send = async () => {
    const payload = { ...draft, ...(draft.purpose === "project" ? {} : { budget: "", timeline: "" }) };
    const content = JSON.stringify(payload);
    if (submission.current?.content !== content) submission.current = { content, key: crypto.randomUUID() };
    setSending(true);
    setError("");
    try {
      const result = await sendContactMessage(payload, submission.current.key);
      if (result.status !== "received" || !result.reference)
        throw new Error("Receipt could not be confirmed. Your message is still here; try again.");
      setReceipt(result.reference);
      setDraft(empty(draft.purpose));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That did not go through. Try again or use email.");
    } finally {
      setSending(false);
    }
  };

  return (
    <PageShell
      wide
      className="contact-page"
      header={<PageHeader controls={<AppearanceControl placement="inline" />} />}
      footer={<SiteColophon variant="personal" />}
    >
      <PageIntro className="contact-masthead" eyebrow={author.name} title={contact.title}>
        <p>{contact.description}</p>
      </PageIntro>
      <div className="contact-layout">
        <section className="contact-plate contact-intake" data-house="dot" aria-label="Contact form">
          {receipt ? (
            <div className="contact-receipt">
              <span className="contact-receipt-mark" aria-hidden="true">
                <Check />
              </span>
              <h2 ref={receiptHeading} tabIndex={-1} className="dot-section-heading">
                Message received.
              </h2>
              <p>Replies are sent to the email address you provided.</p>
              <p className="contact-reference">
                Your reference <code>{receipt}</code>
              </p>
              <DotButton label="View projects" to="/about#about-products" endIcon={<ArrowUpRight />} />
              <DotButton
                variant="quiet"
                onClick={() => {
                  setReceipt(null);
                  submission.current = null;
                }}
                label="Send another message"
              />
            </div>
          ) : availability === "open" || availability === "loading" ? (
            // The form is laid out while availability is checked, so it does not
            // push the direct-contact panel down when the answer arrives.
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!sending && availability === "open") void send();
              }}
            >
              <fieldset disabled={sending || availability === "loading"} className="contact-form-body">
                <IntentionPicker
                  label="Purpose"
                  options={purposes}
                  value={draft.purpose}
                  onChange={(value) => update("purpose", value)}
                />
                <div className="contact-fields">
                  <FormField label="Name">
                    {(props) => (
                      <input
                        {...props}
                        name="name"
                        autoComplete="name"
                        required
                        maxLength={120}
                        value={draft.name}
                        onChange={(event) => update("name", event.target.value)}
                      />
                    )}
                  </FormField>
                  <FormField label="Email address" hint="Replies are sent to this address.">
                    {(props) => (
                      <input
                        {...props}
                        name="email"
                        type="email"
                        autoComplete="email"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoCorrect="off"
                        required
                        maxLength={254}
                        value={draft.email}
                        onChange={(event) => update("email", event.target.value)}
                      />
                    )}
                  </FormField>
                </div>
                <FormField label="Organization" optional>
                  {(props) => (
                    <input
                      {...props}
                      name="organization"
                      autoComplete="organization"
                      maxLength={160}
                      value={draft.organization}
                      onChange={(event) => update("organization", event.target.value)}
                    />
                  )}
                </FormField>
                <FormField
                  label="Message"
                  hint={
                    draft.purpose === "project"
                      ? "Goals, intended users, and current stage."
                      : "Include any relevant context."
                  }
                >
                  {(props) => (
                    <textarea
                      {...props}
                      name="message"
                      required
                      minLength={10}
                      maxLength={6000}
                      rows={6}
                      value={draft.message}
                      onChange={(event) => update("message", event.target.value)}
                    />
                  )}
                </FormField>
                {draft.purpose === "project" && (
                  <div className="contact-fields">
                    <FormField label="Timeline" optional>
                      {(props) => (
                        <input
                          {...props}
                          name="timeline"
                          placeholder="Target date, if known"
                          maxLength={120}
                          value={draft.timeline}
                          onChange={(event) => update("timeline", event.target.value)}
                        />
                      )}
                    </FormField>
                    <FormField label="Budget range" optional>
                      {(props) => (
                        <input
                          {...props}
                          name="budget"
                          placeholder="Range, if known"
                          maxLength={120}
                          value={draft.budget}
                          onChange={(event) => update("budget", event.target.value)}
                        />
                      )}
                    </FormField>
                  </div>
                )}
                <div className="contact-honeypot" aria-hidden="true">
                  <label>
                    Website
                    <input
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={draft.website}
                      onChange={(event) => update("website", event.target.value)}
                    />
                  </label>
                </div>
                <label className="contact-consent">
                  <input
                    type="checkbox"
                    name="consent"
                    checked={draft.consent}
                    required
                    onChange={(event) => update("consent", event.target.checked)}
                  />
                  <span>I agree to have my details used to respond to this message.</span>
                </label>
                <p className="contact-privacy">
                  {contact.privacy} <Link to="/privacy">Read the privacy page.</Link>
                </p>
                {availability === "loading" && (
                  <p role="status" className="contact-privacy">
                    Checking contact availability…
                  </p>
                )}
                {error && (
                  <p role="alert" className="contact-error">
                    {error}
                  </p>
                )}
                <DotButton
                  type="submit"
                  state={sending ? "working" : "idle"}
                  label="Send message"
                  workingLabel="Sending your message…"
                />
              </fieldset>
            </form>
          ) : (
            <div className="contact-availability">
              <h2 className="dot-section-heading">
                {availability === "error"
                  ? "The contact form could not be reached."
                  : "The contact form is unavailable."}
              </h2>
              <p>
                {availability === "error"
                  ? "No message was sent. Use the email address shown."
                  : "Use the email address shown."}
              </p>
              <DotButton variant="quiet" onClick={() => setAttempt((value) => value + 1)} label="Try the form again" />
            </div>
          )}
        </section>

        <aside
          className="contact-plate contact-aside"
          aria-label="Direct contact and next steps"
        >
          <div className="contact-aside-direct">
            <div className="contact-letter-art" aria-hidden="true">
              <span />
              <span />
              <Mail />
            </div>
            <p className="dot-label">Direct contact</p>
            <h2 className="dot-section-heading">Email</h2>
            <a className="contact-email" href={`mailto:${author.email}`}>
              <span>{author.email}</span>
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>

          <div className="contact-next">
            <h3 className="dot-section-heading">Next steps</h3>
            <p>{contact.next}</p>
          </div>

          <div className="contact-next">
            <h3 className="dot-section-heading">Reader &amp; account help</h3>
            <ul className="contact-help-links">
              <li>
                <Link to="/amm/membership">Free membership, export &amp; closure</Link>
              </li>
              <li>
                <Link to="/readers">Email lists &amp; subscription help</Link>
              </li>
              <li>
                <Link to="/contact?purpose=privacy">Privacy, data access &amp; deletion</Link>
              </li>
              <li>
                <Link to="/terms">Terms &amp; voluntary support refunds</Link>
              </li>
            </ul>
          </div>

          <TextLink className="contact-quiet-action" to="/about#about-resume">
            Background &amp; résumé
          </TextLink>
        </aside>
      </div>
    </PageShell>
  );
}
