import { FileInput } from "lucide-react";
import { useRef, useState, type ChangeEvent, type RefObject } from "react";
import type { MarkdownManuscriptEditorHandle } from "../components/MarkdownManuscriptEditor";
import { MANUSCRIPT_TEXT_TYPES, MAX_MANUSCRIPT_SIZE, readManuscriptFragment } from "../writing/manuscriptText";

interface Props {
  editor: RefObject<MarkdownManuscriptEditorHandle | null>;
  value: string;
  sizeUnit: "bytes" | "characters";
  disabled?: boolean;
}

export function InsertManuscriptFile({ editor, value, sizeUnit, disabled }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const currentValue = useRef(value);
  currentValue.current = value;
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  async function insert(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    const target = editor.current;
    if (!file || !target || reading || disabled) return;
    const selection = target.getSelection();
    setReading(true);
    setNotice(null);
    try {
      const { text, hasMetadata } = await readManuscriptFragment(file);
      if (!input.isConnected || input.disabled) return;
      const range = target.getSelection();
      if (editor.current !== target || currentValue.current !== value || range.start !== selection.start || range.end !== selection.end) {
        throw new Error("The manuscript or selection changed. Place the cursor and choose the file again.");
      }
      const next = value.slice(0, range.start) + text + value.slice(range.end);
      const exceedsLimit = sizeUnit === "bytes"
        ? new TextEncoder().encode(next).length > MAX_MANUSCRIPT_SIZE
        : next.length > MAX_MANUSCRIPT_SIZE && Array.from(next).length > MAX_MANUSCRIPT_SIZE;
      if (exceedsLimit) throw new Error("This passage would exceed the manuscript size limit. Choose a shorter passage.");
      target.insertAtSelection(() => text, "input.paste");
      target.focus();
      setNotice({ text: hasMetadata ? `Inserted the body of ${file.name}. File metadata was skipped.` : `Inserted ${file.name}.` });
    } catch (reason) {
      if (input.isConnected) setNotice({ error: true, text: reason instanceof Error ? reason.message : "The file could not be read." });
    } finally {
      if (input.isConnected) setReading(false);
    }
  }

  return <>
    <button type="button" className="writer-tool" disabled={disabled || reading}
      title="Insert Markdown or text at the cursor, or replace the selected text"
      onClick={() => picker.current?.click()}>
      <FileInput aria-hidden="true" />{reading ? "Reading file…" : "Insert file"}
    </button>
    <input ref={picker} hidden type="file" accept={MANUSCRIPT_TEXT_TYPES} disabled={disabled}
      aria-label="File to insert" onChange={event => void insert(event)} />
    {notice && <p className="writer-status writer-file-status" role={notice.error ? "alert" : "status"}>{notice.text}</p>}
  </>;
}
