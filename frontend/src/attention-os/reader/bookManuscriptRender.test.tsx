import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BookMarkdown } from "./BookMarkdown";
import type { BookOneManuscript } from "../../content/publications/dotBookOne";

const ROOT = "public/publications/henok/digital-organism-theory/manuscript-6";
const manuscript = JSON.parse(readFileSync(`${ROOT}/manifest.json`, "utf8")) as BookOneManuscript;

// ADR-0073: what Studio loads is what readers will be given, so the Reader must be able to set every section.
describe("the Reader sets the manuscript the repository offers to Studio", () => {
  it.each(manuscript.sections.map(section => [section.slug, section.content_path] as const))(
    "%s renders with its headings and without a mathematics error",
    (_slug, path) => {
      const content = readFileSync(`${ROOT}/${path}`, "utf8");
      const { container } = render(<BookMarkdown content={content} />);
      expect(container.querySelector(".katex-error")).toBeNull();
      expect(container.textContent?.length ?? 0).toBeGreaterThan(content.length * 0.6);
      const headings = (content.match(/^#{2,4} .+$/gm) ?? []).length;
      expect(container.querySelectorAll("h2, h3, h4").length).toBe(headings);
    },
    30_000,
  );

  it("sets every displayed equation and every symbol in running text", () => {
    const chapter = readFileSync(`${ROOT}/sections/reality-frames.md`, "utf8");
    const { container } = render(<BookMarkdown content={chapter} />);
    expect(container.querySelectorAll(".katex-display").length).toBe((chapter.match(/^\$\$\s*$/gm) ?? []).length / 2);
    expect(container.textContent).not.toMatch(/\$[A-Za-z\\]/);
  }, 30_000);
});
