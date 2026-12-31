import { Link } from "react-router-dom";
import type { StudioPublication } from "./StudioShell";
import "./studio-pages-switcher.css";

export function StudioPagesSwitcher({ active }: { active: StudioPublication }) {
  return (
    <nav className="studio-pages-switcher" aria-label="Choose publication pages">
      <Link
        to="/studio/pages/dot"
        aria-current={active === "dot" ? "page" : undefined}
        className="studio-pages-switcher__link"
      >
        DOT pages
      </Link>
      <Link
        to="/studio/pages/amm"
        aria-current={active === "amm" ? "page" : undefined}
        className="studio-pages-switcher__link"
      >
        AMM pages
      </Link>
    </nav>
  );
}
