import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { emptyClaim, type WritingClaim } from "../../../services/OrchestratorWritingService";

const field = "min-h-10 w-full rounded-[var(--primitive-radius-field,0.5rem)] border border-[color:var(--public-rule)] bg-background px-3 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:border-[color:var(--public-rust)]";

export function WritingClaimsEditor({ claims, onChange, onFindPassage, disabled }: { claims: WritingClaim[]; onChange: (claims: WritingClaim[]) => void; onFindPassage: (statement: string) => boolean; disabled: boolean }) {
  const [missing, setMissing] = useState<number | null>(null);
  function change(index: number, update: Partial<WritingClaim>) {
    setMissing(null);
    onChange(claims.map((claim, position) => position === index ? { ...claim, ...update } : claim));
  }
  return (
    <section aria-label="Material claims" className="mt-10 border-t border-[color:var(--public-rule)] pt-6">
      <h2 className="text-lg font-semibold">Material claims</h2>
      <p className="writing-hint">Choose what each statement asserts and where it comes from. You can save unfinished notes privately.</p>
      {claims.map((claim, index) => (
        <fieldset key={index} disabled={disabled} className="mt-5 border-b border-[color:var(--public-rule)] pb-5">
          <legend className="text-sm font-semibold">Claim {index + 1}</legend>
          <label className="mt-2 block text-xs">Statement
            <textarea value={claim.statement} maxLength={10000} onChange={(event) => change(index, { statement: event.target.value })} className={`${field} mt-2 min-h-20 py-2 [field-sizing:content] resize-y`} />
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs">Claim level
              <select id={`writing-claim-level-${index}`} value={claim.level} onChange={(event) => change(index, { level: event.target.value as WritingClaim["level"] })} className={`${field} mt-2`}>
                <option value="">Choose a level</option>
                {["Observation", "Model", "Hypothesis", "Speculation"].map((level) => <option key={level}>{level}</option>)}
              </select>
            </label>
            <label className="text-xs">Provenance
              <select value={claim.origin} onChange={(event) => change(index, { origin: event.target.value as WritingClaim["origin"] })} className={`${field} mt-2`}>
                <option value="author_originated">Author-originated</option><option value="sourced">Sourced</option><option value="no_external_source">No external source</option>
              </select>
            </label>
          </div>
          {claim.origin === "sourced" && <div className="writing-field-row mt-3">
            <label>Source URL
              <input type="url" value={claim.source} maxLength={2048} onChange={event => change(index, { source: event.target.value })} className={`${field} mt-2`} />
            </label>
            <label>Page, section, or figure (optional)
              <input value={claim.locator ?? ""} maxLength={512} onChange={event => change(index, { locator: event.target.value })} className={`${field} mt-2`} />
            </label>
          </div>}
          <div className="writing-claim-actions">
            {claim.statement.trim() && <button type="button" className="writing-text-button" onClick={() => setMissing(onFindPassage(claim.statement.trim()) ? null : index)}>Find in manuscript</button>}
            <button type="button" onClick={() => { setMissing(null); onChange(claims.filter((_, position) => position !== index)); }} className="inline-flex items-center justify-center text-muted-foreground" title={`Remove claim ${index + 1}`} aria-label={`Remove claim ${index + 1}`}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {missing === index && <p role="status" className="writing-hint">The current manuscript has no exact match for this statement.</p>}
        </fieldset>
      ))}
      <button type="button" disabled={disabled || claims.length >= 100} onClick={() => onChange([...claims, emptyClaim()])} className="dot-pill mt-4"><Plus className="h-4 w-4" aria-hidden="true" />Add claim</button>
    </section>
  );
}
