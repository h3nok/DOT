import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { BookOneManuscript, DotBookOneManifest } from "./dotBookOne";

const BOOK = "public/publications/henok/digital-organism-theory";
const manuscript = JSON.parse(readFileSync(`${BOOK}/manuscript-6/manifest.json`, "utf8")) as BookOneManuscript;
const sealed = JSON.parse(readFileSync(`${BOOK}/v5/manifest.json`, "utf8")) as DotBookOneManifest;
const body = (path: string) => readFileSync(`${BOOK}/manuscript-6/${path}`, "utf8");

describe("the manuscript the repository offers to Studio (ADR-0073)", () => {
  it("is a manuscript for the edition after the sealed one, not an edition", () => {
    expect(manuscript.schema_version).toBe("publication.manuscript.v1");
    expect(manuscript.edition).toBe(sealed.release.version + 1);
    expect(manuscript.reader_contract).toEqual({ finite: true, autoplay: false, claim_levels: [] });
  });

  it("lists every section once and in order, each with its file and a kind the reader knows", () => {
    expect(manuscript.sections.map(section => section.order)).toEqual(manuscript.sections.map((_, index) => index));
    expect(new Set(manuscript.sections.map(section => section.slug)).size).toBe(manuscript.sections.length);
    for (const section of manuscript.sections) {
      expect(existsSync(`${BOOK}/manuscript-6/${section.content_path}`), section.slug).toBe(true);
      expect(["preface", "chapter", "coda", "appendix", "glossary", "references"]).toContain(section.kind);
      expect(section.word_count).toBeGreaterThan(0);
    }
    expect(manuscript.extent.chapters).toBe(manuscript.sections.filter(section => section.kind === "chapter").length);
  });

  it("keeps the chapter addresses readers and derived pages already use", () => {
    const sealedChapters = sealed.sections.filter(section => section.kind === "chapter").map(section => section.slug);
    for (const section of manuscript.sections.filter(item => item.kind === "chapter")) {
      expect(sealedChapters).toContain(section.slug);
    }
    expect(manuscript.sections[0].slug).toBe("preface");
  });

  it("carries text only: the title lives in the manifest, and no raw HTML or straight quotes remain", () => {
    for (const section of manuscript.sections) {
      const text = body(section.content_path);
      expect(/^# /m.test(text), `${section.slug} has a title line`).toBe(false);
      // An address in angle brackets is a Markdown link, not HTML.
      const prose = text.replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, "").replace(/<https?:\/\/[^>\s]+>/g, "");
      expect(/<[a-z][^>]*>/i.test(prose), `${section.slug} has raw HTML`).toBe(false);
      expect(/['"]/.test(text), `${section.slug} has straight quotes`).toBe(false);
    }
  });

  // AGENTS.md, "Theory fidelity — author-confirmed".
  it("labels T × E as Speculation wherever it appears and never calls T or E capacities of Big C", () => {
    for (const section of manuscript.sections) {
      const text = body(section.content_path);
      for (const paragraph of text.split(/\n{2,}/)) {
        if (/T\s*×\s*E/.test(paragraph)) expect(/speculat/i.test(paragraph), `${section.slug}: ${paragraph.slice(0, 80)}`).toBe(true);
      }
      expect(text).not.toMatch(/Big C\[T,\s*E\]/);
      expect(text).not.toMatch(/capacit(y|ies) of Big C/i);
      expect(text).not.toMatch(/Little c (is|lives|sits) (inside|within) RF/);
    }
  });

  it("shows each figure in the section that names it, and cites only references it lists", () => {
    expect(manuscript.figures?.map(figure => figure.number)).toEqual((manuscript.figures ?? []).map((_, index) => index + 1));
    for (const figure of manuscript.figures ?? []) {
      const shown = manuscript.sections.find(section => section.slug === figure.section);
      expect(shown, figure.id).toBeDefined();
      expect(body(shown!.content_path)).toContain(`/v5/${figure.src}`);
      expect(existsSync(`${BOOK}/v5/${figure.src}`), figure.src).toBe(true);
    }
    const listed = new Set(Array.from(body("sections/references.md").matchAll(/^### Reference (\d+)\s*$/gm), match => Number(match[1])));
    expect(listed.size).toBe(manuscript.extent.references);
    for (const section of manuscript.sections) {
      for (const cited of body(section.content_path).matchAll(/references#reference-(\d+)\)/g)) {
        expect(listed.has(Number(cited[1])), `${section.slug} cites reference ${cited[1]}`).toBe(true);
      }
    }
  });
});
