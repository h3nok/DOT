import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Code2,
  Handshake,
  Mic,
  PenLine,
  ShieldCheck,
} from "lucide-react";

import { author, authorContact } from "../../content/author";
import READERS_RELEASED from "../../content/readers.json";
import { ESSAYS_PUBLISHED, FEED_URL } from "../../content/essays/essays";
import { ReaderListForm } from "../../dot/ReaderListForm";
import { DotButton } from "../../shared/DotButton";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { PageIntro, TextLink } from "../../shared/design-system/Editorial";
import type { IntentTone } from "../../attention-os/focus-nav/IntentCard";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { useDotCopy } from "../../content/editable/useDotCopy";
import "./readers.css";

const LINK =
  "text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-[color:var(--organism-accent-strong)]";
const TOPIC_ICONS = [Code2, PenLine, BookOpen];

const WORK_PATHS = [
  {
    id: "project",
    title: "Projects & AI systems",
    description: "AI architecture, applications, and digital product engineering.",
    to: "/contact?purpose=project",
    tone: "forest" as IntentTone,
    Icon: BriefcaseBusiness,
  },
  {
    id: "collaboration",
    title: "Research & collaboration",
    description: "Joint technical development, inquiry, or writing dialogue.",
    to: "/contact?purpose=collaboration",
    tone: "blue" as IntentTone,
    Icon: Handshake,
  },
  {
    id: "speaking",
    title: "Speaking & media",
    description: "Talks, podcasts, interviews, and conversations.",
    to: "/contact?purpose=speaking",
    tone: "copper" as IntentTone,
    Icon: Mic,
  },
] as const;

/**
 * The reader list's own address (ADR-0025), so a talk, a podcast, or an essay
 * can send someone to one place to hear again—and also offer clear doors for
 * free verified membership and working directly with Henok.
 */
export default function ReadersPage() {
  const READERS = useDotCopy("readers", READERS_RELEASED);
  useEffect(() => {
    document.title = `${READERS.title} — ${author.name}`;
  }, [READERS.title]);

  return (
    <PageShell
      wide
      className="readers-page"
      header={<PageHeader controls={<AppearanceControl placement="inline" />} />}
      footer={<SiteColophon variant="personal" />}
    >
      <div className="readers-layout">
        <div className="readers-editorial">
          <PageIntro eyebrow={READERS.title} title={READERS.heading} titleClassName="readers-title">
            <p className="readers-description">{READERS.description}</p>
          </PageIntro>

          <ul className="readers-topics" aria-label="What the writing covers">
            {READERS.topics.map((topic, index) => {
              const Icon = TOPIC_ICONS[index] ?? BookOpen;
              return (
                <li
                  key={topic.id}
                  data-tone={topic.tone as IntentTone}
                  className="readers-plate readers-topic"
                >
                  <span className="readers-topic-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <div className="readers-topic-copy">
                    <h2>{topic.label}</h2>
                    <p>{topic.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="readers-signup">
          <div className="readers-plate readers-signup-card" data-house="dot">
            <ReaderListForm
              source="front"
              stacked
              fallback={<ListNotOpen />}
              unavailableFallback={<ListUnavailable />}
              loadingFallback={
                <div className="readers-state">
                  <p role="status">Checking availability…</p>
                </div>
              }
            />

            <div className="readers-commitments">
              <p className="readers-commitment-heading">
                <ShieldCheck aria-hidden="true" />
                <span>Privacy &amp; control</span>
              </p>
              <ul>
                {READERS.commitments.map((commitment) => (
                  <li key={commitment}>{commitment}</li>
                ))}
              </ul>
              <div className="readers-commitment-links">
                <TextLink to="/privacy" icon={null}>
                  Privacy policy
                </TextLink>
                {ESSAYS_PUBLISHED && (
                  <TextLink href={FEED_URL} icon={null}>
                    Follow via RSS
                  </TextLink>
                )}
              </div>
              <p className="readers-existing-note">
                Already subscribed? Every edition ends with an instant leave link, or{" "}
                <Link to="/contact?purpose=privacy" className={LINK}>
                  write for help with your address
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </div>

      <section className="readers-doors" aria-label="Publications and free membership">
        <article className="readers-plate readers-door" data-house="amm">
          <p className="dot-label readers-door-kicker">
            <span className="readers-world-node" aria-hidden="true" />
            <span>AMM · Separate publication list</span>
          </p>
          <h2 className="dot-section-heading">The American Millennial Manifesto</h2>
          <p className="readers-door-copy">
            AMM has its own edition schedule and email list. Subscribe directly to AMM, or browse every published chapter, essay, and letter.
          </p>
          <div className="readers-door-actions">
            <DotButton
              house="amm"
              variant="secondary"
              to="/amm/editions#amm-subscribe"
              label="Subscribe to AMM"
            />
            <TextLink to="/blog">Browse all writing</TextLink>
          </div>
        </article>

        <article className="readers-plate readers-door" data-house="dot">
          <p className="dot-label readers-door-kicker">
            <span className="readers-world-node" aria-hidden="true" />
            <span>Account · Free &amp; open</span>
          </p>
          <h2 className="dot-section-heading">{READERS.membershipTitle}</h2>
          <p className="readers-door-copy">{READERS.membershipDescription}</p>
          <div className="readers-door-actions">
            <DotButton
              variant="secondary"
              to="/amm/membership"
              label="Open free membership"
            />
          </div>
        </article>
      </section>

      <section
        id="work-together"
        className="readers-plate readers-collaborate"
        data-house="dot"
        aria-labelledby="readers-work-heading"
      >
        <div className="readers-collaborate-head">
          <div className="readers-collaborate-intro">
            <p className="dot-label readers-door-kicker">
              <span className="readers-world-node" aria-hidden="true" />
              <span>{READERS.workEyebrow}</span>
            </p>
            <h2 id="readers-work-heading" className="dot-section-heading readers-collaborate-title">
              {READERS.workTitle}
            </h2>
            <p className="readers-collaborate-copy">{READERS.workDescription}</p>
          </div>
          <div className="readers-collaborate-actions">
            <DotButton to="/contact?purpose=project" label="Start a conversation" />
            <TextLink to="/about#about-products">Selected work &amp; résumé</TextLink>
          </div>
        </div>

        <ul className="readers-collaborate-paths" aria-label="Ways to work together">
          {WORK_PATHS.map(({ id, title, description, to, tone, Icon }) => (
            <li key={id}>
              <Link to={to} data-tone={tone} className="readers-work-path">
                <span className="readers-topic-icon" aria-hidden="true">
                  <Icon />
                </span>
                <div className="readers-work-path-copy">
                  <span className="readers-work-path-title">
                    <strong>{title}</strong>
                    <ArrowRight aria-hidden="true" />
                  </span>
                  <span>{description}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}

function ListNotOpen() {
  return (
    <section className="readers-state">
      <h2 className="readers-state-heading">The reader list is not available yet.</h2>
      <p className="readers-state-copy">
        {ESSAYS_PUBLISHED ? (
          <>
            Until it is, the{" "}
            <a href={FEED_URL} className={LINK}>
              RSS feed
            </a>{" "}
            carries every new essay, with nothing to sign up for.
          </>
        ) : (
          <>
            Until it is, everything published so far is free to read with no
            account, beginning with{" "}
            <Link to="/book/digital-organism-theory" className={LINK}>
              Book One
            </Link>
            .
          </>
        )}
      </p>
    </section>
  );
}

function ListUnavailable() {
  const contact = authorContact();
  return (
    <section className="readers-state" role="alert">
      <h2 className="readers-state-heading">
        The reader list could not be reached.
      </h2>
      <p className="readers-state-copy">
        Its availability could not be checked. Try again later, or contact the
        author via{" "}
        <a href={contact.href} className={LINK} rel="noreferrer">
          {contact.label}
        </a>
        .{" "}
        <Link to="/book/digital-organism-theory" className={LINK}>
          Book One
        </Link>{" "}
        is still free to read, with no account.
      </p>
    </section>
  );
}
