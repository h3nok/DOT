import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { heatAt } from "./fire";
import { Hearth } from "./Hearth";

let arrive: IntersectionObserverCallback;
class FakeObserver {
  constructor(next: IntersectionObserverCallback) { arrive = next; }
  observe() {}
  disconnect() {}
}
const reduce = (matches: boolean) => vi.stubGlobal("matchMedia", (query: string) => ({ matches: matches && query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));
const enter = () => act(() => arrive([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
const bed = (container: HTMLElement) => container.querySelector<HTMLElement>(".hearth")!;

beforeEach(() => { vi.stubGlobal("IntersectionObserver", FakeObserver); reduce(false); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); delete document.documentElement.dataset.motion; });

it("catches quickly, dies down slowly, and always ends", () => {
  expect(heatAt(0, 8)).toBe(0);
  expect(heatAt(2, 8)).toBe(1);
  expect(heatAt(6, 8)).toBeLessThan(heatAt(4, 8));
  expect(heatAt(8, 8)).toBe(0);
  expect(heatAt(80, 8)).toBe(0);
});

it("waits unlit until the reader arrives, and is decoration only", () => {
  const { container } = render(<Hearth />);
  expect(bed(container)).toHaveAttribute("data-state", "unlit");
  expect(bed(container)).toHaveAttribute("aria-hidden", "true");
  expect(container.querySelector("canvas")).toBeNull();
});

it("leaves only embers where the browser cannot draw the fire", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const { container } = render(<Hearth />);
  enter();
  expect(bed(container)).toHaveAttribute("data-state", "embers");
  expect(container.querySelector("canvas")).toBeNull();
});

it("never burns for a reader who prefers stillness", () => {
  reduce(true);
  const { container } = render(<Hearth />);
  expect(bed(container)).toHaveAttribute("data-state", "embers");
});

it("does not catch if the reader asks for stillness before reaching it", () => {
  const { container } = render(<Hearth />);
  document.documentElement.dataset.motion = "still";
  enter();
  expect(bed(container)).toHaveAttribute("data-state", "embers");
});
