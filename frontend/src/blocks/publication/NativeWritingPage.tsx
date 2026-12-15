import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ClaimLedger } from "./writing/ClaimLedger";
import { WritingPost } from "./writing/WritingPost";
import { author } from "../../content/author";
import { fetchWritingDelivery, writingRoute } from "../../services/OrchestratorWritingService";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { PublicationSharing } from "./components/PublicationSharing";
import { OwnerEditLink } from "./components/OwnerEditLink";
import AMM from "../../content/amm.json";
import { AmmShell } from "../amm/AmmIdentity";
import { AmmEditionEnd, AmmReadingBar } from "../amm/AmmEditionFrame";
import { isManagedChapter } from "./writing/publicationBridge";

export default function NativeWritingPage({ sourceWorkId, sourcePath }: { sourceWorkId?: string; sourcePath?: string } = {}) {
  const { workId: routeWorkId = "", releaseNumber } = useParams();
  const workId = sourceWorkId ?? routeWorkId;
  const [search] = useSearchParams();
  const requested = releaseNumber || (!sourcePath ? search.get("version") : null);
  const version = requested && /^[1-9]\d*$/.test(requested) ? Number(requested) : undefined;
  const [content, setContent] = useState<Awaited<ReturnType<typeof fetchWritingDelivery>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setContent(null);
    setError(null);
    if (requested && !version) { setError("The release version is invalid."); return; }
    void fetchWritingDelivery(workId, version, abort.signal).then((result) => {
      if (!abort.signal.aborted) setContent(result);
    }).catch((reason: unknown) => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "The publication could not be opened.");
    });
    return () => abort.abort();
  }, [workId, version, requested, attempt]);
  const manifest = content?.delivery.manifest;
  const isAmm = !!sourcePath || manifest?.presentation?.series === AMM.series;
  const cover = manifest?.assets?.find(asset => asset.path === manifest.presentation?.cover?.path);
  const ammSlug = sourcePath?.split('/').pop();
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
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-4 min-h-11 text-sm underline underline-offset-4">Try again</button>
            )}
          </>
          : !content ? <p role="status">Loading the publication…</p>
          : content.delivery.withdrawn ? <><h1 className="font-serif text-3xl">{content.delivery.title}</h1><p className="mt-5">This release has been withdrawn.</p><p className="mt-3">{content.delivery.reason}</p></>
          : manifest && <>{isAmm && <AmmReadingBar slug={ammSlug} />}<WritingPost draft={{ title: manifest.title, summary: manifest.summary ?? "", body: content.body, presentation: manifest.presentation, assets: manifest.assets }} edition={`Version ${manifest.release.number}`}>
            <p className="dot-label mt-10">End of piece</p>
            <ClaimLedger claims={manifest.claims} sources={manifest.sources} />
            {isAmm && <AmmEditionEnd slug={ammSlug} />}
            <PublicationSharing title={manifest.title} path={writingRoute(workId, manifest.release.number)} />
          </WritingPost></>}
        <Link to={isAmm ? "/amm/editions" : "/blog"} className="mt-8 inline-block text-sm underline underline-offset-4">{isAmm ? "All AMM editions" : "All writing"}</Link>
      </div>
  );
  return isAmm ? <AmmShell reading>{body}</AmmShell> : <PageShell header={<PageHeader backTo="/blog" backLabel="Blog" />} footer={<SiteColophon variant="personal" />}>{body}</PageShell>;
}
