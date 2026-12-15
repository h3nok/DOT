/** Old editions and work-level references have no recorded claim association. */
export function groupClaimSources(claims, sources = []) {
  const entries = claims.map(claim => ({ claim, sources: [] }));
  const byId = new Map(entries.filter(entry => entry.claim.claim_id).map(entry => [entry.claim.claim_id, entry]));
  const generalSources = [];
  for (const source of sources) {
    const entry = source.claim_id && byId.get(source.claim_id);
    if (entry) entry.sources.push(source);
    else generalSources.push(source);
  }
  return { entries, generalSources };
}

export function claimOriginLabel(origin) {
  if (origin === "sourced") return "Sourced";
  if (origin === "author_originated") return "Author-originated";
  if (origin === "no_external_source") return "No external source";
  return "Provenance undeclared";
}

export function sourceHref(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch { /* A non-web reference can still be read as plain text. */ }
  return null;
}
