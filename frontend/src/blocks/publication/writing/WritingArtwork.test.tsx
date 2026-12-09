import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { emptyPresentation, type WritingDraft } from "../../../services/OrchestratorWritingService";
import { WritingArtwork } from "./WritingArtwork";

class FakeImage {
  naturalWidth = 800; naturalHeight = 600;
  onload: (() => void) | null = null;
  set src(_value: string) { queueMicrotask(() => this.onload?.()); }
}

const draft: WritingDraft = { title: "A letter", summary: "", body: "Dear reader,", presentation: emptyPresentation(), assets: [] };
const add = (name: string) => fireEvent.change(screen.getByLabelText("Add images"), { target: { files: [new File([new Uint8Array(1000)], name, { type: "image/jpeg" })] } });

beforeEach(() => {
  vi.stubGlobal("Image", FakeImage);
  URL.createObjectURL = vi.fn(() => "blob:artwork");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

describe("WritingArtwork", () => {
  it("says what was attached and how to place it, beside the button", async () => {
    const onChange = vi.fn();
    render(<WritingArtwork draft={draft} disabled={false} onChange={onChange} onInsert={vi.fn()} onImport={vi.fn()} onBusy={vi.fn()} />);
    add("IMG_0001.JPG");
    expect(await screen.findByRole("status")).toHaveTextContent("Attached img_0001.jpg. Describe it below, then choose Insert in text");
    expect(onChange).toHaveBeenCalledWith({ assets: [expect.objectContaining({ path: "img_0001.jpg" })] });
  });

  it("shows a refusal beside the button instead of at the top of the page", async () => {
    render(<WritingArtwork draft={draft} disabled={false} onChange={vi.fn()} onInsert={vi.fn()} onImport={vi.fn()} onBusy={vi.fn()} />);
    add("photo.heic");
    expect(await screen.findByRole("alert")).toHaveTextContent("photo.heic: choose a PNG, JPEG or WebP image under 40 MB.");
  });
});
