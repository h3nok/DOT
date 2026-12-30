import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import {
  CONSTRUCTION_NOTICE_STORAGE_KEY,
  SiteConstructionNotice,
} from "./SiteConstructionNotice";

const renderNotice = (route = "/") =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <SiteConstructionNotice />
    </MemoryRouter>,
  );

describe("SiteConstructionNotice", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows on a first visit with the construction notice and AI disclosure link", () => {
    renderNotice("/");

    const notice = screen.getByRole("complementary", {
      name: "Site construction and AI disclosure",
    });
    expect(notice).toHaveTextContent(
      "This site and Book One are works in progress. Henok uses AI to edit and sometimes generate material.",
    );
    expect(screen.getByRole("link", { name: "AI disclosure" })).toHaveAttribute(
      "href",
      "/terms#ai-and-construction-disclosure",
    );
  });

  it("dismisses permanently for returning visitors when Dismiss is clicked", () => {
    const first = renderNotice("/");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss construction notice" }));
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
    expect(window.localStorage.getItem(CONSTRUCTION_NOTICE_STORAGE_KEY)).toBe("v1");
    first.unmount();

    renderNotice("/");
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
  });

  it("dismisses on Escape while focused inside", () => {
    renderNotice("/about");
    const dismissButton = screen.getByRole("button", { name: "Dismiss construction notice" });
    dismissButton.focus();
    fireEvent.keyDown(dismissButton, { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
    expect(window.localStorage.getItem(CONSTRUCTION_NOTICE_STORAGE_KEY)).toBe("v1");
  });

  it("adapts its wording on AMM routes and AMM chapter essays", () => {
    const landing = renderNotice("/amm");
    expect(
      screen.getByRole("complementary", { name: "Site construction and AI disclosure" }),
    ).toHaveTextContent(/Under active construction · Site and working book are built and refined with AI tools/);
    landing.unmount();

    renderNotice("/essays/amm-book-chapter-one-the-leech");
    expect(
      screen.getByRole("complementary", { name: "Site construction and AI disclosure" }),
    ).toHaveTextContent(/Under active construction · Site and working book are built and refined with AI tools/);
  });

  it("stays out of owner studio routes, Book One surfaces (which carry inline disclosure), support modal, and the terms page itself", () => {
    const studio = renderNotice("/studio/pages/amm");
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
    studio.unmount();

    const book = renderNotice("/book/digital-organism-theory");
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
    book.unmount();

    const support = renderNotice("/support");
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
    support.unmount();

    renderNotice("/terms");
    expect(screen.queryByRole("complementary", { name: "Site construction and AI disclosure" })).toBeNull();
  });
});
