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
      "amm.home.thesis.worth",
      "amm.home.inversion.heading",
      "amm.home.inversion.line1",
      "amm.home.inversion.line2",
      "amm.home.host.line1",
      "amm.home.host.line2",
      "amm.home.leech.line1",
      "amm.home.leech.line2",
      "amm.home.anatomy.line1",
      "amm.home.anatomy.line2",
      "amm.home.anatomy.note",
      "amm.home.feeding.line1",
      "amm.home.feeding.line2",
      "amm.home.revolution.line1",
    ]) {
      expect(keys).toContain(expectedKey);
    }

    for (const group of groups.filter((name) => !name.startsWith("Archive · "))) {
      expect(AMM_GROUP_META[group]).toBeDefined();
    }
  });

  it("applies overrides to home model passages without mutating the source book model", () => {
    const original = MODEL.home.thesis.worth.text;
    const resolved = resolveAmmHomeModel(MODEL.home, (key, text) =>
      key === "amm.home.thesis.worth"
        ? "Human-edited thesis conviction."
        : key === "amm.home.inversion.line1"
          ? "   "
          : text,
    );

    expect(resolved.thesis.worth.text).toBe("Human-edited thesis conviction.");
    expect(resolved.thesis.worth.chapter).toBe(MODEL.home.thesis.worth.chapter);
    // Blank overrides safely fall back to the verified book passage.
    expect(resolved.inversion.lines[0].text).toBe(MODEL.home.inversion.lines[0].text);
    expect(MODEL.home.thesis.worth.text).toBe(original);
  });

  it("keeps resolveAmmCopy backwards-compatible when called without homeModel", () => {
    const copy = resolveAmmCopy(AMM, (key, text) =>
      key === "amm.model.herotitle" ? "Custom opening" : text,
    );
    expect(copy.model.heroTitle).toBe("Custom opening");
    expect(AMM.model.heroTitle).not.toBe("Custom opening");
  });
});
