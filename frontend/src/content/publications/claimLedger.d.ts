export interface LedgerClaim {
  claim_id?: string;
  statement: string;
  epistemic_level: string;
  origin: string;
}
export interface LedgerSource {
  claim_id?: string | null;
  external_uri: string;
  locator: string | null;
  relation: string;
}
export function groupClaimSources(claims: LedgerClaim[], sources?: LedgerSource[]): {
  entries: { claim: LedgerClaim; sources: LedgerSource[] }[];
  generalSources: LedgerSource[];
};
export function claimOriginLabel(origin: string): string;
export function sourceHref(value: string): string | null;
