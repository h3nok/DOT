import { Check, Eye, FilePenLine, RotateCcw, Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { DotCopyField } from "../../../content/editable/dotCopy.js";
import { useSiteContent } from "../../../content/editable/SiteContentProvider";
import type { SiteContentDraft } from "../../../services/SiteContentService";
import { ProseMarkdown } from "../../../shared/ProseMarkdown";
import { AmmButton } from "../../amm/AmmControls";
import { MarkdownManuscriptEditor, type MarkdownManuscriptEditorHandle } from "../components/MarkdownManuscriptEditor";
import { FocusFrame, WriterTools } from "../writer/WriterTools";

const MAX_LENGTH = 4000;

/** One field of page copy: draft privately, publish deliberately, restore the original. */
export function PageFieldEditor({ field, row, onDirty }: { field: DotCopyField; row?: SiteContentDraft; onDirty: (key: string, dirty: boolean) => void }) {
  const { save, revert } = useSiteContent();
  const [value, setValue] = useState(row?.draft_value ?? row?.published_value ?? field.text);
  const [saved, setSaved] = useState(value);
  const [live, setLive] = useState(row?.published_value ?? field.text);
  const [updatedAt, setUpdatedAt] = useState(row?.updated_at ?? null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [preview, setPreview] = useState(false);
  const [focus, setFocus] = useState(false);
  const editor = useRef<MarkdownManuscriptEditorHandle>(null);
  const dirty = value !== saved;
  const unpublished = value.trim() !== live.trim();
  const changed = Boolean(row) && (saved !== field.text || live !== field.text);
  const tooLong = value.length > MAX_LENGTH;

  useEffect(() => {
    onDirty(field.key, dirty);
    return () => onDirty(field.key, false);
  }, [dirty, field.key, onDirty]);

  async function commit(publish: boolean) {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await save(field.key, value, { publish, expectedUpdatedAt: updatedAt });
      if (result) setUpdatedAt(result.updated_at);
      const text = value.trim();
      setSaved(text); setValue(text);
      if (publish) setLive(text);
      setNotice(publish ? "Published on the page." : "Draft saved privately.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save. Your changes remain here.");
    } finally { setBusy(false); }
  }

  async function restore() {
    setBusy(true); setError(""); setNotice("");
    try {
      await revert(field.key);
      setValue(field.text); setSaved(field.text); setLive(field.text); setUpdatedAt(null); setConfirmRestore(false);
      setNotice("Original wording restored on the page.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not restore. Nothing was changed.");
    } finally { setBusy(false); }
  }

  const change = (next: string) => { setValue(next); setNotice(""); };

  return <section className="dot-page-field" aria-label={`${field.group}: ${field.label}`}>
    {field.markdown ? <>
      <div className="dot-page-field-head">
        <label htmlFor={field.key}>{field.label}</label>
        <button type="button" className="writer-tool" aria-pressed={preview} onClick={() => setPreview(open => !open)}>
          {preview ? <FilePenLine aria-hidden="true" /> : <Eye aria-hidden="true" />}<span>{preview ? "Edit" : "Preview"}</span>
        </button>
      </div>
      {preview ? <div className="dot-page-preview"><ProseMarkdown content={value} /></div> : (
        <FocusFrame active={focus} onExit={() => setFocus(false)} className="dot-page-manuscript">
          <WriterTools editor={editor} value={value} savedValue={saved} focus={focus} onFocusChange={setFocus} disabled={busy} />
          <div className="dot-page-editor" id={field.key}>
            <MarkdownManuscriptEditor ref={editor} value={value} ariaLabel={`${field.group}: ${field.label}`} showsMarks={false} onChange={change} />
          </div>
        </FocusFrame>
      )}
    </> : <>
      <div className="intent-field">
        <label htmlFor={field.key}>{field.label}</label>
        <textarea id={field.key} value={value} maxLength={MAX_LENGTH} disabled={busy} rows={Math.min(8, Math.max(2, Math.ceil(value.length / 70)))} onChange={event => change(event.target.value)} />
      </div>
    </>}
    <div className="dot-page-actions">
      {/* Actions appear only when there is something to save or publish; a settled field stays quiet. */}
      {(dirty || unpublished) && <>
        <AmmButton variant="secondary" label="Save draft" icon={<Save />} disabled={busy || !dirty || !value.trim() || tooLong} onClick={() => void commit(false)} />
        <AmmButton variant="primary" label="Publish change" icon={<Check />} disabled={busy || !unpublished || !value.trim() || tooLong} onClick={() => void commit(true)} />
      </>}
      <span className="dot-page-state" data-state={tooLong ? "over" : dirty ? "unsaved" : unpublished ? "draft" : "live"}>{tooLong ? `Too long by ${value.length - MAX_LENGTH} characters` : dirty ? "Unsaved changes" : unpublished ? "Private draft" : "Published wording"}</span>
      {changed && !confirmRestore && <AmmButton variant="quiet" label="Restore original wording" icon={<RotateCcw />} disabled={busy} onClick={() => setConfirmRestore(true)} />}
    </div>
    {confirmRestore && <div className="dot-page-restore" role="group" aria-label="Restore original wording">
      <p>Put the original wording back on the page?</p>
      <blockquote className="dot-page-original">{field.text}</blockquote>
      <div className="dot-page-actions">
        <AmmButton variant="primary" label="Restore it" disabled={busy} onClick={() => void restore()} />
        <AmmButton variant="quiet" label="Keep mine" disabled={busy} onClick={() => setConfirmRestore(false)} />
      </div>
    </div>}
    {unpublished && <details className="dot-page-current"><summary>Currently published</summary><p className="dot-page-original">{live}</p></details>}
    <p role="status" className="dot-page-notice">{notice}</p>{error && <p role="alert" className="dot-page-error">{error}</p>}
  </section>;
}
