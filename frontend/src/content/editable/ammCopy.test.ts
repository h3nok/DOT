import { describe, expect, it } from "vitest";
import AMM from "../amm.json";
import MODEL from "../amm-model.json";
import { AMM_GROUP_META, ammCopyFields, resolveAmmCopy, resolveAmmHomeModel } from "./ammCopy.js";

describe("AMM human-editable copy registry", () => {
  it("exposes every AMM home screen passage alongside amm.json fields in reading order", () => {
    const fields = ammCopyFields(AMM, MODEL.home);
    const groups = [...new Set(fields.map((field) => field.group))];

    expect(groups.slice(0, 5)).toEqual([
      "Opening",
      "Home · The thesis",
      "Home · The model",
      "Home · What AMM proposes",
      "Home · The book",
    ]);
    expect(groups.slice(-2)).toEqual(["Shared labels", "Footer"]);

    const keys = fields.map((field) => field.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const expectedKey of [
      "amm.model.herotitle",
      "amm.opening.warning",
      "amm.opening.description",
      "amm.model.herocontext",
      "amm.model.thesisaction",
      "amm.opening.chapteroneaction",
      ...["rejectlabel", "reject", "power", "measure", "purposelabel", "society", "love", "honor"].map(id => `amm.declaration.${id}`),
      ...["title", "promise", "reality", "question"].map(id => `amm.model.myth${id}`),
      ...["title", "habit", "family", "reply", "lesson"].map(id => `amm.model.erosion${id}`),
      "amm.model.revolutionpractice",
      "amm.model.revolutionmovement",
      "amm.model.mirrorkey",
      "amm.artwork.guideaction",
      "amm.artwork.guidetitle",
      ...AMM.artwork.guide.flatMap((_, index) => [
        `amm.artwork.guide.${index}.label`,
        `amm.artwork.guide.${index}.meaning`,
      ]),
      "amm.home.thesis.worth",
      "amm.home.inversion.heading",
      "amm.model.inversionquestion",
      "amm.home.inversion.line1",
      "amm.home.inversion.line2",
      "amm.home.host.line1",
      "amm.home.host.line2",
      "amm.model.hosterosion",
      "amm.model.hostexample",
      "amm.model.hostconflict",
      "amm.model.hostchurch",
      "amm.model.hostjudgment",
      "amm.model.hostquestion",
      "amm.home.leech.line1",
      "amm.home.leech.line2",
      "amm.model.leechpressure",
      "amm.model.leechexample",
      ...AMM.model.leechChain.map((_, index) => `amm.model.leechchain.${index}`),
      "amm.model.leechcheck",
      "amm.home.anatomy.line1",
      "amm.home.anatomy.line2",
      "amm.home.anatomy.note",
      "amm.model.anatomybridge",
      "amm.home.feeding.line1",
      "amm.home.feeding.line2",
      "amm.model.feedingcost",
      "amm.home.revolution.line1",
    ]) {
      expect(keys).toContain(expectedKey);
    }

    for (const group of groups.filter((name) => !name.startsWith("Archive · "))) {
      expect(AMM_GROUP_META[group]).toBeDefined();
    }
  });

  it("places the optional driver example in the Inquiry page group and retires its homepage label", () => {
    const fields = ammCopyFields(AMM, MODEL.home);
    expect(fields.map(field => field.key)).not.toContain("amm.model.studylabel");
    const keys = fields.filter(field => field.group === "Inquiry page").map(field => field.key);
    for (const expectedKey of [
      "amm.model.studytitle",
      "amm.model.studypremise",
      "amm.model.dotexperience",
      "amm.model.ammexperience",
      "amm.model.loadaction",
      "amm.model.loadtitle",
      "amm.model.loadcaption",
      ...AMM.model.loadGuide.flatMap((_, index) => [
        `amm.model.loadguide.${index}.label`,
        `amm.model.loadguide.${index}.meaning`,
      ]),
      "amm.model.protectaction",
      ...AMM.model.studySteps.flatMap((_, index) => [
        `amm.model.studysteps.${index}.term`,
        `amm.model.studysteps.${index}.line`,
        `amm.model.studysteps.${index}.protectedline`,
      ]),
      "amm.model.predictionlabel",
      "amm.model.prediction",
      "amm.model.challengelabel",
      "amm.model.challenge",
      "amm.model.testaction",
    ]) {
      expect(keys).toContain(expectedKey);
    }
  });

  it("applies overrides to home model passages without mutating the source book model", () => {
    const original = MODEL.home.thesis.worth.text;
    const resolved = resolveAmmHomeModel(MODEL.home, (key, text) =>
      key === "amm.home.thesis.worth"
        ? "Human-edited thesis conviction."
        : key === "amm.home.inversion.line2"
          ? "   "
          : text,
    );

    expect(resolved.thesis.worth.text).toBe("Human-edited thesis conviction.");
    expect(resolved.thesis.worth.chapter).toBe(MODEL.home.thesis.worth.chapter);
    // Blank overrides safely fall back to the verified book passage.
    expect(resolved.inversion.lines[0].text).toBe(MODEL.home.inversion.lines[0].text);
    expect(MODEL.home.thesis.worth.text).toBe(original);
  });

  it("keeps the author's salutation and separates the new declaration from prior published wording", () => {
    const overrides: Record<string, string> = {
      "amm.model.herotitle": "Dear reader",
      "amm.model.heroline": "An earlier subtitle.",
      "amm.opening.warning": "A published introduction",
      "amm.model.thesissociety": "An earlier purpose.",
      "amm.model.thesishonor": "An earlier promise.",
      "amm.model.thesisinversionlabel": "An earlier label.",
      "amm.declaration.love": "An edited definition.",
      "amm.model.thesisinverts": "An earlier line about the culture.",
      "amm.model.thesismyth": "An earlier line about the myth.",
      "amm.model.loadguide.0.meaning": "An edited painting detail.",
      "amm.model.studysteps.1.line": "An edited expectation.",
      "amm.model.studysteps.1.protectedline": "An edited expectation with protection.",
      "amm.model.prediction": "An edited prediction.",
    };
    const copy = resolveAmmCopy(AMM, (key, text) => overrides[key] ?? text);
    expect(copy.model.heroTitle).toBe("Dear reader");
    expect(copy.model.heroLine).toBe("A published introduction");
    expect(copy.model.thesisLove).toBe("An edited definition.");
    expect(copy.model.thesisSociety).toBe(AMM.model.thesisSociety);
    expect(copy.model.thesisHonor).toBe(AMM.model.thesisHonor);
    expect(copy.model.thesisRejectLabel).toBe(AMM.model.thesisRejectLabel);
    expect(copy.model.mythPromise).toBe(AMM.model.mythPromise);
    expect(copy.model.inversionExperience).toBe(AMM.model.inversionExperience);
    expect(resolveAmmCopy(AMM, (key, text) => key === "amm.model.heroline" ? "Retired" : text).model.heroLine).toBe(AMM.model.heroLine);
    expect(copy.model.loadGuide[0].meaning).toBe("An edited painting detail.");
    expect(copy.model.studySteps[1].line).toBe("An edited expectation.");
    expect(copy.model.studySteps[1].protectedLine).toBe("An edited expectation with protection.");
    expect(copy.model.prediction).toBe("An edited prediction.");
    expect(AMM.model.heroTitle).not.toBe("Dear reader");
    expect(AMM.model.loadGuide[0].meaning).not.toBe("An edited painting detail.");
    expect(AMM.model.studySteps[1].line).not.toBe("An edited expectation.");
    expect(AMM.model.studySteps[1].protectedLine).not.toBe("An edited expectation with protection.");
  });
});
