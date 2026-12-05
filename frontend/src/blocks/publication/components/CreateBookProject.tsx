import { BookPlus, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { createPublicationProject } from "../../../services/OrchestratorPublicationService";
import { AmmButton } from "../../amm/AmmControls";
import "../../../attention-os/forms/forms.css";

export function CreateBookProject() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const project = await createPublicationProject({ title: title.trim(), type: "book", visibility: "private" });
      navigate(`/studio/${encodeURIComponent(project.id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The project could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void create(event)} className="studio-new-book">
      <div className="intent-field">
        <label htmlFor="new-book-title">New book project</label>
        <input id="new-book-title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={256} disabled={saving} placeholder="Working title" />
      </div>
      <AmmButton type="submit" variant="secondary" disabled={saving || !title.trim()} label="Create private manuscript"
        icon={saving ? <Loader2 className="studio-spin" /> : <BookPlus />} />
      {error && <p role="alert" className="studio-book-error">{error}</p>}
    </form>
  );
}
