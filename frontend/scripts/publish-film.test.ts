import { describe, expect, it } from "vitest";

import { extractProbeMetadata, parsePublishArgs } from "./publish-film.mjs";

describe("publish-film CLI (ADR-0070)", () => {
  it("parses explicit single-file publish flags and placement slot", () => {
    const parsed = parsePublishArgs([
      "/tmp/The-Missing-Witness-v18.mp4",
      "--slug",
      "the-missing-witness",
      "--captions",
      "/tmp/witness.en.srt",
      "--place",
      "academy_lead",
      "--surface",
      "both",
      "--kind",
      "Visual essay",
    ]);

    expect(parsed).toMatchObject({
      videoPath: "/tmp/The-Missing-Witness-v18.mp4",
      slug: "the-missing-witness",
      captionsPath: "/tmp/witness.en.srt",
      place: "academy_lead",
      surface: "both",
      kind: "Visual essay",
      publish: true,
      localOnly: false,
    });
  });

  it("rejects unknown placement slots or missing slugs", () => {
    expect(() => parsePublishArgs(["/tmp/video.mp4"])).toThrow(/--slug/);
    expect(() =>
      parsePublishArgs([
        "/tmp/video.mp4",
        "--slug",
        "dot-trailer",
        "--place",
        "sidebar_autoplay",
      ]),
    ).toThrow(/Invalid --place/);
  });

  it("extracts dimensions, duration, and embedded ffmetadata chapters", () => {
    const probed = extractProbeMetadata({
      streams: [{ codec_type: "video", width: 1920, height: 1080 }],
      format: { duration: "1163.834" },
      chapters: [
        { start_time: "0.000", end_time: "68.000", tags: { title: "Prologue" } },
        {
          start_time: "68.000",
          end_time: "230.790",
          tags: { title: "The Apple and the Tree" },
        },
      ],
    });

    expect(probed).toEqual({
      width: 1920,
      height: 1080,
      durationSeconds: 1163.83,
      chapters: [
        { id: "ch-00", number: "00", title: "Prologue", start: 0, end: 68 },
        {
          id: "ch-01",
          number: "01",
          title: "The Apple and the Tree",
          start: 68,
          end: 230.79,
        },
      ],
    });
  });

  it("reads a numbered chapter name without repeating its number", () => {
    const { chapters } = extractProbeMetadata({
      streams: [{ codec_type: "video", width: 1920, height: 1080 }],
      format: { duration: "20" },
      chapters: [
        { start_time: "0", end_time: "5", tags: { title: "Prologue" } },
        { start_time: "5", end_time: "10", tags: { title: "01  The Apple and the Tree · The Faith We Practice" } },
        { start_time: "10", end_time: "20", tags: { title: "300,000 Years" } },
      ],
    });

    expect(chapters.map(({ number, title, subtitle }) => [number, title, subtitle])).toEqual([
      ["00", "Prologue", undefined],
      ["01", "The Apple and the Tree", "The Faith We Practice"],
      ["02", "300,000 Years", undefined],
    ]);
  });
});
