import { ArrowRight, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";

import ACADEMY from "../../../content/academy/landing.json";
import BLOG from "../../../content/blog.json";
import BUILDER from "../../../content/builder.json";
import CONTACT from "../../../content/contact.json";
import HOME from "../../../content/home.json";
import READERS from "../../../content/readers.json";
import BOOK_LANDING from "../../../content/publications/bookLanding.json";
import ABOUT from "../../../content/pages/about.md?raw";
import PRIVACY from "../../../content/pages/privacy.md?raw";
import TERMS from "../../../content/pages/terms.md?raw";
import { documentFields, pageCopyFields, type DotCopyField } from "../../../content/editable/dotCopy.js";
import { fetchDrafts, type SiteContentDraft } from "../../../services/SiteContentService";
import { FeaturedWritingStudioCard } from "./FeaturedWritingStudioCard";
import { PageFieldEditor } from "./PageFieldEditor";
import { StudioPagesSwitcher } from "../studio/StudioPagesSwitcher";
import { StudioMasthead, StudioShell } from "../studio/StudioShell";
import { AmmButton } from "../../amm/AmmControls";
import "../../../attention-os/forms/forms.css";
import "./dot-page-studio.css";

const JSON_SOURCES: Record<string, unknown> = { home: HOME, academy: ACADEMY, bookLanding: BOOK_LANDING, blog: BLOG, builder: BUILDER, contact: CONTACT, readers: READERS };
const DOCUMENTS: Record<string, string> = { about: ABOUT, privacy: PRIVACY, terms: TERMS };

// Pages in the order a reader meets them; About gathers its copy and its essay.
const PAGES = [
  { id: "home", title: "Home", route: "/", fields: () => pageCopyFields("home", JSON_SOURCES.home) },
  { id: "book", title: "Book One", route: "/book/digital-organism-theory", fields: () => pageCopyFields("bookLanding", JSON_SOURCES.bookLanding) },
  { id: "academy", title: "Academy", route: "/academy", fields: () => pageCopyFields("academy", JSON_SOURCES.academy) },
  { id: "writing", title: "Writing", route: "/blog", fields: () => pageCopyFields("blog", JSON_SOURCES.blog) },
  { id: "about", title: "About", route: "/about", fields: () => [...pageCopyFields("builder", JSON_SOURCES.builder), ...documentFields("about", DOCUMENTS.about)] },
  { id: "contact", title: "Contact", route: "/contact", fields: () => pageCopyFields("contact", JSON_SOURCES.contact) },
  { id: "readers", title: "Reader list", route: "/readers", fields: () => pageCopyFields("readers", JSON_SOURCES.readers) },
  { id: "privacy", title: "Privacy", route: "/privacy", fields: () => documentFields("privacy", DOCUMENTS.privacy) },
  { id: "terms", title: "Terms", route: "/terms", fields: () => documentFields("terms", DOCUMENTS.terms) },
] as const;

/** DOT's pages, edited where Studio can show each one whole (ADR-0021, ADR-0062). */
export default function DotPageStudio() {
  const [search, setSearch] = useSearchParams();
  const pageId = PAGES.some(page => page.id === search.get("page")) ? search.get("page")! : "home";
  const page = PAGES.find(item => item.id === pageId)!;
  const fields = useMemo<DotCopyField[]>(() => page.fields(), [page]);
  const groups = useMemo(() => [...new Set(fields.map(field => field.group))], [fields]);
  const [rows, setRows] = useState<SiteContentDraft[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());

  const markDirty = useCallback((key: string, dirty: boolean) => {
    setDirtyKeys(current => {
      if (current.has(key) === dirty) return current;
      const next = new Set(current);
      if (dirty) next.add(key); else next.delete(key);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!dirtyKeys.size) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const protectLink = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("href")?.startsWith("#") || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!window.confirm("Leave with unsaved page changes? Save each changed field as a draft to keep it.")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", protect);
    document.addEventListener("click", protectLink, true);
    return () => { window.removeEventListener("beforeunload", protect); document.removeEventListener("click", protectLink, true); };
  }, [dirtyKeys.size]);

  useEffect(() => {
    const abort = new AbortController();
    setError("");
    void fetchDrafts(abort.signal, true)
      .then(value => { if (!abort.signal.aborted) setRows(value); })
      .catch(reason => { if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load your saved edits."); });
    return () => abort.abort();
  }, [attempt]);

  const choose = (id: string) => {
    if (dirtyKeys.size && !window.confirm("Switch pages with unsaved changes? Save each changed field as a draft to keep it.")) return;
    setDirtyKeys(new Set());
    setQuery("");
    setSearch({ page: id }, { replace: true });
  };
  const needle = query.trim().toLowerCase();
  const visible = (field: DotCopyField) => !needle || `${field.label} ${field.text}`.toLowerCase().includes(needle);
  const draftKeys = new Set((rows ?? []).filter(row => row.draft_value !== null && row.draft_value !== row.published_value).map(row => row.key));

  return <StudioShell>
    <div className="dot-page-studio">
      <Helmet><title>Edit DOT’s pages</title><meta name="robots" content="noindex, nofollow" /></Helmet>
      <StudioPagesSwitcher active="dot" />
      <StudioMasthead eyebrow="Pages · Digital Organism Theory" title="DOT’s pages"
        lede="Choose a page, edit its words, save a private draft, and publish when it reads right."
        actions={<AmmButton variant="secondary" to="/studio/pages/amm" label="AMM’s pages" endIcon={<ArrowRight />} />}>
        <p className="dot-page-hint">About, Privacy, and Terms open section by section in the manuscript editor, with dictation and the line-editing lens. Published wording appears immediately; pages served without JavaScript and search previews refresh with the next site build.</p>
      </StudioMasthead>

      <nav className="dot-page-picker" aria-label="Pages">
        {PAGES.map(item => <button type="button" key={item.id} aria-current={item.id === pageId ? "page" : undefined} onClick={() => choose(item.id)}>{item.title}</button>)}
      </nav>

      <div className="dot-page-bar">
        <div className="intent-field dot-page-search">
          <label htmlFor="dot-page-find">Find words on {page.title}</label>
          <input id="dot-page-find" type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <AmmButton variant="secondary" to={page.route} target="_blank" rel="noreferrer" label={`View ${page.title}`} endIcon={<ExternalLink />} />
      </div>

      {error ? <div role="alert" className="dot-page-error">{error} <AmmButton variant="quiet" label="Try again" onClick={() => setAttempt(value => value + 1)} /></div>
        : rows === null ? <p role="status" className="dot-page-hint">Opening your saved page copy…</p>
          : <>
            {pageId === "home" && !needle && <FeaturedWritingStudioCard surface="home" />}
            <div className="dot-page-groups" key={pageId}>
              {groups.map((group, index) => {
                const inGroup = fields.filter(field => field.group === group);
                const shown = inGroup.filter(visible);
                if (!shown.length) return null;
                const drafts = inGroup.filter(field => draftKeys.has(field.key)).length;
                return <details key={group} open={index === 0 || Boolean(needle)}>
                  <summary>{group}{drafts > 0 && <span className="dot-page-draft-note"> · {drafts === 1 ? "a private draft" : `${drafts} private drafts`}</span>}</summary>
                  {shown.map(field => <PageFieldEditor key={field.key} field={field} row={rows.find(row => row.key === field.key)} onDirty={markDirty} />)}
                </details>;
              })}
              {needle && !fields.some(visible) && <p className="dot-page-hint">No words on {page.title} match “{query}”.</p>}
            </div>
          </>}
    </div>
  </StudioShell>;
}
