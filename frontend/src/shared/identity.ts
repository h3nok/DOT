import identity from "../content/identity.json";
import theme from "../content/theme.json";

/**
 * Publishes the site's one theme: the AMM signature, in light and dark (ADR-0061).
 *
 * `theme.json` paints every page. `identity.json` stays DOT's print and channel
 * brand (the book jacket, PDF, and video kit); it reaches the site only as the
 * `--brand-*` colours of the on-page Book One cover, and as the font roles.
 */
export function applyIdentityPalette(root: HTMLElement): void {
  root.dataset.palette = "amm";
  for (const base of ["light", "dark"] as const) {
    for (const [role, color] of Object.entries(theme[base])) {
      root.style.setProperty(`--identity-${base}-${role}`, color);
    }
    for (const [role, color] of Object.entries(identity[base])) {
      root.style.setProperty(`--brand-${base}-${role}`, color);
    }
  }
  for (const [role, font] of Object.entries(identity.fonts)) {
    root.style.setProperty(`--identity-${role}-font`, `"${font}"`);
  }
  const base = root.classList.contains("dark") ? "dark" : "light";
  const highContrast = root.dataset.contrast === "high";
  const chromeSurface = highContrast
    ? (base === "dark" ? "#0d0e0e" : "#fffdf9")
    : theme[base].surface;
  const themeMeta = root.ownerDocument.querySelector('meta[name="theme-color"]');
  if (themeMeta && themeMeta.getAttribute("content") !== chromeSurface) {
    // WebKit on iOS caches the initial <meta name="theme-color"> node unless a
    // freshly inserted node triggers HTMLMetaElement::insertedIntoAncestor.
    const freshMeta = themeMeta.cloneNode(false) as HTMLMetaElement;
    freshMeta.setAttribute("content", chromeSurface);
    if (themeMeta.parentNode) themeMeta.parentNode.replaceChild(freshMeta, themeMeta);
    else themeMeta.setAttribute("content", chromeSurface);
  }
  root.ownerDocument
    .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute("content", base === "dark" ? "black-translucent" : "default");
}
