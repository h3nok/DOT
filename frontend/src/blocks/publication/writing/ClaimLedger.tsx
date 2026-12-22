import { claimOriginLabel, groupClaimSources, sourceHref, type LedgerClaim, type LedgerSource } from "../../../content/publications/claimLedger.js";
import { withoutKeyLineMarks } from "../../../attention-os/reader/keyLines";
import type { WritingClaim } from "../../../services/OrchestratorWritingService";
import "./claim-ledger.css";

function References({ sources }: { sources: LedgerSource[] }) {
  return <ul className="claim-ledger-sources">{sources.map((source, index) => {
    const href = sourceHref(source.external_uri);
    return <li key={index}>
      {href ? <a href={href} rel="noreferrer">{source.external_uri}</a> : source.external_uri}
      {source.locator && <span>{source.locator}</span>}
      {source.relation && source.relation !== "cites" && <span>{source.relation}</span>}
    </li>;
  })}</ul>;
}

export function ClaimLedger({ claims, sources }: { claims: LedgerClaim[]; sources?: LedgerSource[] }) {
  const { entries, generalSources } = groupClaimSources(claims, sources);
  if (!entries.length && !generalSources.length) return null;
  return <section id="claim-ledger" className="claim-ledger" aria-label="Claim ledger">
    <h2>Claim ledger</h2>
    <ol>{entries.map(({ claim, sources: references }, index) => <li key={claim.claim_id ?? index}>
      <p className="claim-ledger-kind">{claim.epistemic_level || "Level undeclared"} · {claimOriginLabel(claim.origin)}</p>
      <p className="claim-ledger-statement">{withoutKeyLineMarks(claim.statement)}</p>
      {references.length > 0 && <References sources={references} />}
    </li>)}</ol>
    {generalSources.length > 0 && <section aria-label="Sources"><h3>Sources</h3><References sources={generalSources} /></section>}
  </section>;
}

export function DraftClaimLedger({ claims }: { claims: WritingClaim[] }) {
  const declared: LedgerClaim[] = [];
  const sources: LedgerSource[] = [];
  for (const [index, claim] of claims.entries()) {
    if (!claim.statement.trim()) continue;
    const id = String(index);
    declared.push({ claim_id: id, statement: claim.statement, epistemic_level: claim.level, origin: claim.origin });
    if (claim.origin === "sourced" && claim.source.trim()) {
      sources.push({ claim_id: id, external_uri: claim.source, locator: claim.locator ?? null, relation: "cites" });
    }
  }
  return <ClaimLedger claims={declared} sources={sources} />;
}
