import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

const emergenceAsset = /\/emergence[^/?]*\.avif$/;

async function expectSettledDiagram(page: Page) {
  const figure = page.locator(".home-hero-architecture");
  await expect(figure).toHaveAttribute("data-emergence", "still");
  await expect(figure.locator("image")).toHaveCount(1);
  await expect(figure.locator('.home-architecture-emergence[aria-hidden="true"] image[href$=".webp"]')).toHaveCount(1);
  await expect(page.locator("#threshold video")).toHaveCount(0);
  await expect(figure.locator(".home-architecture-experiencer-stage")).toHaveCSS("opacity", "1");
  await expectStillProcessArrows(page);
}

async function expectStillProcessArrows(page: Page) {
  const arrows = await page.locator(".home-architecture-process-loop").evaluateAll(paths =>
    paths.map(path => {
      const style = getComputedStyle(path);
      const rust = document.createElement("span").style;
      rust.color = style.getPropertyValue("--public-rust");
      const marker = document.getElementById(path.getAttribute("marker-end")!.slice(5, -1))!;
      return {
        rust: rust.color,
        thickness: style.strokeWidth,
        stroke: style.stroke,
        fill: getComputedStyle(marker.querySelector("path")!).fill,
        animation: style.animationName,
      };
    }),
  );
  expect(arrows.map(arrow => arrow.thickness)).toEqual(["1.75px", "1.5px"]);
  for (const arrow of arrows) {
    expect(arrow.stroke).toBe(arrow.rust);
    expect(arrow.fill).toBe(arrow.rust);
    expect(arrow.animation).toBe("none");
  }
}

async function expectCenteredHeroLayout(page: Page) {
  const layout = await page.locator(".home-hero-opening").evaluate((opening) => {
    const header = opening.querySelector(".home-hero-margin");
    const heading = opening.querySelector(".home-hero-title");
    const diagram = opening.querySelector(".home-hero-architecture__svg");
    const origin = diagram?.querySelector(".home-architecture-origin-boundary");
    const reading = opening.querySelector(".home-hero-entry .dot-focus-nav__primary");
    if (!header || !heading || !diagram || !origin || !reading) {
      throw new Error("The centered opening is incomplete");
    }
    const geometry = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { center: box.left + box.width / 2, top: box.top, bottom: box.bottom };
    };
    const readingBox = reading.getBoundingClientRect();
    return {
      axis: document.documentElement.clientWidth / 2,
      viewportHeight: window.innerHeight,
      header: geometry(header),
      heading: geometry(heading),
      diagram: geometry(diagram),
      originBottom: origin.getBoundingClientRect().bottom,
      reading: geometry(reading),
      readingUnobstructed: reading.contains(document.elementFromPoint(
        readingBox.left + readingBox.width / 2,
        readingBox.top + readingBox.height / 2,
      )),
      textAlign: getComputedStyle(heading).textAlign,
      readingBeforeDiagram: !!(reading.compareDocumentPosition(diagram) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  });

  for (const part of ["header", "heading", "diagram"] as const) {
    expect(Math.abs(layout[part].center - layout.axis), `${part} must share the page's central axis`)
      .toBeLessThanOrEqual(2);
  }
  expect(layout.textAlign).toBe("center");
  expect(layout.readingBeforeDiagram, "Reading must precede the diagram in reading order").toBe(true);
  expect(layout.reading.top).toBeGreaterThanOrEqual(0);
  expect(layout.reading.bottom, "Reading must be immediately available without scrolling")
    .toBeLessThanOrEqual(layout.viewportHeight);
  expect(layout.readingUnobstructed, "Reading must be reachable before exploring the diagram").toBe(true);
  expect(layout.reading.bottom).toBeLessThan(layout.diagram.top);
  expect(layout.header.bottom, "The compact header must sit above the diagram").toBeLessThan(layout.diagram.top);
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    expect(layout.originBottom, "The complete outer ring must fit on a desktop screen")
      .toBeLessThanOrEqual(layout.viewportHeight + 1);
  }
}

test("Big C emerges before every Reality Frame, then Little c and its relations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const figure = page.locator(".home-hero-architecture");
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveAttribute("data-emergence", "ready");
  const svg = page.locator(".home-hero-architecture__svg");
  await expect(page.locator("#threshold video")).toHaveCount(0);
  const entrance = svg.locator(".home-architecture-emergence");
  await expect(entrance.locator("image")).toHaveAttribute("href", emergenceAsset);
  const iterations = await entrance.evaluate(node =>
    node.getAnimations({ subtree: true }).map(animation => animation.effect?.getTiming().iterations),
  );
  expect(iterations.length).toBeGreaterThan(0);
  expect(iterations.every(count => count === 1)).toBe(true);
  const stages = await svg.evaluate((node) => {
    const timing = (selector: string) => {
      const effect = node.querySelector(selector)?.getAnimations()[0]?.effect;
      if (!effect) throw new Error(`Missing entrance animation for ${selector}`);
      const { delay, duration } = effect.getTiming();
      return { start: delay, end: delay + Number(duration) };
    };
    return {
      bigC: timing(".home-architecture-organism-membrane"),
      frames: [timing(".home-architecture-frame"), ...[1, 2, 3].map((index) =>
        timing(`.home-architecture-other-frame:nth-child(${index}) .home-architecture-other-frame-body`))],
      local: timing(".home-architecture-little-c"),
      awareness: timing(".home-architecture-awareness-radius"),
      relations: timing(".home-architecture-social-relations"),
      intent: timing(".home-architecture-awareness-trace"),
      outerLoop: timing('[data-loop="outer"]'),
      innerLoop: timing('[data-loop="inner"]'),
      frameLabel: timing('.home-architecture-ring-label[data-layer="reality-frame"]'),
      labLabel: timing('.home-architecture-frame-purpose'),
    };
  });
  expect(stages.frames.every((frame) => frame.start >= stages.bigC.end)).toBe(true);
  expect(stages.local.start).toBeGreaterThanOrEqual(Math.max(...stages.frames.map((frame) => frame.end)));
  expect(stages.awareness.start).toBeGreaterThanOrEqual(stages.local.end);
  expect(stages.relations.start).toBeGreaterThanOrEqual(stages.local.end);
  expect(stages.intent.start).toBeGreaterThanOrEqual(stages.awareness.end);
  expect(stages.outerLoop.start).toBeGreaterThanOrEqual(stages.bigC.end);
  expect(stages.innerLoop.start).toBeGreaterThanOrEqual(stages.local.end);
  expect(stages.labLabel).toEqual(stages.frameLabel);
  expect(stages.labLabel.start).toBeGreaterThanOrEqual(stages.frames[0].start);

  const sample = (time: number) => svg.evaluate((node, currentTime) => {
    for (const animation of node.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = currentTime;
    }
    const opacity = (selector: string) => {
      const element = node.querySelector(selector);
      if (!element) throw new Error(`Missing diagram part ${selector}`);
      return Number(getComputedStyle(element).opacity);
    };
    return {
      emergence: opacity(".home-architecture-emergence"),
      seedDot: opacity(".home-architecture-seed-dot"),
      ripple: opacity(".home-architecture-seed-ripple"),
      bloom: opacity(".home-architecture-emergence-bloom"),
      bigC: opacity(".home-architecture-big-c-zone"),
      frame: opacity(".home-architecture-frame"),
      others: [...node.querySelectorAll(".home-architecture-other-frame-body")].map((element) => Number(getComputedStyle(element).opacity)),
      local: opacity('.home-architecture-experiencer-stage'),
      outerLoop: opacity('[data-loop="outer"]'),
      innerLoop: opacity('[data-loop="inner"]'),
      labLabel: opacity('.home-architecture-frame-purpose'),
      processArcs: [...node.querySelectorAll(".home-architecture-process-loop")].map(path => ({
        directed: path.hasAttribute("marker-end"),
        solid: getComputedStyle(path).strokeDasharray === "none",
        still: path.getAnimations().length === 0,
      })),
      intentDrawn: parseFloat(getComputedStyle(node.querySelector(".home-architecture-awareness-trace")!).strokeDashoffset) === 0,
    };
  }, time);
  const seedDrop = await sample(180);
  expect(seedDrop.seedDot).toBeGreaterThan(0.8);
  expect(seedDrop.bloom).toBe(0);
  expect(seedDrop.bigC).toBe(0);
  const ignition = await sample(520);
  expect(ignition.ripple).toBeGreaterThan(0);
  expect(ignition.bloom).toBeGreaterThan(0);
  const opening = await sample(1500);
  expect(opening.emergence).toBeGreaterThan(0);
  expect(opening.seedDot).toBe(0);
  expect(opening.bigC).toBe(0);
  const primordial = await sample(3560);
  expect(primordial.bigC).toBeGreaterThan(.9);
  expect(primordial.frame).toBe(0);
  expect(primordial.others).toEqual([0, 0, 0]);
  expect(primordial.local).toBe(0);
  expect(primordial.outerLoop).toBe(0);
  expect(primordial.innerLoop).toBe(0);
  expect(primordial.labLabel).toBe(0);
  const labReveal = await sample((stages.labLabel.start + stages.labLabel.end) / 2);
  expect(labReveal.labLabel).toBeGreaterThan(0);
  expect(labReveal.labLabel).toBeLessThan(1);
  const frames = await sample(4015);
  expect(frames.frame).toBe(1);
  expect(frames.others).toEqual([1, 1, 1]);
  expect(frames.local).toBe(0);
  expect(frames.outerLoop).toBe(1);
  expect(frames.innerLoop).toBe(0);
  expect(frames.processArcs[0]).toMatchObject({ solid: false, still: false });
  const local = await sample(4195);
  expect(local.local).toBe(1);
  expect(local.intentDrawn).toBe(false);
  const exchange = await sample(4425);
  expect(exchange.processArcs[0]).toMatchObject({ solid: true, still: true });
  expect(exchange.processArcs[1]).toMatchObject({ solid: false, still: false });
  const complete = await sample(4850);
  expect(complete.emergence).toBeLessThan(opening.emergence);
  expect(complete.seedDot).toBe(0);
  expect(complete.ripple).toBe(0);
  expect(complete.intentDrawn).toBe(true);
  expect(complete.labLabel).toBe(1);
  // Each process has a single continuous arrow after the layer settles.
  expect(complete.processArcs).toEqual(Array.from({ length: 2 }, () => ({
    directed: true, solid: true, still: true,
  })));
  // After settling, the living architecture maintains internal exchange and expands
  // awareness gently while keeping every architectural boundary geometrically fixed.
  const living = await svg.evaluate((node) => {
    for (const animation of node.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 6200;
    }
    const bigCRadius = Number(node.querySelector(".home-architecture-big-c-zone")?.getAttribute("r"));
    const frameRadius = Number(node.querySelector(".home-architecture-frame-boundary")?.getAttribute("r"));
    const scopeRadius = Number(node.querySelector(".home-architecture-awareness-ring")?.getAttribute("r"));
    const fluidAnimations = [
      ".home-architecture-big-c-horizon",
      ".home-architecture-process-carrier--outer",
      ".home-architecture-process-carrier--inner",
      ".home-architecture-scope-wave",
      ".home-architecture-stream-flow",
      ".home-architecture-intent-flow",
      ".home-architecture-local-inner",
    ].map(selector => node.querySelector(selector)?.getAnimations()[0]?.effect?.getTiming().iterations);
    return { bigCRadius, frameRadius, scopeRadius, fluidAnimations };
  });
  expect(living.bigCRadius).toBe(298);
  expect(living.frameRadius).toBe(150);
  expect(living.scopeRadius).toBe(80);
  expect(living.fluidAnimations.every(count => count === Infinity)).toBe(true);
  // Choosing a part of the figure opens the section that explains it (ADR-0055).
  await page.locator(".home-architecture-other-frame-label").first().click();
  await expect(page.locator("#reality-frame")).toBeInViewport();
  await expectNoHorizontalOverflow(page);
});

for (const mode of ["reduced motion", "saved stillness", "data saver"] as const) {
  test(`${mode} shows the whole diagram without downloading the animation`, async ({ page }) => {
    if (mode === "saved stillness") {
      await page.addInitScript(() => localStorage.setItem("dot_organism", JSON.stringify({ stillness: true })));
    } else if (mode === "data saver") {
      await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
    }
    await page.emulateMedia({ reducedMotion: mode === "reduced motion" ? "reduce" : "no-preference" });
    const requests: string[] = [];
    page.on("request", request => { if (emergenceAsset.test(request.url())) requests.push(request.url()); });
    await page.goto("/");
    await page.locator(".home-hero-architecture").scrollIntoViewIfNeeded();
    await expectSettledDiagram(page);
    expect(requests).toEqual([]);
  });
}

test("a failed emergence reveals the complete diagram immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let requested = false;
  await page.route(emergenceAsset, route => { requested = true; return route.abort(); });
  await page.goto("/");
  await page.locator(".home-hero-architecture").scrollIntoViewIfNeeded();
  await expect.poll(() => requested).toBe(true);
  await expectSettledDiagram(page);
});

test("a slow download cannot hold back the diagram or restart the entrance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  const requested = page.waitForRequest(emergenceAsset);
  await page.route(emergenceAsset, async route => { await pending; await route.continue(); });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const figure = page.locator(".home-hero-architecture");
    await figure.scrollIntoViewIfNeeded();
    await requested;
    await expect(figure).toHaveAttribute("data-emergence", "waiting");
    await expectSettledDiagram(page);
  } finally {
    release();
  }
  await page.unrouteAll({ behavior: "wait" });
  await expectSettledDiagram(page);
});

test("keyboard focus settles the entrance and leaving the diagram does not replay it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const figure = page.locator(".home-hero-architecture");
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveAttribute("data-emergence", "ready");
  const link = figure.locator('a[href="#big-c"]');
  await link.focus();
  await expect(link).toBeFocused();
  await expectSettledDiagram(page);
  await page.locator(".home-hero-entry .dot-focus-nav__primary").focus();
  await expectSettledDiagram(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the ${colorScheme} architecture is the hero's readable focal point`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    const svg = page.locator(".home-hero-architecture__svg");
    await expect(svg).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expectCenteredHeroLayout(page);
    await expectSettledDiagram(page);

    const substrate = await page.locator("#threshold").evaluate(node => {
      const style = getComputedStyle(node, "::before");
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("Cannot measure the hero veil.");
      context.fillStyle = getComputedStyle(node).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return {
        layers: (style.backgroundImage.match(/(?:radial|linear)-gradient\(/g) ?? []).length,
        background: style.backgroundImage,
        veilAlpha: context.getImageData(0, 0, 1, 1).data[3] / 255,
        opacity: Number(style.opacity),
        inset: [style.top, style.right, style.bottom, style.left],
        animation: style.animationName,
        pointerEvents: style.pointerEvents,
      };
    });
    expect(substrate.layers).toBe(1);
    expect(substrate.background).not.toContain("linear-gradient");
    expect(substrate.veilAlpha, "The splash field must remain visible through the hero").toBeLessThanOrEqual(0.15);
    expect(substrate.inset).toEqual(["0px", "0px", "0px", "0px"]);
    expect(substrate.opacity).toBeGreaterThan(0);
    expect(substrate.animation).toBe("none");
    expect(substrate.pointerEvents).toBe("none");
    await expect(page.locator(".organism-membrane canvas")).toHaveCount(1);

    const presentation = await svg.evaluate((node) => {
      if (!(node instanceof SVGSVGElement)) throw new Error("Expected an SVG diagram");
      const matrix = node.getScreenCTM();
      if (!matrix) throw new Error("Diagram has no screen transform");
      const scale = Math.hypot(matrix.a, matrix.b);
      const labels = [...node.querySelectorAll(".home-architecture-ring-label text")];
      const boxes = labels.map((label) => label.getBoundingClientRect());
      const caption = node.closest("figure")?.querySelector("figcaption");
      const background = getComputedStyle(document.body).backgroundColor;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Cannot measure rendered label contrast");
      const linearColor = (color: string) => {
        context.fillStyle = background;
        context.fillRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
          .map((channel) => channel / 255)
          .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
      };
      const luminance = (color: string) => {
        const channels = linearColor(color);
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      const labColor = (color: string) => {
        const [r, g, b] = linearColor(color);
        const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
        const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
        const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
        return [
          0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
          1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
          0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
        ];
      };
      const physicalBoundary = node.querySelector(".home-architecture-frame-boundary");
      const intentColour = node.querySelector(".home-architecture-thread-to");
      if (!physicalBoundary || !intentColour) throw new Error("Physical and conscious-process colours are missing");
      const physical = labColor(getComputedStyle(physicalBoundary).stroke);
      const conscious = labColor(getComputedStyle(intentColour).stopColor);
      const backgroundLuminance = luminance(background);
      const contrast = (color: string, surface = background) => {
        const foregroundLuminance = luminance(color);
        const surfaceLuminance = surface === background ? backgroundLuminance : luminance(surface);
        return (Math.max(foregroundLuminance, surfaceLuminance) + 0.05) /
          (Math.min(foregroundLuminance, surfaceLuminance) + 0.05);
      };
      const heading = document.querySelector(".home-hero-title");
      const life = document.querySelector(".home-hero-subtitle");
      const kicker = document.querySelector(".home-hero-kicker");
      const read = document.querySelector(".home-hero-entry .dot-focus-nav__primary");
      if (!heading || !life || !kicker || !read) {
        throw new Error("Illustrated opening is missing");
      }
      const headingStyle = getComputedStyle(heading);
      const lifeStyle = getComputedStyle(life);
      const readingStyle = getComputedStyle(read);
      const readingNote = read.querySelector(".dot-button__copy > span");

      return {
        width: node.getBoundingClientRect().width,
        fonts: labels.map((label) => ({
          layer: label.closest("[data-layer]")?.getAttribute("data-layer"),
          pixels: parseFloat(getComputedStyle(label).fontSize) * scale,
          contrast: contrast(getComputedStyle(label).fill),
        })),
        systemDomainDistance: Math.hypot(...physical.map((channel, index) => channel - conscious[index])),
        opening: {
          family: headingStyle.fontFamily,
          style: headingStyle.fontStyle,
          headingPixels: parseFloat(headingStyle.fontSize),
          nativeSemiboldLoaded: [...document.fonts].some((face) =>
            face.family.includes("Source Serif 4") && face.style === "normal" &&
            face.weight === "600" && face.status === "loaded",
          ),
          headingContrast: contrast(headingStyle.color),
          lifePixels: parseFloat(lifeStyle.fontSize),
          lifeContrast: contrast(lifeStyle.color),
          headingWidth: heading.getBoundingClientRect().width,
          lifeWidth: life.getBoundingClientRect().width,
          questionBeforeDiagram: !!(heading.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING),
          kickerCase: getComputedStyle(kicker).textTransform,
          readingUnobstructed: read.contains(document.elementFromPoint(
            read.getBoundingClientRect().left + read.getBoundingClientRect().width / 2,
            read.getBoundingClientRect().top + read.getBoundingClientRect().height / 2,
          )),
          readingBottom: read.getBoundingClientRect().bottom,
          readingHeight: read.getBoundingClientRect().height,
          readingRadius: parseFloat(readingStyle.borderTopLeftRadius),
          readingContrast: contrast(readingStyle.color, readingStyle.backgroundColor),
          hasReadingSubtitle: readingNote !== null,
        },
        overlap: boxes.some((box, index) => boxes.slice(index + 1).some((other) =>
          box.left < other.right && box.right > other.left &&
          box.top < other.bottom && box.bottom > other.top,
        )),
        lighting: {
          surfaceCount: node.querySelectorAll(".home-architecture-surface[filter]").length,
          gradientTones: [...node.querySelectorAll(".home-architecture-surface-gradient")].map(gradient =>
            new Set([...gradient.querySelectorAll("stop")].map(stop => getComputedStyle(stop).stopColor)).size,
          ),
          gradientLight: [...node.querySelectorAll(".home-architecture-surface-gradient")].map(gradient =>
            [...gradient.querySelectorAll("stop")].map(stop => luminance(getComputedStyle(stop).stopColor)),
          ),
          figureFilter: getComputedStyle(node).filter,
          labelFilters: labels.map(label => getComputedStyle(label).filter),
          traceFilters: [...node.querySelectorAll(".home-architecture-causal-trace path")]
            .map(path => getComputedStyle(path).filter),
        },
        captionPresent: !!caption,
        surfaces: [node.closest(".home-hero-stage"), node.closest("figure"), node].map((surface) => {
          if (!surface) throw new Error("The architecture surface is missing");
          const style = getComputedStyle(surface);
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = style.backgroundColor;
          context.fillRect(0, 0, 1, 1);
          return {
            backgroundAlpha: context.getImageData(0, 0, 1, 1).data[3],
            backgroundImage: style.backgroundImage,
            borderWidths: [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth],
            shadow: style.boxShadow,
          };
        }),
      };
    });

    expect(presentation.overlap).toBe(false);
    expect(presentation.systemDomainDistance, "RF₀ structure must be distinguishable from conscious Intent")
      .toBeGreaterThanOrEqual(0.05);
    expect(presentation.lighting.surfaceCount).toBe(2);
    expect(presentation.lighting.gradientTones).toHaveLength(2);
    expect(presentation.lighting.gradientTones.every(tones => tones >= 3)).toBe(true);
    for (const levels of presentation.lighting.gradientLight) {
      for (let index = 1; index < levels.length; index++) {
        expect(levels[index - 1], "Each surface shades away from its light source")
          .toBeGreaterThan(levels[index]);
      }
    }
    expect(presentation.lighting.figureFilter).toBe("none");
    expect(presentation.lighting.labelFilters.every(filter => filter === "none")).toBe(true);
    expect(presentation.lighting.traceFilters.every(filter => filter === "none")).toBe(true);
    expect(presentation.captionPresent).toBe(true);
    await expect(svg).toHaveAccessibleName("DOT diagram");
    await expect(svg).toHaveAccessibleDescription(/Little c is outside RF₀ and embodied by a living body inside it/);
    await expect(page.locator(".home-architecture-field-note"))
      .toContainText("T × E (Speculation), the conditions in which Big C emerged");
    await expect(page.locator(".home-hero-architecture")
      .locator('details, nav, dl, [class*="legend"], [class*="transcription"]'))
      .toHaveCount(0);
    for (const surface of presentation.surfaces) {
      expect(surface.backgroundAlpha, "The diagram must sit in the page field without a card").toBe(0);
      expect(surface.backgroundImage).toBe("none");
      expect(surface.borderWidths).toEqual(["0px", "0px", "0px", "0px"]);
      expect(surface.shadow).toBe("none");
    }
    expect(presentation.opening.family).toContain("Source Serif 4");
    expect(presentation.opening.style).toBe("normal");
    expect(presentation.opening.nativeSemiboldLoaded).toBe(true);
    expect(presentation.opening.headingPixels).toBeGreaterThanOrEqual(32);
    expect(presentation.opening.headingPixels).toBeLessThanOrEqual(112);
    expect(presentation.opening.kickerCase).toBe("none");
    expect(presentation.opening.headingContrast).toBeGreaterThanOrEqual(4.5);
    expect(presentation.opening.lifeContrast).toBeGreaterThanOrEqual(4.5);
    expect(presentation.opening.lifePixels).toBeGreaterThanOrEqual(14);
    expect(presentation.opening.headingWidth).toBeLessThanOrEqual(672);
    expect(presentation.opening.lifeWidth).toBeLessThanOrEqual(672);
    expect(presentation.opening.questionBeforeDiagram).toBe(true);
    // A compact, thumb-sized action: well above the 44px target, not a band.
    expect(presentation.opening.readingHeight).toBeGreaterThanOrEqual(48);
    expect(presentation.opening.readingRadius).toBeLessThan(presentation.opening.readingHeight / 2);
    expect(presentation.opening.readingBottom).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
    expect(presentation.opening.readingContrast).toBeGreaterThanOrEqual(4.5);
    expect(presentation.opening.hasReadingSubtitle).toBe(false);
    expect(presentation.opening.readingUnobstructed, "The reading action must remain reachable")
      .toBe(true);
    await expect(page.getByRole("region", { name: "Key concepts and questions" })).toHaveCount(0);
    const inquiry = page.getByRole("textbox", { name: "Ask a question about Digital Organism Theory" });
    await expect(inquiry).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Begin exploring DOT" })
      .getByRole("link", { name: "Read Book One" })).toBeInViewport();
    for (const font of presentation.fonts) {
      expect(font.pixels, `${font.layer} rendered label size`).toBeGreaterThanOrEqual(
        font.layer === "awareness-radius" ? 14 : 16,
      );
      expect(font.contrast, `${font.layer} painted label contrast`).toBeGreaterThanOrEqual(4.5);
    }
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      expect(presentation.width, "The central diagram must remain the dominant illustration")
        .toBeGreaterThanOrEqual(600);
      expect(presentation.width).toBeLessThanOrEqual(680);
    }
    await expectNoHorizontalOverflow(page);
  });

  test(`the ${colorScheme} architecture remains readable on a 320px phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    const svg = page.locator(".home-hero-architecture__svg");
    await expect(svg).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expectCenteredHeroLayout(page);
    await expectStillProcessArrows(page);

    const pixels = await svg.evaluate((node) => {
      if (!(node instanceof SVGSVGElement)) throw new Error("Expected an SVG diagram");
      const matrix = node.getScreenCTM();
      if (!matrix) throw new Error("Diagram has no screen transform");
      const scale = Math.hypot(matrix.a, matrix.b);
      return [...node.querySelectorAll(".home-architecture-ring-label text")].map((label) => ({
        layer: label.closest("[data-layer]")?.getAttribute("data-layer"),
        size: parseFloat(getComputedStyle(label).fontSize) * scale,
      }));
    });
    for (const font of pixels) {
      expect(font.size, `${font.layer} narrow-phone label size`).toBeGreaterThanOrEqual(
        font.layer === "awareness-radius" ? 14 : 16,
      );
    }
    const read = page.getByRole("navigation", { name: "Begin exploring DOT" })
      .getByRole("link", { name: "Read Book One", exact: true });
    await expect(read).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalOverflow(page);
  });
}

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`the illustrated opening keeps reading immediate with ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    const hero = page.locator("#threshold");
    await expect(hero.getByRole("heading", {
      name: "Give your own life attention.",
    })).toBeVisible();
    const read = hero.getByRole("link", { name: "Read Book One", exact: true });
    await expect(read).toBeInViewport();

    const entry = await hero.locator(".home-hero-entry").evaluate((node) => {
      const style = getComputedStyle(node);
      return { opacity: style.opacity, animation: style.animationName };
    });
    expect(entry).toEqual({ opacity: "1", animation: "none" });
    const headingMotion = await hero.locator(".home-hero-title > span").evaluateAll((spans) =>
      spans.map((span) => ({
        animation: getComputedStyle(span).animationName,
        iterations: getComputedStyle(span).animationIterationCount,
      })),
    );
    expect(headingMotion.every(({ iterations }) => iterations === "1")).toBe(true);
    if (reducedMotion === "reduce") {
      expect(headingMotion.every(({ animation }) => animation === "none")).toBe(true);
    }
    await expectNoHorizontalOverflow(page);
  });
}

for (const viewport of [
  { width: 640, height: 960 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
]) {
  test(`the illustrated opening fits a ${viewport.width}x${viewport.height} reading surface`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const svg = page.locator(".home-hero-architecture__svg");
    const reading = page.getByRole("navigation", { name: "Begin exploring DOT" })
      .getByRole("link", { name: "Read Book One", exact: true });
    await expect(reading).toBeInViewport({ ratio: 1 });
    await expect(reading).toHaveAccessibleDescription("");

    await expectCenteredHeroLayout(page);

    const labels = await svg.evaluate((node) => {
      if (!(node instanceof SVGSVGElement)) throw new Error("Expected an SVG diagram");
      const matrix = node.getScreenCTM();
      if (!matrix) throw new Error("Diagram has no screen transform");
      return [...node.querySelectorAll(".home-architecture-ring-label text")].map((label) => ({
        layer: label.closest("[data-layer]")?.getAttribute("data-layer"),
        pixels: parseFloat(getComputedStyle(label).fontSize) * Math.hypot(matrix.a, matrix.b),
      }));
    });
    for (const label of labels) {
      expect(label.pixels, `${label.layer} intermediate-width label size`)
        .toBeGreaterThanOrEqual(label.layer === "awareness-radius" ? 14 : 16);
    }
    await expectNoHorizontalOverflow(page);
  });
}

test("the reading invitation opens the lived-experience path from the keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const reading = page.getByRole("navigation", { name: "Begin exploring DOT" })
    .getByRole("link", { name: "Read Book One", exact: true });
  await reading.focus();
  await expect(reading).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/book\/digital-organism-theory\/preface\?path=start-where-you-live$/);
  await expect(page.locator("main")).toBeVisible();
  const next = page.getByRole("navigation", { name: "Chapter navigation" })
    .getByRole("link", { name: "Begin with lived experience The Canvas" });
  await expect(next).toHaveAttribute(
    "href",
    "/book/digital-organism-theory/the-canvas?path=start-where-you-live",
  );
  await next.click();
  await expect(page).toHaveURL(/\/book\/digital-organism-theory\/the-canvas\?path=start-where-you-live$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Canvas" })).toBeVisible();
});

test("diagram layers remain keyboard-accessible reading paths", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const figure = page.locator(".home-hero-architecture");

  for (const layer of ["possibility-field", "big-c", "reality-frame", "little-c"]) {
    const link = figure.locator(`a[href="#${layer}"]`);
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`#${layer}$`));
    await expect(page.locator(`#${layer}`)).toBeVisible();
  }
});
