import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AMM from "../../../content/amm.json";
import { WRITING_RELEASE_META, WRITING_RSS_NAMESPACE } from "../../../content/publications/writingSnapshot";
import { WritingShareReadiness } from "./WritingShareReadiness";

afterEach(() => vi.unstubAllGlobals());

it("waits for the adopted AMM chapter to reach its original page and both feeds", async () => {
  const slug = "amm-book-chapter-one-the-leech";
  const url = new URL(`/essays/${slug}/`, window.location.origin);
  const rss = (version: number) => `<?xml version="1.0"?><rss xmlns:dot="${WRITING_RSS_NAMESPACE}">
    <channel><item><link>${url.href}</link><dot:release>chapter@${version}</dot:release></item></channel></rss>`;
  let scopedVersion = 2;
  const fetch = vi.fn(async (target: URL) => {
    if (target.pathname === "/feed.xml") return new Response(rss(3));
    if (target.pathname === AMM.feed) return new Response(rss(scopedVersion));
    if (target.href !== url.href) return new Response(null, { status: 404 });
    return new Response(`<!doctype html><head>
      <link rel="canonical" href="${url.href}"><meta name="${WRITING_RELEASE_META}" content="chapter@3">
      <meta property="og:url" content="${url.href}"><meta property="og:image" content="${new URL("/og-image.png", url)}">
      <meta property="og:title" content="Chapter One"><meta property="og:description" content="The public chapter.">
    </head>`);
  });
  vi.stubGlobal("fetch", fetch);
  render(<WritingShareReadiness workId="chapter" route={`/essays/${slug}`} version={3} series={AMM.series} />);

  fireEvent.click(screen.getByRole("button", { name: "Check public release" }));
  expect(await screen.findByText(/yet to catch up/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Copy public link" })).toBeNull();

  scopedVersion = 3;
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByRole("heading", { name: "Ready to share" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Copy public link" })).toBeVisible();
});
