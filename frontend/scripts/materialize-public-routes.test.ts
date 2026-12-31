import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  AUTHOR,
  AUTHOR_PROFILE,
  DOCTRINE_CONCEPTS,
  AMM_FEATURED_WRITING_KEY,
  FEATURED_WRITING_KEY,
  RELEASE_MANIFEST,
  feedEntries,
  featuredForHome,
  jsonFeed,
  llmsTxt,
  SITE_URL,
  fetchNativeWriting,
  fetchPublishedSiteCopy,
  publicRoutes,
  renderMarkdown,
  renderRoute,
  resolveLiveBook,
  robotsTxt,
  rootDocument,
  rssXml,
  saveTitleCards,
  sitemapXml,
  storeCopies,
  // The build script is plain ESM so it can run against `dist/` on bare Node.
  // @ts-expect-error -- no declarations; this test is the contract instead.
} from "./materialize-public-routes.mjs";
// @ts-expect-error -- plain ESM, shared with the Vite plugin.
import { parseEssay } from "./essays.mjs";
import { doctrineNodes } from "../src/content/doctrine/doctrineData";
import { siteConfig } from "../src/content/site.config";
import { builder, builderProjects, career, projectInquiryHref, resumeHref } from "../src/content/builder";
import AMM from "../src/content/amm.json";
import AMM_MODEL from "../src/content/amm-model.json";
import AMM_MEDIA from "../src/content/amm-media.json";
import { WRITING_RELEASE_META, WRITING_RSS_NAMESPACE } from "../src/content/publications/writingSnapshot";
import ACADEMY from "../src/content/academy/landing.json";
import { READING_PATHS } from "../src/attention-os/reader/readingPaths";

interface PublicRoute {
  route: string;
  title: string;
  description: string;
  image?: string;
  ogType?: string;
  noindex?: boolean;
  canonicalRoute?: string;
  lastmod?: string;
  prerender?: string;
  structuredData: { "@context": string; "@graph": Record<string, unknown>[] };
}

const manifest = JSON.parse(readFileSync(RELEASE_MANIFEST, "utf8"));
const routes: PublicRoute[] = await publicRoutes(manifest);

const nodeOfType = (route: PublicRoute, type: string) =>
  route.structuredData["@graph"].find((node) => node["@type"] === type);

/** As the materializer escapes text: ampersands, quotes and angle brackets, not apostrophes. */
const escapeForHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

describe("public route metadata", () => {
  it("points the retired Community address to Contact, out of search", () => {
    const community = routes.find(route => route.route === "/community")!;
    expect(community.canonicalRoute).toBe("/contact");
    expect(community.noindex).toBe(true);
    expect(community.prerender).toContain('href="/contact"');
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("https://dotheory.org/community/");
    expect(rootDocument(shell, manifest)).not.toContain('href="/community"');
  });
  it("gives the homepage film an address of its own, with its own preview and words", () => {
    const film = routes.find(route => route.route === "/film")!;
    expect(film.canonicalRoute).toBeUndefined();
    expect(film.noindex).toBeFalsy();
    expect(film.image).toBe("/og/film.png");
    expect(film.description).toMatch(/seventeen concepts/);
    expect(film.prerender).toContain("We go to work. We pay bills. We scroll. We compete.");
    expect(film.prerender).toContain("DOT proposes: It proposes that your living body is your interface to a Reality Frame, a shared world of rules and consequences, not the whole of what you are.");
    expect(film.prerender).toContain("A school of thought for examining experience and expanding awareness.");
    expect(film.prerender).not.toContain("<h3>The struggle</h3>");
    for (const concept of DOCTRINE_CONCEPTS as { id: string }[]) {
      expect(film.prerender).toContain(`href="/doctrine/${concept.id}"`);
    }
    expect(film.prerender).toContain('href="/book/digital-organism-theory"');
    expect(sitemapXml(routes, manifest.release.updated_at)).toContain("https://dotheory.org/film/");
  });
  it("publishes the figures behind Chapter Two, and sends the folded companion pages to their chapters", async () => {
    const revised: PublicRoute[] = await publicRoutes(manifest, { siteContent: { "amm.power.figurestitle": "<strong>Owner’s figures title</strong>" } });
    const figures = revised.find(route => route.route === AMM.power.figuresRoute)!;
    expect(figures.noindex).toBeFalsy();
    expect(figures.prerender).toContain("<h1>&lt;strong&gt;Owner’s figures title&lt;/strong&gt;</h1>");
    expect(figures.prerender).not.toContain("<strong>Owner’s figures title</strong>");
    // Four sourced screens and their sources; the argument itself lives in Chapter Two (the author, 2026-11-18).
    for (const id of ["wealth", "equity", "savings", "housing", "sources"]) expect(figures.prerender).toContain(`id="${id}"`);
    for (const id of ["organized-power", "income", "necessity", "choices", "powers", "enters", "anchor", "next"]) expect(figures.prerender).not.toContain(`id="${id}"`);
    for (const figure of ["<strong>2.5%</strong>", "<td>31.6%</td>", "<strong>50.2%</strong>", "<strong>1.1%</strong>", "<strong>$32 trillion</strong>", "<strong>446,000</strong>", "<td>22%</td>"]) expect(figures.prerender).toContain(figure);
    expect(figures.prerender).toContain(AMM_MODEL.power.housing.caveat.text);
    expect(figures.prerender).toContain(`<a href="/essays/${AMM.chapterSection.chapters[1].id}">${AMM.power.figuresBack}</a>`);
    expect(figures.prerender).not.toMatch(/<(form|input|textarea)\b/);
    const sitemap = sitemapXml(revised, manifest.release.updated_at);
    expect(sitemap).toContain(`${AMM.power.figuresRoute}/</loc>`);
    // Reached from the home's screen on the oligarchy, and from every AMM footer.
    const home = revised.find(route => route.route === "/amm")!;
    const homeHtml = home.prerender ?? "";
    const anatomy = homeHtml.slice(homeHtml.indexOf('id="amm-anatomy"'), homeHtml.indexOf('id="amm-feeding"'));
    expect(anatomy).toContain(`<a href="${AMM.power.figuresRoute}">${AMM.model.figuresLink}</a>`);
    expect(home.prerender).toContain(`<a href="${AMM.power.figuresRoute}">${AMM.power.figuresNav}</a>`);
    // The former companion pages keep their addresses, out of search, each pointing to its chapter.
    const moved: [string, string][] = [
      ...["/amm/power", "/amm/money", "/amm/money/ownership", "/amm/money/alternatives", "/amm/capital"].map((path): [string, string] => [path, AMM.chapterSection.chapters[1].id]),
      [AMM.reflect.route, AMM.chapterSection.chapters[2].id],
    ];
    for (const [path, chapter] of moved) {
      const page = revised.find(route => route.route === path)!;
      expect(page.noindex).toBe(true);
      expect(page.canonicalRoute).toBe(`/essays/${chapter}`);
      expect(page.prerender).toContain(`href="/essays/${chapter}"`);
      expect(sitemap).not.toContain(`${path}/</loc>`);
    }
    for (const page of revised.filter(route => route.prerender?.includes("<footer>") && route.route.startsWith("/amm"))) {
      expect(page.prerender).not.toContain(`href="${AMM.reflect.route}"`);
      expect(page.prerender).not.toContain('href="/amm/power"');
    }
  });
  it("builds the inquirer's page without JavaScript: model, levels, definitions, method, tests, records, concepts and citations", () => {
    const inquiry = routes.find(route => route.route === AMM.inquiry.route)!;
    expect(inquiry.noindex).toBeFalsy();
    expect(inquiry.prerender).toContain(`<h1 id="inquiry-title">${AMM.inquiry.title}</h1>`);
    for (const id of ["inquiry-model", "inquiry-levels", "inquiry-terms", "inquiry-method", "inquiry-notebook", "inquiry-weaken", "inquiry-change", "inquiry-records", "inquiry-dot", "inquiry-cite"]) expect(inquiry.prerender).toContain(`id="${id}"`);
    for (const level of AMM_MODEL.levels.items) expect(inquiry.prerender).toContain(level.definition);
    for (const term of AMM_MODEL.terms) expect(inquiry.prerender).toContain(`id="term-${term.id}"`);
    for (const record of AMM_MODEL.records) expect(inquiry.prerender).toContain(`href="${record.href}"`);
    expect(inquiry.prerender).toContain('href="/doctrine/fear-gating"');
    expect(inquiry.prerender).toContain("Henok Ghebrechristos. “Chapter One: The Leech — The Attitude of Dominance.” The American Millennial Manifesto. Working book, version 1.1. November 3, 2026. https://dotheory.org/essays/amm-book-chapter-one-the-leech");
    // The notebook needs JavaScript; without it the questions remain, and nothing asks for input.
    for (const step of AMM_MODEL.method.steps) expect(inquiry.prerender).toContain(step.prompt.text);
    expect(inquiry.prerender).not.toMatch(/<(form|input|textarea)\b/);
    expect(sitemapXml(routes, manifest.release.updated_at)).toContain(`${AMM.inquiry.route}/</loc>`);
  });
  it("keeps both driver scenarios and the painting guide available in the optional inquiry example without JavaScript", () => {
    const inquiry = routes.find(route => route.route === AMM.inquiry.route)!;
    const doc = new DOMParser().parseFromString(inquiry.prerender ?? "", "text/html");
    const study = doc.querySelector("#inquiry-method details#inquiry-example")!;
    expect(study.hasAttribute("open")).toBe(false);
    expect(study.querySelector(":scope > summary")?.textContent).toContain(AMM.model.studyTitle);
    expect(study.textContent).toContain(AMM.model.studyPremise);
    expect(study.querySelector(`a[href="${AMM.analysis.lineageRoute}"]`)?.textContent).toBe(`DOT · ${AMM.model.dotExperience}`);
    expect(study.querySelector(`a[href="${AMM.introduction.route}#from-an-individual-loop-to-a-shared-world"]`)?.textContent).toBe(`AMM · ${AMM.model.ammExperience}`);
    expect(study.querySelector("figure img")?.getAttribute("src")).toBe("/amm/media/reflect/host-and-winch-1024.webp");
    expect(study.querySelector("figure a")?.getAttribute("href")).toBe(AMM_MEDIA.reflect["host-and-winch"].full);
    expect(study.querySelector("figure figcaption")?.textContent).toContain(AMM.reflect.disclosure);
    const detailByLabel = (label: string) => [...study.querySelectorAll("details")].find(detail => detail.querySelector("summary")?.textContent === label)!;
    const loadGuide = detailByLabel(AMM.model.loadAction);
    expect(loadGuide.querySelector("h3")?.textContent).toBe(AMM.model.loadTitle);
    expect(loadGuide.querySelector("p")?.textContent).toBe(AMM.model.loadCaption);
    expect([...loadGuide.querySelectorAll("dt")].map(item => item.textContent)).toEqual(AMM.model.loadGuide.map(point => point.label));
    expect([...loadGuide.querySelectorAll("dd")].map(item => item.textContent)).toEqual(AMM.model.loadGuide.map(point => point.meaning));
    expect([...study.querySelectorAll(":scope > ol li")].map(item => item.textContent)).toEqual(AMM.model.studySteps.map(step => `${step.term} ${step.line}`));
    const protectedSteps = detailByLabel(AMM.model.protectAction).querySelectorAll("ol li");
    expect([...protectedSteps].map(item => item.textContent)).toEqual(AMM.model.studySteps.map(step => `${step.term} ${step.protectedLine}`));
    expect([...study.querySelectorAll(":scope > dl dt")].map(item => item.textContent)).toEqual([AMM.model.predictionLabel, AMM.model.challengeLabel]);
    expect([...study.querySelectorAll(":scope > dl dd")].map(item => item.textContent)).toEqual([AMM.model.prediction, AMM.model.challenge]);
    expect(study.querySelector('a[href="#inquiry-records"]')?.textContent).toBe(AMM.model.testAction);
  });
  it("materializes only published AMM copy and keeps its editor out of search", async () => {
    const revised: PublicRoute[] = await publicRoutes(manifest, { siteContent: {
      "amm.headline.0": "Retired headline override", "amm.home.premise": "Retired opening paragraph.",
      "amm.model.herotitle": "A published opening.", "amm.model.heroline": "Retired opening line.",
      "amm.opening.warning": "A published introduction.", "amm.model.herocontext": "A published context.",
      "amm.description": "Retired description.", "amm.opening.description": "Published description.",
      "amm.model.thesisaction": "Published manifesto link",
      "amm.model.thesissociety": "Retired purpose.", "amm.declaration.society": "Published purpose.",
      "amm.declaration.reject": "Reject <this> & that.", "amm.model.mythquestion": "A published question?",
      "amm.model.erosionreply": "A published reply.", "amm.model.revolutionpractice": "A published practice.",
      "amm.model.heromessage": "Retired message to the citizen.",
      "amm.model.thesisinverts": "Retired inversion line.", "amm.model.thesismyth": "Retired myth line.",
      "amm.model.studysteps.1.line": "A published expectation.", "amm.model.challenge": "A published counterexample.",
      "amm.model.studysteps.1.protectedline": "A published expectation with protection.",
      "amm.model.loadguide.0.meaning": "A published detail from the painting.",
      "amm.heroaction": "Retired reading link", "amm.opening.chapteroneaction": "Published reading invitation",
      "amm.model.readdiagnosis": "Published diagnosis link", "amm.model.booktitle": "<script>unsafe</script>",
      "amm.power.figuresintro": "Published figures introduction",
      "amm.home.thesis.worth": "Human-edited thesis conviction.",
      "amm.model.inversionquestion": "A published reader question?",
      "amm.home.inversion.line1": "A published driver example.",
      "amm.home.inversion.line2": "A published second line.",
      "amm.chaptersection.chapters.amm-book-chapter-two-the-anatomy-of-dominance.line": "An edited line for Chapter Two.",
    } });
    const amm = revised.find(route => route.route === "/amm")!;
    // Current Studio slots apply to the opening, verified book passages and testable model.
    expect(amm.description).toBe("Published description.");
    expect(amm.prerender).toContain('<a href="#amm-thesis">Published manifesto link</a>');
    expect(amm.prerender).toContain("<h1>A published opening.</h1><p>A published introduction.</p><p>A published context.</p>");
    expect(amm.prerender).not.toContain("Retired opening line.");
    expect(amm.prerender).not.toContain("Retired purpose.");
    expect(amm.prerender).toContain("<li>Reject &lt;this&gt; &amp; that.</li>");
    expect(amm.prerender).toContain("<li>Published purpose.</li>");
    expect(amm.prerender).toContain("<p>A published question?</p>");
    expect(amm.prerender).toContain("<p>A published reply.</p>");
    expect(amm.prerender).toContain("<p>A published practice.</p>");
    expect(amm.prerender).not.toContain("Retired inversion line.");
    expect(amm.prerender).not.toContain("Retired myth line.");
    const inquiry = revised.find(route => route.route === AMM.inquiry.route)!;
    for (const line of ["A published expectation.", "A published expectation with protection.", "A published detail from the painting.", "A published counterexample."]) {
      expect(inquiry.prerender).toContain(line);
      expect(amm.prerender).not.toContain(line);
    }
    expect(inquiry.prerender).toContain(escapeForHtml(AMM.model.prediction));
    expect(amm.prerender).toContain("Human-edited thesis conviction.");
    expect(amm.prerender).toContain("<p>A published reader question?</p><p>A published driver example.</p><p>A published second line.</p>");
    expect(amm.prerender).not.toContain("Retired message to the citizen.");
    expect(amm.prerender).not.toContain("Retired headline override");
    expect(amm.prerender).not.toContain("Retired opening paragraph.");
    expect(amm.prerender).not.toContain("Retired reading link");
    expect(amm.prerender).toContain(`href="${AMM.introduction.route}">Published reading invitation`);
    // Published labels and chapter lines share the owner editor's stable keys.
    expect(amm.prerender).toContain(`<a href="/essays/${AMM.chapterSection.chapters[2].id}#3-the-inversion-in-practice">Published diagnosis link</a>`);
    expect(revised.find(route => route.route === "/amm/editions")!.prerender).toContain("An edited line for Chapter Two.");
    // One reading action; the figures stay on their own page.
    expect(amm.prerender).not.toContain(AMM.reading.prereqTitle);
    expect(amm.prerender).not.toContain(AMM.reading.pathEyebrow);
    expect(amm.prerender).not.toContain("Published figures introduction");
    expect(revised.find(route => route.route === AMM.power.figuresRoute)?.prerender).toContain("Published figures introduction");
    expect(amm.prerender).toContain("&lt;script&gt;unsafe&lt;/script&gt;");
    expect(amm.prerender).not.toContain("<script>unsafe</script>");
    expect(revised.find(route => route.route === "/studio/pages/amm")?.noindex).toBe(true);
  });
  it("refuses to rebuild stale public copy if its configured API fails", async () => {
    expect(await fetchPublishedSiteCopy(undefined)).toEqual({});
    await expect(fetchPublishedSiteCopy("https://fixture.invalid", { fetchImpl: async () => new Response("", { status: 503 }) })).rejects.toThrow("Cannot materialize");
  });
  it("materializes published DOT page copy, escaped, and keeps released copy otherwise", async () => {
    const siteContent = { "dot.contact.next": "<em>Replies within a week.</em>", "dot.page.privacy.changes": "## Changes\n\nA published change note.", "dot.home.title": "A published front door.", "dot.home.realityframe.boundarysummary": "An author-edited <frame> description." };
    const revised: PublicRoute[] = await publicRoutes(manifest, { siteContent });
    const contact = revised.find(route => route.route === "/contact")!;
    expect(contact.prerender).toContain("&lt;em&gt;Replies within a week.&lt;/em&gt;");
    expect(revised.find(route => route.route === "/privacy")!.prerender).toContain("A published change note.");
    expect(revised.find(route => route.route === "/privacy")!.prerender).toContain("Server logs");
    expect(rootDocument(shell, manifest, { siteContent })).toContain("A published front door.");
    expect(rootDocument(shell, manifest, { siteContent })).toContain("An author-edited &lt;frame&gt; description.");
    expect(rootDocument(shell, manifest)).toContain("an incubator for awareness");
    expect(rootDocument(shell, manifest)).toContain('href="/book/digital-organism-theory/the-painting#the-frame-is-an-incubator"');
    expect(rootDocument(shell, manifest)).not.toContain("A published front door.");
  });
  it("features the author's pick, or the newest piece, on the home page without JavaScript", () => {
    const essays = [{ slug: "old", title: "An older essay", summary: "Its summary.", published: "2026-09-01" }];
    const release = (format: string) => [{ number: 1, manifest: { presentation: { format } } }];
    const writing = [
      { id: "awork_new", slug: "the-inversion-1", title: "Death by <American> Myth", summary: "The letter's summary.", published: "2026-12-09", releases: release("letter") },
      { id: "awork_gone", slug: "gone", title: "Withdrawn", published: "2026-12-10", withdrawn: true, releases: [] },
    ];
    const newest = featuredForHome(essays, writing);
    expect(newest).toMatchObject({ key: "writing:awork_new", route: "/writing/awork_new", format: "letter", pinned: false });
    expect(featuredForHome(essays, writing, "essay:old")).toMatchObject({ route: "/essays/old", pinned: true });
    expect(featuredForHome(essays, writing, "writing:awork_gone")).toMatchObject({ key: "writing:awork_new", pinned: false });
    expect(featuredForHome([], [])).toBeNull();
    // AMM takes a new piece that names no series, and leaves another series' piece to it.
    expect(featuredForHome(essays, writing, "", AMM.series)).toMatchObject({ key: "writing:awork_new" });
    expect(featuredForHome([{ ...essays[0], published: "2026-12-20", series: "Another series" }], writing, "", AMM.series)).toMatchObject({ key: "writing:awork_new" });
    // Managed book chapters never take the automatic "Latest" card over standalone letters/essays,
    // even if dated newer, unless explicitly pinned in Studio.
    const withBookChapters = [
      { slug: "amm-book-chapter-four-authorship-without-dominance", title: "Chapter Four: Authorship Without Dominance", summary: "Book chapter.", published: "2026-11-03" },
      { slug: "amm-ai-will-not-kill-you", title: "AI will not kill you", summary: "A letter.", published: "2026-09-20", format: "letter" },
    ];
    expect(featuredForHome(withBookChapters, [])).toMatchObject({ key: "essay:amm-ai-will-not-kill-you", pinned: false });
    expect(featuredForHome(withBookChapters, [], "essay:amm-book-chapter-four-authorship-without-dominance")).toMatchObject({
      key: "essay:amm-book-chapter-four-authorship-without-dominance",
      pinned: true,
    });
    expect(FEATURED_WRITING_KEY).toBe("site.home.featured-writing");
    // Pieces released on one day lead by release time, as on the page, whatever the list's order.
    const sameDay = [
      { id: "awork_evening", slug: "evening", title: "Evening", published: "2026-12-09", releasedAt: "2026-12-09T21:14:16Z", releases: release("letter") },
      { id: "awork_morning", slug: "morning", title: "Morning", published: "2026-12-09", releasedAt: "2026-12-09T09:00:00Z", releases: release("letter") },
    ];
    expect(featuredForHome(essays, sameDay)?.key).toBe("writing:awork_evening");
    expect(featuredForHome(essays, [...sameDay].reverse())?.key).toBe("writing:awork_evening");

    const html = rootDocument(shell, manifest, { featured: newest });
    const card = new DOMParser().parseFromString(html, "text/html").querySelector("#latest-writing")!;
    expect(card.querySelector("h2")?.textContent).toBe("Death by <American> Myth");
    expect(card.querySelector('p a[href="/writing/awork_new"]')?.textContent).toBe("Read the letter");
    expect(card.querySelector('a[href="/blog"]')?.textContent).toBe("All writing");
    expect(rootDocument(shell, manifest, { featured: featuredForHome(essays, writing, "essay:old") })).toContain("<p>Featured essay</p>");
    expect(rootDocument(shell, manifest)).not.toContain("latest-writing");
  });

  it("renders AMM’s independently featured edition and its archive link without JavaScript", async () => {
    const slug = "amm-book-chapter-one-the-leech";
    const revised: PublicRoute[] = await publicRoutes(manifest, {
      siteContent: { [AMM_FEATURED_WRITING_KEY]: `essay:${slug}` },
    });
    const html = revised.find(route => route.route === "/amm")?.prerender ?? "";
    const card = new DOMParser().parseFromString(html, "text/html").querySelector("#amm-latest-writing")!;
    expect(card.previousElementSibling?.id).toBe("amm-book");
    expect(card.textContent).toContain("Featured essay");
    expect(card.querySelector(`a[href="/essays/${slug}"]`)).not.toBeNull();
    expect(card.querySelector('a[href="/amm/editions"]')?.textContent).toBe("All AMM editions");
    expect(AMM_FEATURED_WRITING_KEY).toBe("site.amm.featured-writing");
  });
  it("materializes Book One's newest Studio release over the sealed edition", async () => {
    const delivery = {
      generated_at: "2026-12-02T00:00:00Z",
      project: { type: "book", title: manifest.project.title, meta: { base_edition: manifest.release.version } },
      release: { version: 1, status: "published", published_at: "2026-12-02T00:00:00Z", revoked_at: null },
      sections: [{ id: "s1", order: 0, title: "Preface", body_ref: "releases/henok/digital-organism-theory/v1/sections/000-s1.md", status: "draft", meta: { slug: "preface", kind: "preface" } }],
    };
    const fetchImpl = async (url: string) => url.endsWith("/manifest") ? Response.json(delivery) : new Response("A revised preface.");
    const live = await resolveLiveBook(manifest, "https://api.fixture", { fetchImpl });
    expect(live.manifest.release.version).toBe(manifest.release.version + 1);
    expect(live.bodies.preface).toBe("A revised preface.");
    const book: PublicRoute[] = await publicRoutes(live.manifest, { bookBodies: live.bodies });
    expect(book.find(route => route.route === "/book/digital-organism-theory/preface")!.prerender).toContain("A revised preface.");
    expect((await resolveLiveBook(manifest, "https://api.fixture", { fetchImpl: async () => new Response("", { status: 404 }) })).manifest).toBe(manifest);
    await expect(resolveLiveBook(manifest, "https://api.fixture", { fetchImpl: async () => new Response("", { status: 503 }) })).rejects.toThrow("Cannot materialize");
  });
  it("replaces a managed file edition once, and renders a tombstone after withdrawal", async () => {
    const slug = "amm-chapter-three-the-host-and-the-infection";
    const essay = parseEssay('---\ntitle: Original host\nsummary: Original summary\npublished: 2026-10-15\nlevels: [model]\n---\nOriginal body.', slug);
    const item = { id: "managed-host", slug, title: "Revised host", summary: "Revised summary", published: "2026-10-16", releases: [{ number: 1, manifest: { title: "Revised host", summary: "Revised summary", presentation: { series: AMM.series }, claims: [] }, body: "Revised body." }] };
    const revised: PublicRoute[] = await publicRoutes(manifest, { essays: [essay], writing: [item] });
    const aliases = revised.filter(route => route.route === `/essays/${slug}`);
    expect(aliases).toHaveLength(1);
    expect(aliases[0].prerender).toContain("Revised body.");
    expect(aliases[0].prerender).not.toContain("Original body.");
    const withdrawn: PublicRoute[] = await publicRoutes(manifest, { essays: [essay], writing: [{ ...item, withdrawn: true, releaseNumber: 1, releases: [] }] });
    const notice = withdrawn.find(route => route.route === `/essays/${slug}`)!;
    expect(renderRoute(shell, notice)).toContain("This release has been withdrawn.");
    expect(notice.prerender).not.toContain("Original body.");
    expect(withdrawn.find(route => route.route === "/blog")?.prerender).not.toContain("Original host");
  });
  it("keeps explorable figures as source-attributed tables without JavaScript", () => {
    const chapter = routes.find(route => route.route === "/essays/amm-chapter-two-the-leechs-anatomy")!;
    expect(chapter.prerender).toContain("Revenue collected at digital interfaces");
    expect(chapter.prerender).toContain('<th scope="row">Apple Services</th><td>109.2</td>');
    expect(chapter.prerender).toContain("not independently verified");
    expect(chapter.prerender).not.toContain('language-evidence-chart');
  });
  it("materializes the declaration, personal consequences, model, recovery and book in reading order", () => {
    const publicPage = routes.find(route => route.route === "/amm")!;
    const html = publicPage.prerender ?? "";
    expect(publicPage.title).toBe(AMM.title);
    expect(html).toContain(`<h1>${escapeForHtml(AMM.model.heroTitle)}</h1><p>${escapeForHtml(AMM.model.heroLine)}</p><p>${escapeForHtml(AMM.model.heroContext)}</p>`);
    expect(html).not.toContain("The system is dying");
    expect(html).toContain(`<a href="${AMM.introduction.route}">${AMM.heroAction}</a>`);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const thesisAction = doc.querySelector('a[href="#amm-thesis"]')!;
    expect(thesisAction.textContent).toBe(AMM.model.thesisAction);
    expect(thesisAction.nextElementSibling?.getAttribute("href")).toBe(AMM.introduction.route);
    expect(doc.querySelector('a[href="#amm-model"], #amm-model, #inquiry-example')).toBeNull();
    expect(html).not.toContain("host-and-winch");
    const openingArt = doc.querySelector("figure")!;
    const picture = openingArt.querySelector("picture")!;
    const { sources, sizes, fallback } = AMM_MEDIA.illustration;
    expect([...picture.querySelectorAll("source")].map(source => [source.type, source.srcset, source.sizes]))
      .toEqual(sources.map(source => [source.type, source.srcset, sizes]));
    expect(picture.querySelector("img")?.getAttribute("src")).toBe(fallback);
    expect(picture.querySelector("img")?.alt).toMatch(/cow/i);
    expect(picture.querySelector("img")?.getAttribute("fetchpriority")).toBe("high");
    expect(openingArt.querySelector("a")?.getAttribute("href")).toBe(AMM.artwork.src);
    const guide = [...doc.querySelectorAll("details")].find(detail => detail.querySelector("summary")?.textContent === AMM.artwork.guideAction);
    expect(guide).toBeDefined();
    expect(openingArt.textContent).toContain(AMM.model.mirrorKey);
    for (const { label, meaning } of AMM.artwork.guide) {
      expect(guide?.textContent).toContain(label);
      expect(guide?.textContent).toContain(meaning);
    }
    const ids = ["amm-thesis", "amm-myth", "amm-inversion", "amm-erosion", "amm-host", "amm-leech", "amm-anatomy", "amm-feeding", "amm-way-out", "amm-book"];
    for (const id of ids) expect(html).toContain(`<section id="${id}" aria-labelledby="${id}-title">`);
    expect(ids.map((id) => html.indexOf(`id="${id}"`))).toEqual(ids.map((id) => html.indexOf(`id="${id}"`)).sort((a, b) => a - b));
    for (const id of ["amm-stability", "amm-love", "amm-diagnosis", "amm-purpose", "amm-arrangement", "amm-closing", "amm-us", "amm-why", "amm-gap", "amm-spiral", "amm-dot", "amm-sponsor"]) expect(html).not.toContain(`id="${id}"`);
    const section = (id: string) => html.slice(html.indexOf(`id="${id}"`), html.indexOf("</section>", html.indexOf(`id="${id}"`)));
    const myth = doc.querySelector("#amm-myth")!;
    expect(myth.querySelector("h2")?.textContent).toBe(AMM.model.mythTitle);
    expect([...myth.querySelectorAll("p")].map(p => p.textContent)).toEqual([AMM.model.mythPromise, AMM.model.mythReality, AMM.model.mythQuestion]);
    expect(myth.querySelector("figure")).toBeNull();
    const erosion = doc.querySelector("#amm-erosion")!;
    expect(erosion.querySelector("h2")?.textContent).toBe(AMM.model.erosionTitle);
    expect([...erosion.querySelectorAll("p")].map(p => p.textContent)).toEqual([AMM.model.erosionHabit, AMM.model.erosionFamily, AMM.model.erosionReply, AMM.model.erosionLesson]);
    expect(erosion.querySelector("img")?.alt).toBe(AMM_MEDIA.reflect["belief-3-screens"].alt);
    // The five model screens each carry the book's own sentences, its sources, and its painting with the AI note.
    const H = AMM_MODEL.home;
    for (const [id, quotes] of [["amm-inversion", H.inversion], ["amm-host", H.host], ["amm-leech", H.leech], ["amm-anatomy", H.anatomy], ["amm-feeding", H.feeding]] as const) {
      for (const line of quotes.lines) expect(section(id), id).toContain(escapeForHtml(line.text));
      expect(section(id), id).toContain("<img");
      expect(section(id), id).toContain(AMM.reflect.disclosure);
    }
    expect(section("amm-inversion")).toContain(`<h2 id="amm-inversion-title">${escapeForHtml(H.inversion.heading.text)}</h2><p>${escapeForHtml(AMM.model.inversionQuestion)}</p><p>${escapeForHtml(AMM.model.inversionExperience)}</p>`);
    expect(section("amm-inversion")).toContain(`<a href="/essays/${AMM.chapterSection.chapters[2].id}#3-the-inversion-in-practice">${AMM.model.readDiagnosis}</a>`);
    expect(section("amm-inversion")).toContain('<a href="/essays/amm-book-chapter-three-the-host-and-the-infection#3-the-inversion-in-practice">Chapter Three</a>');
    expect(section("amm-host")).toContain(`<h2 id="amm-host-title">${AMM.model.hostTitle}</h2>`);
    expect(section("amm-host")).toContain(escapeForHtml(AMM.model.hostErosion));
    expect(section("amm-host")).toContain('/amm/media/reflect/host-society-1024.webp');
    expect(section("amm-feeding")).toContain('/amm/media/reflect/belief-1-host-at-home-1024.webp');
    const hostExample = doc.querySelector("#amm-host details")!;
    expect(hostExample.querySelector("summary")?.textContent).toContain(AMM.model.hostExample);
    for (const text of [AMM.model.hostConflict, AMM.model.hostChurch, AMM.model.hostJudgment, AMM.model.hostQuestion]) {
      expect(hostExample.textContent).toContain(text);
    }
    expect(section("amm-leech")).toContain(`<h2 id="amm-leech-title">${AMM.model.leechTitle}</h2>`);
    expect(section("amm-leech")).toContain(escapeForHtml(AMM.model.leechPressure));
    const pressure = doc.querySelector("#amm-leech details")!;
    expect(pressure.querySelector("summary")?.textContent).toContain(AMM.model.leechExample);
    expect([...pressure.querySelectorAll("li")].map(step => step.textContent)).toEqual(AMM.model.leechChain);
    expect(pressure.textContent).toContain(AMM.model.leechCheck);
    // The oligarchy combines the earlier Chapter Three and the working book's Chapter Two.
    expect(section("amm-anatomy")).toContain(`<h2 id="amm-anatomy-title">${AMM.model.anatomyTitle}</h2>`);
    expect(section("amm-anatomy")).toContain(escapeForHtml(AMM.model.anatomyBridge));
    expect(section("amm-feeding")).toContain(escapeForHtml(AMM.model.feedingCost));
    expect(section("amm-anatomy")).toContain(H.anatomy.note.text);
    expect(section("amm-host")).toContain('<a href="/essays/amm-chapter-three-the-host-and-the-infection#the-anatomy-of-the-host">Chapter Three, earlier edition</a>');
    expect(section("amm-anatomy")).toContain('<a href="/essays/amm-chapter-three-the-host-and-the-infection#the-leech-and-the-logic-it-carries">Chapter Three, earlier edition</a>');
    expect(section("amm-anatomy")).toContain('<a href="/essays/amm-book-chapter-two-the-anatomy-of-dominance#2-two-strategic-expressions-of-control">Chapter Two</a>');
    expect(section("amm-anatomy")).toContain("/amm/media/leech-anatomy-1024.webp");
    // The Chapter Four passage leads into two sets of three articles.
    const thesis = section("amm-thesis");
    expect(thesis).toContain(`<h2 id="amm-thesis-title">${AMM.model.thesisTitle}</h2><p>${H.thesis.worth.text}</p>`);
    expect(thesis).toContain(`<h3>${escapeForHtml(AMM.model.thesisRejectLabel)}</h3><ol>${[AMM.model.thesisReject, AMM.model.thesisPower, AMM.model.thesisMeasure].map((text) => `<li>${escapeForHtml(text)}</li>`).join("")}</ol>`);
    expect(thesis).toContain(`<h3>${escapeForHtml(AMM.model.thesisPurposeLabel)}</h3><ol start="4">${[AMM.model.thesisSociety, AMM.model.thesisLove, AMM.model.thesisHonor].map((text) => `<li>${escapeForHtml(text)}</li>`).join("")}</ol>`);
    expect(thesis).toContain('<a href="/essays/amm-book-chapter-four-authorship-without-dominance#13-what-we-owe-the-next-life">Chapter Four</a></p>');
    expect(html).not.toContain("A society must be judged by whether its institutions");
    // The conviction is AMM's published sentence; Book One never says "worthy of care".
    expect(html).not.toContain("worthy of care");
    expect(html).not.toContain("Why stability matters");
    expect(html).not.toContain("Every person needs some degree of safety");
    expect(html).not.toContain("The purpose of life is Love.");
    expect(html).not.toContain("Stability is not inactivity");
    // What AMM proposes, framed as an open proposal rather than dogma (the author, 2026-12-11).
    expect(section("amm-way-out")).toContain(`<p>${escapeForHtml(AMM.model.revolutionEyebrow)}</p><h2 id="amm-way-out-title">${escapeForHtml(AMM.model.revolutionLine)}</h2>`);
    expect([...doc.querySelectorAll("#amm-way-out h2 ~ p")].slice(0, 3).map(p => p.textContent)).toEqual([AMM.model.revolutionPosition, AMM.model.revolutionPractice, AMM.model.revolutionMovement]);
    expect(html).not.toContain("The way out");
    for (const line of H.revolution.lines) expect(section("amm-way-out")).toContain(escapeForHtml(line.text));
    expect(section("amm-way-out")).toContain(`<a href="/essays/${AMM.chapterSection.chapters[3].id}">${AMM.model.revolutionAction}</a>`);
    // Each illustration appears once and has its own disclosure.
    for (const src of ["born-free", "inversion-liberty", "belief-3-screens", "host-society", "the-leech-portrait", "leech-anatomy", "belief-1-host-at-home", "free-together"]) {
      expect(doc.querySelectorAll(`img[src$="/${src}-1024.webp"]`)).toHaveLength(1);
    }
    for (const scene of ["inversion-empty-frame", "belief-2-the-mirror", "fear-the-closing-stall"]) expect(html).not.toContain(`/amm/media/reflect/${scene}`);
    const captions = [...doc.querySelectorAll("figure figcaption")].filter(caption =>
      caption.closest("figure")?.querySelector('img[src^="/amm/media/"]'));
    expect(captions).toHaveLength(9);
    for (const caption of captions) expect(caption.textContent).toContain(AMM.reflect.disclosure);
    expect(html).not.toContain("<table>");
    expect(publicPage.prerender).toContain(AMM.artwork.alt);
    expect(publicPage.prerender).toContain('src="/amm/mark.svg"');
    expect(publicPage.prerender).not.toContain('aria-label="Site"');
    expect(publicPage.prerender).not.toContain(AMM.analysis.title);
    expect(publicPage.prerender).not.toContain(AMM.principle.quote);
    expect(publicPage.prerender).not.toContain('id="amm-subscribe"');
    expect(publicPage.prerender).toContain('<footer>');
    // The book: the four chapters in the author's order, each linked, and one link to every edition.
    const book = section("amm-book");
    AMM.chapterSection.chapters.forEach((chapter, index) => {
      expect(book).toContain(`id="amm-chapter-${index + 1}"`);
      expect(book).toContain(`href="/essays/${chapter.id}"`);
    });
    expect(book.indexOf("Chapter One · The Leech")).toBeLessThan(book.indexOf("Chapter Two · The Anatomy of Dominance"));
    expect(book.indexOf("Chapter Three · The Host and the Infection")).toBeLessThan(book.indexOf("Chapter Four · Authorship Without Dominance"));
    expect(book).toContain(AMM.manuscript.status);
    expect(book).not.toContain("Download the working manuscript");
    expect(existsSync(join(process.cwd(), "public/amm/american-millennial-manifesto-v1.1.md"))).toBe(false);
    expect(book).toContain(`<a href="/amm/editions">${AMM.model.closingBook}</a>`);
    expect(publicPage.prerender).not.toContain('class="amm-latest"');
    expect(nodeOfType(publicPage, "Blog")?.hasPart).toEqual(AMM.chapterSection.chapters.map((chapter, index) => ({ "@type": "WebPage", name: `${["Chapter One", "Chapter Two", "Chapter Three", "Chapter Four"][index]}: ${["The Leech — The Attitude of Dominance", "The Anatomy of Dominance", "The Host and the Infection", "Authorship Without Dominance"][index]}`, url: `${SITE_URL}/essays/${chapter.id}/`, isAccessibleForFree: true })));
    expect(publicPage.prerender).toContain('href="/essays/amm-book-chapter-four-authorship-without-dominance');
    expect(publicPage.prerender).not.toContain(AMM.reading.supportAction);
    const editions = routes.find(route => route.route === "/amm/editions")!;
    // Every AMM page leads back to DOT and names the movement it sponsors.
    for (const page of [publicPage, editions]) {
      expect(page.prerender).toContain(AMM.dot.footer);
      expect(page.prerender).toContain(AMM.movement.footer);
    }
    expect(editions.prerender).toContain(`<h1>${AMM.archiveTitle}</h1>`);
    expect(editions.prerender).toContain('id="amm-chapters"');
    expect(editions.prerender).toContain('id="amm-letters"');
    // Working-book parts stay in the reading path; the earlier serialized editions remain in the archive.
    const letters = editions.prerender.slice(editions.prerender.indexOf('id="amm-letters"'));
    expect(letters).not.toContain('href="/essays/amm-book-chapter-two-the-anatomy-of-dominance"');
    expect(letters).toContain('href="/essays/amm-chapter-two-the-leechs-anatomy"');
    expect(editions.prerender).not.toContain('href="/essays/amm-chapter-one-the-leech#what-the-leech-means"');
    expect(editions.prerender).not.toContain("I Write Because I Care");
    expect(editions.prerender).toContain(AMM.artwork.caption);
    expect(editions.prerender).toContain('id="amm-subscribe"');
    expect(editions.prerender).toContain("/amm/feed.xml");
    expect(sitemapXml(routes, manifest.release.updated_at)).toContain("/amm/editions");
    const host = routes.find(route => route.route === "/essays/amm-chapter-three-the-host-and-the-infection")!;
    // The former standalone section keeps its address and points into the chapter.
    const moved = routes.find(route => route.route === "/essays/the-anatomy-of-the-host")!;
    expect(moved.canonicalRoute).toBe("/essays/amm-chapter-three-the-host-and-the-infection");
    expect(moved.noindex).toBe(true);
    expect(moved.prerender).toContain('href="/essays/amm-chapter-three-the-host-and-the-infection#the-anatomy-of-the-host">Chapter Three: The Host and the Infection</a>');
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("/essays/the-anatomy-of-the-host");
    for (const step of AMM.analysis.steps) {
      expect(host.prerender).toContain(`id="${step.anchor}"`);
    }
    // Every edition names its place in the order and ends with the next part and the two asks.
    const first = routes.find(route => route.route === AMM.introduction.route)!;
    expect(first.prerender).toContain("Chapter 1 of 4");
    expect(first.prerender).toContain(`${AMM.reading.nextLabel}: <a href="/essays/amm-book-chapter-two-the-anatomy-of-dominance">`);
    expect(first.prerender).toContain('href="/support?purpose=author&amp;from=amm"');
    const finalChapter = routes.find(route => route.route === "/essays/amm-book-chapter-four-authorship-without-dominance")!;
    expect(finalChapter.prerender).toContain(AMM.reading.latestNote);
    expect(finalChapter.prerender).toContain("Working Definitions");
    expect(first.prerender).toContain('href="/essays/amm-chapter-one-the-leech"');
    const letter = routes.find(route => route.route === "/essays/amm-ai-will-not-kill-you")!;
    expect(letter.prerender).toContain(`${AMM.reading.beginLabel}: <a href="${AMM.introduction.route}">`);
    const desk = routes.find(route => route.route === "/studio/newsletter")!;
    expect(desk.noindex).toBe(true);
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("/studio/newsletter");
    const feed = rssXml([], AMM);
    expect(feed).toContain(`<title>${AMM.title}</title>`);
    expect(feed).toContain('href="https://dotheory.org/amm/feed.xml"');
    expect(feed).not.toContain("<item>");
  });
  it("has a share card for every public page that names one", () => {
    // Drawn by scripts/generate_writing_cards.py and generate_og_image.py; run them after adding a page.
    const missing = routes.map(route => route.image).filter(image => image?.startsWith("/og/") && !existsSync(join(process.cwd(), "public", image)));
    expect(missing).toEqual([]);
    expect(routes.find(route => route.route === "/doctrine/fear-gating")!.image).toBe("/og/concepts/fear-gating.png");
    expect(routes.find(route => route.route === "/essays/amm-book-chapter-one-the-leech")!.image).toBe("/og/essays/amm-book-chapter-one-the-leech.png");
  });
  it("reads the concepts from the concept data itself, so no copy can drift", () => {
    expect(DOCTRINE_CONCEPTS.map((concept: { id: string; name: string; oneLine: string }) => ({ id: concept.id, name: concept.name, oneLine: concept.oneLine })))
      .toEqual(doctrineNodes.map((node) => ({ id: node.id, name: node.title, oneLine: node.oneLine })));
  });

  it("names the same author profile the site does", () => {
    expect(AUTHOR_PROFILE).toBe(siteConfig.social.linkedin);
  });

  it("names the home breadcrumb DOT on About and the other public pages", () => {
    for (const route of routes) {
      const breadcrumb = nodeOfType(route, "BreadcrumbList");
      const trail = breadcrumb?.itemListElement as { name: string; item: string }[] | undefined;
      const home = trail?.find((entry) => entry.item === `${SITE_URL}/`);
      if (home) expect(home.name, route.route).toBe("DOT");
    }
    const about = routes.find((route) => route.route === "/about")!;
    const trail = nodeOfType(about, "BreadcrumbList")?.itemListElement as { name: string }[];
    expect(trail[0].name).toBe("DOT");
  });

  it("keeps /doctrine for links already shared, as an alias of the Academy's list of concepts", () => {
    const doctrine = routes.find((route) => route.route === "/doctrine")!;
    expect(doctrine.canonicalRoute).toBe("/academy");
    expect(renderRoute(shell, doctrine)).toContain('<link rel="canonical" href="https://dotheory.org/academy/"');
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("<loc>https://dotheory.org/doctrine/</loc>");
    expect(doctrine.prerender).toContain('href="/academy#academy-concepts"');
    for (const concept of DOCTRINE_CONCEPTS as { id: string; name: string }[]) {
      expect(doctrine.prerender).toContain(`href="/doctrine/${concept.id}"`);
      expect(sitemapXml(routes, manifest.release.updated_at)).toContain(`<loc>https://dotheory.org/doctrine/${concept.id}/</loc>`);
    }
    expect(doctrine.prerender).not.toMatch(/concept map/i);
  });

  it("gives every concept its own title and description", () => {
    const conceptRoutes = routes.filter((route) => route.route.startsWith("/doctrine/"));
    expect(conceptRoutes).toHaveLength(doctrineNodes.length);
    for (const route of conceptRoutes) {
      const trail = nodeOfType(route, "BreadcrumbList")?.itemListElement as { name: string }[];
      expect(trail.map((entry) => entry.name).slice(0, 2)).toEqual(["DOT", "Academy"]);
      expect(route.prerender).toContain('href="/academy#academy-concepts"');
      expect(route.prerender).not.toMatch(/concept map/i);
    }
    // Without JavaScript a concept's page still gives what the page shows (ADR-0033): the claim,
    // the concept in full, its related concepts, and the way on to its passage and neighbours.
    const bigC = doctrineNodes.find((node) => node.id === "big-c")!;
    const text = document.createElement("div");
    text.innerHTML = conceptRoutes.find((route) => route.route === "/doctrine/big-c")!.prerender!;
    expect(text.querySelector("h1")?.textContent).toBe(bigC.title);
    expect(text.querySelector("h2")?.textContent).toBe("The concept in full");
    expect(text.textContent).toContain(`Claim · ${bigC.source.claimLevel}`);
    for (const paragraph of bigC.body.split("\n\n")) expect(text.textContent).toContain(paragraph.trim());
    for (const relation of bigC.related) expect(text.querySelector(`li a[href="/doctrine/${relation.to}"]`)).not.toBeNull();
    const next = text.querySelector('nav[aria-label="Continue"]')!;
    expect(next.querySelector(`a[href="${bigC.source.href}"]`)?.textContent).toBe(`Read the passage · ${bigC.source.sectionTitle}`);
    expect(next.querySelector('a[href="/doctrine/digital-organism"]')?.textContent).toBe("Previous: Digital Organism");
    expect(next.querySelector('a[href="/doctrine/little-c"]')?.textContent).toBe("Next: Little c");
    expect(new Set(conceptRoutes.map((route) => route.title)).size).toBe(
      conceptRoutes.length,
    );
    expect(new Set(conceptRoutes.map((route) => route.description)).size).toBe(
      conceptRoutes.length,
    );
  });

  it("describes every route to a crawler that cannot run the app", () => {
    for (const route of routes) {
      expect(route.structuredData["@context"], route.route).toBe("https://schema.org");
      expect(route.structuredData["@graph"].length, route.route).toBeGreaterThan(0);
    }
  });

  it("keeps the static main destinations in the same order as the shared menu", () => {
    const text = document.createElement("div");
    text.innerHTML = rootDocument(shell, manifest);
    const destinations = Array.from(text.querySelectorAll('nav[aria-label="Site"] a'))
      .slice(0, 6)
      .map(destination => [destination.getAttribute("href"), destination.textContent]);
    expect(destinations).toEqual([
      ["/", "Home"],
      ["/book/digital-organism-theory", "Book One"],
      ["/academy", "Academy"],
      ["/blog", "Writing"],
      ["/about", "About"],
      ["/contact", "Contact"],
    ]);
  });

  it("materializes the Academy with real reading paths and a separate fixed book edition", () => {
    const route = routes.find((candidate) => candidate.route === "/academy")!;
    expect(route.canonicalRoute).toBeUndefined();
    expect(route.title).toBe(ACADEMY.title);
    expect(route.description).toBe(ACADEMY.description);
    const text = document.createElement("div");
    text.innerHTML = route.prerender!;
    expect(text.querySelector("h1")?.textContent).toBe(ACADEMY.heading);
    expect(text.textContent).toContain(ACADEMY.introduction);
    expect(text.textContent).toContain(ACADEMY.inquiryIntroduction);
    expect(text.textContent).toContain(ACADEMY.conversationDescription);
    // The Academy names its films but never plays one (ADR-0030, 2026-10-27).
    expect(text.querySelector('a[href="/academy/films"]')).not.toBeNull();
    expect(text.querySelector('a[href="/film"]')).not.toBeNull();
    expect(text.querySelector("video, audio, iframe, canvas")).toBeNull();
    for (const concept of DOCTRINE_CONCEPTS as { id: string; name: string }[]) {
      expect(text.querySelector(`a[href="/doctrine/${concept.id}"]`)?.textContent).toBe(concept.name);
    }
    for (const readingPath of READING_PATHS) {
      const destination = "/book/digital-organism-theory/" + readingPath.steps[0].slug + "?path=" + readingPath.id;
      expect(text.querySelector('a[href="' + destination + '"]')?.textContent).toBe(readingPath.label);
      expect(text.textContent).toContain(readingPath.purpose);
    }
    expect(text.querySelector('a[href="/book/digital-organism-theory"]')).not.toBeNull();
    expect(text.textContent).toContain("fixed, citable edition");
    // The concepts are listed here, once; there is no separate concept map to send a reader to.
    expect(text.querySelector('a[href="/doctrine"]')).toBeNull();
    expect(text.querySelector("#academy-films")).toBeNull();
    expect(nodeOfType(route, "DefinedTermSet")?.url).toBe(`${SITE_URL}/academy/#academy-concepts`);
    expect(text.querySelector('a[href="/applied"]')).not.toBeNull();
    expect(text.querySelector('section a[href="/contact?purpose=writing"]')).not.toBeNull();
    expect(nodeOfType(route, "CollectionPage")).toBeDefined();
    expect(nodeOfType(route, "Course")).toBeUndefined();
    expect(nodeOfType(route, "EducationalOrganization")).toBeUndefined();
    expect(sitemapXml(routes, manifest.release.updated_at)).toContain("<loc>https://dotheory.org/academy/</loc>");
    expect(rootDocument(shell, manifest)).toContain('href="/academy">Academy</a>');
    expect(renderRoute(shell, route)).toContain('<link rel="canonical" href="https://dotheory.org/academy/"');
  });

  it("materializes films under the Academy and preserves both legacy film addresses as aliases", () => {
    const films = routes.find((candidate) => candidate.route === "/academy/films")!;
    expect(films).toBeDefined();
    for (const concept of DOCTRINE_CONCEPTS as { id: string; name: string }[]) {
      expect(films.prerender).toContain(`<h3><a href="/doctrine/${concept.id}">${concept.name}</a></h3>`);
    }
    // Each concept's film opens its concept's page (ADR-0030, 2026-12-12).
    expect(films.prerender).not.toContain("?concept=");
    expect(films.prerender).not.toMatch(/concept map/i);
    expect(films.prerender).not.toContain("You, the Observer, Belong in the Inquiry");
    expect(films.prerender).toContain("https://www.youtube.com/@dotheory");
    expect(films.prerender).toContain("/book/digital-organism-theory/the-digital-organism");

    const trail = nodeOfType(films, "BreadcrumbList")?.itemListElement as { name: string; item: string }[];
    expect(trail.map(entry => entry.name)).toEqual(["DOT", "Academy", "Films"]);
    expect(trail[1].item).toBe(SITE_URL + "/academy/");
    for (const legacyRoute of ["/films", "/videos"]) {
      const alias = routes.find((candidate) => candidate.route === legacyRoute)!;
      expect(alias.canonicalRoute).toBe("/academy/films");
      expect(alias.prerender).toContain('href="/academy/films"');
      expect(renderRoute(shell, alias)).toContain('<link rel="canonical" href="https://dotheory.org/academy/films/"');
      expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("<loc>https://dotheory.org" + legacyRoute + "/</loc>");
    }
    expect(sitemapXml(routes, manifest.release.updated_at)).toContain("<loc>https://dotheory.org/academy/films/</loc>");
  });

  it("gives the Book One landing its own share image", () => {
    const route = routes.find(
      (candidate) => candidate.route === "/book/digital-organism-theory",
    );
    expect(route?.image).toBe("/og/book-one.png");
    expect(existsSync(join("public", route!.image!))).toBe(true);
  });

  it("states each chapter as a chapter of the book at its own URL", () => {
    for (const section of manifest.sections) {
      const route = routes.find(
        (candidate) => candidate.route === `/book/digital-organism-theory/${section.slug}`,
      );
      expect(route, section.slug).toBeDefined();
      const chapter = nodeOfType(route!, "Chapter");
      expect(chapter?.name).toBe(section.title);
      expect(chapter?.url).toBe(`${SITE_URL}/book/digital-organism-theory/${section.slug}/`);
      // Identifiers are names, not fetched addresses: they keep their original form.
      expect(chapter?.["@id"]).toBe(`${SITE_URL}/book/digital-organism-theory/${section.slug}#chapter`);
      expect((chapter?.isPartOf as Record<string, string>)["@id"]).toBe(
        `${SITE_URL}/book/digital-organism-theory#book`,
      );
    }
  });

  it("gives every chapter its own share card, and the card exists", () => {
    for (const section of manifest.sections) {
      const route = routes.find(
        (candidate) => candidate.route === `/book/digital-organism-theory/${section.slug}`,
      )!;
      expect(route.image, section.slug).toBe(`/og/book/${section.slug}.png`);
      expect(existsSync(join("public", route.image!)), route.image).toBe(true);
    }
  });

  it("states the edition, its author, and the PDF of it on the book page", () => {
    const route = routes.find((candidate) => candidate.route === "/book/digital-organism-theory");
    const book = nodeOfType(route!, "Book") as Record<string, never>;
    expect(book.name).toBe(manifest.project.title);
    expect(book.bookEdition).toContain(String(manifest.release.version));
    expect((book.author as unknown as { name: string }).name).toBe(manifest.project.author);
    expect(book.hasPart).toHaveLength(manifest.sections.length);
    expect(route?.prerender).toContain(`<h1>${manifest.project.title}</h1>`);
  });

  it("describes the PDF as free and makes the download work without JavaScript", () => {
    const route = routes.find((candidate) => candidate.route === "/book/digital-organism-theory/copy")!;
    const book = nodeOfType(route, "Book");
    const editions = book?.workExample as Array<{ isAccessibleForFree: boolean; offers: { price: string } }>;
    expect(editions[0].isAccessibleForFree).toBe(true);
    expect(editions[0].offers.price).toBe("0.00");
    expect(route.description).not.toMatch(/purchase|authenticated/);
    const html = new DOMParser().parseFromString(route.prerender!, "text/html");
    const download = html.querySelector("a[download]");
    expect(download?.textContent).toBe("Download the free PDF");
    expect(download?.getAttribute("href")).toBe(
      `/publications/henok/digital-organism-theory/v${manifest.release.version}/digital-organism-theory-book-one.pdf`,
    );
    expect(download?.getAttribute("download")).toBe(
      "Digital-Organism-Theory-Book-One-Digital-Edition.pdf",
    );
    expect(route.prerender).not.toContain(".docx");
  });
});

describe("sitemap", () => {
  const xml = sitemapXml(routes, manifest.release.updated_at);

  it("lists the home page and every canonical indexable route once", () => {
    const locations = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
    expect(locations).toEqual([
      `${SITE_URL}/`,
      ...routes.filter((route) => !route.noindex && !route.canonicalRoute).map((route) => `${SITE_URL}${route.route}/`),
    ]);
    expect(new Set(locations).size).toBe(locations.length);
  });

  it("leaves out the page a reader-list message links to", () => {
    expect(xml).not.toContain("/readers/leave");
  });

  it("uses the sitemap namespace and the release date", () => {
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain(`<lastmod>${manifest.release.updated_at}</lastmod>`);
  });

  it("offers no owner tooling and no duplicate of the book for indexing", () => {
    expect(xml).not.toContain("/studio");
    expect(xml).not.toContain("/read/");
  });
});

describe("robots.txt", () => {
  it("opens the reading surface, closes the studio, and names the sitemap", () => {
    const robots = robotsTxt();
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Disallow: /studio");
    expect(robots).toContain("Disallow: /readers/leave");
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
});

const shell = readFileSync("index.html", "utf8");
const routeAt = (path: string) => routes.find((candidate) => candidate.route === path)!;

describe("the author", () => {
  it("is one person across the site, stated on the About page", () => {
    const about = routeAt("/about");
    const profile = nodeOfType(about, "ProfilePage") as { mainEntity: Record<string, unknown> };
    expect(profile.mainEntity["@id"]).toBe(`${SITE_URL}/about#person`);
    expect(profile.mainEntity.sameAs).toContain(AUTHOR_PROFILE);

    // The book names the same entity, so a search engine joins the two.
    const book = nodeOfType(routeAt("/book/digital-organism-theory"), "Book") as {
      author: Record<string, unknown>;
    };
    expect(book.author["@id"]).toBe(`${SITE_URL}/about#person`);
    expect(AUTHOR.name).toBe(manifest.project.author);
  });

  it("names where the author studied, and each dissertation as their own work", () => {
    const about = routeAt("/about");
    const person = (nodeOfType(about, "ProfilePage") as { mainEntity: Record<string, unknown> })
      .mainEntity as { alumniOf?: Array<{ name: string }>; honorificSuffix?: string };
    const credentials: Array<{ institution: string; dissertation?: { url: string } }> =
      AUTHOR.credentials;

    expect(person.alumniOf?.map((school) => school.name)).toEqual([
      ...new Set(credentials.map((credential) => credential.institution)),
    ]);
    expect(person.honorificSuffix).toBe(AUTHOR.suffix);

    const theses = about.structuredData["@graph"].filter((node) => node["@type"] === "Thesis");
    expect(theses.flatMap((thesis) => thesis.url ?? [])).toEqual(
      credentials.flatMap((credential) => credential.dissertation?.url ?? []),
    );
    for (const thesis of theses) {
      expect((thesis.author as Record<string, string>)["@id"]).toBe(`${SITE_URL}/about#person`);
    }
    expect(theses.map((thesis) => thesis.name)).toEqual(
      AUTHOR.credentials.flatMap((credential: { dissertation?: { title: string } }) => credential.dissertation?.title ?? []),
    );
  });

  it("introduces the author in their own words, even without JavaScript", () => {
    const text = routeAt("/about").prerender!;
    expect(text).toContain(AUTHOR.summary);
    expect(text).toContain("For nearly two decades");
  });

  it("makes products, professional background, and project contact readable without JavaScript", () => {
    const about = routeAt("/about");
    const document = new DOMParser().parseFromString(about.prerender!, "text/html");
    expect(about.title).toBe(`${AUTHOR.name} — ${builder.title}`);
    expect(about.description).toContain(builder.summary);
    expect(document.querySelector("#about-products")).not.toBeNull();
    expect(document.querySelector("#about-resume")).not.toBeNull();
    expect(document.getElementById("project-stay")).toBeNull();
    for (const project of builderProjects) {
      const entry = document.getElementById(`project-${project.slug}`)!;
      expect(entry.textContent).toContain(project.name);
      expect(entry.textContent).toContain(project.description);
      expect(document.body.textContent).toContain(project.role);
      expect(document.body.textContent).toContain(project.period);
      if (project.movement) {
        const movement = document.getElementById(`project-${project.movement.slug}`)!;
        expect(movement.textContent).toContain(project.movement.description);
        expect(movement.textContent).toContain(project.movement.role);
        expect(movement.textContent).toContain(project.movement.relationship);
        expect(movement.querySelector("a")?.getAttribute("href")).toBe(project.movement.href);
        expect(movement.parentElement).toBe(entry.parentElement);
      }
    }
    for (const job of career.experience) {
      expect(document.body.textContent).toContain(job.company);
      expect(document.body.textContent).toContain(job.role);
      expect(document.body.textContent).toContain(job.period);
    }
    const links = [...document.querySelectorAll("a")];
    expect(links.find((item) => item.textContent === "Discuss a project")?.getAttribute("href"))
      .toBe(projectInquiryHref());
    expect(links.find((item) => item.textContent === "Download résumé")?.getAttribute("href"))
      .toBe(resumeHref());
  });
});

describe("page text for readers without JavaScript", () => {
  it("opens the Studio overview directly with a private sign-in shell", () => {
    const overview = routeAt("/studio");
    expect(overview.prerender).toContain("<h1>Publication Studio</h1>");
    expect(overview.prerender).toContain("Sign in to open your manuscripts");
    expect(renderRoute(shell, overview)).toContain('<meta name="robots" content="noindex" />');
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("/studio");
  });

  it("gives Writing Studio its own private entry so direct links do not use the 404 fallback", () => {
    const studio = routeAt("/studio/writing");
    expect(studio.noindex).toBe(true);
    expect(studio.prerender).toContain("Sign in to import Markdown");
    expect(renderRoute(readFileSync("index.html", "utf8"), studio))
      .toContain('<meta name="robots" content="noindex" />');
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("/studio/writing");
  });

  it("gives the private inbox a non-indexed entry without exposing messages", () => {
    const inbox = routeAt("/studio/inbox");
    expect(inbox.noindex).toBe(true);
    expect(inbox.prerender).toContain("Sign in with the site owner");
    expect(renderRoute(readFileSync("index.html", "utf8"), inbox))
      .toContain('<meta name="robots" content="noindex" />');
    expect(sitemapXml(routes, manifest.release.updated_at)).not.toContain("/studio/inbox");
  });
  it("writes every chapter's own text into its page", () => {
    for (const section of manifest.sections) {
      const source = readFileSync(join("public/publications/henok/digital-organism-theory/v5", section.content_path), "utf8");
      // The first line of prose, as a crawler would quote it.
      const firstProse = source.split("\n").find((line: string) => /^[A-Z][a-z]/.test(line))!;
      const route = routeAt(`/book/digital-organism-theory/${section.slug}`);
      expect(route.prerender, section.slug).toContain(firstProse.slice(0, 40));
    }
  });

  it("renders math for a reader, not for a script", () => {
    const withMath = routes.filter((route) => route.prerender?.includes("<math"));
    expect(withMath.length).toBeGreaterThan(0);
    expect(routes.some((route) => route.prerender?.includes("<script"))).toBe(false);
  });

  it("keeps all eight book illustrations and their captions in the script-free pages", () => {
    expect(manifest.figures).toHaveLength(8);
    for (const figure of manifest.figures) {
      const html = routeAt(`/book/digital-organism-theory/${figure.section}`).prerender ?? "";
      const document = new DOMParser().parseFromString(html, "text/html");
      const element = document.getElementById(`figure-${figure.id}`)!;
      expect(element, figure.id).not.toBeNull();
      expect(element.querySelector("img")?.getAttribute("alt")).toBe(figure.alt);
      expect(element.querySelector("source")?.getAttribute("srcset")).toContain(figure.mobileSrc);
      expect(element.querySelector("figcaption")?.textContent).toBe(
        `Figure ${figure.number} · ${figure.title}. ${figure.claimLevel}. ${figure.caption}`,
      );
      expect(element.closest("details")).toBeNull();
    }
  });

  it("keeps manuscript heading links usable without JavaScript", () => {
    expect(renderMarkdown("## The Frame and the Stream\n\nA distinction."))
      .toContain('<h2 id="the-frame-and-the-stream">');
  });

  it("folds depth passages into native disclosures that work without JavaScript", () => {
    const html = renderMarkdown(
      "Core argument.\n\n::: depth Formal notation\n\nThe detail stays in the page.\n\n:::\n\nThe argument continues.\n",
    );
    expect(html).toMatch(/<details class="book-depth"[^>]*><summary class="book-depth__summary"[^>]*>Formal notation<\/summary>/);
    expect(html).toContain("The detail stays in the page.");
    expect(html).not.toContain(":::");
  });

  it("puts that text inside #root, where the app replaces it", () => {
    const html = renderRoute(shell, routeAt("/privacy"));
    expect(html).toMatch(/<div id="root"><article data-prerender><h1 id="privacy">Privacy<\/h1>/);
    const terms = renderRoute(shell, routeAt("/terms"));
    expect(terms).toMatch(/<div id="root"><article data-prerender><h1 id="terms-and-refunds">Terms and refunds<\/h1>/);
    expect(terms).toContain('<h2 id="ai-and-construction-disclosure">AI and construction disclosure</h2>');
    expect(terms).toContain('<h2 id="quoting-sharing-and-redistribution">Quoting, sharing, and redistribution</h2>');
    expect(rootDocument(shell, manifest)).toContain("This site and Book One are works in progress. Henok uses AI to edit and sometimes generate material.");
    const siteContent = { "dot.home.constructionnotice": "A revised disclosure from Studio." };
    expect(rootDocument(shell, manifest, { siteContent })).toContain("A revised disclosure from Studio.");
    expect(rootDocument(shell, manifest)).toContain('href="/terms#ai-and-construction-disclosure">AI disclosure</a>');
    expect(renderRoute(shell, routeAt("/book/digital-organism-theory"))).toContain("Under active construction · Book One is a working edition built and refined with AI tools");
    expect(renderRoute(shell, routeAt("/amm"))).toContain("Under active construction · Built and refined with AI tools");
    expect(renderRoute(shell, routeAt("/amm"))).toContain('href="/terms#ai-and-construction-disclosure">AI disclosure</a>');
    expect(renderRoute(shell, routeAt("/support"))).toContain('<a href="/terms">Terms and refunds</a>');
  });

  it("hides that text from any browser that runs scripts", () => {
    // If this marker ever stopped running before first paint, every visitor
    // would see a page of plain text flash before the app.
    expect(shell).toContain('document.documentElement.classList.add("js")');
    expect(shell).toContain(".js [data-prerender] { display: none; }");
  });

  it("gives the home page the author, the book, and a way into every chapter", () => {
    const html = rootDocument(shell, manifest);
    expect(html).toContain('<p>Digital Organism Theory</p><h1>Give your own life attention.</h1><p>What if Consciousness comes first?</p>');
    for (const section of manifest.sections) {
      expect(html).toContain(`href="/book/digital-organism-theory/${section.slug}"`);
    }
    expect(html).toContain('href="/about"');
    expect(html).toContain(
      '<a href="/book/digital-organism-theory/preface?path=start-where-you-live">Read Book One</a>',
    );
  });

  it("carries the hero proposition into metadata and the script-free home", () => {
    const description = /name="description"\s+content="([^"]+)"/.exec(shell)?.[1];
    expect(description).toContain("consciousness, conditioning, and the beliefs we mistake for truth");
    expect(description).toContain("Henok Ghebrechristos");
    expect(description).toContain("Question the claims");
    expect(description).not.toContain("greater awareness can support");
    for (const field of ["og:description", "twitter:description"]) {
      const content = new RegExp(`(?:name|property)="${field}"\\s+content="([^"]+)"`)
        .exec(shell)?.[1];
      expect(content).toBe(description);
    }
    expect(rootDocument(shell, manifest)).toContain(`<p>${description}</p>`);
    expect(rootDocument(shell, manifest)).toContain("Love is the condition in which Fear no longer governs you.");
    expect(rootDocument(shell, manifest)).toContain('<h2 id="consciousness-101-title">The social contract</h2>');
    expect(rootDocument(shell, manifest)).toContain("Can people count on a safe home and a livelihood?");
    expect(rootDocument(shell, manifest)).toContain("What has your boss actually learned?");
    expect(rootDocument(shell, manifest)).toContain("Why would Love matter to knowing?");
    expect(rootDocument(shell, manifest)).toContain('href="/book/digital-organism-theory/the-painting#the-culture-inside-you"');
    expect(rootDocument(shell, manifest)).toContain('<a href="/amm">The American Millennial Manifesto</a>');
    expect(rootDocument(shell, manifest)).not.toContain("What happens when you feel challenged?");
    expect(rootDocument(shell, manifest)).not.toContain("Read. Inquire. Open up.");
    expect(rootDocument(shell, manifest)).not.toContain("Henok’s account begins with lived experience.");
    expect(rootDocument(shell, manifest)).not.toContain("there is no timetable for it");
    expect(rootDocument(shell, manifest)).not.toContain("The Academy holds definitions and open questions as the inquiry develops.");
    expect(rootDocument(shell, manifest)).not.toContain("Things built. Ideas explored.");
    expect(rootDocument(shell, manifest)).not.toContain("Build something useful.");
    expect(rootDocument(shell, manifest)).not.toContain("Follow an idea.");
    expect(rootDocument(shell, manifest)).not.toContain("Book One’s preface · Free to read");
    expect(rootDocument(shell, manifest)).not.toContain("Questions for inquiry");
  });

  it("keeps the leave page out of search engines", () => {
    const leave = routeAt("/readers/leave");
    expect(leave.noindex).toBe(true);
    expect(renderRoute(shell, leave)).toContain('<meta name="robots" content="noindex" />');
    expect(renderRoute(shell, routeAt("/about"))).not.toContain("noindex");
  });

  it("keeps a dollar sign in a title as written", () => {
    const html = renderRoute(shell, { ...routeAt("/privacy"), title: "What $& costs" });
    expect(html).toContain("<title>What $&amp; costs</title>");
  });
});

describe("essays", () => {
  it("advertises the feed of the current publication in each script-free page", () => {
    for (const [path, feed] of [
      [AMM.route, AMM.feed], ["/amm/editions", AMM.feed], [AMM.introduction.route, AMM.feed], ["/blog", "/feed.xml"],
    ]) {
      const html = renderRoute(shell, routes.find(route => route.route === path)!);
      const head = new DOMParser().parseFromString(html, "text/html").head;
      expect([...head.querySelectorAll('link[type="application/rss+xml"]')].map(link => link.getAttribute("href")))
        .toEqual([`${SITE_URL}${feed}`]);
      expect([...head.querySelectorAll('link[type="application/feed+json"]')].map(link => link.getAttribute("href")))
        .toEqual([`${SITE_URL}${feed.replace(/\.xml$/, ".json")}`]);
    }
  });
  const essayFile = (front: string, body: string) => `---\n${front}\n---\n\n${body}\n`;
  const older = parseEssay(
    essayFile(
      [
        "title: Fear narrows",
        "summary: Why fear shrinks what feels possible.",
        "published: 2026-10-01",
        "levels: [observation, model]",
        "concepts: [fear-gating]",
      ].join("\n"),
      "See [the concept map](/doctrine/fear-gating). A CDATA end ]]> stays text.",
    ),
    "fear-narrows",
  );
  const newer = parseEssay(
    essayFile(
      [
        "title: Is a language model a Digital Organism? Q&A",
        "summary: What DOT's definition says about machines.",
        "published: 2026-10-14",
        "updated: 2026-10-20",
        "levels: [model, hypothesis]",
      ].join("\n"),
      "The text.",
    ),
    "language-models",
  );
  const essays = [newer, older];

  it("keeps the old archive address as a canonical alias and preserves external letters in the blog", () => {
    const alias = routes.find((route) => route.route === "/essays")!;
    expect(alias.canonicalRoute).toBe("/blog");
    expect(alias.prerender).toContain('href="/blog">All writing</a>');
    expect(renderRoute(shell, alias)).toContain('<link rel="canonical" href="https://dotheory.org/blog/" data-rh="true" />');
    expect(renderRoute(shell, alias)).not.toContain('name="robots" content="noindex"');
    const sitemap = sitemapXml(routes, "2026-10-06");
    expect(sitemap).toContain("<loc>https://dotheory.org/blog/</loc>");
    expect(sitemap).not.toContain("<loc>https://dotheory.org/essays/</loc>");
    const blog = routes.find((route) => route.route === "/blog")!;
    expect(blog.title).toBe(`Writing & ideas — ${AUTHOR.name}`);
    expect(blog.description).toContain("AI, digital products, consciousness");
    expect(blog.prerender).toContain('href="/about#about-products">View projects</a>');
    expect(blog.prerender).toContain('href="/book/digital-organism-theory">Read Book One</a>');
    expect(blog.prerender).toContain(`href="${SITE_URL}/feed.xml">Follow with RSS</a>`);
    expect(blog.prerender).toContain('href="/readers">Open the reader list</a>');
    expect(blog.prerender).toContain("Discuss a project");
    expect(blog.prerender).toContain("Start here · From Book One");
    expect(blog.prerender).toContain('href="/book/digital-organism-theory/the-painting#learning-to-see-from-between-paintings">Read the passage</a>');
    expect(blog.prerender).toContain("AI will not kill you. The one saying that it will, will");
    expect(blog.prerender).toContain('href="/amm"');
    expect(blog.prerender).toContain("An independent publication");
    expect(routes.filter((route) => route.route.startsWith("/essays/")).map(route => route.route))
      .toEqual(expect.arrayContaining([AMM.introduction.route, "/essays/amm-chapter-one-the-leech", "/essays/amm-chapter-two-the-leechs-anatomy"]));
    const home = rootDocument(shell, manifest);
    expect(home).toContain('href="/blog"');
    expect(home).not.toContain('href="/essays"');
    expect(home).not.toContain('href="/feed.xml"');
  });

  it("each state their author, dates, and the concepts they build on", async () => {
    const withEssays: PublicRoute[] = await publicRoutes(manifest, { essays });
    const route = withEssays.find((candidate) => candidate.route === "/essays/fear-narrows")!;
    expect(route.ogType).toBe("article");
    expect(route.lastmod).toBe("2026-10-01");
    const article = nodeOfType(route, "Article") as Record<string, unknown>;
    expect((article.author as Record<string, unknown>)["@id"]).toBe(`${SITE_URL}/about#person`);
    expect(article.datePublished).toBe("2026-10-01");
    expect((article.about as Array<{ name: string }>)[0].name).toBe("The Fear-Gating Principle");
    expect(route.prerender).toContain('href="/blog">All writing</a>');
    expect(route.prerender).toContain("End of essay");

    const revised = withEssays.find((candidate) => candidate.route === "/essays/language-models")!;
    expect((nodeOfType(revised, "Article") as Record<string, unknown>).dateModified).toBe("2026-10-20");
    const revisedHtml = renderRoute(shell, revised);
    expect(revisedHtml).toContain('<meta property="article:published_time" content="2026-10-14" />');
    expect(revisedHtml).toContain('<meta property="article:modified_time" content="2026-10-20" />');
    expect(revisedHtml).toContain(`<meta property="article:author" content="${SITE_URL}/about/" />`);

    const parsedJsonFeed = JSON.parse(jsonFeed(essays)) as {
      version: string;
      feed_url: string;
      items: Array<{ id: string; url: string; content_html: string; date_modified?: string }>;
    };
    expect(parsedJsonFeed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(parsedJsonFeed.feed_url).toBe(`${SITE_URL}/feed.json`);
    expect(parsedJsonFeed.items[0].url).toBe(`${SITE_URL}/essays/language-models/`);
    expect(parsedJsonFeed.items[0].date_modified).toBe("2026-10-20T00:00:00Z");
    expect(parsedJsonFeed.items[1].content_html).toContain(`href="${SITE_URL}/doctrine/fear-gating"`);

    const llms = llmsTxt(manifest, { essays, writing: [] });
    expect(llms).toContain("T × E (Speculation):");
    expect(llms).toContain("Little c is within Big C, not within RF₀");
    expect(llms).toContain("incubator for awareness");
    expect(llms).toContain(`${SITE_URL}/book/digital-organism-theory/`);
    expect(llms).toContain(`${SITE_URL}/amm/`);
    expect(llms).toContain(`${SITE_URL}/feed.json`);
  });

  it("refuse to link a concept the map does not have", async () => {
    const stray = { ...older, concepts: ["not-a-concept"] };
    await expect(publicRoutes(manifest, { essays: [stray] })).rejects.toThrow(/not a concept/);
  });

  it("carries the same banner into HTML, Article metadata, link previews, the archive, and RSS", async () => {
    const covered = { ...older, format: "case-study", series: "Architecture notes", cover: { src: "/essay-media/fear-narrows/abc-cover.webp", alt: 'A diagram with "connections"', caption: "Diagram & credit", width: 1600, height: 900 }, body: '![Detail](/essay-media/fear-narrows/detail.png "Figure & credit")' };
    const entries: PublicRoute[] = await publicRoutes(manifest, { essays: [covered] });
    const route = entries.find((item) => item.route === "/essays/fear-narrows")!;
    expect(route.image).toBe(covered.cover.src);
    expect(route.prerender).toContain("Case study · Architecture notes");
    expect(route.prerender).toContain("End of case study");
    expect(route.prerender).toContain("<figcaption>Diagram &amp; credit</figcaption>");
    expect(route.prerender).toContain("<figcaption>Figure &amp; credit</figcaption>");
    expect((nodeOfType(route, "Article") as Record<string, unknown>).image).toBe(`${SITE_URL}${covered.cover.src}`);
    expect(renderRoute(shell, route)).toContain(`property="og:image" content="${SITE_URL}${covered.cover.src}"`);
    expect(renderRoute(shell, route)).toContain('property="og:image:height" content="900"');
    expect(entries.find((item) => item.route === "/blog")!.prerender).toContain(covered.cover.src);
    expect(rssXml([covered])).toContain(`src="${SITE_URL}${covered.cover.src}"`);
    expect(rssXml([covered])).toContain("<figcaption>Figure &amp; credit</figcaption>");
  });

  it("are carried whole by a feed a reader's own software can pull", () => {
    const xml = rssXml(essays);
    const feed = new DOMParser().parseFromString(xml, "application/xml");
    expect(feed.querySelector("parsererror")).toBeNull();

    const items = Array.from(feed.querySelectorAll("item"));
    expect(items.map((item) => item.querySelector("link")?.textContent)).toEqual([
      `${SITE_URL}/essays/language-models/`,
      `${SITE_URL}/essays/fear-narrows/`,
    ]);
    expect(items[0].querySelector("title")?.textContent).toBe(
      "Is a language model a Digital Organism? Q&A",
    );
    // Root-relative links would point nowhere from inside a feed reader.
    expect(xml).toContain(`href="${SITE_URL}/doctrine/fear-gating"`);
    // A "]]>" in the prose must not end the CDATA block and break the feed.
    const encoded = items[1].getElementsByTagNameNS(
      "http://purl.org/rss/1.0/modules/content/",
      "encoded",
    )[0];
    expect(encoded.textContent).toContain("A CDATA end ]]&gt; stays text.");
  });

  it("lets readers subscribe before the first piece without inventing an item or date", () => {
    const feed = new DOMParser().parseFromString(rssXml([]), "application/xml");
    expect(feed.querySelector("parsererror")).toBeNull();
    expect(feed.querySelector("channel > link")?.textContent).toBe(`${SITE_URL}/blog/`);
    expect(feed.querySelectorAll("item")).toHaveLength(0);
    expect(feed.querySelector("lastBuildDate")).toBeNull();
    expect(feed.getElementsByTagNameNS("http://www.w3.org/2005/Atom", "link")[0].getAttribute("href")).toBe(`${SITE_URL}/feed.xml`);
  });
});

describe("native writing", () => {
  const api = "https://api.example.org";
  const manifestFor = (title: string) => ({
    title,
    summary: "An analysis of the world through DOT.",
    release: { number: 2 },
    revision: { content_hash: "hash" },
    claims: [
      { claim_id: "model", statement: "Separate model", epistemic_level: "Model", origin: "author_originated" },
      { claim_id: "hypothesis", statement: "The author's claim", epistemic_level: "Hypothesis", origin: "sourced" },
    ],
    sources: [{ claim_id: "hypothesis", external_uri: "https://example.org/report", locator: "Fig. 2 & notes", relation: "cites" }],
  });
  const responses: Record<string, unknown> = {
    "/v1/academy/delivery/catalog?space=dot-academy&include_withdrawn=true": [
      { work_id: "awork_abc123", work_slug: "ai", title: "AI letter", summary: "An analysis.", kind: "essay", release_number: 2, released_at: "2026-10-05T12:00:00Z", withdrawn_at: null },
      { work_id: "awork_gone", work_slug: "gone", title: "Gone", summary: null, kind: "essay", release_number: 1, released_at: "2026-10-01T12:00:00Z", withdrawn_at: "2026-10-02T00:00:00Z" },
      { work_id: "awork_def", work_slug: "def", title: "A definition", summary: null, kind: "definition", release_number: 1, released_at: "2026-10-01T12:00:00Z", withdrawn_at: null },
    ],
    "/v1/academy/delivery/works/awork_abc123/releases/1": { withdrawn: true, title: "AI letter", reason: "Corrected" },
    "/v1/academy/delivery/works/awork_abc123/releases/2": { manifest: manifestFor("AI letter"), body_ref: "academy/space/releases/2.md" },
    "/v1/academy/delivery/body/academy/space/releases/2.md": "The **whole** text.\n\n<script>alert(1)</script>",
  };
  const fetchImpl = async (url: string) => {
    const key = url.slice(api.length);
    if (!(key in responses)) return new Response("missing", { status: 404 });
    const value = responses[key];
    return new Response(typeof value === "string" ? value : JSON.stringify(value));
  };

  it("is not fetched by local builds", async () => {
    expect(await fetchNativeWriting("http://127.0.0.1:8000", { fetchImpl: () => { throw new Error("no network"); } })).toEqual([]);
    expect(await fetchNativeWriting(undefined)).toEqual([]);
  });

  it("gives every live release its own shareable page with whole text, claims and sources", async () => {
    const writing = await fetchNativeWriting(api, { fetchImpl });
    expect(writing.map((item: { id: string }) => item.id)).toEqual(["awork_gone", "awork_abc123"]);
    const withWriting: PublicRoute[] = await publicRoutes(manifest, { essays: [], writing });
    const paths = withWriting.map((route) => route.route);
    expect(paths).toContain("/writing/awork_abc123");
    expect(paths).toContain("/writing/awork_abc123/releases/2");
    expect(paths).not.toContain("/writing/awork_abc123/releases/1");

    const page = withWriting.find((route) => route.route === "/writing/awork_abc123/releases/2")!;
    expect(page.ogType).toBe("article");
    expect(page.title).toBe(`AI letter — ${AUTHOR.name}`);
    expect(page.prerender).toContain("<strong>whole</strong>");
    expect(page.prerender).not.toContain("<script>");
    const ledger = new DOMParser().parseFromString(page.prerender, "text/html").querySelector("#claim-ledger")!;
    const [model, hypothesis] = ledger.querySelectorAll(":scope > ol > li");
    expect(model.querySelector("a")).toBeNull();
    expect(hypothesis.textContent).toContain("Hypothesis · Sourced");
    expect(hypothesis.textContent).toContain("The author's claim");
    expect(hypothesis.querySelector("ul")?.textContent).toContain("Fig. 2 & notes");
    expect(page.prerender).toContain('href="https://example.org/report"');
    expect(page.prerender).toContain('href="/blog">All writing</a>');
    expect(page.prerender).toContain("End of essay");
    const html = renderRoute(shell, page);
    expect(html).toContain(`<meta property="og:url" content="${SITE_URL}/writing/awork_abc123/releases/2/" />`);
    expect(html).toContain('<meta property="og:title" content="AI letter — ');
    expect(html).toContain(`<meta name="${WRITING_RELEASE_META}" content="awork_abc123@2" />`);
    const canonical = withWriting.find((route) => route.route === "/writing/awork_abc123")!;
    expect(renderRoute(shell, canonical)).toContain(`<meta name="${WRITING_RELEASE_META}" content="awork_abc123@2" />`);
    const withdrawn = withWriting.find((route) => route.route === "/writing/awork_gone")!;
    expect(renderRoute(shell, withdrawn)).not.toContain(WRITING_RELEASE_META);

    const publications = withWriting.find((route) => route.route === "/publications")!;
    expect(publications.prerender).toContain('href="/amm">Explore the AMM publication</a>');
  });

  describe("with a readable address", () => {
    const named = async (url: string) => {
      if (url.includes("/delivery/catalog")) return Response.json([{ work_id: "awork_abc123", work_slug: "ai", address: "my-silence-and-yours", former_addresses: ["an-earlier-title"], title: "My Silence, and Yours", summary: null, kind: "essay", release_number: 2, released_at: "2026-12-23T20:39:37Z", withdrawn_at: null }]);
      if (url.endsWith("/works/awork_abc123/releases/2")) return Response.json({ manifest: { ...manifestFor("My Silence, and Yours"), summary: null, presentation: { format: "letter", series: "" } }, body_ref: "academy/space/releases/2.md" });
      if (url.includes("/delivery/body/")) return new Response("# My Silence, and Yours\n\nTo my ==family==, friends and [neighbors](https://example.org).[^1] We are trained to look away from one another, and nobody ever taught us how to look back again. This sentence runs past what a preview can hold, so it is left out whole.\n\n[^1]: A note.");
      if (url.endsWith("/card.png")) return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "content-type": "image/png" } });
      return fetchImpl(url);
    };
    const head = (html: string, selector: string) => new DOMParser().parseFromString(html, "text/html").querySelector(selector)?.getAttribute("content") ?? new DOMParser().parseFromString(html, "text/html").querySelector(selector)?.getAttribute("href");

    it("keeps every name a piece was shared under, and tells search and apps the one it has now", async () => {
      const writing = await fetchNativeWriting(api, { fetchImpl: named });
      const routes: PublicRoute[] = await publicRoutes(manifest, { essays: [], writing });
      const url = `${SITE_URL}/writing/my-silence-and-yours/`;
      for (const name of ["my-silence-and-yours", "awork_abc123", "an-earlier-title"]) {
        const page = renderRoute(shell, routes.find(route => route.route === `/writing/${name}`)!);
        expect(head(page, 'link[rel="canonical"]'), name).toBe(url);
        expect(head(page, 'meta[property="og:url"]'), name).toBe(url);
        expect(head(page, `meta[name="${WRITING_RELEASE_META}"]`), name).toBe("awork_abc123@2");
        expect(routes.some(route => route.route === `/writing/${name}/releases/2`), name).toBe(true);
      }
      const sitemap = sitemapXml(routes, "2026-12-23");
      expect(sitemap).toContain(`${url}</loc>`);
      expect(sitemap).not.toMatch(/awork_abc123|an-earlier-title/);
      expect(routes.find(route => route.route === "/blog")!.prerender).toContain('href="/writing/my-silence-and-yours"');
    });

    it("stores what is published beside the pages, with its pictures, for when the service is away", async () => {
      const directory = mkdtempSync(join(tmpdir(), "dot-stored-"));
      try {
        const asset = { path: "calf.webp", src: "/v1/academy/delivery/media/calf.webp", width: 16, height: 9, bytes: 4 };
        const lost = { ...asset, path: "lost.png", src: "/v1/academy/delivery/media/lost.png" };
        const cover = { path: "calf.webp", alt: "A calf", caption: "" };
        const serve = async (url: string) => {
          if (url.includes("/delivery/catalog")) return Response.json([{ ...(await (await named(url)).json())[0], cover: { src: asset.src, alt: "A calf", width: 16, height: 9 } }, { work_id: "awork_gone", work_slug: "gone", title: "Gone", summary: null, kind: "essay", release_number: 1, released_at: "2026-10-01T00:00:00Z", withdrawn_at: "2026-10-02T00:00:00Z", withdrawal_reason: "Correction pending" }]);
          if (url.endsWith("/works/awork_abc123/releases/2")) return Response.json({ manifest: { ...manifestFor("My Silence, and Yours"), presentation: { format: "letter", series: "", cover }, assets: [asset, lost] }, body_ref: "academy/space/releases/2.md" });
          if (url.endsWith("calf.webp")) return new Response(new Uint8Array([1, 2, 3, 4]));
          if (url.endsWith("lost.png")) return new Response("", { status: 500 });
          return named(url);
        };
        const writing = await fetchNativeWriting(api, { fetchImpl: serve });
        await storeCopies({ writing, siteContent: { "site.home.lede": "My words" } }, directory, { fetchImpl: serve });
        const read = (name: string) => JSON.parse(readFileSync(join(directory, "stored", name), "utf8"));
        const catalog = read("writing.json") as { work_id: string; cover?: { src: string }; withdrawal_reason?: string }[];
        const letter = catalog.find(entry => entry.work_id === "awork_abc123")!;
        expect(letter.cover?.src).toMatch(/^\/stored\/media\/[0-9a-f]{64}\.webp$/);
        expect([...readFileSync(join(directory, letter.cover!.src))]).toEqual([1, 2, 3, 4]);
        expect(catalog.find(entry => entry.work_id === "awork_gone")?.withdrawal_reason).toBe("Correction pending");
        const piece = read("writing/awork_abc123-2.json");
        expect(piece.body).toContain("We are trained to look away");
        expect(piece.delivery).toMatchObject({ address: "my-silence-and-yours", released_at: "2026-12-23T20:39:37Z" });
        expect(piece.delivery.manifest.assets.map((item: { src: string }) => item.src)).toEqual([letter.cover!.src, lost.src]);
        expect(read("site-content.json")).toEqual({ "site.home.lede": "My words" });
      } finally { rmSync(directory, { recursive: true }); }
    });

    it("gives a feed the new address without delivering an old piece again", async () => {
      const xml = rssXml(feedEntries([], await fetchNativeWriting(api, { fetchImpl: named })));
      const feed = new DOMParser().parseFromString(xml, "application/xml");
      expect(feed.querySelector("item > link")?.textContent).toBe(`${SITE_URL}/writing/my-silence-and-yours/`);
      expect(feed.querySelector("item > guid")?.textContent).toBe(`${SITE_URL}/writing/awork_abc123/`);
    });

    it("shares a piece that has no summary or artwork with its opening words and a card of its title", async () => {
      const writing = await fetchNativeWriting(api, { fetchImpl: named });
      const directory = mkdtempSync(join(tmpdir(), "dot-cards-"));
      try {
        await saveTitleCards(writing, directory, { fetchImpl: named });
        expect(existsSync(join(directory, "og/writing/awork_abc123-2.png"))).toBe(true);
      } finally { rmSync(directory, { recursive: true }); }
      const page = renderRoute(shell, (await publicRoutes(manifest, { essays: [], writing }) as PublicRoute[]).find(route => route.route === "/writing/my-silence-and-yours")!);
      expect(head(page, 'meta[property="og:image"]')).toBe(`${SITE_URL}/og/writing/awork_abc123-2.png`);
      expect(head(page, 'meta[property="og:description"]')).toBe("To my family, friends and neighbors. We are trained to look away from one another, and nobody ever taught us how to look back again.");
    });

    it("falls back to the writing card when the service has none", async () => {
      const writing = await fetchNativeWriting(api, { fetchImpl: named });
      await saveTitleCards(writing, "unused", { fetchImpl: async () => new Response("", { status: 404 }) });
      const page = renderRoute(shell, (await publicRoutes(manifest, { essays: [], writing }) as PublicRoute[]).find(route => route.route === "/writing/my-silence-and-yours")!);
      expect(head(page, 'meta[property="og:image"]')).toBe(`${SITE_URL}/og/henok-writing.png`);
    });
  });

  it("carries released artwork into reading HTML, sharing metadata and RSS", async () => {
    const src = "/v1/academy/delivery/works/awork_abc123/releases/2/media/banner";
    const enriched = async (url: string) => {
      if (url.endsWith("/works/awork_abc123/releases/2")) return Response.json({
        manifest: { ...manifestFor("AI letter"), presentation: { format: "letter", series: AMM.series, cover: { path: "post/banner.png", alt: "Banner description", caption: "Image credit" } }, assets: [{ path: "post/banner.png", src, width: 1600, height: 900 }] },
        body_ref: "academy/space/releases/2.md",
      });
      if (url.includes("/delivery/body/")) return new Response("![Inline description][image]\n\n[image]: post/banner.png");
      return fetchImpl(url);
    };
    const writing = await fetchNativeWriting(api, { fetchImpl: enriched });
    const routes: PublicRoute[] = await publicRoutes(manifest, { essays: [], writing });
    const page = routes.find(route => route.route === "/writing/awork_abc123")!;
    expect(page.prerender).toContain(`src="${api}${src}"`);
    expect(page.prerender).toContain('alt="Banner description"');
    expect(page.prerender).toContain('alt="Inline description"');
    expect(renderRoute(shell, page)).toContain(`<meta property="og:image" content="${api}${src}"`);
    expect(renderRoute(shell, page)).toContain(`type="application/rss+xml" title="${AMM.title}" href="${SITE_URL}${AMM.feed}"`);
    const entries = feedEntries([], writing);
    for (const xml of [rssXml(entries), rssXml(entries.filter((item: { series?: string }) => item.series === AMM.series), AMM)]) {
      expect(xml).toContain(`${api}${src}`);
      const feed = new DOMParser().parseFromString(xml, "application/xml");
      const entry = feed.getElementsByTagNameNS("http://purl.org/rss/1.0/modules/content/", "encoded")[0].textContent!;
      const ledger = new DOMParser().parseFromString(entry, "text/html").querySelector("#claim-ledger")!;
      expect(ledger.querySelector("ol > li:nth-child(2) a")?.getAttribute("href")).toBe("https://example.org/report");
      expect([...feed.querySelectorAll("item > guid")].map(guid => guid.textContent)).toEqual([`${SITE_URL}/writing/awork_abc123/`]);
      expect(feed.querySelector("item")?.getElementsByTagNameNS(WRITING_RSS_NAMESPACE, "release")[0]?.textContent).toBe("awork_abc123@2");
    }
  });

  it("shares a piece with its own first artwork when it has no banner, and sets its key lines", async () => {
    const src = "/v1/academy/delivery/works/awork_abc123/releases/2/media/myth";
    const illustrated = async (url: string) => {
      if (url.endsWith("/works/awork_abc123/releases/2")) return Response.json({
        manifest: { ...manifestFor("AI letter"), presentation: { format: "letter", series: AMM.series }, assets: [{ path: "draft.webp", src: `${src}-draft`, width: 1600, height: 900 }, { path: "myth.webp", src, width: 1672, height: 941 }], claims: [{ claim_id: "one", statement: "Fear ==narrows== us.", epistemic_level: "Model", origin: "author_originated" }] },
        body_ref: "academy/space/releases/2.md",
      });
      if (url.includes("/delivery/body/")) return new Response("<!-- ![A draft](draft.webp) -->\n\n![The calf at the gate][calf]\n\n[calf]: myth.webp\n\nThe ==words that matter== here.\n\n==A held line.==");
      return fetchImpl(url);
    };
    const writing = await fetchNativeWriting(api, { fetchImpl: illustrated });
    const page = (await publicRoutes(manifest, { essays: [], writing }) as PublicRoute[]).find(route => route.route === "/writing/awork_abc123")!;
    const html = renderRoute(shell, page);
    expect(html).toContain(`<meta property="og:image" content="${api}${src}"`);
    expect(html).toContain('<meta property="og:image:alt" content="The calf at the gate"');
    expect(html).not.toContain("PTundefinedM");
    expect(page.prerender).toContain('The <mark class="key-line">words that matter</mark> here.');
    expect(page.prerender).toContain("<p>Fear narrows us.</p>");
    expect(page.prerender).not.toContain("==");
    const feed = rssXml(feedEntries([], writing));
    expect(feed).toContain("The <strong>words that matter</strong> here.");
    expect(feed).toContain("<blockquote>\n<p>A held line.</p>\n</blockquote>");
  });

  it("fails the build rather than silently dropping published work", async () => {
    const broken = async () => new Response("down", { status: 503 });
    await expect(fetchNativeWriting(api, { fetchImpl: broken })).rejects.toThrow(/503/);
  });
});
