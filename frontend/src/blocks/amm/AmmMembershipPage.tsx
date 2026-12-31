import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { FocusNav } from "../../attention-os/focus-nav/FocusNav";
import { Notebook } from "../../attention-os/inquiry";
import { useReadingShelf } from "../../attention-os/shelf";
import { useAmmContent } from "../../content/editable/useAmmContent";
import { SignIn } from "../../dot/SignIn";
import { useAuth } from "../../dot/useAuth";
import { closeFreeMembership, membershipAvailability, membershipProfile, signOutMembership, type MembershipAvailability } from "../../services/OrchestratorMembershipService";
import { downloadText } from "../publication/writing/manuscriptFile";
import { AmmButton } from "./AmmControls";
import { AmmShell } from "./AmmIdentity";
import "../../attention-os/inquiry/inquiry.css";
import "./amm-membership.css";

const STUDY_PROMPTS = [
  { id: "claim", label: "Claim or passage under examination", prompt: "Name the chapter, essay, or concept you are testing against your own observation." },
  { id: "observation", label: "Lived evidence & counter-examples", prompt: "Where does your direct experience support, complicate, or weaken this claim?" },
] as const;

/** A real verified account, with separate reading, email, study tools, and account choices. */
export default function AmmMembershipPage() {
  const AMM = useAmmContent();
  const { user, loading, refresh } = useAuth();
  const { items: shelfItems, remove: removeFromShelf, clear: clearReadingShelf } = useReadingShelf();
  const [availability, setAvailability] = useState<MembershipAvailability | null>(null);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    void membershipAvailability(abort.signal).then(value => { if (!abort.signal.aborted) setAvailability(value); })
      .catch(() => { if (!abort.signal.aborted) setAvailabilityError(true); });
    return () => abort.abort();
  }, []);

  async function exportDetails() {
    setBusy(true); setError(null);
    try {
      const profile = await membershipProfile();
      const payload = shelfItems.length > 0 ? { ...profile, reading_list: shelfItems } : profile;
      downloadText(JSON.stringify(payload, null, 2), "my-membership.json", "application/json;charset=utf-8");
    }
    catch { setError("Your membership details could not be exported. Please try again."); }
    finally { setBusy(false); }
  }
  async function leave() {
    setBusy(true); setError(null);
    try { await closeFreeMembership(); setClosed(true); setClosing(false); await refresh(); }
    catch { setError("The closure result could not be confirmed. Reload this page to check your account before trying again."); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true); setError(null);
    try { await signOutMembership(); await refresh(); }
    catch { setError("Sign-out could not be confirmed. Please try again."); }
    finally { setBusy(false); }
  }
  return <AmmShell reading><div className="amm-membership-page">
    <Helmet><title>{`Free membership — ${AMM.title}`}</title><meta name="robots" content="noindex" /></Helmet>
    <header><p className="amm-eyebrow">DOT &amp; The American Millennial Manifesto</p><h1>{user ? "Your free membership." : "Take your life seriously."}</h1><p>{user ? `Your account is active${user.display_name ? `, ${user.display_name}` : ""}. One free membership holds your saved reading list and private study notes across Book One, essays, and the Manifesto.` : "Join with a verified email address. One free account works across Digital Organism Theory and The American Millennial Manifesto; receiving email is a separate choice."}</p></header>
    {closed && <p role="status">Your free membership is closed and your sessions have ended. Email subscriptions remain under their own unsubscribe controls.</p>}
    {loading ? <p role="status">Checking your session…</p> : user ? <>
      <FocusNav label="Your membership" primary={{ to: AMM.introduction.route, label: "Read the working book" }} secondary={[{ to: "/book/digital-organism-theory", label: "Read Book One" }, { to: "/amm/editions#amm-subscribe", label: "Choose email updates" }, { to: "/contact?purpose=writing", label: "Write to Henok" }]} />

      <section className="amm-membership-shelf" aria-labelledby="amm-shelf-heading">
        <div className="amm-membership-shelf-head">
          <h2 id="amm-shelf-heading">Saved reading list</h2>
          {shelfItems.length > 0 && <AmmButton variant="quiet" onClick={clearReadingShelf} label="Clear list" />}
        </div>
        {shelfItems.length > 0 ? (
          <ul className="amm-shelf-list">
            {shelfItems.map((item) => (
              <li key={item.path}>
                <Link to={item.path}>{item.title}</Link>
                <AmmButton variant="quiet" aria-label={`Remove ${item.title} from reading list`} onClick={() => removeFromShelf(item.path)} label="Remove" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="amm-membership-note">Use <strong>Save</strong> at the top of any essay, Book One chapter, or concept to hold your place here across visits. Your saved list stays on this device and exports with your membership file.</p>
        )}
      </section>

      <details className="amm-account-details amm-study-details" onToggle={(event) => setNotebookOpen(event.currentTarget.open)}>
        <summary>Private study notebook</summary>
        {notebookOpen && (
          <Notebook
            storageKey="amm-member-study-notebook"
            title="Member study notebook"
            fileName="study-notes.txt"
            privacy="Notes stay in this browser tab only and are never transmitted to any server. Save them as a text file whenever you want to keep them."
            prompts={STUDY_PROMPTS}
            labels={{
              save: "Save notes (.txt)",
              clear: "Clear notes",
              confirmClear: "Clear everything",
              keep: "Keep notes",
              saved: "Notes saved.",
              cleared: "Notes cleared.",
            }}
          />
        )}
      </details>

      <p className="amm-membership-note">Public reading remains open. A shared discussion space and manuscript downloads are not available yet.</p>
      <details className="amm-account-details"><summary>Account and privacy</summary><p>Export your account identifier, name, status, join date, and any saved reading list on this device. To request deletion of separately stored work or other records, use <Link to="/contact?purpose=privacy">the privacy contact</Link>.</p><div className="amm-account-actions"><AmmButton label="Export membership details" disabled={busy} onClick={() => void exportDetails()} /><AmmButton label="Sign out" disabled={busy} onClick={() => void signOut()} /></div>
      {user.role === "member" && <div className="amm-membership-close">{closing ? <><p>Close your free membership and end its sessions? Your display name is removed. A one-way email fingerprint and account record remain so you can rejoin; separately stored work and newsletter subscriptions are retained.</p><div className="amm-account-actions"><AmmButton label="Close membership" disabled={busy} onClick={() => void leave()} /><AmmButton label="Keep membership" disabled={busy} onClick={() => setClosing(false)} /></div></> : <AmmButton label="Leave free membership" disabled={busy} onClick={() => setClosing(true)} />}</div>}
      </details>
    </> : <section className="amm-membership-entry" aria-label="Free membership signup">
      {availability?.available ? <AmmButton variant="primary" label="Join or sign in" onClick={() => { setClosed(false); setSignInOpen(true); }} /> : availabilityError ? <p role="alert">Membership signup could not be reached. Please try again later. The <Link to="/amm/editions">writing remains open</Link>.</p> : availability ? <><p>New membership signup is not available right now. Public reading and the reader list remain open.</p><AmmButton label="Sign in to an existing account" onClick={() => setSignInOpen(true)} /></> : <p role="status">Checking membership availability…</p>}
      <p><Link to="/amm/editions#amm-subscribe">Choose AMM email updates</Link> · <Link to="/readers">DOT reader list</Link> · <Link to="/amm/editions">Read without an account</Link></p>
    </section>}
    {error && <p role="alert">{error}</p>}
    {signInOpen && <SignIn membership={availability?.open === true} onClose={() => setSignInOpen(false)} onSignedIn={() => { setSignInOpen(false); void refresh(); }} />}
  </div></AmmShell>;
}
