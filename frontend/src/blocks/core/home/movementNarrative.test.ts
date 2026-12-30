import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import homeCopy from "../../../content/home.json";

const HERE = join(process.cwd(), "src", "blocks", "core", "home");

describe("homepage inquiry narrative", () => {
  it("teaches the four layers without inserting a second competing diagram", () => {
    const home = readFileSync(join(HERE, "HomePage.tsx"), "utf8");
    const layers = readFileSync(join(HERE, "TheoryLayerJourney.tsx"), "utf8");

    expect(home.indexOf("<TheoryLayerJourney")).toBeLessThan(
      home.indexOf('id="choose-path"'),
    );
    expect(home).not.toContain("<ArchitectureDiagram />");
    expect(layers.indexOf('id: "possibility-field"')).toBeLessThan(
      layers.indexOf('id: "big-c"'),
    );
    expect(layers.indexOf('id: "big-c"')).toBeLessThan(
      layers.indexOf('id: "reality-frame"'),
    );
    expect(layers.indexOf('id: "reality-frame"')).toBeLessThan(
      layers.indexOf('id: "little-c"'),
    );
    expect(layers).toContain("DOT places T and E before Big C");
    expect(layers).toContain("the Big Bang may mark the beginning of RF₀");
    expect(layers).toContain("not the beginning of everything");
    expect(homeCopy.realityFrame.model).toContain("DOT calls our physical universe RF₀");
    expect(homeCopy.realityFrame.model).toContain("Little c remains within Big C, outside RF₀");
    expect(homeCopy.realityFrame.model).toContain("participates through its Avatar");
    expect(homeCopy.realityFrame.model).toContain("Other Reality Frames may have different rulesets");
    expect(layers).toContain("It forms Intent, acts through the body");
    expect(layers).toContain("You can examine how the world appears in your own experience");
    expect(layers).toContain("awareness can loosen its identification with the body");
    expect(layers).toContain("Big C the Digital Organism that persisted");
    expect(layers).toContain("uses that memory to shape its next response");
    expect(layers).toContain("In DOT’s model, Little c is you, the observer");
    expect(layers).toContain("T—primordial continuity, Time,");
    expect(layers).toContain("E, the raw information source");
    expect(layers).toContain("DOT needs a repeatable way to distinguish those explanations");
    expect(layers).not.toContain("its generation of Reality Frames have not been publicly measured");
    expect(layers).not.toContain("Neither is an external substance, container, or predecessor");
  });

  it("separates what a reader experiences from the hypothesis and traces one example through all four layers", () => {
    const layers = readFileSync(join(HERE, "TheoryLayerJourney.tsx"), "utf8");
    expect(layers).toContain("consciousness comes first in how you know anything");
    expect(layers).toContain("It proposes that Consciousness came first in the making of the physical universe");
    expect(layers).toContain("Little c is a nonphysical experiencer within Big C");
    expect(layers).toContain("The Painting is the history accumulated there");
    expect(layers).toContain("What might you hear in her next “Hello”");
    expect(homeCopy.inquiry.observer.title).toContain("bootstrapping");
    for (const key of Object.keys(homeCopy.inquiry)) {
      expect(layers).toContain(`example: inquiry.${key}`);
    }
  });

  it("gives every layer one large identity and the same claim structure", () => {
    const layers = readFileSync(join(HERE, "TheoryLayerJourney.tsx"), "utf8");
    const guidedArgument = readFileSync(
      join(process.cwd(), "src", "shared", "GuidedArgument.tsx"),
      "utf8",
    );

    expect(layers).toContain("home-theory-layer-card");
    expect(layers).toContain("home-theory-layer-term");
    expect(guidedArgument).toContain("What we know");
    expect(guidedArgument).toContain("The open question");
    expect(guidedArgument).toContain("DOT proposes");
    expect(guidedArgument).toContain("What remains unproven");
    expect(layers).toContain("home-theory-layer-human-stakes");
    expect(layers).toContain("home-theory-layer-figure");
    expect(layers).toContain("Big C emerged within T × E");
    expect(layers).toContain("RF₀ and Little c are within Big C");
    expect(layers).toContain("DOT proposes RF₀ as an experience laboratory for Little cs");
    expect(homeCopy.realityFrame.boundarySummary).toContain("an incubator for awareness");
    expect(homeCopy.realityFrame.boundary).toContain("DOT’s hypothesis");
    expect(layers).toContain("the capacity to carry and update state");
    expect(layers.match(/figureCaption:/g) ?? []).toHaveLength(4);
    expect(layers.match(/boundarySummary:/g) ?? []).toHaveLength(4);
    // The labelled figures explain each relationship without adding a second
    // index or breadcrumb beside the existing page navigation.
    expect(layers).not.toContain("ConceptMemoryPath");
    expect(layers).not.toContain("home-theory-layer-prerequisite");
    // The Little c figure reads as a loop, not only a containment diagram.
    expect(layers).toContain("meets consequence");
    expect(layers).toContain("RF₀ supplies the Reality Stream");
    expect(layers).toContain("<GuidedArgument");
    expect(layers).toContain("<ReadingPathwayGroup");
    expect(layers).toContain("Speculation");
    expect(layers).toContain("Proposed explanation");
    expect(layers).not.toContain("CircleAlert");
    expect(layers).not.toContain("home-theory-layer-progress");
    expect(layers).toContain("home-theory-layer-sources");
    expect(layers).toContain("Research to compare");
    expect(layers).toContain("DOT · Book One");
    expect(layers).toContain("Book One · Working edition under construction");
    expect(layers).toContain("Independent source");
    expect(layers).toContain('rel="noopener noreferrer"');
    expect(layers).toContain("Next:");
    expect(layers).toContain("Read Book One or explore the Academy");
    expect(layers).toContain("Planck 2018 Results · Cosmological Parameters");
    expect(layers).toContain("Seth & Bayne · Nature Reviews Neuroscience · 2022");
    expect(layers.match(/term:/g) ?? []).toHaveLength(4);
    expect(layers.match(/conventional:/g) ?? []).toHaveLength(4);
    expect(layers.match(/scope:/g) ?? []).toHaveLength(4);
    expect(layers.match(/question:/g) ?? []).toHaveLength(4);
    expect(layers.match(/bookReading:/g) ?? []).toHaveLength(4);
    expect(layers.match(/externalReading:/g) ?? []).toHaveLength(4);
    expect(layers).not.toContain("Not existential closure");
  });

  it("applies the reader-owned font choice to the public theory dossiers", () => {
    const appearance = readFileSync(
      join(process.cwd(), "src", "organism", "appearance.css"),
      "utf8",
    );

    for (const face of ["serif", "sans", "humanist", "mono"]) {
      expect(appearance).toContain(
        `html[data-reading="${face}"] .home-theory-layer-card`,
      );
    }
  });

  it("keeps the released book primary and offers the Academy for further exploration", () => {
    const home = readFileSync(join(HERE, "HomePage.tsx"), "utf8");

    expect(home).not.toContain("HOME.invitationTitle");
    expect(home).not.toContain("An invitation to inquire");
    expect(home).toContain('to: "/academy"');
    expect(home).toContain("Explore the Academy");
    expect(home).toContain("Read Book One");
    expect(home).toContain("Free to read · Working edition under construction");
    expect(home).not.toContain("Request an invitation to the circle");
  });

  it("keeps related work without claiming movement status or endorsement (ADR-0042)", () => {
    const home = readFileSync(join(HERE, "HomePage.tsx"), "utf8");

    expect(home).not.toContain("A new intellectual movement");
    expect(home).toContain("Related work includes");
    expect(home).toContain("<cite>My Big TOE</cite>");
    expect(home).toContain("Naming these thinkers does not mean they endorse DOT.");
  });

  it("keeps claim levels explicit and the funding ask away from the front door", () => {
    const home = readFileSync(join(HERE, "HomePage.tsx"), "utf8");
    const proposition = readFileSync(join(HERE, "HeroProposition.tsx"), "utf8");
    const layers = readFileSync(join(HERE, "TheoryLayerJourney.tsx"), "utf8");

    // The hero repeats no concept explanations; the four layers carry their claim levels (ADR-0055).
    expect(proposition).not.toContain("Slideshow");
    expect(layers.match(/status:/g) ?? []).toHaveLength(4);
    expect(home).not.toContain("SUPPORT_PAYMENT_LINK");
    expect(home).not.toContain("Support the work");
  });

  it("moves from the theory directly to the reading links", () => {
    const home = readFileSync(join(HERE, "HomePage.tsx"), "utf8");
    const layers = readFileSync(join(HERE, "TheoryLayerJourney.tsx"), "utf8");

    // The standalone boundary section is retired; each panel carries its own
    // test boundary and its claim level.
    expect(home).not.toContain('id="epistemic-boundary"');
    expect(home).not.toContain("Publicly grounded");
    expect(layers.match(/boundary:/g) ?? []).toHaveLength(4);
    expect(home).not.toContain('id="orientation"');
    expect(home).not.toContain("Intellectual renewal · Spiritual grounding");
    expect(home).not.toContain("A shared vocabulary · 10 concepts");
    expect(home.toLowerCase()).not.toContain("belief");
    expect(home.toLowerCase()).not.toContain("believe");
  });

  it("places the cultural critique before the architecture and keeps the reading links", () => {
    const home = readFileSync(join(HERE, "HomePage.tsx"), "utf8");
    const navigation = readFileSync(join(HERE, "HomeJourneyNav.tsx"), "utf8");
    expect(home.indexOf("<Consciousness101")).toBeLessThan(home.indexOf("<TheoryLayerJourney"));
    expect(home.indexOf("<Consciousness101")).toBeLessThan(home.indexOf('id="choose-path"'));
    expect(navigation.indexOf('id: "consciousness-101"')).toBeLessThan(navigation.indexOf('id: "possibility-field"'));
    expect(navigation.indexOf('id: "consciousness-101"')).toBeLessThan(navigation.indexOf('id: "choose-path"'));
  });
});
