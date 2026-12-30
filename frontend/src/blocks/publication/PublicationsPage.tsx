import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { BookOpen } from "lucide-react";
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
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Two connected works: <em>Digital Organism Theory</em> develops the foundational model of experience, conditioning, and agency; <em>The American Millennial Manifesto</em> applies that model to American institutional and cultural life. Both remain free to read without an account.
        </p>
        <section aria-labelledby="books-title" className="mt-10 border-t border-border pt-6">
          <h2 id="books-title" className="sr-only">Book editions</h2>
          <div className="grid gap-8 border-b border-border/60 py-8 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-start">
            <Link to="/book/digital-organism-theory" aria-label="Open Book One: Consciousness, A Digital Organism" className="block w-36 sm:w-full">
              <BookOneCover />
            </Link>
            <div>
              <p className="dot-label">Book One · Digital Organism Theory · Under construction</p>
              <h3 className="mt-2 font-serif text-2xl font-medium">
                <Link to="/book/digital-organism-theory" className="transition-colors hover:text-[color:var(--public-rust)]">
                  Consciousness: A Digital Organism
                </Link>
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Foundations, Agency, and Research (Edition v5 · Working edition under active construction, with AI editing and, at times, generation, all directed by the author). The web edition and PDF are free to read and keep.{" "}
                <Link to={SITE_DISCLOSURE.href} className="underline underline-offset-4 hover:text-foreground">
                  {SITE_DISCLOSURE.linkLabel}
                </Link>
              </p>
              <FocusNav
                label="Read Book One"
                className="mt-5 max-w-xs"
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
          </div>
          <div className="border-b border-border/60 py-8">
            <p className="dot-label">Applied DOT · Under construction</p>
            <h3 className="mt-2 font-serif text-2xl font-medium">{newsletter.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              A working book applying Digital Organism Theory to concentrated power, culture, and everyday conduct in America—developed with AI editing and, at times, generation, all directed by the author.{" "}
              <Link to={SITE_DISCLOSURE.href} className="underline underline-offset-4 hover:text-foreground">
                {SITE_DISCLOSURE.linkLabel}
              </Link>
            </p>
            <Link to="/amm" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-foreground transition-colors hover:text-[color:var(--public-rust)]">
              Explore the AMM publication →
            </Link>
          </div>
        </section>
        <div className="mt-8 flex flex-wrap gap-6 text-sm">
          <Link to="/blog" className="inline-flex min-h-11 items-center font-medium text-muted-foreground transition-colors hover:text-foreground">All writing</Link>
          <Link to="/readers" className="inline-flex min-h-11 items-center font-medium text-muted-foreground transition-colors hover:text-foreground">Reader list</Link>
        </div>
      </div>
    </PageShell>
  );
}
