import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ClaimLedger } from "./writing/ClaimLedger";
import { WritingPost } from "./writing/WritingPost";
import { WorkCitation } from "./WorkCitation";
import { keyLinesForExport } from "../../attention-os/reader/keyLines";
import { author } from "../../content/author";
import { formatEssayDate } from "../../content/essays/essays";
import { pageUrl } from "../../content/pageUrl";
import { fetchWritingDelivery, writingRoute } from "../../services/OrchestratorWritingService";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { OwnerEditLink } from "./components/OwnerEditLink";
import AMM from "../../content/amm.json";
import { AmmShell } from "../amm/AmmIdentity";
import { AmmEditionEnd, AmmReadingBar } from "../amm/AmmEditionFrame";
import { isManagedChapter } from "./writing/publicationBridge";
import { DotButton } from "../../shared/DotButton";

export default function NativeWritingPage({ sourceWorkId, sourcePath }: { sourceWorkId?: string; sourcePath?: string } = {}) {
  /** The id, or the readable address, that brought the reader here. */
  const { workId: reference = "", releaseNumber } = useParams();
  const workId = sourceWorkId ?? reference;
  const [search] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const requested = releaseNumber || (!sourcePath ? search.get("version") : null);
  const version = requested && /^[1-9]\d*$/.test(requested) ? Number(requested) : undefined;
  const [content, setContent] = useState<(Awaited<ReturnType<typeof fetchWritingDelivery>> & { openedBy: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** The address the page moved to by itself, so the piece on the screen is not fetched again. */
  const settled = useRef<string | null>(null);
  useEffect(() => {
    if (settled.current === workId) return;
    settled.current = null;
    const abort = new AbortController();
    setContent(null);
    setError(null);
    if (requested && !version) { setError("The release version is invalid."); return; }
    void fetchWritingDelivery(workId, version, abort.signal).then((result) => {
      if (!abort.signal.aborted) setContent({ ...result, openedBy: workId });
    }).catch((reason: unknown) => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "The publication could not be opened.");
    });
    return () => abort.abort();
  }, [workId, version, requested, attempt]);
  // An id or an earlier address still opens the piece; the reader's address bar shows the one to share.
  const address = content?.delivery.address;
  const openedBy = content?.openedBy;
  useEffect(() => {
    // On the way from one piece to another, the earlier one is still here for a moment.
    if (sourcePath || requested || openedBy !== workId || !address || address === workId) return;
    settled.current = address;
    navigate({ pathname: writingRoute(address), hash }, { replace: true });
  }, [address, openedBy, sourcePath, requested, workId, hash, navigate]);
  const manifest = content?.delivery.manifest;
  const isAmm = !!sourcePath || manifest?.presentation?.series === AMM.series;
  const cover = manifest?.assets?.find(asset => asset.path === manifest.presentation?.cover?.path);
  const ammSlug = sourcePath?.split('/').pop();
  const number = manifest?.release.number ?? 1;
  const published = manifest?.presentation?.published ?? content?.delivery.released_at?.slice(0, 10);
  const readAt = sourcePath ?? writingRoute(address ?? workId, version);
  const body = (
      <div className="book-surface mx-auto max-w-6xl">
        {isAmm && content && <OwnerEditLink to={`/studio/writing?series=amm&work=${encodeURIComponent(workId)}`} label={isManagedChapter(ammSlug) ? "Edit this chapter" : "Edit this piece"} />}
        <Helmet><title>{`${manifest?.title || content?.delivery.title || "Writing"} — ${isAmm ? AMM.title : author.name}`}</title>{manifest?.summary && <meta name="description" content={manifest.summary} />}{cover && <meta property="og:image" content={new URL(cover.src, window.location.origin).href} />}{cover && <meta property="og:image:alt" content={manifest?.presentation?.cover?.alt ?? ""} />}<meta name="twitter:card" content={cover ? "summary_large_image" : "summary"} /></Helmet>
        {error ? <>
            <h1 className="font-serif text-3xl">This piece could not be opened</h1>
            <p role="alert" className="mt-5 text-base text-muted-foreground">
              {requested && !version ? "The release version is invalid."
                : /not found|404/i.test(error) ? "There is no published piece at this address."
                : "This piece could not be loaded. Please try again."}
            </p>
            {!(requested && !version) && !/not found|404/i.test(error) && (
              <DotButton variant="quiet" className="mt-4" onClick={() => setAttempt((value) => value + 1)} label="Try again" />
            )}
          </>
          : !content ? <p role="status">Loading the publication…</p>
          : content.delivery.withdrawn ? <><h1 className="font-serif text-3xl">{content.delivery.title}</h1><p className="mt-5">This release has been withdrawn.</p><p className="mt-3">{content.delivery.reason}</p></>
          : manifest && <WritingPost
            draft={{ title: manifest.title, summary: manifest.summary ?? "", body: content.body, presentation: manifest.presentation, assets: manifest.assets }}
            facts={[published && <time key="date" dateTime={published}>{formatEssayDate(published)}</time>, (version || number > 1) && `Version ${number}`]}
            address={pageUrl(readAt)}
            before={isAmm && <AmmReadingBar slug={ammSlug} />}
          >
            <ClaimLedger claims={manifest.claims} sources={manifest.sources} />
            <WorkCitation
              work={{
                author: author.name,
                title: manifest.title,
                url: pageUrl(readAt),
                published,
                series: manifest.presentation?.series || (isAmm ? AMM.title : "Digital Organism Theory"),
                version: number,
              }}
              markdownCopy={[
                `# ${manifest.title}`,
                manifest.summary ? `\n${manifest.summary}` : "",
                `\nBy ${author.name}${published ? ` · Published ${published}` : ""} · Version ${number}`,
                `Canonical source: ${pageUrl(readAt)}`,
                `\n---\n\n${keyLinesForExport(content.body).trim()}\n`,
              ].filter(Boolean).join("\n")}
              downloadFilename={`${(address ?? ammSlug ?? workId).replace(/[^a-z0-9_-]+/gi, "-")}-v${number}.md`}
            />
            {isAmm && <AmmEditionEnd slug={ammSlug} />}
          </WritingPost>}
        <Link to={isAmm ? "/amm/editions" : "/blog"} className="mt-8 inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">{isAmm ? "All AMM editions" : "All writing"}</Link>
      </div>
  );
  return isAmm ? <AmmShell reading>{body}</AmmShell> : <PageShell header={<PageHeader backTo="/blog" backLabel="Blog" />} footer={<SiteColophon variant="personal" />}>{body}</PageShell>;
}
