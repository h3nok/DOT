import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { AmmMarked } from "./AmmScreens";

it.each(["The Inversion", "The INVERSION"])("lights and turns %s in a label, however the author capitalises it", label => {
  const { container } = render(<AmmMarked text={label} invert />);
  expect(container).toHaveTextContent(label);
  expect(container.querySelectorAll("mark > .inq-mark")).toHaveLength(2);
  expect(container.querySelector(".amm-invert")).toHaveTextContent(label.slice(4));
});
