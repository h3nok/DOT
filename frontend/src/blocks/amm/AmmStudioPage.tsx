import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Download, Eye, Mail, Pause, RefreshCw } from "lucide-react";
import AMM from "../../content/amm.json";
import library from "../../content/amm-library.json";
import { AmmButton } from "./AmmControls";
import { AmmDiscovery } from "./AmmDiscovery";
import { StudioMasthead, StudioShell } from "../publication/studio/StudioShell";
import { StudioIndex, StudioNotice, StudioSection, StudioSteps } from "../publication/studio/StudioParts";
import { fetchReleasedWriting, type ReleasedWriting } from "../../services/OrchestratorWritingService";
import { approveNewsletter, cancelNewsletter, dispatchNewsletter, newsletterCampaigns, newsletterStatus, prepareNewsletter, retryRejectedNewsletter, sendTestNewsletter, type NewsletterCampaign, type NewsletterPublication, type NewsletterReadiness, type NewsletterTestDelivery } from "../../services/OrchestratorNewsletterService";
import { downloadText } from "../publication/writing/manuscriptFile";
import "../publication/writing/writing-desk.css";
import "./amm-studio.css";

const TEMPLATE = `---\ntitle: ""\nsummary: ""\nformat: letter\nseries: "The American Millennial Manifesto"\ndraft: true\n---\n\n<!-- Write your edition here. Separate evidence, interpretation, and proposals. Link to original sources; add image files through Studio. -->\n`;
const PIPELINE = [
  { title: "Write", detail: "Import Markdown, edit, add artwork." },
  { title: "Publish", detail: "Release the complete edition on the site." },
  { title: "Review email", detail: "Preview an exact published version." },
  { title: "Send", detail: "Deliver only to confirmed AMM readers." },
];
const LIBRARY = [
  { to: "/studio/pages/amm", title: "AMM pages", detail: "Landing, archive, and signup" },
  ...library.map(item => ({
    to: `/studio/writing?series=amm&source=${item.slug}`,
    title: item.title,
    detail: "part" in item && typeof item.part === "number" ? item.partNote : item.revision ? "Revision requested" : "Earlier writing · Text, images, and figures",
  })),
];
const STATES: Record<string, string> = { pending: "Waiting", sending: "In progress", accepted: "Accepted by email provider", delivered: "Delivered to mail server", skipped: "Skipped", needs_review: "Outcome uncertain — review in Resend", rejected: "Rejected", bounced: "Bounced", complained: "Complaint — suppressed", suppressed: "Suppressed" };
const TEST_RESULT: Record<NewsletterTestDelivery["status"], string> = {
  accepted: "The provider accepted the test email. Check your sign-in inbox.",
  rejected: "The provider rejected the test email. Check the sender setup and try again.",
  needs_review: "The provider did not confirm the test. Check your inbox or Resend before retrying.",
};

export default function AmmStudioPage() {
  const [searchParams] = useSearchParams();
  const requestedList = searchParams.get("list");
  const requestedWork = searchParams.get("work") ?? "";
  const [allReleases, setAllReleases] = useState<ReleasedWriting[]>([]);
  const [audienceList, setAudienceList] = useState<NewsletterPublication>(
    requestedList === "all" ? "all" : "amm",
  );
  const [history, setHistory] = useState<NewsletterCampaign[]>([]);
  const [ready, setReady] = useState<NewsletterReadiness | null>(null);
  const [selected, setSelected] = useState(requestedWork);
  const [campaign, setCampaign] = useState<NewsletterCampaign | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  const testAttempt = useRef<{ preview: string; requestId: string } | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; running.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError(null); setLoaded(false);
    void Promise.all([fetchReleasedWriting(controller.signal), newsletterStatus(controller.signal), newsletterCampaigns(controller.signal)]).then(([writing, status, campaigns]) => {
      if (controller.signal.aborted) return;
      setAllReleases(writing); setReady(status); setHistory(campaigns); setLoaded(true);
      if (requestedWork) {
        const match = writing.find(item => item.work_id === requestedWork);
        if (match) {
          if (requestedList !== "amm" && requestedList !== "all") {
            setAudienceList(match.presentation?.series === AMM.series ? "amm" : "all");
          }
          setSelected(match.work_id);
        }
      }
    }).catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "The newsletter desk could not be opened."); });
    return () => controller.abort();
  }, [attempt, requestedList, requestedWork]);
  const ammReleases = allReleases.filter(item => item.presentation?.series === AMM.series);
  const releases = audienceList === "amm" ? ammReleases : allReleases;
  const campaignPub = campaign?.publication ?? "amm";
  function open(value: NewsletterCampaign) { setCampaign(value); setAudienceList(value.publication ?? "amm"); setReviewed(false); setApproved(false); setError(null); setTestResult(null); }
  function update(value: NewsletterCampaign) { setCampaign(value); setHistory(items => [value, ...items.filter(item => item.id !== value.id)]); }
  async function prepare() {
    const release = releases.find(item => item.work_id === selected);
    if (!release) return;
    setBusy(true); setError(null); setTestResult(null);
    try { const next = await prepareNewsletter(release.work_id, release.release_number, audienceList); update(next); setReviewed(false); setApproved(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The preview could not be prepared."); }
    finally { setBusy(false); }
  }
  async function sendTest() {
    if (!campaign || busy || !ready?.ready) return;
    const preview = `${campaign.id}:${campaign.payload_hash}`;
    if (testAttempt.current?.preview !== preview) {
      testAttempt.current = { preview, requestId: crypto.randomUUID() };
    }
    setBusy(true);
    setTestResult("Sending your test email…");
    setError(null);
    try {
      const result = await sendTestNewsletter(campaign, testAttempt.current.requestId);
      if (result.status !== "needs_review") testAttempt.current = null;
      if (mounted.current) setTestResult(TEST_RESULT[result.status]);
    } catch (reason) {
      if (mounted.current) setTestResult(reason instanceof Error ? reason.message : "The test send could not be confirmed.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function send() {
    if (!campaign || !ready?.ready || (!campaign.approved_at && (!approved || !reviewed))) return;
    setBusy(true); setSending(true); setError(null); running.current = true;
    try {
      let current = campaign.approved_at ? campaign : await approveNewsletter(campaign);
      if (mounted.current) update(current);
      while (running.current && current.counts.pending > 0 && !current.cancelled_at) {
        current = await dispatchNewsletter(current.id);
        if (mounted.current) update(current);
        if ((current.counts.needs_review ?? 0) > 0 || (current.counts.rejected ?? 0) > 0) break;
      }
    } catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : "Sending paused. Reload delivery status before resuming; pending records are saved."); }
    finally { running.current = false; if (mounted.current) { setBusy(false); setSending(false); } }
  }
  async function cancel() {
    if (!campaign || !window.confirm("Cancel the remaining email deliveries? Messages already accepted by the provider cannot be recalled.")) return;
    setBusy(true); setError(null);
    try { update(await cancelNewsletter(campaign.id)); } catch (reason) { setError(reason instanceof Error ? reason.message : "Cancellation could not be confirmed."); }
    finally { setBusy(false); }
  }
  async function retryRejected() {
    if (!campaign || !window.confirm("Make definitely rejected attempts eligible for another send? Uncertain attempts remain held for review.")) return;
    setBusy(true); setError(null);
    try { update(await retryRejectedNewsletter(campaign.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Retry preparation failed."); }
    finally { setBusy(false); }
  }
  async function refresh() {
    setBusy(true); setError(null);
    try { const items = await newsletterCampaigns(); setHistory(items); if (campaign) setCampaign(items.find(item => item.id === campaign.id) ?? campaign); setReady(await newsletterStatus()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Status could not be refreshed."); }
    finally { setBusy(false); }
  }
  return <StudioShell publication="amm"><div className="writing-desk amm-studio">
    <StudioMasthead
      eyebrow="Private publication desk · AMM"
      title="The newsletter."
      lede="Write here. Publish here. Send with intention."
      actions={<AmmButton variant="secondary" to="/amm" label="Open AMM" endIcon={<ArrowRight />} />}
    />
    <StudioSteps label="AMM publication pipeline" steps={PIPELINE} />
    <div className="amm-studio-start"><AmmButton variant="primary" to="/studio/writing?series=amm" label="Write an AMM edition" endIcon={<ArrowRight />} /><AmmButton onClick={() => downloadText(TEMPLATE, "amm-edition.md")} label="Markdown template" icon={<Download />} /></div>
    <StudioSection id="amm-edit-library" label="Line edit" title="Pages & manuscripts" lede="The working book comes first, followed by earlier chapters and letters. Open a page or chapter to line edit, then save a private revision in Studio.">
      <StudioIndex items={LIBRARY} />
    </StudioSection>
    {error && <StudioNotice tone="error"><span>{error}</span><button type="button" className="writing-text-button" disabled={busy} onClick={() => setAttempt(value => value + 1)}>Reload desk</button></StudioNotice>}
    <StudioSection id="amm-people-tools" label="Readers" title="Readers and members" lede="Email consent and free membership are separate relationships.">
      <StudioIndex items={[
        { to: "/studio/people?view=subscribers&publication=amm", title: "Manage AMM readers", detail: "Everyone who confirmed an address for AMM email" },
        { to: "/studio/people?view=subscribers&publication=all", title: "Manage All-writing readers", detail: "Everyone who confirmed an address on the general reader list" },
        { to: "/studio/people?view=members", title: "Manage free members", detail: "Accounts, separate from email consent" },
      ]} />
    </StudioSection>
    <details className="amm-studio-tool" onToggle={event => setDiscoveryOpen(event.currentTarget.open)}><summary>Discovery and external editions</summary>{discoveryOpen && <AmmDiscovery releases={ammReleases} />}</details>
    {!loaded && !error && <p role="status">Opening your publication desk…</p>}
    {loaded && <div className="amm-studio-columns"><section className="amm-studio-select"><h2>Choose the edition.</h2>
      <div className="amm-choice-group" role="group" aria-label="Subscriber list">
        <button type="button" aria-pressed={audienceList === "amm"} disabled={busy} onClick={() => { setAudienceList("amm"); setSelected(""); }}><span>AMM list</span>The Manifesto</button>
        <button type="button" aria-pressed={audienceList === "all"} disabled={busy} onClick={() => { setAudienceList("all"); setSelected(""); }}><span>Reader list</span>All writing &amp; films</button>
      </div>
      {!releases.length ? <p>{audienceList === "amm" ? "Your first AMM edition will appear here after you publish it from Writing Studio." : "Your first public essay or letter will appear here after you publish it from Writing Studio."}</p> : <><label htmlFor="amm-release">{audienceList === "amm" ? "Published AMM writing" : "Published writing"}</label><select id="amm-release" value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}><option value="">{audienceList === "amm" ? "Choose a published edition" : "Choose a published piece"}</option>{releases.map(item => <option key={item.work_id} value={item.work_id}>{item.title} · Version {item.release_number}</option>)}</select><AmmButton disabled={!selected || busy} onClick={() => void prepare()} icon={<Eye />} label="Prepare email preview" /></>}
      <h3>Recent mailings</h3>{!history.length ? <p>No email editions prepared yet.</p> : <ul>{history.map(item => <li key={item.id}><button disabled={busy} aria-current={campaign?.id === item.id ? "true" : undefined} onClick={() => open(item)}>{item.title}<small>{(item.publication ?? "amm") === "amm" ? "AMM" : "All writing"} · Version {item.release_number} · {item.cancelled_at ? "Cancelled" : item.approved_at ? "Approved mailing" : "Preview only"}</small></button></li>)}</ul>}
      {ready && !ready.ready && <aside className="amm-mail-setup"><h3>Email setup</h3><p>{ready.reason} Web publication and previews are available.</p>{ready.missing.length > 0 && <details><summary>Sender configuration</summary><ul>{ready.missing.map(item => <li key={item}><code>{item}</code></li>)}</ul></details>}<button onClick={() => void refresh()} disabled={busy} className="writing-text-button">Check again</button></aside>}
    </section><section className="amm-mail-review" aria-label="Email review">{!campaign ? <div className="amm-mail-empty"><Mail aria-hidden="true" /><h2>A separate moment to send.</h2><p>Publishing an edition does not email anyone. Choose a subscriber list and a released piece to prepare its message and review the audience.</p></div> : <>
      <p className="dot-label">{campaignPub === "amm" ? "AMM" : "All writing"} · Exact published version {campaign.release_number}</p><h2>{campaign.title}</h2><dl className="amm-envelope"><dt>Subject</dt><dd>{campaign.envelope.subject}</dd><dt>From</dt><dd>{campaign.envelope.from || "Sender setup needed"}</dd><dt>Replies</dt><dd>{campaign.envelope.reply_to}</dd><dt>Audience</dt><dd>{campaign.approved_at ? `${campaignPub === "amm" ? "AMM" : "All-writing"} readers confirmed when this mailing was approved` : `${campaign.eligible_readers} confirmed ${campaignPub === "amm" ? "AMM" : "All-writing"} readers`}</dd></dl>
      <details onToggle={event => { if (event.currentTarget.open) setReviewed(true); }}><summary><Eye aria-hidden="true" />Preview the email</summary><iframe title="AMM email preview" sandbox="" srcDoc={`<!doctype html><html><head><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none';"><style>body{margin:0;background:white;color:#222}a{color:#93432d}pre{white-space:pre-wrap;overflow-wrap:anywhere}table{max-width:100%;font-size:14px}img{display:none}</style></head><body>${campaign.envelope.html}</body></html>`} /><p className="writing-hint">The delivered footer includes {campaign.envelope.postal_address || "[Public mailing address — to be added before sending]"}, {campaignPub === "amm" ? "Unsubscribe from AMM" : "Unsubscribe from this list"}, and Leave all writing lists. Artwork stays in the linked web edition.</p></details>
      <button className="writing-text-button" onClick={() => downloadText(campaign.envelope.text, `${campaignPub}-email-preview.txt`)}><Download aria-hidden="true" />Download email text</button>
      <div className="writing-actions"><AmmButton disabled={busy || !ready?.ready} onClick={() => void sendTest()} icon={<Mail />} label="Send test to me" /></div>
      <p className="writing-hint" role="status">{testResult ?? "A private test goes to your verified sign-in address."}</p>
      {!campaign.approved_at && <><label className="writing-approval"><input type="checkbox" checked={approved} disabled={busy || !reviewed || !ready?.ready} onChange={event => setApproved(event.target.checked)} />I reviewed this email and approve sending this edition to confirmed {campaignPub === "amm" ? "AMM" : "reader-list"} subscribers.</label><AmmButton variant="primary" onClick={() => void send()} disabled={busy || !approved || !reviewed || !ready?.ready || !campaign.eligible_readers} icon={<Mail />} label="Approve and send edition" /></>}
      {campaign.approved_at && <div className="amm-delivery-status" role="status"><h3>{campaign.cancelled_at ? "Mailing cancelled" : campaign.counts.pending > 0 ? "Delivery in progress" : "Delivery record"}</h3><ul>{Object.entries(campaign.counts).filter(([,count]) => count > 0).map(([state, count]) => <li key={state}>{STATES[state] ?? state}: {count}</li>)}</ul><p>Provider acceptance does not confirm inbox arrival. Uncertain attempts are held for review and will not be sent again automatically.</p></div>}
      <div className="writing-actions">{sending ? <button className="dot-pill" onClick={() => { running.current = false; }}><Pause aria-hidden="true" />Pause after this batch</button> : campaign.approved_at && !campaign.cancelled_at && campaign.counts.pending > 0 && <button className="dot-reading-action writing-primary" disabled={busy || !ready?.ready} onClick={() => void send()}>Resume remaining deliveries</button>}{campaign.approved_at && <button className="dot-pill" disabled={busy} onClick={() => void refresh()}><RefreshCw aria-hidden="true" />Refresh status</button>}{campaign.approved_at && !campaign.cancelled_at && campaign.counts.pending > 0 && <button className="writing-text-button" disabled={busy} onClick={() => void cancel()}>Cancel remaining deliveries</button>}</div>
      {campaign.approved_at && !campaign.cancelled_at && (campaign.counts.rejected ?? 0) > 0 && <button className="writing-text-button" disabled={busy} onClick={() => void retryRejected()}>Prepare rejected attempts for retry</button>}
      <p className="writing-hint">Keep this page open while sending. Closing it pauses after the current batch; remaining recipients stay saved here. A message already accepted cannot be recalled.</p>
    </>}</section></div>}
  </div></StudioShell>;
}
