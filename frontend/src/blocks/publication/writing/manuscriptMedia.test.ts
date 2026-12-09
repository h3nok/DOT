import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyPresentation, type WritingDraft } from "../../../services/OrchestratorWritingService";
import { artworkPath, importArtwork } from "./manuscriptMedia";

let picture = { width: 1200, height: 800 };
let encoded: (type: string, quality: number) => Blob | null = () => null;

class FakeImage {
  naturalWidth = 0; naturalHeight = 0;
  onload: (() => void) | null = null; onerror: (() => void) | null = null;
  set src(_value: string) { this.naturalWidth = picture.width; this.naturalHeight = picture.height; queueMicrotask(() => this.onload?.()); }
}

const draft = (body = ""): WritingDraft => ({ title: "A letter", summary: "", body, presentation: emptyPresentation(), assets: [] });
const file = (name: string, bytes: number, type = "image/jpeg") => new File([new Uint8Array(bytes)], name, { type });

beforeEach(() => {
  picture = { width: 1200, height: 800 };
  encoded = () => null;
  vi.stubGlobal("Image", FakeImage);
  URL.createObjectURL = vi.fn(() => `blob:${Math.random()}`);
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ clearRect: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn() } as never);
  HTMLCanvasElement.prototype.toBlob = function (callback: BlobCallback, type?: string, quality?: number) { callback(encoded(type ?? "image/png", quality ?? 1)); };
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("artworkPath", () => {
  it("turns camera, phone and screenshot names into publishable paths", () => {
    expect(artworkPath("IMG_4521.JPG")).toBe("img_4521.jpg");
    expect(artworkPath("Screenshot 2026-12-09 at 2.15.03 PM.png")).toBe("screenshot-2026-12-09-at-2-15-03-pm.png");
    expect(artworkPath("Café Photo.jpeg")).toBe("cafe-photo.jpeg");
    expect(artworkPath("---.webp")).toBe("image.webp");
    expect(artworkPath("Letters/Mother 1.png")).toBe("letters/mother-1.png");
  });
});

describe("importArtwork", () => {
  it("attaches an image whatever its original name", async () => {
    const { assets, notes } = await importArtwork([file("IMG_4521.JPG", 200_000)], draft());
    expect(assets).toMatchObject([{ path: "img_4521.jpg", width: 1200, height: 800, bytes: 200_000 }]);
    expect(assets[0].data_base64).toBeTruthy();
    expect(notes).toEqual([]);
  });

  it("keeps the path the manuscript already names", async () => {
    const { assets } = await importArtwork([file("Map.PNG", 100_000, "image/png")], draft("![A map](figures/map.png)"));
    expect(assets[0].path).toBe("figures/map.png");
  });

  it("reduces a phone photo that is over 750 KB", async () => {
    picture = { width: 4032, height: 3024 };
    encoded = (type, quality) => (quality < 0.8 ? new Blob([new Uint8Array(500_000)], { type }) : new Blob([new Uint8Array(900_000)], { type }));
    const { assets, notes } = await importArtwork([file("Photo.JPG", 3_200_000)], draft());
    expect(assets).toMatchObject([{ path: "photo.jpg", width: 2400, height: 1800, bytes: 500_000 }]);
    expect(notes[0]).toContain("reduced to 2400 × 1800");
  });

  it("renames a reduced screenshot to the format it was written in", async () => {
    picture = { width: 2880, height: 1800 };
    encoded = type => (type === "image/webp" ? new Blob([new Uint8Array(400_000)], { type: "image/png" }) : new Blob([new Uint8Array(400_000)], { type }));
    const { assets } = await importArtwork([file("Screen Shot.png", 2_000_000, "image/png")], draft());
    expect(assets[0].path).toBe("screen-shot.jpg");
  });

  it("explains when an image cannot be reduced", async () => {
    picture = { width: 4000, height: 3000 };
    encoded = type => new Blob([new Uint8Array(900_000)], { type });
    await expect(importArtwork([file("huge.jpg", 5_000_000)], draft())).rejects.toThrow("could not be reduced under 750 KB");
  });

  it("refuses formats the site cannot publish", async () => {
    await expect(importArtwork([file("photo.heic", 100_000, "image/heic")], draft())).rejects.toThrow("choose a PNG, JPEG or WebP image");
  });
});
