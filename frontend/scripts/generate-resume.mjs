// Rebuild the public PDF after editing author.json or career.json:
// pnpm --dir frontend exec node scripts/generate-resume.mjs
// Uses the browser already installed for this repository's E2E checks.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const author = JSON.parse(await readFile(new URL("src/content/author.json", root), "utf8"));
const career = JSON.parse(await readFile(new URL("src/content/career.json", root), "utf8"));
const escape = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const byline = author.suffix ? `${author.name}, ${author.suffix}` : author.name;
const profiles = [
  ["dotheory.org", "https://dotheory.org/about"],
  author.links.linkedin && ["LinkedIn", author.links.linkedin],
  author.links.github && ["GitHub", author.links.github],
].filter(Boolean);

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>${escape(byline)} — Résumé</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; color: #1c2020; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Arial, sans-serif; font-size: 9.15pt; line-height: 1.44; }
  h1 { margin: 0 0 4pt; font-family: Georgia, "Source Serif 4", serif; font-size: 22pt; font-weight: 600; letter-spacing: -0.4pt; }
  .role { margin: 0; font-size: 9.75pt; font-weight: 600; color: #2b3532; }
  .contact { margin: 6pt 0 15pt; font-size: 8.75pt; color: #48524e; }
  a { color: inherit; text-decoration: none; }
  h2 { margin: 16pt 0 7pt; padding-bottom: 3.5pt; border-bottom: 0.6pt solid #c9c2b4; font-size: 8.75pt; font-weight: 700; letter-spacing: 1.1pt; text-transform: uppercase; color: #7a2d20; break-after: avoid; }
  h3 { margin: 0; font-family: Georgia, "Source Serif 4", serif; font-size: 11pt; font-weight: 600; break-after: avoid; }
  p { margin: 0; }
  .profile { color: #252928; line-height: 1.5; }
  .section-note { color: #545b57; font-size: 8.5pt; margin-bottom: 2pt; }
  .job { margin-top: 12pt; }
  .job-heading { display: flex; justify-content: space-between; align-items: baseline; gap: 10pt; break-after: avoid; }
  .period { white-space: nowrap; color: #545b57; font-size: 8.5pt; font-variant-numeric: tabular-nums; }
  .job-role { margin-top: 2pt; font-weight: 600; break-after: avoid; }
  .location { font-weight: 400; color: #545b57; }
  .job-summary { margin-top: 3pt; color: #48524e; font-style: italic; break-after: avoid; }
  ul { margin: 5pt 0 0; padding-left: 13pt; }
  li { padding-left: 2pt; margin-bottom: 3.5pt; break-inside: avoid; }
  .education { break-inside: avoid; margin-top: 7pt; }
  .education p + p { margin-top: 1.5pt; }
  .thesis { margin-top: 3pt; color: #48524e; }
  .skills { margin: 0; }
  .skill { display: grid; grid-template-columns: 132pt 1fr; gap: 10pt; padding: 3.5pt 0; border-bottom: 0.4pt solid #e5dfd3; break-inside: avoid; }
  .skill:last-child { border-bottom: 0; }
  dt { font-weight: 600; } dd { margin: 0; color: #2b312f; }
  .resume-nav { display: none; }
  @media screen {
    :root { color-scheme: light dark; --paper: #f6f1e7; --ink: #232525; --muted: #656157; --rule: #d3cbbd; --accent: #a73524; }
    @media (prefers-color-scheme: dark) {
      :root { --paper: #202222; --ink: #f2ecdf; --muted: #bab5a9; --rule: #484a45; --accent: #f09279; }
    }
    body { max-width: 880px; margin: 0 auto; padding: 44px 28px 64px; background: var(--paper); color: var(--ink); font-size: 15px; line-height: 1.68; }
    h1 { font-size: 34px; line-height: 1.15; overflow-wrap: anywhere; }
    h2 { margin-top: 36px; border-bottom-color: var(--rule); font-size: 12px; color: var(--accent); }
    h3 { font-size: 20px; }
    .role { font-size: 15px; color: var(--ink); }
    .contact, .period, .location, .section-note, .thesis, .job-summary { color: var(--muted); }
    .contact { font-size: 14px; margin-top: 10px; }
    .profile, dd { color: var(--ink); }
    .resume-nav { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 24px; margin-bottom: 36px; padding-bottom: 14px; border-bottom: 1px solid var(--rule); font-size: 14px; }
    a { text-decoration: underline; text-underline-offset: 4px; text-decoration-color: var(--rule); }
    a:hover { color: var(--accent); text-decoration-color: currentColor; }
    a:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
    .job-heading { flex-wrap: wrap; gap: 4px 16px; }
    .period { font-size: 13px; }
    .job { margin-top: 26px; }
    .job-summary { margin-top: 6px; font-size: 14px; }
    li { margin-bottom: 9px; }
    .education { margin-top: 18px; }
    .skill { grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr); padding-block: 10px; border-bottom-color: var(--rule); }
  }
  @media screen and (max-width: 600px) {
    body { padding: 24px 18px 48px; }
    h1 { font-size: 28px; }
    .skill { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  }
</style></head><body>
<nav class="resume-nav" aria-label="Résumé"><a href="/about">← Back to portfolio</a><a href="${escape(author.resumeUrl)}" download>Download PDF</a></nav>
<header><h1>${escape(byline)}</h1><p class="role">${escape(author.role)}</p>
<p class="contact">${escape(career.location)} · <a href="mailto:${escape(author.email)}">${escape(author.email)}</a>${profiles.map(([label, href]) => ` · <a href="${escape(href)}">${escape(label)}</a>`).join("")}</p></header>
<section><h2>Profile</h2><p class="profile">${escape(career.profile)}</p></section>
<section><h2>Selected recent experience</h2><p class="section-note">${escape(career.background)}.</p>${career.experience.map((job) => `<article class="job"><div class="job-heading"><h3>${escape(job.company)}</h3><span class="period">${escape(job.period)}</span></div><p class="job-role">${escape(job.role)} <span class="location">· ${escape(job.location)}</span></p>${job.summary ? `<p class="job-summary">${escape(job.summary)}</p>` : ""}<ul>${job.highlights.map((point) => `<li>${escape(point)}</li>`).join("")}</ul></article>`).join("")}</section>
<section><h2>Education</h2>${author.credentials.map((credential) => `<div class="education"><p><strong>${escape(credential.degree)}</strong></p><p>${escape(credential.institution)} · ${credential.year}</p>${credential.dissertation ? `<p class="thesis">Thesis: ${escape(credential.dissertation.title)}</p>` : ""}</div>`).join("")}</section>
<section><h2>Technical skills</h2><dl class="skills">${career.skills.map((skill) => `<div class="skill"><dt>${escape(skill.domain)}</dt><dd>${escape(skill.technologies)}</dd></div>`).join("")}</dl></section>
</body></html>\n`;

const directory = new URL("public/resume/", root);
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(html);
  await page.pdf({
    path: fileURLToPath(new URL("henok-ghebrechristos.pdf", directory)),
    format: "A4",
    margin: { top: "13mm", bottom: "15mm", left: "15mm", right: "15mm" },
    printBackground: true,
    tagged: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;padding:0 15mm;font:8px Arial;color:#545b57;display:flex;justify-content:space-between"><span>${escape(byline)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
  // Keep the accessible source beside the PDF for readers who prefer HTML.
  await writeFile(new URL("henok-ghebrechristos.html", directory), html);
  process.stdout.write("Generated public résumé PDF and accessible HTML from author.json and career.json.\n");
} finally {
  await browser.close();
}
