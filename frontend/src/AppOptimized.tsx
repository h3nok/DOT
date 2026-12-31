import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import {
  OrganismMembrane,
  OrganismThemeBridge,
  OrganismReadingProbe,
  OrganismHud,
  AppearanceControl,
} from "./organism";
import { SiteContentProvider } from "./content/editable";
import { RouteLoadingBoundary } from "./shared/RouteLoadingBoundary";
import { SiteConstructionNotice } from "./shared/SiteConstructionNotice";
import { ViewportObserver } from "./shared/ViewportObserver";
import AmmMovedGuide, { AmmMovedDiagnosis } from "./blocks/amm/AmmMovedGuide";
import { DIAGNOSIS_ADDRESS, powerAddress } from "./blocks/amm/ammPowerMoves";
import { CONCEPTS_ROUTE } from "./content/doctrine/conceptRoutes";

function canonicalPathname(pathname: string, search: string): string {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/essays") return "/blog";
  if (clean === "/videos" || clean === "/films") return "/academy/films";
  if (clean === "/amm/capital" || clean === "/amm/money" || clean.startsWith("/amm/money/") || clean === "/amm/power") {
    return powerAddress(clean, "").split("#")[0];
  }
  if (clean === "/amm/reflect") return DIAGNOSIS_ADDRESS.split("#")[0];
  const version = new URLSearchParams(search).get("version");
  if (/^\/writing\/[^/]+$/.test(clean) && version && /^[1-9]\d*$/.test(version)) {
    return `${clean}/releases/${version}`;
  }
  return pathname;
}

function RouteCanonical() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    // React 19 hoists Helmet's links but does not merge them with static HTML.
    // Update the build's canonical in place so there is one owner and one URL.
    const path = canonicalPathname(pathname, search);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = document.createElement("link"); link.rel = "canonical"; document.head.append(link); }
    link.href = `${import.meta.env.VITE_SITE_URL || "https://dotheory.org"}${path === "/" ? "" : path}`;
  }, [pathname, search]);
  return null;
}

/** Keep shared film links intact while moving the screening room into the Academy. */
function AcademyFilmsRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/academy/films", search, hash }} replace />;
}

const PageCopyStudio = React.lazy(() => import("./blocks/publication/PageCopyStudio"));
const DotPageStudio = React.lazy(() => import("./blocks/publication/pages/DotPageStudio"));

// Lazy load surfaces for code splitting.
const HomePage = React.lazy(() => import("./blocks/core/home/HomePage"));
const ConceptPage = React.lazy(() => import("./blocks/knowledge/ConceptPage"));
const PublicationStudioPage = React.lazy(
  () => import("./blocks/publication/PublicationStudioPage"),
);
const PublicationStudioIndexPage = React.lazy(
  () => import("./blocks/publication/PublicationStudioIndexPage"),
);
const StudioAuthGate = React.lazy(() =>
  import("./blocks/publication/components/StudioAuthGate").then((module) => ({
    default: module.StudioAuthGate,
  })),
);
const PublicationReaderPage = React.lazy(
  () => import("./blocks/publication/PublicationReaderPage"),
);
const BookOnePage = React.lazy(
  () => import("./blocks/publication/BookOnePage"),
);
const BookAccessPage = React.lazy(
  () => import("./blocks/publication/BookAccessPage"),
);
const AppliedPage = React.lazy(() => import("./blocks/applied/AppliedPage"));
const SupportPage = React.lazy(
  () => import("./blocks/core/support/SupportPage"),
);
const JoinPage = React.lazy(() => import("./blocks/core/support/JoinPage"));
// The author layer (ADR-0033): who writes, what else they have written, how
// to hear again, and what the site keeps.
const AboutPage = React.lazy(() => import("./blocks/about/AboutPage"));
const ContactPage = React.lazy(() => import("./blocks/contact/ContactPage"));
const FilmPage = React.lazy(() => import("./blocks/films/FilmPage"));
const CinemaScreeningPage = React.lazy(() => import("./blocks/films/CinemaScreeningPage"));
const ContactInboxPage = React.lazy(() => import("./blocks/contact/ContactInboxPage"));
const PeoplePage = React.lazy(() => import("./blocks/people/PeoplePage"));
const InvitePage = React.lazy(() => import("./blocks/people/InvitePage"));
const EssaysPage = React.lazy(() => import("./blocks/essays/EssaysPage"));
const BlogPage = React.lazy(() => import("./blocks/blog/BlogPage"));
const FilmsPage = React.lazy(() => import("./blocks/films/FilmsPage"));
const AcademyPage = React.lazy(() => import("./blocks/academy/AcademyPage"));
const AmmPublicationPage = React.lazy(() => import("./blocks/amm/AmmPublicationPage"));
const AmmMembershipPage = React.lazy(() => import("./blocks/amm/AmmMembershipPage"));
const AmmPage = React.lazy(() => import("./blocks/amm/AmmPage"));
const AmmFiguresPage = React.lazy(() => import("./blocks/amm/AmmFiguresPage"));
const AmmInquiryPage = React.lazy(() => import("./blocks/amm/AmmInquiryPage"));
const AmmStudioPage = React.lazy(() => import("./blocks/amm/AmmStudioPage"));
const EssayPage = React.lazy(() => import("./blocks/essays/EssayPage"));
const EssayDraftsPage = import.meta.env.DEV ? React.lazy(() => import("./blocks/essays/EssayDraftsPage")) : null;
const DarkFilmPreview = import.meta.env.DEV ? React.lazy(() => import("./blocks/films/DarkFilmPreview")) : null;
const BookV5Preview = import.meta.env.DEV ? React.lazy(() => import("./blocks/publication/BookV5Preview")) : null;
const DesignSystemLab = import.meta.env.DEV ? React.lazy(() => import("./blocks/design/DesignSystemLab")) : null;
const ReadingPreview = import.meta.env.DEV ? React.lazy(() => import("./blocks/design/ReadingPreview")) : null;
const WritingStudioPage = React.lazy(() => import("./blocks/publication/WritingStudioPage"));
const CinemaStudioPage = React.lazy(() => import("./blocks/publication/CinemaStudioPage"));
const PublicationsPage = React.lazy(() => import("./blocks/publication/PublicationsPage"));
const NativeWritingPage = React.lazy(() => import("./blocks/publication/NativeWritingPage"));
const ReadersPage = React.lazy(() => import("./blocks/readers/ReadersPage"));
const ReaderLeavePage = React.lazy(
  () => import("./blocks/readers/ReaderLeavePage"),
);
const PrivacyPage = React.lazy(() => import("./blocks/privacy/PrivacyPage"));
const TermsPage = React.lazy(() => import("./blocks/terms/TermsPage"));
const NotFoundPage = React.lazy(() => import("./blocks/core/NotFoundPage"));

const RouteScrollManager: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      return;
    }

    // Route elements are lazy. On a direct visit the manager can render one
    // frame before the anchored section exists, so retry briefly instead of
    // erasing a valid deep link by immediately scrolling to the top.
    let frame = 0;
    let attempts = 0;
    let settleTimer = 0;
    let cancelled = false;
    const alignTarget = (target: HTMLElement) => {
      if (!cancelled) {
        target.scrollIntoView({ block: "start", behavior: "auto" });
      }
    };
    const revealAnchor = () => {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        alignTarget(target);
        // Web fonts and responsive lazy children can settle after the section
        // first enters the DOM. Realign once after layout stabilises so a
        // mobile deep link does not drift half a section away from its target.
        void document.fonts?.ready.then(() => alignTarget(target));
        settleTimer = window.setTimeout(() => alignTarget(target), 500);
        return;
      }
      attempts += 1;
      if (attempts < 60) frame = window.requestAnimationFrame(revealAnchor);
    };
    frame = window.requestAnimationFrame(revealAnchor);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
    };
  }, [hash, pathname]);

  return null;
};

/**
 * Almost every surface now owns AppearanceControl inside its page header
 * (`PageHeader`, `AmmHeader`, `BookOnePage`, `HomePage`).
 * Only standalone threshold/support surfaces (`/support`, `/join`, and
 * `/book/digital-organism-theory/copy`) rely on the floating dock.
 */
const FloatingAppearanceControl: React.FC = () => {
  const { pathname } = useLocation();

  if (
    pathname === "/support" ||
    pathname === "/join" ||
    pathname === "/book/digital-organism-theory/copy"
  ) {
    return (
      <div className="app-floating-appearance" key={pathname}>
        <AppearanceControl />
      </div>
    );
  }
  return null;
};

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen items-center justify-center">
          <div className="text-center">
            <h2 className="mb-2 text-xl font-semibold text-destructive">
              Something went wrong
            </h2>
            <p className="text-muted-foreground">
              Please refresh the page and try again.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <Router basename={import.meta.env.BASE_URL}>
        <RouteCanonical />
        {/* Published copy overrides, resolved once for the whole app. Every
            failure here falls back to the released wording (ADR-0021). */}
        <SiteContentProvider>
        <div className="App">
          {/* Living organism layer: ambient membrane + CSS-var bridge +
                reading reflex + diagnostics. Behind all content, pointer-inert,
                and self-disabling. The reading probe lives here (inside Router)
                so it can sense the route and quiet the organism while reading. */}
          <OrganismMembrane />
          <OrganismThemeBridge />
          <OrganismReadingProbe />
          <OrganismHud />
          <RouteScrollManager />
          <ViewportObserver />
          {/* First-time visitor construction & AI disclosure notice (dismissible, browser-local). */}
          <SiteConstructionNotice />
          {/* Routes render their own <main>; a second landmark here would nest them. */}
          <div>
            <RouteLoadingBoundary>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/academy" element={<AcademyPage />} />
                <Route path="/academy/films" element={<FilmsPage />} />
                {/* The concepts are listed once, in the Academy; each has its own page (ADR-0030). */}
                <Route path="/doctrine" element={<Navigate to={CONCEPTS_ROUTE} replace />} />
                <Route path="/doctrine/:nodeId" element={<ConceptPage />} />
                <Route path="/applied" element={<AppliedPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/join" element={<JoinPage />} />
                <Route path="/membership" element={<AmmMembershipPage />} />
                <Route path="/invite" element={<InvitePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/community" element={<Navigate to="/contact" replace />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/film" element={<FilmPage />} />
                <Route path="/films" element={<AcademyFilmsRedirect />} />
                <Route path="/films/:slug" element={<CinemaScreeningPage />} />
                <Route path="/videos" element={<AcademyFilmsRedirect />} />
                <Route path="/amm" element={<AmmPage />} />
                <Route path="/amm/figures" element={<AmmFiguresPage />} />
                <Route path="/amm/power" element={<AmmMovedGuide />} />
                <Route path="/amm/reflect" element={<AmmMovedDiagnosis />} />
                <Route path="/amm/inquiry" element={<AmmInquiryPage />} />
                <Route path="/amm/capital" element={<AmmMovedGuide />} />
                <Route path="/amm/money/*" element={<AmmMovedGuide />} />
                <Route path="/amm/editions" element={<AmmPublicationPage />} />
                <Route path="/amm/membership" element={<AmmMembershipPage />} />
                <Route path="/essays" element={<EssaysPage />} />
                <Route path="/essays/:slug" element={<EssayPage />} />
                {import.meta.env.DEV && EssayDraftsPage && <Route path="/_preview/essays" element={<EssayDraftsPage />} />}
                {import.meta.env.DEV && DarkFilmPreview && <Route path="/_preview/film-dark" element={<DarkFilmPreview />} />}
                {import.meta.env.DEV && BookV5Preview && <Route path="/_preview/book-v5/:sectionSlug?" element={<BookV5Preview />} />}
                {import.meta.env.DEV && DesignSystemLab && <Route path="/_preview/design-system" element={<DesignSystemLab />} />}
                {import.meta.env.DEV && <Route path="/_preview/essays/:slug" element={<EssayPage preview />} />}
                {import.meta.env.DEV && ReadingPreview && <Route path="/_preview/reading/:slug?" element={<ReadingPreview />} />}
                <Route path="/publications" element={<PublicationsPage />} />
                <Route path="/writing/:workId" element={<NativeWritingPage />} />
                <Route path="/writing/:workId/releases/:releaseNumber" element={<NativeWritingPage />} />
                <Route path="/readers" element={<ReadersPage />} />
                <Route path="/readers/leave" element={<ReaderLeavePage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route
                  path="/studio"
                  element={
                    <StudioAuthGate ownerOnly>
                      <PublicationStudioIndexPage />
                    </StudioAuthGate>
                  }
                />
                <Route
                  path="/studio/writing"
                  element={<StudioAuthGate ownerOnly><WritingStudioPage /></StudioAuthGate>}
                />
                <Route
                  path="/studio/films"
                  element={<StudioAuthGate ownerOnly title="Films"><CinemaStudioPage /></StudioAuthGate>}
                />
                <Route path="/studio/inbox" element={<StudioAuthGate ownerOnly title="Contact inbox"><ContactInboxPage /></StudioAuthGate>} />
                <Route path="/studio/people" element={<StudioAuthGate ownerOnly title="People"><PeoplePage /></StudioAuthGate>} />
                <Route path="/studio/pages" element={<StudioAuthGate ownerOnly title="Edit pages"><DotPageStudio /></StudioAuthGate>} />
                <Route path="/studio/pages/amm" element={<StudioAuthGate ownerOnly title="Edit AMM’s pages"><PageCopyStudio /></StudioAuthGate>} />
                <Route path="/studio/pages/dot" element={<StudioAuthGate ownerOnly title="Edit DOT’s pages"><DotPageStudio /></StudioAuthGate>} />
                <Route path="/studio/newsletter" element={<StudioAuthGate ownerOnly title="AMM newsletter"><AmmStudioPage /></StudioAuthGate>} />
                <Route
                  path="/studio/:projectId"
                  element={
                    <StudioAuthGate ownerOnly>
                      <PublicationStudioPage />
                    </StudioAuthGate>
                  }
                />
                <Route path="/read/:ownerId/:slug" element={<PublicationReaderPage />} />
                <Route
                  path="/read/:ownerId/:slug/:sectionSlug"
                  element={<PublicationReaderPage />}
                />
                <Route path="/book/digital-organism-theory" element={<BookOnePage />} />
                <Route
                  path="/book/digital-organism-theory/copy"
                  element={<BookAccessPage />}
                />
                <Route
                  path="/book/digital-organism-theory/:sectionSlug"
                  element={<BookOnePage />}
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </RouteLoadingBoundary>
          </div>
          {/* User-facing appearance control (theme + living background). */}
          <FloatingAppearanceControl />
        </div>
        </SiteContentProvider>
      </Router>
    </ErrorBoundary>
  );
};

export default App;
