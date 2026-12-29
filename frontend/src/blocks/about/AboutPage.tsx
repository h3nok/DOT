import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Blocks, Download, Layers, Workflow } from "lucide-react";
import { Link } from "react-router-dom";

import ABOUT_RELEASED from "../../content/pages/about.md?raw";
import { author, authorContact, authorProfiles } from "../../content/author";
import {
  builder as BUILDER_RELEASED,
  builderProjects,
  career,
  otherBuilderProjects,
  projectDestination,
  projectInquiryHref,
  resumeHref,
} from "../../content/builder";
import { formatReference } from "../../content/publications/citation";
import {
  DOT_BOOK_ONE_ROUTE,
  fetchDotBookOneManifest,
  type DotBookOneManifest,
} from "../../content/publications/dotBookOne";
import { DotButton } from "../../shared/DotButton";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { ProseMarkdown } from "../../shared/ProseMarkdown";
import { SiteColophon } from "../../shared/SiteColophon";
import {
  EditorialDisclosure,
  EditorialSection,
  PageIntro,
  PageSectionNav,
  Surface,
  TextLink,
} from "../../shared/design-system/Editorial";
import BookOneCover from "../publication/BookOneCover";
import { ProductArtwork } from "./AboutArtwork";
import { ProjectShowcase } from "./ProjectShowcase";
import { MovementShowcase } from "./MovementShowcase";
import "./about.css";
import { useDotCopy, useDotDocument } from "../../content/editable/useDotCopy";

const SERVICE_ICONS = [<Blocks key="build" />, <Workflow key="ai" />, <Layers key="foundation" />] as const;

const ABOUT_SECTIONS = [
  { href: "#about-products", label: "Selected work" },
  { href: "#about-services", label: "Project work" },
  { href: "#about-resume", label: "Career & résumé" },
  { href: "#about-writing", label: "Writing & research" },
  { href: "#about-contact", label: "Contact" },
] as const;

/** The supplied career establishes the work; one direct inquiry remains primary. */
export default function AboutPage() {
  const builder = useDotCopy("builder", BUILDER_RELEASED);
  const aboutText = useDotDocument("about", ABOUT_RELEASED);
  const contact = authorContact();
  const [manifest, setManifest] = useState<DotBookOneManifest | null>(null);

  useEffect(() => {
    document.title = `${author.name} — ${builder.title}`;
  }, [builder.title]);

  useEffect(() => {
    const controller = new AbortController();
    fetchDotBookOneManifest(controller.signal)
      .then(setManifest)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return (
    <PageShell
      wide
      header={<PageHeader />}
      footer={<SiteColophon variant="personal" />}
      className="about-page"
    >
      <PageIntro
        eyebrow={builder.title}
        title={<>{author.name}{author.suffix && <span className="about-suffix">, {author.suffix}</span>}</>}
        titleClassName="about-name"
        media={
          author.photo ? (
            <img src={author.photo} alt={`Portrait of ${author.name}`} className="about-portrait" />
          ) : undefined
        }
        aside={
          <div className="about-hero-invitation">
            <p className="about-headline">{builder.headline}</p>
            <p className="about-summary">{builder.summary}</p>
            <div className="about-actions">
              <DotButton
                to={projectInquiryHref()}
                label="Discuss a project"
                endIcon={<ArrowUpRight />}
                className="about-primary"
              />
              <TextLink href="#about-resume" icon={<ArrowRight />}>View résumé</TextLink>
            </div>
          </div>
        }
      >
        <p className="about-role">{author.role}</p>
      </PageIntro>

      <PageSectionNav items={ABOUT_SECTIONS} />

      <EditorialSection id="about-products" eyebrow="Ventures & products" title="Selected work">
        <ul className="about-projects">
          {builderProjects.map((project) => {
            const destination = projectDestination(project);
            const ProjectHeading = project.movement ? "h4" : "h3";
            const card = (
              <Surface
                as={project.movement ? "article" : "li"}
                variant="open"
                key={project.slug}
                id={`project-${project.slug}`}
                className="about-project"
              >
                <div className="about-project-visual">
                  {project.showcase ? <ProjectShowcase showcase={project.showcase} /> : <ProductArtwork kind={project.slug} />}
                </div>
                <div className="about-project-copy">
                  <div className="about-project-identity">
                    <div className="about-project-name">
                      <p className="dot-label">{project.status}</p>
                      <ProjectHeading>{project.name}</ProjectHeading>
                    </div>
                    <div className="about-project-byline">
                      <p className="about-project-role">{project.role}</p>
                      <p className="about-period">{project.period}</p>
                    </div>
                  </div>
                  <div className="about-project-detail">
                    <p className="about-project-tagline">{project.tagline}</p>
                    <div className="about-project-links">
                      {destination && (
                        <TextLink href={destination.href} aria-label={`${destination.label}: ${project.name}`}>
                          {destination.label}
                        </TextLink>
                      )}
                      <EditorialDisclosure summary="Project details" className="about-project-notes">
                        <p>{project.description}</p>
                        <ul className="about-project-stack" aria-label={`Technologies for ${project.name}`}>
                          {project.stack.map(technology => <li key={technology}>{technology}</li>)}
                        </ul>
                      </EditorialDisclosure>
                    </div>
                  </div>
                </div>
              </Surface>
            );
            return project.movement ? (
              <Surface as="li" variant="open" key={project.slug} className="about-project-family">
                <MovementShowcase movement={project.movement} />
                {card}
              </Surface>
            ) : card;
          })}
        </ul>
        {otherBuilderProjects.map((project) => {
          const destination = projectDestination(project);
          return destination && (
            <p key={project.slug} className="about-other-work">
              Also in open source:{" "}
              <TextLink href={destination.href}>{project.name}</TextLink>
              <span>Isolation for AI agent tools.</span>
            </p>
          );
        })}
      </EditorialSection>

      <EditorialSection id="about-services" eyebrow="Independent contracts" title="Project work">
        <ol className="about-services">
          {builder.services.map((service, index) => (
            <Surface as="li" key={service.title} className="about-service">
              <div className="about-service-head">
                <span className="about-service-index" aria-hidden="true">0{index + 1}</span>
                <span className="about-service-symbol" aria-hidden="true">
                  {SERVICE_ICONS[index % SERVICE_ICONS.length]}
                </span>
              </div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              {service.deliverable && (
                <p className="about-service-deliverable dot-label">{service.deliverable}</p>
              )}
            </Surface>
          ))}
        </ol>
      </EditorialSection>

      <EditorialSection id="about-resume" eyebrow={career.background} title="Career & résumé">
        <p className="about-career-profile">{career.profile}</p>
        <div className="about-career-grid">
          <ol className="about-experience">
            {career.experience.map((job) => (
              <li key={job.id}>
                <p className="about-period"><span>{job.period}</span>{job.location && <span className="about-job-location"> · {job.location}</span>}</p>
                <h3>{job.company}</h3>
                <p className="about-job-role">{job.role}</p>
                {job.summary && <p className="about-job-summary">{job.summary}</p>}
                {job.highlights.length > 0 && (
                  <EditorialDisclosure summary="Key contributions" className="about-job-highlights">
                    <ul>
                      {job.highlights.map((point) => <li key={point}>{point}</li>)}
                    </ul>
                  </EditorialDisclosure>
                )}
              </li>
            ))}
          </ol>
          <Surface className="about-credentials">
            <section aria-labelledby="about-education">
              <h3 id="about-education" className="dot-label">Education</h3>
              <ul className="about-education">
                {author.credentials.map((credential) => (
                  <li key={`${credential.degree}-${credential.institution}`}>
                    <p className="about-degree">{credential.degree}</p>
                    <p>{credential.institution}, {credential.year}</p>
                    {credential.dissertation && (
                      <EditorialDisclosure summary="Doctoral research">
                        <p>
                          {credential.dissertation.url ? (
                            <a href={credential.dissertation.url} className="about-text-link">{credential.dissertation.title}</a>
                          ) : credential.dissertation.title}
                        </p>
                      </EditorialDisclosure>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <EditorialDisclosure summary="Technical toolkit" className="about-toolkit">
              <dl>
                {career.skills.map((skill) => (
                  <div key={skill.domain}><dt>{skill.domain}</dt><dd>{skill.technologies}</dd></div>
                ))}
              </dl>
            </EditorialDisclosure>
            <div className="about-resume-actions">
              <TextLink href={resumeHref()} download={author.resumeUrl?.startsWith("/") || undefined} icon={<Download />}>
                {author.resumeUrl ? "Download résumé" : "Request full résumé"}
              </TextLink>
              {author.resumeOnlineUrl && <TextLink href={author.resumeOnlineUrl}>Read online</TextLink>}
            </div>
            <p className="about-resume-note">Full experience, research, and technical background.</p>
          </Surface>
        </div>
      </EditorialSection>

      <EditorialSection
        id="about-writing"
        eyebrow="Alongside the engineering"
        title="Writing & research"
        className="about-writing-section"
      >
        <div className="about-writing">
          <div className="about-writing-jacket">
            <Link to={DOT_BOOK_ONE_ROUTE} aria-label="Open Book One: Consciousness, A Digital Organism">
              <BookOneCover manifest={manifest ?? undefined} />
            </Link>
          </div>
          <div className="about-writing-copy">
            <p className="about-writing-intro">{author.summary}</p>
            <div className="about-writing-links">
              <TextLink to={DOT_BOOK_ONE_ROUTE}>Read Book One</TextLink>
              <TextLink to="/amm">The American Millennial Manifesto</TextLink>
              <TextLink to="/academy/films">Films &amp; visual inquiry</TextLink>
              <TextLink to="/blog">Essays and letters</TextLink>
            </div>
            <EditorialDisclosure summary="Where the work comes from" className="about-origin">
              <ProseMarkdown content={aboutText} />
              <p className="mt-4 text-sm text-muted-foreground">
                From the <Link to={`${DOT_BOOK_ONE_ROUTE}/preface`} className="about-text-link">preface to Book One</Link>.
              </p>
              <p className="mt-3 text-sm">
                <Link to="/academy#academy-concepts" className="about-text-link">The concepts</Link>{" · "}
                <Link to="/applied" className="about-text-link">Open seams</Link>
              </p>
            </EditorialDisclosure>
            {manifest && (
              <EditorialDisclosure summary="Citing Book One" className="about-citation">
                <p className="about-reference">{formatReference(manifest, null)}</p>
                <p className="mt-3 text-xs text-muted-foreground">Each chapter offers its own citation, with BibTeX, at its end.</p>
              </EditorialDisclosure>
            )}
          </div>
        </div>
      </EditorialSection>

      <EditorialSection
        id="about-contact"
        eyebrow="Projects and inquiries"
        title="Contact"
        layout="split"
        className="about-contact-section"
      >
        <div className="about-contact-body">
          <p className="about-contact-intro">{builder.contactIntro}</p>
          <a href={contact.href} className="about-contact-address">
            {contact.label}
            <ArrowUpRight aria-hidden="true" />
          </a>
          <div className="about-contact-links">
            <TextLink to="/contact">Contact form</TextLink>
            {authorProfiles().map((profile) => (
              <TextLink key={profile.href} href={profile.href} rel="noreferrer me">{profile.label}</TextLink>
            ))}
          </div>
          <p className="about-contact-note">Also for writing, research, interviews, and data requests.</p>
        </div>
      </EditorialSection>
    </PageShell>
  );
}
