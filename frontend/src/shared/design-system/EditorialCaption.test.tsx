import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EditorialCaption } from "./Editorial";

describe("EditorialCaption", () => {
  it("renders a figcaption by default with museum-plate caption and credit", () => {
    const { container } = render(
      <figure>
        <EditorialCaption
          caption="In the mirror, the country described. Outside it, the country lived in. Beneath it, the history it stands on."
          credit="Visual metaphor · AI-generated illustration, author-directed."
          captionClassName="amm-hero-key"
          creditClassName="amm-art-disclosure"
        />
      </figure>,
    );

    const node = container.querySelector("figcaption");
    expect(node).not.toBeNull();
    expect(node).toHaveClass("editorial-caption");
    expect(node).toHaveAttribute("data-ruled", "true");
    expect(node).not.toHaveAttribute("data-align");
    expect(screen.getByText(/Beneath it, the history it stands on\./)).toHaveClass(
      "editorial-caption__text",
      "amm-hero-key",
    );
    expect(screen.getByText("Visual metaphor · AI-generated illustration, author-directed.")).toHaveClass(
      "editorial-caption__meta",
      "amm-art-disclosure",
    );
  });

  it("supports start alignment when explicitly requested", () => {
    const { container } = render(
      <EditorialCaption
        align="start"
        caption="Left-aligned caption."
      />,
    );

    expect(container.querySelector("figcaption")).toHaveAttribute("data-align", "start");
  });

  it("supports div wrappers and credit-only plates without an empty caption paragraph", () => {
    const { container } = render(
      <EditorialCaption
        as="div"
        credit="Visual metaphor · AI-generated illustration, author-directed."
        creditClassName="amm-diagnosis-disclosure"
      />,
    );

    expect(container.querySelector("figcaption")).toBeNull();
    const div = container.querySelector("div.editorial-caption");
    expect(div).not.toBeNull();
    expect(div?.querySelector(".editorial-caption__text")).toBeNull();
    expect(div?.querySelector(".editorial-caption__meta")).toHaveClass("amm-diagnosis-disclosure");
  });

  it("renders nothing when neither caption nor credit is provided", () => {
    const { container } = render(<EditorialCaption />);
    expect(container).toBeEmptyDOMElement();
  });
});
