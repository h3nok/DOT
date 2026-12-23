import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { SharedPiece, passageHash } from "../share";
import { PassLineOn } from "./PassLineOn";

it("copies a link to the words a reader sees, without the marks they were written with", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  const url = "https://dotheory.org/writing/a-letter/";
  render(<SharedPiece.Provider value={{ url, title: "A letter", author: "The Author" }}><PassLineOn source="We are ==trained to confuse== the *small* room for the [whole house](/x).[^1]" /></SharedPiece.Provider>);
  fireEvent.click(screen.getByRole("button", { name: "Copy link to this line" }));
  expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith(url + passageHash("We are trained to confuse the small room for the whole house."));
});

it("offers nothing where there is no public address", () => {
  const { container } = render(<PassLineOn source="A line." />);
  expect(container).toBeEmptyDOMElement();
});
