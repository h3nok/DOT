import { ArrowRight, BookOpen } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";

import { author } from "../../content/author";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { DotButton } from "../../shared/DotButton";

/** A finite dead end with two honest ways back into the public work. */
export default function NotFoundPage() {
  useEffect(() => {
    document.title = `Page not found — ${author.name}`;
  }, []);

  return (
    <PageShell header={<PageHeader />} footer={<SiteColophon />} className="flex min-h-[70svh] items-center">
      <section className="w-full max-w-2xl" aria-labelledby="not-found-title">
        <p className="dot-label text-[color:var(--organism-accent-strong)]">
          404
        </p>
        <h1 id="not-found-title" className="dot-page-heading mt-4 text-balance">
          Page not found
        </h1>
        <p className="dot-lede mt-5 max-w-xl">
          The address may have changed or may be incorrect.
        </p>

        <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <DotButton to="/book/digital-organism-theory" label="Open Book One" icon={<BookOpen />} endIcon={<ArrowRight />} />
          <Link
            to="/"
            className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
          >
            Return to DOT
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
