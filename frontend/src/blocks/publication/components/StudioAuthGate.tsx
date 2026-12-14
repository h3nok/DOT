import { Loader2, LogIn } from "lucide-react";
import { useState, type ReactNode } from "react";

import { SignIn } from "../../../dot/SignIn";
import { useAuth } from "../../../dot/useAuth";
import { DotButton } from "../../../shared/DotButton";
import { PageShell } from "../../../shared/PageShell";
import { StudioHeader } from "../studio/StudioShell";

export function StudioAuthGate({
  children,
  ownerOnly = true,
  title = "Publication Studio",
}: {
  children: ReactNode;
  ownerOnly?: boolean;
  title?: string;
}) {
  const { user, loading } = useAuth();
  const [signInOpen, setSignInOpen] = useState(false);

  if (loading) {
    return (
      <PageShell measure="reading" header={<StudioHeader showNav={false} />} className="studio-scope flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground" role="status">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          <span className="text-sm">Checking your session…</span>
        </div>
      </PageShell>
    );
  }

  if (user && (!ownerOnly || ["owner", "admin"].includes(user.role))) return children;

  if (user) {
    return (
      <PageShell measure="reading" header={<StudioHeader showNav={false} />} className="studio-scope">
        <section className="border-block border-[var(--public-rule)] py-10">
          <p className="dot-label text-[var(--public-rust)]">Private workspace</p>
          <h1 className="dot-page-heading mt-3">Owner workspace</h1>
          <p className="dot-lede mt-4">This workspace belongs to the site owner.</p>
          <div className="mt-7">
            <DotButton to="/" label="Return home" />
          </div>
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell measure="reading" header={<StudioHeader showNav={false} />} className="studio-scope flex items-center justify-center">
      <section className="w-full max-w-md border-block border-[var(--public-rule)] py-10 text-center">
        <p className="dot-label text-[var(--public-rust)]">
          Private workspace
        </p>
        <h1 className="dot-page-heading mt-3">{title}</h1>
        <p className="dot-caption mx-auto mt-4 max-w-sm">
          Sign in to open the private workspace. Public reading remains
          available without an account.
        </p>
        <button
          type="button"
          onClick={() => setSignInOpen(true)}
          className="dot-reading-action mt-7 inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-7 text-sm font-semibold"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </button>
      </section>

      {signInOpen && (
        <SignIn onClose={() => setSignInOpen(false)} />
      )}
    </PageShell>
  );
}
