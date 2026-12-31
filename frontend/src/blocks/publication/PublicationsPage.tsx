import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, BookOpen, Flame } from "lucide-react";
import { FocusNav } from "../../attention-os/focus-nav/FocusNav";
import { author } from "../../content/author";
import newsletter from "../../content/newsletter.json";
import { SITE_DISCLOSURE } from "../../content/siteDisclosure";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import BookOneCover from "./BookOneCover";

export default function PublicationsPage() {
  return (
    <PageShell measure="reading" header={<PageHeader />} footer={<SiteColophon />}>
      <Helmet><title>{`Books — ${author.name}`}</title><meta name="description" content="Books by Henok Ghebrechristos, with links to the free working editions and letters." /></Helmet>
      <div>
        <p className="dot-label">{author.name}</p>
        <h1 className="dot-page-heading mt-3">Books</h1>
        <p className="mt-4 max-w-2xl text-[1.09375rem] leading-[1.7] text-muted-foreground">
          Two connected works: <em>Digital Organism Theory</em> develops the foundational model of experience, conditioning, and agency; <em>The American Millennial Manifesto</em> applies that model to American institutional and cultural life. Both remain free to read without an account.
        </p>
        <section aria-labelledby="books-title" className="mt-10 space-y-6">
          <h2 id="books-title" className="sr-only">Book editions</h2>
          <article className="grid gap-7 rounded-2xl bg-[color:color-mix(in_oklab,var(--muted)_52%,var(--background))] p-6 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-start sm:p-8">
            <Link to="/book/digital-organism-theory" aria-label="Open Book One: Consciousness, A Digital Organism" className="block w-36 sm:w-full">
              <BookOneCover />
            </Link>
            <div>
              <p className="dot-label">Book One · Digital Organism Theory · Under construction</p>
              <h3 className="mt-2 font-serif text-[1.75rem] leading-tight font-medium">
                <Link to="/book/digital-organism-theory" className="transition-colors hover:text-[color:var(--organism-accent-strong)]">
                  Consciousness: A Digital Organism
                </Link>
              </h3>
              <p className="mt-3 text-[1.03125rem] leading-[1.68] text-muted-foreground">
                Foundations, Agency, and Research (Edition v5 · Working edition under active construction, with AI editing and, at times, generation, all directed by the author). The web edition and PDF are free to read and keep.{" "}
                <Link to={SITE_DISCLOSURE.href} className="underline underline-offset-4 hover:text-foreground">
                  {SITE_DISCLOSURE.linkLabel}
                </Link>
              </p>
              <FocusNav
                label="Read Book One"
                className="mt-5 max-w-sm"
                primary={{
                  to: "/book/digital-organism-theory",
                  label: "Read the web edition",
                  icon: <BookOpen />,
                }}
                secondary={[{
                  to: "/book/digital-organism-theory/copy",
                  label: "Download the free PDF",
                }]}
              />
            </div>
          </article>
          <article className="rounded-2xl bg-[color:color-mix(in_oklab,var(--muted)_52%,var(--background))] p-6 sm:p-8">
            <p className="dot-label text-[color:var(--public-rust)]">Applied DOT · Four-chapter working book</p>
            <h3 className="mt-2 font-serif text-[1.75rem] leading-tight font-medium">
              <Link to="/amm" className="transition-colors hover:text-[color:var(--public-rust)]">
                {newsletter.title}
              </Link>
            </h3>
            <p className="mt-3 text-[1.03125rem] leading-[1.68] text-muted-foreground">
              A scientific model of the American cultural arrangement—examining how power, domination, dehumanization, and moral inversion enter character and institutions, and how authorship begins. Developed with AI editing and, at times, generation, all directed by the author.{" "}
              <Link to={SITE_DISCLOSURE.href} className="underline underline-offset-4 hover:text-foreground">
                {SITE_DISCLOSURE.linkLabel}
              </Link>
            </p>
            <FocusNav
              label="Read the Manifesto"
              className="mt-5 max-w-sm"
              primary={{
                to: "/amm",
                label: "Explore the AMM publication",
                icon: <Flame />,
              }}
              secondary={[{
                to: "/amm/editions",
                label: "Browse chapters and letters",
                endIcon: <ArrowRight />,
              }]}
            />
          </article>
        </section>
        <div className="mt-8 flex flex-wrap gap-6 text-[0.96875rem]">
          <Link to="/blog" className="inline-flex min-h-11 items-center font-medium text-muted-foreground transition-colors hover:text-foreground">All writing</Link>
          <Link to="/readers" className="inline-flex min-h-11 items-center font-medium text-muted-foreground transition-colors hover:text-foreground">Reader list</Link>
          <Link to="/membership" className="inline-flex min-h-11 items-center font-medium text-muted-foreground transition-colors hover:text-foreground">Free membership</Link>
        </div>
      </div>
    </PageShell>
  );
}
