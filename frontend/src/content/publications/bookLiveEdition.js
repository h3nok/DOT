/**
 * Book One's live edition (ADR-0062): the newest Studio release laid over the
 * sealed edition it was opened from. The sealed edition keeps supplying what
 * Studio does not edit — figures, cover, PDF — and remains the fallback.
 *
 * Plain JavaScript so the reader and the static route materializer agree.
 */

const KINDS = new Set(["preface", "chapter", "coda", "appendix", "glossary", "references"]);
const WORDS_PER_MINUTE = 220;
/** A Studio section the current manuscript does not have (ADR-0073); it stays stored and is not read. */
export const WITHDRAWN_SECTION = "withdrawn";
const EXTENT_OVERRIDES = ["equations", "references", "depth_passages", "figures"];

const inEdition = (section) => Boolean(section.body_ref) && section.status !== WITHDRAWN_SECTION;

const count = (value) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined);
const slugOf = (title) =>
  title.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-") || "section";

/**
 * The edition the site ships with (ADR-0073): the author's manuscript laid over the
 * sealed edition it follows. The sealed edition keeps supplying the cover and the
 * PDF; the manuscript brings its own sections, figures, counts and reading contract.
 * Returns null when there is no manuscript newer than the sealed edition.
 */
export function manuscriptBookManifest(base, manuscript) {
  if (
    !manuscript ||
    manuscript.schema_version !== "publication.manuscript.v1" ||
    !Number.isInteger(manuscript.edition) ||
    manuscript.edition <= base.release.version ||
    !Array.isArray(manuscript.sections) ||
    manuscript.sections.length === 0
  ) return null;
  const version = manuscript.edition;
  const date = text(manuscript.prepared_at) ?? base.release.updated_at;
  const sections = [...manuscript.sections]
    .sort((a, b) => a.order - b.order)
    .map((section, index) => ({
      ...section,
      id: `dot-book-one-v${version}-${section.slug}`,
      order: index,
      // Read from the manuscript's folder, not the sealed edition's.
      manuscript: manuscript.id,
    }));
  const contract = manuscript.reader_contract ?? {};
  return {
    ...base,
    generated_at: `${date}T00:00:00Z`,
    source: { format: "manuscript", name: text(manuscript.source?.name) ?? manuscript.id },
    release: {
      id: `dot-book-one-v${version}`,
      version,
      status: "published",
      label: text(manuscript.label) ?? base.release.label,
      published_at: date,
      updated_at: date,
    },
    extent: {
      ...base.extent,
      ...Object.fromEntries(
        EXTENT_OVERRIDES.filter((key) => count(manuscript.extent?.[key]) !== undefined).map((key) => [key, manuscript.extent[key]]),
      ),
      chapters: sections.filter((section) => section.kind === "chapter").length,
      words: sections.reduce((total, section) => total + (count(section.word_count) ?? 0), 0),
      ...(base.extent.core_words !== undefined
        ? { core_words: sections.reduce((total, section) => total + (count(section.word_count) ?? 0), 0) }
        : {}),
    },
    reader_contract: {
      finite: true,
      autoplay: false,
      ...(contract.depth === "folded-on-request" ? { depth: "folded-on-request" } : {}),
      claim_levels: Array.isArray(contract.claim_levels) ? contract.claim_levels.filter((level) => typeof level === "string") : [],
    },
    sections,
    figures: Array.isArray(manuscript.figures) ? manuscript.figures : [],
    artifacts: base.artifacts ? { ...base.artifacts, pdf_edition: base.artifacts.pdf_edition ?? base.release.version } : base.artifacts,
    delivery: { source: "manuscript", base_edition: base.release.version, manuscript: manuscript.id },
  };
}

/** A delivery is Book One's Studio edition only if Studio opened it from a sealed edition. */
export function isBookOneStudioRelease(delivery) {
  return Boolean(
    delivery &&
      delivery.project?.type === "book" &&
      Number.isInteger(delivery.project?.meta?.base_edition) &&
      delivery.release?.status === "published" &&
      !delivery.release?.revoked_at &&
      Array.isArray(delivery.sections) &&
      delivery.sections.some(inEdition),
  );
}

export function liveEditionNumber(delivery) {
  return delivery.project.meta.base_edition + delivery.release.version;
}

/** Returns the live manifest, or null when the sealed edition is as new or newer. */
export function liveBookManifest(base, delivery) {
  if (!isBookOneStudioRelease(delivery)) return null;
  const version = liveEditionNumber(delivery);
  if (version <= base.release.version) return null;
  const meta = delivery.project.meta;
  const date = (delivery.release.published_at ?? delivery.generated_at ?? "").slice(0, 10) || base.release.updated_at;
  const seen = new Set();

  const sections = [...delivery.sections]
    .filter(inEdition)
    .sort((a, b) => a.order - b.order)
    .map((section, index) => {
      const fields = section.meta ?? {};
      let slug = text(fields.slug) ?? slugOf(section.title);
      if (seen.has(slug)) slug = `${slug}-${index + 1}`;
      seen.add(slug);
      const prior = base.sections.find((item) => item.slug === slug);
      const words = count(fields.word_count) ?? prior?.word_count ?? 0;
      const core = count(fields.core_word_count);
      return {
        id: `dot-book-one-v${version}-${slug}`,
        order: index,
        slug,
        kind: KINDS.has(fields.kind) ? fields.kind : "chapter",
        number: Number.isInteger(fields.number) ? fields.number : null,
        title: section.title,
        subtitle: text(fields.subtitle) ?? null,
        part: typeof fields.part === "string" ? fields.part : (prior?.part ?? ""),
        content_path: section.body_ref,
        body_ref: section.body_ref,
        word_count: words,
        reading_time_minutes: count(fields.reading_time_minutes) ?? Math.max(1, Math.ceil((core ?? words) / WORDS_PER_MINUTE)),
        ...(core !== undefined ? { core_word_count: core } : {}),
        ...(count(fields.depth_passages) !== undefined ? { depth_passages: fields.depth_passages } : {}),
        ...(count(fields.complete_reading_time_minutes) !== undefined ? { complete_reading_time_minutes: fields.complete_reading_time_minutes } : {}),
        related_concepts: Array.isArray(fields.related_concepts)
          ? fields.related_concepts.filter((item) => typeof item === "string")
          : (prior?.related_concepts ?? []),
      };
    });

  const slugs = new Set(sections.map((section) => section.slug));
  // A manuscript loaded into Studio states its own counts and reading contract (ADR-0073);
  // without them the sealed edition's stand.
  const stated = meta.extent && typeof meta.extent === "object" ? meta.extent : {};
  const extent = Object.fromEntries(
    EXTENT_OVERRIDES.filter((key) => count(stated[key]) !== undefined).map((key) => [key, stated[key]]),
  );
  const contract = meta.reader_contract && typeof meta.reader_contract === "object" ? meta.reader_contract : null;
  const claimLevels = Array.isArray(contract?.claim_levels)
    ? contract.claim_levels.filter((level) => typeof level === "string")
    : null;
  return {
    ...base,
    generated_at: delivery.generated_at ?? base.generated_at,
    source: { format: "studio", name: `Studio release ${delivery.release.version}` },
    project: {
      ...base.project,
      title: text(delivery.project.title) ?? base.project.title,
      subtitle: text(meta.subtitle) ?? base.project.subtitle,
    },
    release: {
      id: `dot-book-one-v${version}`,
      version,
      status: "published",
      label: text(meta.label) ?? base.release.label,
      published_at: date,
      updated_at: date,
    },
    extent: {
      ...base.extent,
      ...extent,
      chapters: sections.filter((section) => section.kind === "chapter").length,
      words: sections.reduce((total, section) => total + section.word_count, 0),
      ...(base.extent.core_words !== undefined
        ? { core_words: sections.reduce((total, section) => total + (section.core_word_count ?? section.word_count), 0) }
        : {}),
    },
    reader_contract: claimLevels
      ? {
          finite: true,
          autoplay: false,
          ...(contract.depth === "folded-on-request" ? { depth: "folded-on-request" } : {}),
          claim_levels: claimLevels,
        }
      : base.reader_contract,
    sections,
    figures: meta.illustrated === false
      ? []
      : (base.figures ?? []).filter((figure) => !figure.section || slugs.has(figure.section)),
    // The PDF is the sealed edition's; readers are told which version it holds.
    artifacts: base.artifacts ? { ...base.artifacts, pdf_edition: base.artifacts.pdf_edition ?? base.release.version } : base.artifacts,
    delivery: { source: "studio", base_edition: base.release.version, studio_release: delivery.release.version },
  };
}
