/**
 * DOT's editable page copy (ADR-0062, extending ADR-0021). Shared by the
 * reader, the Studio page editor, and the static build so all three agree on
 * which words can change and under which key.
 *
 * Two kinds of source:
 * - JSON page copy: every plain string, except identifiers, links, and tones.
 * - Markdown documents (about, privacy, terms): one field per `##` section.
 */

import { headingSlug } from "../../attention-os/reader/headingSlug.js";

export const DOT_COPY_PAGES = [
  { name: "home", title: "Home", route: "/" },
  { name: "academy", title: "Academy", route: "/academy" },
  { name: "bookLanding", title: "Book One", route: "/book/digital-organism-theory" },
  { name: "blog", title: "Writing", route: "/blog" },
  { name: "builder", title: "About · Building", route: "/about" },
  { name: "contact", title: "Contact", route: "/contact" },
  { name: "readers", title: "Reader list", route: "/readers" },
];

export const DOT_DOCUMENTS = [
  { name: "about", title: "About · Where the work comes from", route: "/about" },
  { name: "privacy", title: "Privacy", route: "/privacy" },
  { name: "terms", title: "Terms", route: "/terms" },
];

// Structure, not copy: identifiers, destinations, colors, and ordering.
const STRUCTURAL = /^(?:id|value|tone|to|url|href|route|slug|src|icon|photo|email|projectOrder|otherProjects)$|(?:Path|Url|Href|Route)$/;
const LINK_LIKE = /^(?:\/|#|https?:|mailto:)/;

const segment = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
const words = (value) => String(value).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").toLowerCase()
  .replace(/\bamm\b/g, "AMM").replace(/^./, (letter) => letter.toUpperCase());

/** Plain-copy fields of one JSON page source. */
export function pageCopyFields(name, content) {
  const page = DOT_COPY_PAGES.find((item) => item.name === name);
  if (!page) throw new Error(`Unknown DOT page source: ${name}`);
  const fields = [];
  const walk = (value, path, keyPath, labels) => {
    if (typeof value === "string") {
      if (!value.trim() || LINK_LIKE.test(value)) return;
      const nested = labels.length > 1 && path.length > 1 && typeof content[path[0]] === "object";
      fields.push({
        source: name,
        group: nested ? `${page.title} · ${labels[0]}` : page.title,
        route: page.route,
        path: path.join("."),
        key: `dot.${segment(name)}.${keyPath.join(".")}`,
        label: (nested ? labels.slice(1) : labels).join(" · "),
        text: value,
        markdown: false,
      });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        const id = item && typeof item === "object" ? item.id ?? item.value ?? item.slug : undefined;
        walk(item, [...path, index], [...keyPath, segment(id ?? index)], [...labels, id ? words(id) : `Item ${index + 1}`]);
      });
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (STRUCTURAL.test(key)) continue;
        walk(item, [...path, key], [...keyPath, segment(key)], [...labels, words(key)]);
      }
    }
  };
  walk(content, [], [], []);
  return fields;
}

/** One field per `##` section; the text before the first heading is the opening. */
export function documentFields(name, markdown) {
  const document = DOT_DOCUMENTS.find((item) => item.name === name);
  if (!document) throw new Error(`Unknown DOT document: ${name}`);
  const used = new Set();
  return markdown.split(/^(?=## )/m).map((chunk, index) => {
    const heading = chunk.match(/^## (.+)$/m)?.[1]?.trim();
    let slug = heading ? headingSlug(heading) || `section-${index}` : "opening";
    while (used.has(slug)) slug = `${slug}-${index}`;
    used.add(slug);
    return {
      source: name,
      group: document.title,
      route: document.route,
      path: String(index),
      key: `dot.page.${name}.${slug}`,
      label: heading ?? "Opening",
      text: chunk.trim(),
      markdown: true,
    };
  }).filter((field) => field.text);
}

const valueOf = (resolve, field) => {
  const value = resolve(field.key, field.text);
  return typeof value === "string" && value.trim() ? value : field.text;
};

export function resolvePageCopy(name, content, resolve) {
  const result = structuredClone(content);
  for (const field of pageCopyFields(name, content)) {
    const parts = field.path.split(".");
    const last = parts.pop();
    const parent = parts.reduce((value, part) => value[part], result);
    parent[last] = valueOf(resolve, field);
  }
  return result;
}

export function resolveDocument(name, markdown, resolve) {
  return documentFields(name, markdown).map((field) => valueOf(resolve, field)).join("\n\n") + "\n";
}

/** Resolver over a plain `{ key: value }` map of published overrides (the static build). */
export const publishedResolver = (blocks) => (key, text) =>
  typeof blocks?.[key] === "string" && blocks[key].trim() ? blocks[key] : text;
