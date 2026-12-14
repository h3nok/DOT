import { render } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import {
  CLOSING_TYPING,
  CONCEPT_TOUR,
  CONCEPT_TOUR_KEYSTROKES,
  CONCEPT_TOUR_SECONDS,
  TOUR_OPENING_SECONDS,
  tourPartAt,
  type TourPart,
} from "./conceptTour";
import { DarkFilmFrame } from "./DarkFilmPlayer";
import { DarkFilmTrailer, LONG_LINE } from "./DarkFilmTrailer";
import {
  DARK_CLOSING_MARK_SECONDS,
  DARK_FILM_BODY_END,
  DARK_FILM_NARRATION,
  DARK_FILM_KEYSTROKES,
  DARK_FILM_SECONDS,
  DARK_FILM_SEGMENTS,
  DARK_FILM_STARTS,
  DARK_OPENING_SECONDS,
  DARK_TRAILER_KEYSTROKES,
  DARK_TRAILER_LINES,
  DARK_TRAILER_SHOTS,
  darkTrailerShot,
  describeDarkFilmTime,
  originalDarkFilmTime,
  trailerFilmTime,
} from "./darkFilmRevision";

const partIdentity = (part: TourPart) => {
  if (part.kind === "concept") return part.film.id;
  if (part.kind === "interlude") return part.interlude.id;
  if (part.kind === "scene") return part.scene.id;
  return "closing";
};

describe("the dark film's opening trailer", () => {
  const originalBody = CONCEPT_TOUR.filter((part) => part.kind !== "scene");

  it("runs fifteen unbroken shots, from the DOT mark to the title, each long enough for its words", () => {
    expect(DARK_TRAILER_SHOTS.map((shot) => shot.kind)).toEqual([
      "mark", "present", "normal", "confused", "erosion", "health", "inherited", "unfulfilled", "lenses", "turn", "purpose", "design", "architecture", "pause", "title",
    ]);
    expect(DARK_TRAILER_SHOTS[0].start).toBe(0);
    DARK_TRAILER_SHOTS.forEach((shot, index) => {
      expect(shot.end - shot.start, shot.kind).toBeGreaterThanOrEqual(shot.design - 1e-6);
      if (index) expect(shot.start).toBe(DARK_TRAILER_SHOTS[index - 1].end);
    });
    expect(DARK_OPENING_SECONDS).toBeGreaterThan(90);
    expect(DARK_OPENING_SECONDS).toBeLessThan(860);
  });

  it("is friendly to read: calm typing, a long hold, and an empty pause between lines", () => {
    for (const typed of DARK_TRAILER_LINES) {
      expect(typed.charsPerSecond, typed.text).toBeLessThanOrEqual(15);
      if (typed.role === "line") expect(typed.until - typed.end, typed.text).toBeGreaterThanOrEqual(1.99);
    }
    const spoken = DARK_TRAILER_LINES.filter((typed) => typed.role === "line");
    spoken.forEach((typed, index) => {
      if (index) expect(typed.start - spoken[index - 1].until, typed.text).toBeGreaterThanOrEqual(0.6 - 1e-9);
    });
  });

  it("keeps one line on screen at a time: one row, or two smaller rows for a long line", () => {
    for (const typed of DARK_TRAILER_LINES) {
      // Past one caption row, a line is set smaller and wraps; it must still fit in two rows.
      expect(typed.text.length, typed.text).toBeLessThanOrEqual(LONG_LINE * 2.8);
      expect(typed.end, typed.text).toBeLessThan(typed.until - 1);
      const shot = DARK_TRAILER_SHOTS.find((item) => item.kind === typed.shot)!;
      expect(typed.start, typed.text).toBeGreaterThanOrEqual(shot.start);
      expect(typed.until, typed.text).toBeLessThanOrEqual(shot.end);
    }
    const spoken = DARK_TRAILER_LINES.filter((typed) => typed.role === "line");
    spoken.forEach((typed, index) => {
      if (index) expect(typed.start, typed.text).toBeGreaterThanOrEqual(spoken[index - 1].until);
    });
  });

  it("makes its argument in order, from the books and the author, with DOT's claims labelled", () => {
    const texts = DARK_TRAILER_LINES.map((typed) => typed.text);
    expect(texts).toEqual([
      "Something is happening.",
      "You are experiencing these words.",
      "You may recognize the condition before you recognize the system.",
      "We go to work. We pay bills. We scroll. We compete.",
      "We call exhaustion adulthood, anxiety responsibility,",
      "isolation independence, and endless accumulation success.",
      "We lower an expectation here, swallow an objection there, and call the compromise maturity.",
      "Until we can no longer tell what we chose from what we learned to tolerate.",
      "Western culture is comfortable calling itself advanced, and it has taught much of the world to measure itself the same way.",
      "But advanced at what? Producing more? Predicting behavior? Getting people to comply?",
      "Is the person developing along with the machinery?",
      "Are we becoming more capable of examining our beliefs, choosing deliberately, and caring for one another?",
      "If those capacities are diminishing, that is regression. Our machines cannot develop our awareness on our behalf.",
      "Beneath all of this is a moral erosion.",
      "Dominant institutions learned to describe time as money, attention as inventory, nature as raw material, and human beings as units of production.",
      "We are taught that anyone can be anything. It sounds like freedom. It is no moral foundation.",
      "We learn what we could become. We are rarely asked what is good.",
      "And the establishment has to answer for its part in this. The scientific community included.",
      "Scientific institutions are part of society. They do not float above money, prestige, or power.",
      "What gets funded? Which questions become respectable? And whose purposes does the work serve?",
      "Science was meant to be the discipline of doubt. Too often it has become an institution that protects its assumptions.",
      "Consciousness, the one thing every measurement depends on, is still treated as a side effect to be explained away.",
      "Careers reward small, safe questions. The large ones are left to the margins, or ridiculed.",
      "When your research makes people easier to predict, persuade, and control, whose freedom are you expanding?",
      "Show us the evidence. Explain its limits. Respect for expertise should not require the surrender of judgment.",
      "A field that will not question its foundations is not advancing. It is maintaining itself.",
      "I oppose that stagnation. It affects all of us.",
      "Civilization does not arrive inside you labeled civilization. It arrives as ordinary life.",
      "Through what your family praises, what your school rewards, and what your employer will tolerate.",
      "It teaches you what to want, whom to believe, and which questions might cost you your place.",
      "Eventually, its expectations begin to sound like your own thoughts.",
      "Digital Organism Theory has a word for what all of this leaves in you: the Painting.",
      "Your expectations, fears, loyalties, habits, and meanings, organized into a way of seeing.",
      "You inherited a Painting already begun. I did too.",
      "The Western civilization many of us inherited is neither sacred nor identical to reality. It is a historical Painting.",
      "Historical: people made it, over centuries, through real achievements and through conquest and extraction. What people made can be examined, and repainted.",
      "An arrangement can benefit from the very condition that is hurting the people inside it.",
      "If insecurity keeps you buying and fear keeps you obedient, somebody can profit from keeping you unsettled.",
      "No one has to coordinate every part of it. The rewards can keep it going.",
      "In the American Millennial Manifesto, I call this extractive logic the Leech.",
      "The Manifesto looks outward: at how dependence becomes extraction, extraction becomes power, and power escapes accountability.",
      "The Leech names the arrangement. Conditioning helps it survive.",
      "Digital Organism Theory, DOT, looks inward, at that conditioning.",
      "DOT asks what it would mean for the person inside that arrangement to develop, rather than merely adapt.",
      "Here, we rarely stop to reflect. There is always more to do, and always a reason not to look.",
      "So it begins with honesty: a refusal to treat your inner life as noise, or its exclusion as rigor.",
      "The most immediate fact of your existence is not a measurement.",
      "It is that you are here to experience one. The observer belongs in the inquiry.",
      "Feeling must be treated as data. But feeling is not automatically truth.",
      "I did not come to these questions from a distance. I am developing Digital Organism Theory out of my own struggle.",
      "I wanted to understand why a life coherent from the outside could still feel misaligned within.",
      "Fear can narrow any inquiry, until some questions feel too dangerous to ask. No worldview receives an exemption, including this one.",
      "It is a construction, not a revelation. It asks for no belief, only openness.",
      "In DOT, the purpose is expansion of awareness.",
      "Not collecting more information. Becoming more capable of seeing, understanding, and choosing.",
      "That requires mental focus: staying with experience long enough to examine it, including what you would rather avoid.",
      "In DOT, that capacity depends on internal coherence—on becoming less divided by fear, self-deception, and the defense of identity.",
      "Coherence is not certainty. You can be very certain and very wrong. There has to be room for correction.",
      "And we can help one another do this: question, admit uncertainty, and change without humiliation.",
      "DOT has a name for the one having your experience, right now: Little c.",
      "It proposes that your living body is your interface to a Reality Frame, a shared world of rules and consequences, not the whole of what you are.",
      "Think of a musician and an instrument. They work together, but they are not the same thing.",
      "This world, RF₀, is modeled as an experience laboratory. You act within its rules, encounter consequences, and carry something of the experience forward.",
      "But experience does not automatically become understanding. What matters is what you do with it.",
      "Conditioning is real. Conditioning is not essence.",
      "What made you is not necessarily what you are. The Painting is not the painter.",
      "You can notice an impulse without immediately obeying it. The conditioning is still there, but your relationship to it can change.",
      "Freedom is participation in the creation of possibility. That includes making room for someone else’s freedom.",
      "You were born valuable before you produced anything.",
      "That is what I believe a civilization should be for. Helping awareness expand—not making human beings easier to manage.",
      "That is how an intellectual movement begins: not with followers, but with people honest enough to examine their own experience, together.",
      "Digital Organism Theory",
      "A school of thought for examining experience and expanding awareness.",
    ]);
    // The culture's critique is of Western culture's reach, not one country's.
    expect(texts.some((text) => /Here in America/i.test(text))).toBe(false);
    // Lines taken from the books carry their source.
    const cited = DARK_TRAILER_LINES.filter((typed) => typed.cite).map(({ text, cite }) => [text, cite]);
    expect(cited).toContainEqual(["You may recognize the condition before you recognize the system.", "The American Millennial Manifesto · Chapter One"]);
    expect(cited).toContainEqual(["The Western civilization many of us inherited is neither sacred nor identical to reality. It is a historical Painting.", "Book One · The Painting"]);
    expect(cited).toContainEqual(["You were born valuable before you produced anything.", "The American Millennial Manifesto · Chapter One"]);
    expect(cited).toContainEqual(["Conditioning is real. Conditioning is not essence.", "Book One · The Painting"]);
    // Honesty at the centre: the Preface's refusal, adapted, and said to be.
    expect(cited).toContainEqual(["So it begins with honesty: a refusal to treat your inner life as noise, or its exclusion as rigor.", "Book One · Preface, adapted"]);
    expect(cited).toContainEqual(["Fear can narrow any inquiry, until some questions feel too dangerous to ask. No worldview receives an exemption, including this one.", "Book One · Preface"]);
    // DOT is introduced critically, not through grievance: no line promises that pain simply continues.
    expect(texts.some((text) => /the pain continues|lack of fulfillment/i.test(text))).toBe(false);
    // The film asks for openness, not belief or a transfer of authority.
    expect(texts.some((text) => /replace their authority/i.test(text))).toBe(false);
    const voiceOf = (text: string) => DARK_TRAILER_LINES.find((typed) => typed.text === text)!.voice;
    expect(voiceOf("In DOT, the purpose is expansion of awareness.")).toBe("dot");
    expect(voiceOf("DOT has a name for the one having your experience, right now: Little c.")).toBe("dot");
    expect(voiceOf("It proposes that your living body is your interface to a Reality Frame, a shared world of rules and consequences, not the whole of what you are.")).toBe("dot");
    expect(voiceOf("But experience does not automatically become understanding. What matters is what you do with it.")).toBeUndefined();
    expect(DARK_TRAILER_LINES.filter((typed) => typed.voice)).toHaveLength(6);
  });

  it("reveals the architecture with T × E outermost, the field Big C emerged within (ADR-0026)", () => {
    const architecture = DARK_TRAILER_SHOTS.find((shot) => shot.kind === "architecture")!;
    expect(architecture.description).toContain("RF₀ and Little c are both within Big C");
    expect(architecture.description).toContain("Little c outside RF₀");
    expect(architecture.description).toContain("T × E is labelled Speculation");
    expect(architecture.description).not.toMatch(/capacit/i);
  });

  it("shows RF₀ as an experience laboratory and traces its Stream to Little c before the title", () => {
    const architecture = DARK_TRAILER_SHOTS.find((shot) => shot.kind === "architecture")!;
    const line = DARK_TRAILER_LINES.find((typed) => typed.shot === "architecture" && typed.text.startsWith("This world"))!;
    expect(line.text).toBe("This world, RF₀, is modeled as an experience laboratory. You act within its rules, encounter consequences, and carry something of the experience forward.");
    expect(line.voice).toBe("dot");
    expect(line.until - line.end).toBeGreaterThanOrEqual(2);

    const view = render(createElement(DarkFilmTrailer, { seconds: trailerFilmTime(architecture.designStart + 8), still: false }));
    const stream = view.container.querySelector(".dark-trailer-lab-stream")!;
    const receiver = view.container.querySelector(".dark-trailer-lab-receiver")!;
    expect(Number(stream.getAttribute("stroke-dashoffset"))).toBeGreaterThan(0);
    expect(Number(stream.getAttribute("stroke-dashoffset"))).toBeLessThan(1);
    expect(receiver).toHaveAttribute("opacity", "0");

    view.rerender(createElement(DarkFilmTrailer, { seconds: architecture.start, still: true }));
    expect(view.container.querySelector(".dark-trailer-lab-stream")).toHaveAttribute("stroke-dashoffset", "0");
    expect(view.container.querySelector(".dark-trailer-lab-receiver")).toHaveAttribute("stroke-dashoffset", "0");
    // Reduced motion holds the shot's last line.
    expect(view.getByText("But experience does not automatically become understanding. What matters is what you do with it.", { selector: ".sr-only" })).toBeInTheDocument();
    view.unmount();
  });

  it("takes the Manifesto's illustrations apart and puts them back together, naming their parts", () => {
    const at = (kind: string, word: string) => {
      const line = DARK_TRAILER_LINES.find((typed) => typed.shot === kind && typed.text.includes(word))!;
      return line.start + line.text.indexOf(word) / line.charsPerSecond;
    };
    // The trough's contents are named as the narration names them, and stay named together.
    const view = render(createElement(DarkFilmTrailer, { seconds: at("erosion", "human beings as units") + 2 }));
    for (const label of ["TIME → MONEY", "ATTENTION → INVENTORY", "NATURE → RAW MATERIAL", "PEOPLE → UNITS OF PRODUCTION"]) expect(view.getByText(label)).toBeInTheDocument();
    // "No moral foundation": the picture comes apart, and is whole again by the end of the scene.
    const apart = (seconds: number) => {
      view.rerender(createElement(DarkFilmTrailer, { seconds }));
      return view.container.querySelectorAll(".dark-trailer-shard[transform]").length;
    };
    expect(apart(at("erosion", "no moral foundation") + 2.5)).toBeGreaterThan(40);
    const erosion = DARK_TRAILER_SHOTS.find((shot) => shot.kind === "erosion")!;
    expect(apart(erosion.end - 0.1)).toBe(0);
    // The Host at home breaks and reassembles as its anatomy; conditioning is named in its head.
    view.rerender(createElement(DarkFilmTrailer, { seconds: at("lenses", "Conditioning helps") + 1.5 }));
    expect(view.getByText("CONDITIONING")).toBeInTheDocument();
    view.unmount();
  });

  it("stays with one person, but for the AMM's own illustrations, each saying it is AI-generated", () => {
    const plates: Record<string, readonly string[]> = {
      erosion: ["/amm/media/erosion-1536.webp"],
      lenses: ["/amm/media/host-at-home-v1-1536.webp", "/amm/media/host-anatomy-v2-1536.webp", "/amm/media/host-reflection-1536.webp"],
    };
    for (const shot of DARK_TRAILER_SHOTS) {
      const view = render(createElement(DarkFilmTrailer, { seconds: (shot.start + shot.end) / 2 }));
      if (plates[shot.kind]) {
        // Every picture the scene takes apart and puts back together is there, the first one first.
        expect([...view.container.querySelectorAll("image")].map((image) => image.getAttribute("href"))).toEqual(plates[shot.kind]);
        expect(view.container.querySelector(".dark-trailer-plate-note")).toHaveTextContent("AI-generated illustration, directed by the author. A visual metaphor.");
      } else {
        expect(view.container.querySelector("image"), shot.kind).toBeNull();
        expect(view.container.querySelector(".dark-trailer-plate-note"), shot.kind).toBeNull();
      }
      view.unmount();
    }
    const options = render(createElement(DarkFilmTrailer, { seconds: trailerFilmTime(55.9) }));
    expect(options.container.querySelectorAll('.dark-trailer-drawing circle[r="14"]')).toHaveLength(6);
    options.unmount();
  });

  it("opens on the DOT mark, then something happening, then an ordinary day, and shows the establishment as Uncle Sam and the scientific community", () => {
    const [mark, present, normal] = DARK_TRAILER_SHOTS;
    const view = render(createElement(DarkFilmTrailer, { seconds: mark.end - 1 }));
    expect(view.getByRole("img", { name: "DOT" })).toBeInTheDocument();
    expect(view.getByText("Digital Organism Theory")).toBeInTheDocument();
    // The first words arrive within the first few seconds; the person is drawn from a point of light.
    expect(DARK_TRAILER_LINES[0].start).toBeLessThan(5);
    view.rerender(createElement(DarkFilmTrailer, { seconds: present.end - 1 }));
    expect(view.container.querySelector(".dark-trailer-drawing path")).not.toBeNull();
    view.rerender(createElement(DarkFilmTrailer, { seconds: normal.end - 2 }));
    expect(view.container.querySelector(".dark-trailer-drawing path")).not.toBeNull();
    expect(view.getByText("“MATURITY”")).toBeInTheDocument();
    const health = DARK_TRAILER_SHOTS.find((shot) => shot.kind === "health")!;
    view.rerender(createElement(DarkFilmTrailer, { seconds: health.end - 1 }));
    for (const name of ["UNCLE SAM", "THE SCIENTIFIC COMMUNITY", "MONEY", "PRESTIGE", "POWER", "PREDICTED", "PERSUADED", "CONTROLLED"]) {
      expect(view.getByText(name)).toBeInTheDocument();
    }
    view.unmount();
  });

  it("illustrates where to begin: the measuring box, the senses, and feeling as data", () => {
    const at = (word: string) => {
      const line = DARK_TRAILER_LINES.find((typed) => typed.shot === "turn" && typed.text.includes(word))!;
      return line.start + line.text.indexOf(word) / line.charsPerSecond;
    };
    const view = render(createElement(DarkFilmTrailer, { seconds: at("not a measurement") + 3 }));
    expect(view.getByText("CAUSE → EFFECT")).toBeInTheDocument();
    view.rerender(createElement(DarkFilmTrailer, { seconds: at("The observer") + 3 }));
    for (const sense of ["SIGHT", "SMELL", "SOUND", "TOUCH", "TASTE"]) expect(view.getByText(sense)).toBeInTheDocument();
    view.rerender(createElement(DarkFilmTrailer, { seconds: at("not automatically truth") + 1.5 }));
    expect(view.getByText("DATA")).toBeInTheDocument();
    expect(view.getByText("TRUTH?")).toBeInTheDocument();
    view.unmount();
  });

  it("ends by holding on the DOT mark, with its name, until the film stops", () => {
    const frame = (seconds: number, burnIn: boolean) =>
      createElement(MemoryRouter, null, createElement(DarkFilmFrame, { seconds, still: false, burnIn }));
    const view = render(frame(DARK_FILM_SECONDS, true));
    expect(view.container.querySelector(".dark-trailer-mark .do-wordmark")).not.toBeNull();
    // Exported video shows the mark alone; the website adds the ways onward.
    expect(view.container.querySelector(".dark-trailer-mark-links")).toBeNull();
    view.rerender(frame(DARK_FILM_SECONDS, false));
    expect(view.getByRole("link", { name: "Read Book One" })).toHaveAttribute("href", "/book/digital-organism-theory");
    expect(view.container.querySelector(".dark-trailer-mark")).toHaveTextContent("dotheory.org");
    // No progress line over either splash.
    expect(view.container.querySelector(".dark-film-progress")).toBeNull();
    expect(view.container.querySelector(".dark-film-lesson")).toBeNull();
    view.rerender(frame(DARK_FILM_BODY_END - 1, false));
    expect(view.container.querySelector(".dark-trailer-mark")).toBeNull();
    view.unmount();
  });

  it("narrates every typed line of the opening, then each concept, the interlude and the closing, in order", () => {
    expect(DARK_FILM_NARRATION.slice(0, DARK_TRAILER_LINES.length).map(({ text }) => text)).toEqual(DARK_TRAILER_LINES.map(({ text }) => text));
    expect(DARK_FILM_NARRATION).toHaveLength(DARK_TRAILER_LINES.length + 17 + 1 + 1);
    DARK_FILM_NARRATION.forEach((line, index) => {
      expect(line.until, line.text).toBeGreaterThan(line.start);
      if (index) expect(line.start, line.text).toBeGreaterThan(DARK_FILM_NARRATION[index - 1].start);
    });
    expect(DARK_FILM_NARRATION.at(-1)!.text).toBe("Become a student of your own experience.");
  });

  it("with the author's voice, shows a few whole pull quotes, never fragments, and names DOT's claims steadily", () => {
    const cards = DARK_TRAILER_LINES.filter((typed) => typed.card);
    expect(cards.map(({ card }) => card)).toEqual([
      "You may recognize the condition before you recognize the system.",
      "We call exhaustion adulthood",
      "call the compromise maturity.",
      "But advanced at what?",
      "We are rarely asked what is good.",
      "Respect for expertise should not require the surrender of judgment.",
      "A field that will not question its foundations is not advancing.",
      "the Painting.",
      "You inherited a Painting already begun.",
      "It is a historical Painting.",
      "What people made can be examined, and repainted.",
      "somebody can profit from keeping you unsettled.",
      "Conditioning helps it survive.",
      "it begins with honesty",
      "Feeling must be treated as data.",
      "No worldview receives an exemption, including this one.",
      "It is a construction, not a revelation.",
      "In DOT, the purpose is expansion of awareness.",
      "Coherence is not certainty.",
      "DOT has a name for the one having your experience, right now: Little c.",
      "Conditioning is not essence.",
      "The Painting is not the painter.",
      "You were born valuable before you produced anything.",
      "Helping awareness expand—not making human beings easier to manage.",
      "That is how an intellectual movement begins",
    ]);
    for (const typed of cards) expect(typed.text).toContain(typed.card);
    // The film introduces the theory, not its author.
    expect(DARK_TRAILER_SHOTS.map(({ kind }) => kind as string)).not.toContain("author");
    expect(DARK_TRAILER_LINES.some((typed) => /\bmy name\b/i.test(typed.text))).toBe(false);

    // With the voice, every spoken line is subtitled as it is said, never typed.
    const line = DARK_TRAILER_LINES.find((typed) => typed.text === "We go to work. We pay bills. We scroll. We compete.")!;
    const view = render(createElement(DarkFilmTrailer, { seconds: line.start + 1.4, captions: "spoken" }));
    expect(view.container.querySelector(".dark-trailer-line")).toBeNull();
    expect(view.container.querySelector(".film-subtitle")).toHaveTextContent(/^We go to work\. We pay bills\./);
    // A pull-quote phrase is set in emphasis within its subtitle, and lands as it is said.
    const quote = DARK_TRAILER_LINES.find((typed) => typed.card === "Coherence is not certainty.")!;
    view.rerender(createElement(DarkFilmTrailer, { seconds: quote.start + 1, captions: "spoken" }));
    expect(view.container.querySelector(".film-subtitle")).toHaveTextContent(/^Coherence is not certainty\.$/);
    expect(view.container.querySelector(".film-subtitle em")).toHaveTextContent("Coherence is not certainty.");
    // A quotation keeps its source beneath it.
    const cited = DARK_TRAILER_LINES.find((typed) => typed.text.startsWith("The Western civilization many of us"))!;
    view.rerender(createElement(DarkFilmTrailer, { seconds: cited.start + 2.5, captions: "spoken" }));
    expect(view.container.querySelector(".film-subtitle-cite")).toHaveTextContent("Book One · The Painting");
    // One label holds through the pauses between DOT's lines.
    const [first, second] = DARK_TRAILER_LINES.filter((typed) => typed.shot === "design");
    view.rerender(createElement(DarkFilmTrailer, { seconds: (first.until + second.start) / 2, captions: "spoken" }));
    expect(view.container.querySelector(".film-subtitles .dark-trailer-voice")).toHaveTextContent("DOT proposes");
    // The website still types every line.
    view.rerender(createElement(DarkFilmTrailer, { seconds: line.until - 1 }));
    expect(view.container.querySelector(".dark-trailer-line")).toHaveTextContent(line.text);
    expect(view.container.querySelector(".film-subtitle")).toBeNull();
    view.unmount();
  });

  it("closes on the person from the opening, then an end card with one next step and its credits", () => {
    const frame = (seconds: number, burnIn: boolean, captions: "typed" | "spoken" = "typed") =>
      createElement(MemoryRouter, null, createElement(DarkFilmFrame, { seconds, still: false, burnIn, captions }));
    const closing = DARK_FILM_NARRATION.at(-1)!;
    const view = render(frame(closing.start + 2, true, "spoken"));
    expect(view.container.querySelector("[data-film-closing]")).not.toBeNull();
    expect(view.container.querySelector(".dark-film-lesson")).toBeNull();
    expect(view.container.querySelector(".film-subtitle em")).toHaveTextContent("Become a student of your own experience.");
    view.rerender(frame(closing.start + 6.2, true, "spoken"));
    expect(view.container.querySelector(".film-subtitle")).toHaveTextContent("We can do this together.");
    // Without the voice, the closing line is typed.
    view.rerender(frame(closing.until - 1, false));
    expect(view.container.querySelector(".dark-trailer-line")).toHaveTextContent("Become a student of your own experience.");
    // The exported end card names the next step and its credits, and holds long enough for an end screen.
    expect(DARK_CLOSING_MARK_SECONDS).toBeGreaterThanOrEqual(12);
    view.rerender(frame(DARK_FILM_SECONDS - 1, true));
    expect(view.container.querySelector(".dark-trailer-end-next")).toHaveTextContent("Book One is free to read at dotheory.org");
    expect(view.container.querySelector(".dark-trailer-end-credits")).toHaveTextContent("Written by Henok Ghebrechristos");
    expect(view.container.querySelector(".dark-trailer-end-credits")).toHaveTextContent("voice model");
    view.unmount();
  });

  it("reads the concepts, the interlude and the closing in the author's own spoken wording", () => {
    const spoken = DARK_FILM_NARRATION.map(({ speech }) => speech);
    expect(spoken.join(" ")).not.toContain("Little cs");
    expect(spoken).toContain("Physical Sciences as Frame Derivations. Physics describes this world’s regularities. DOT interprets those regularities as properties of the Reality Frame.");
    expect(spoken).toContain("Ego. The defense of the Character Little c has learned to call itself.");
    expect(spoken.at(-1)).toBe("Become a student of your own experience. Help make room for others to do the same. We can do this together.");
    // What is typed on screen stays the Concept Map's own line.
    expect(DARK_FILM_NARRATION.at(-1)!.text).toBe("Become a student of your own experience.");
  });

  it("draws in the tone it is given: light lines on the dark stage, dark lines on the light one", () => {
    const strokes = (tone: "dark" | "light") => {
      const view = render(createElement(DarkFilmTrailer, { seconds: DARK_TRAILER_SHOTS.find((shot) => shot.kind === "turn")!.start + 1, still: true, tone }));
      const figure = view.container.querySelector(".dark-trailer-drawing g[stroke]")!;
      const stroke = figure.getAttribute("stroke");
      view.unmount();
      return stroke;
    };
    expect(strokes("dark")).toBe("#f2f0e8");
    expect(strokes("light")).toBe("#17271f");
  });

  it("draws each shot, shows its words, and settles into a stable still frame under reduced motion", () => {
    for (const shot of DARK_TRAILER_SHOTS) {
      const view = render(createElement(DarkFilmTrailer, { seconds: shot.start + 0.01, still: true }));
      const section = view.container.querySelector("[data-trailer-shot]")!;
      expect(section).toHaveAttribute("data-trailer-shot", shot.kind);
      expect(view.getByText(shot.description)).toBeInTheDocument();
      const first = view.container.innerHTML;
      view.rerender(createElement(DarkFilmTrailer, { seconds: shot.end - 0.1, still: true }));
      expect(view.container.innerHTML, shot.kind).toBe(first);
      const lines = view.container.querySelectorAll(`[data-trailer-line="${shot.kind}"]`);
      // The mark is the one shot without typed words.
      if (shot.kind !== "mark") expect(lines.length, shot.kind).toBeGreaterThan(0);
      if (shot.kind === "title") {
        expect(Number((view.container.querySelector(".dark-trailer-arch") as HTMLElement).style.opacity)).toBeGreaterThanOrEqual(.8);
      }
      view.unmount();
    }
  });

  it("joins the trailer to every original concept, interlude, and closing without gaps", () => {
    expect(DARK_FILM_STARTS[0]).toBe(0);
    expect(DARK_FILM_STARTS[1]).toBe(DARK_OPENING_SECONDS);

    const body = DARK_FILM_STARTS.slice(1, -1);
    expect(DARK_FILM_STARTS.at(-1)).toBe(DARK_FILM_BODY_END);
    const visited = body.map((at) => tourPartAt(originalDarkFilmTime(at)));
    expect(visited.map(partIdentity)).toEqual(originalBody.map(partIdentity));

    const boundaries = [...body, DARK_FILM_BODY_END];
    originalBody.forEach((part, index) => {
      const start = boundaries[index];
      const end = boundaries[index + 1];
      expect(end - start, partIdentity(part)).toBe(part.end - part.start);
      expect(originalDarkFilmTime(start)).toBe(part.start);
      expect(tourPartAt(originalDarkFilmTime((start + end) / 2))).toBe(part);
    });
  });

  it("cuts the film into contiguous segments on its own section boundaries, for the exporter's cache", () => {
    expect(DARK_FILM_SEGMENTS[0]).toMatchObject({ id: "mark", start: 0 });
    DARK_FILM_SEGMENTS.forEach((segment, index) => {
      expect(segment.end, segment.id).toBeGreaterThan(segment.start);
      if (index) expect(segment.start, segment.id).toBe(DARK_FILM_SEGMENTS[index - 1].end);
    });
    expect(DARK_FILM_SEGMENTS.at(-1)).toMatchObject({ id: "closing-mark", end: DARK_FILM_SECONDS });
    expect(DARK_FILM_SEGMENTS.map(({ id }) => id)).toContain("erosion");
    expect(DARK_FILM_SEGMENTS.map(({ id }) => id)).toContain("subjective-data");
    expect(DARK_FILM_SEGMENTS.map(({ id }) => id)).toContain("human-character");
    expect(new Set(DARK_FILM_SEGMENTS.map(({ id }) => id)).size).toBe(DARK_FILM_SEGMENTS.length);
  });

  it("hands off at the exact trailer boundary and keeps each shot and the final frame addressable", () => {
    expect(DARK_OPENING_SECONDS).toBe(805);
    expect(DARK_FILM_SECONDS).toBe(1128);
    expect(describeDarkFilmTime(DARK_OPENING_SECONDS - 0.001)).toBe("Opening: Digital Organism Theory");
    expect(originalDarkFilmTime(DARK_OPENING_SECONDS)).toBe(TOUR_OPENING_SECONDS);
    expect(describeDarkFilmTime(DARK_OPENING_SECONDS)).toMatch(/^Concept 1 of /);
    DARK_TRAILER_SHOTS.forEach((shot) => {
      expect(darkTrailerShot(shot.start)).toBe(shot);
      expect(darkTrailerShot(shot.end - 0.001)).toBe(shot);
    });
    expect(originalDarkFilmTime(DARK_FILM_SECONDS)).toBe(CONCEPT_TOUR_SECONDS);
    expect(describeDarkFilmTime(DARK_FILM_BODY_END - 0.001)).toBe("Closing title");
    expect(describeDarkFilmTime(DARK_FILM_SECONDS)).toBe("DOT");
  });

  it("types only the trailer's few words, rings four bells, then preserves every body keystroke", () => {
    const trailerKeys = DARK_FILM_KEYSTROKES.filter((key) => key.at < DARK_OPENING_SECONDS);
    expect(trailerKeys).toEqual(DARK_TRAILER_KEYSTROKES);
    const letters = DARK_TRAILER_LINES.reduce((total, typed) => total + typed.text.length, 0);
    expect(trailerKeys.filter((key) => key.kind !== "bell")).toHaveLength(letters);
    expect(trailerKeys.filter((key) => key.kind === "bell")).toHaveLength(4);

    // The closing shows only its title, so its eyebrow's keys are silent.
    const closingPart = CONCEPT_TOUR.at(-1)!;
    const originalKeys = CONCEPT_TOUR_KEYSTROKES.filter((key) => key.at >= TOUR_OPENING_SECONDS
      && !(key.at >= closingPart.start && key.at < closingPart.start + CLOSING_TYPING.title.start));
    const bodyKeys = DARK_FILM_KEYSTROKES.filter((key) => key.at >= DARK_OPENING_SECONDS);
    expect(bodyKeys).toHaveLength(originalKeys.length);
    bodyKeys.forEach((key, index) => {
      expect(key.kind).toBe(originalKeys[index].kind);
      expect(originalDarkFilmTime(key.at)).toBeCloseTo(originalKeys[index].at, 8);
    });
  });
});
