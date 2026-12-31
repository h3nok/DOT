import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { DotButton, DotIconButton } from "./DotButton";

describe("DotButton", () => {
  it("uses a native command button without accidentally submitting a form", () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event) => event.preventDefault());
    const ref = createRef<HTMLButtonElement>();
    render(
      <form onSubmit={onSubmit}>
        <DotButton label="Save notes" onClick={onClick} ref={ref} />
      </form>,
    );
    const button = screen.getByRole("button", { name: "Save notes" });
    expect(button).toHaveAttribute("type", "button");
    expect(ref.current).toBe(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("supports intentional form submission and native disabled behaviour", () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    const onClick = vi.fn();
    const { rerender } = render(<DotButton label="Save notes" disabled onClick={onClick} />);
    const disabled = screen.getByRole("button", { name: "Save notes" });
    expect(disabled).toBeDisabled();
    fireEvent.click(disabled);
    expect(onClick).not.toHaveBeenCalled();

    rerender(<form onSubmit={onSubmit}><DotButton type="submit" label="Save notes" /></form>);
    fireEvent.click(screen.getByRole("button", { name: "Save notes" }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("navigates through the router with a separate accessible description", () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={
            <DotButton
              to="/book/preface"
              label="Read Book One"
              description="Begin with the preface · Free to read"
              icon={<svg><title>Decorative cover mark</title></svg>}
              endIcon={<svg><title>Decorative arrow</title></svg>}
            />
          } />
          <Route path="/book/preface" element={<h1>The preface</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Read Book One" });
    expect(link).toHaveAttribute("href", "/book/preface");
    expect(link).toHaveAccessibleDescription("Begin with the preface · Free to read");
    fireEvent.click(link);
    expect(screen.getByRole("heading", { name: "The preface" })).toBeVisible();
  });

  it("keeps external destinations as real anchors with native link attributes", () => {
    const ref = createRef<HTMLAnchorElement>();
    render(<DotButton href="https://example.org/book" label="Open book" target="_blank" rel="noreferrer" ref={ref} />);
    const link = screen.getByRole("link", { name: "Open book" });
    expect(link).toHaveAttribute("href", "https://example.org/book");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
    expect(ref.current).toBe(link);
  });

  it("draws where a link really goes, whatever mark it was given", () => {
    const { container } = render(<MemoryRouter>
      <DotButton to="/work" label="View projects" endIcon={<svg data-given="" />} />
      <DotButton href="https://example.org" label="A site" endIcon={<svg data-given="" />} />
      <DotButton href="#letter" label="On this page" endIcon={<svg data-given="" />} />
      <DotButton href="mailto:reader@example.org" label="Write" endIcon={<svg data-given="" />} />
      <DotButton href="/resume.pdf" target="_blank" label="A new tab" endIcon={<svg data-given="" />} />
      <DotButton label="A command" endIcon={<svg data-given="" />} />
      <DotButton to="/plain" label="No mark asked for" />
    </MemoryRouter>);
    expect([...container.querySelectorAll(".dot-button")].map(action => {
      const way = action.querySelector(".dot-way");
      return way ? way.getAttribute("data-leads") : action.querySelector("[data-given]") ? "given" : "none";
    })).toEqual(["on", "out", "down", "on", "out", "given", "none"]);
  });

  it("says what a reading asks for without changing its name, and holds the place until it knows", () => {
    const action = (asks?: string | null) => <MemoryRouter><DotButton to="/one" label="Read Chapter One" description="Free to read" asks={asks} /></MemoryRouter>;
    const { rerender, container } = render(action(null));
    const link = screen.getByRole("link", { name: "Read Chapter One" });
    expect(link).toHaveAccessibleDescription("Free to read");
    expect(container.querySelector(".dot-button__asks")).toBeInTheDocument();
    rerender(action("26 min"));
    expect(screen.getByRole("link", { name: "Read Chapter One" })).toHaveAccessibleDescription("Free to read 26 min");
    rerender(action());
    expect(container.querySelector(".dot-button__asks")).toBeNull();
  });

  it("sets the action a page opens with larger, and leaves every other one as it was", () => {
    render(<MemoryRouter><DotButton to="/one" size="lead" label="Begin" /><DotButton to="/two" label="Go on" /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Begin" })).toHaveAttribute("data-size", "lead");
    expect(screen.getByRole("link", { name: "Go on" })).not.toHaveAttribute("data-size");
  });

  it("works in place: it keeps focus, cannot be sent twice, and says what happened", () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event) => event.preventDefault());
    const form = (state: "idle" | "working" | "done") => <form onSubmit={onSubmit}>
      <DotButton type="submit" label="Send" state={state} workingLabel="Sending…" doneLabel="Sent" onClick={onClick} />
    </form>;
    const { rerender, container } = render(form("idle"));
    const said = container.querySelector("[aria-live=polite]")!;
    const button = screen.getByRole("button", { name: "Send" });
    expect(said).toBeEmptyDOMElement();
    button.focus();
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledOnce();

    rerender(form("working"));
    expect(screen.getByRole("button", { name: "Sending…" })).toBe(button);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(said).toHaveTextContent("Sending…");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledOnce();

    rerender(form("done"));
    expect(screen.getByRole("button", { name: "Sent" })).toBe(button);
    expect(button).not.toHaveAttribute("aria-busy");
    expect(said).toHaveTextContent("Sent");
  });

  it("forwards pointer handlers cleanly without underline seam tracking, and marks working vs done states", () => {
    const onPointerEnter = vi.fn();
    const onPointerLeave = vi.fn();
    const { rerender, container } = render(
      <DotButton
        label="Save notes"
        variant="quiet"
        state="working"
        workingLabel="Saving…"
        doneLabel="Saved"
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
      />,
    );
    const button = screen.getByRole("button", { name: "Saving…" });
    expect(button).toHaveAttribute("data-variant", "quiet");
    expect(button).toHaveAttribute("data-state", "working");
    expect(container.querySelector("[data-current] .dot-working")).toBeInTheDocument();
    fireEvent.pointerEnter(button);
    fireEvent.pointerLeave(button);
    expect(onPointerEnter).toHaveBeenCalledOnce();
    expect(onPointerLeave).toHaveBeenCalledOnce();
    expect(button.style.getPropertyValue("--action-touch")).toBe("");

    rerender(
      <DotButton
        label="Save notes"
        variant="quiet"
        state="done"
        workingLabel="Saving…"
        doneLabel="Saved"
      />,
    );
    expect(container.querySelector("[data-current] .dot-done")).toBeInTheDocument();
  });

  it("shows a narrow screen less without saying less", () => {
    render(<><DotButton label="Contents" short="" icon={<svg />} /><DotButton label="Share" aria-label="Share: The Painting" /></>);
    expect(screen.getByRole("button", { name: "Contents" }).querySelector(".dot-button__short")).toBeEmptyDOMElement();
    expect(screen.getByRole("button", { name: "Share: The Painting" })).toHaveTextContent("Share");
  });

  it("names an action that shows only its icon", () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(<DotIconButton ref={ref} label="Close contents" icon={<svg />} onClick={onClick} aria-expanded />);
    const button = screen.getByRole("button", { name: "Close contents" });
    expect(button).toHaveAttribute("title", "Close contents");
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(ref.current).toBe(button);
  });
});
