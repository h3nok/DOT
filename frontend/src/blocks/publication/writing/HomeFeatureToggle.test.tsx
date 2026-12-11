import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSiteContent } from "../../../content/editable";
import { HomeFeatureToggle } from "./HomeFeatureToggle";

vi.mock("../../../content/editable", () => ({ useSiteContent: vi.fn() }));
const save = vi.fn(), revert = vi.fn();
const pickIs = (pick: string, canEdit = true) => vi.mocked(useSiteContent).mockReturnValue({
  resolve: (_key: string, released: string) => pick || released, save, revert, canEdit,
} as unknown as ReturnType<typeof useSiteContent>);
beforeEach(() => { save.mockReset().mockResolvedValue(undefined); revert.mockReset().mockResolvedValue(undefined); });

describe("HomeFeatureToggle", () => {
  it("features a released piece on the home page, published at once", () => {
    pickIs("");
    render(<HomeFeatureToggle workId="awork_1" />);
    expect(screen.getByRole("status")).toHaveTextContent("The home page shows your newest piece automatically.");
    fireEvent.click(screen.getByRole("button", { name: "Feature this on the home page" }));
    expect(save).toHaveBeenCalledWith("site.home.featured-writing", "writing:awork_1", { publish: true });
  });

  it("returns the home page to the newest piece", () => {
    pickIs("writing:awork_1");
    render(<HomeFeatureToggle workId="awork_1" />);
    expect(screen.getByRole("status")).toHaveTextContent("This piece leads the home page");
    expect(screen.queryByRole("button", { name: "Feature this on the home page" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show the newest piece instead" }));
    expect(revert).toHaveBeenCalledWith("site.home.featured-writing");
  });

  it("tells the author when another piece holds the home page", () => {
    pickIs("essay:other");
    render(<HomeFeatureToggle workId="awork_1" />);
    expect(screen.getByRole("status")).toHaveTextContent("The home page features another piece you chose.");
    expect(screen.getByRole("button", { name: "Feature this on the home page" })).toBeInTheDocument();
  });

  it("writes the AMM choice to its own key", () => {
    pickIs("");
    render(<HomeFeatureToggle workId="awork_1" surface="amm" />);
    fireEvent.click(screen.getByRole("button", { name: "Feature this on the AMM page" }));
    expect(save).toHaveBeenCalledWith("site.amm.featured-writing", "writing:awork_1", { publish: true });
  });

  it("offers nothing to someone who cannot edit the site", () => {
    pickIs("", false);
    const { container } = render(<HomeFeatureToggle workId="awork_1" />);
    expect(container).toBeEmptyDOMElement();
  });
});
