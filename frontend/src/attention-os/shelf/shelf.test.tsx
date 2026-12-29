import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SharedPiece } from "../share/shared";
import { SaveToShelf, clearShelf, readShelf, toShelfPath } from "./index";

afterEach(() => {
  clearShelf();
});

describe("reading shelf (SaveToShelf)", () => {
  it("normalizes canonical URLs to site-relative paths and toggles browser-local bookmarks", () => {
    expect(toShelfPath("https://dotheory.org/writing/an-open-letter/")).toBe("/writing/an-open-letter");
    expect(toShelfPath("/book/digital-organism-theory/preface/")).toBe("/book/digital-organism-theory/preface");

    render(
      <SharedPiece.Provider value={{ url: "https://dotheory.org/writing/an-open-letter/", title: "An open letter", author: "Henok" }}>
        <SaveToShelf />
      </SharedPiece.Provider>,
    );

    const trigger = screen.getByRole("button", { name: "Save to reading list: An open letter" });
    expect(trigger).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(trigger);
    expect(screen.getByRole("button", { name: "Saved to reading list: An open letter" })).toHaveAttribute("aria-pressed", "true");
    expect(readShelf()).toEqual([
      expect.objectContaining({ path: "/writing/an-open-letter", title: "An open letter" }),
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Saved to reading list: An open letter" }));
    expect(readShelf()).toEqual([]);
  });
});
