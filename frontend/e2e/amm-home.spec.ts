import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalOverflow, openAppearancePanel } from './helpers';
import AMM from '../src/content/amm.json' with { type: 'json' };
import MODEL from '../src/content/amm-model.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.route('**/v1/academy/delivery/catalog*', route => route.fulfill({ json: [] }));
  await page.route('**/v1/site-content', route => route.fulfill({ json: { blocks: {} } }));
});

test('the open flame kindles, settles, and responds to keyboard focus without looping', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/amm');
  const brand = page.locator('.amm-brand');
  const mark = brand.locator('.amm-mark');
  await expect(mark).toBeVisible();
  await expect(mark).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(mark.locator('rect')).toHaveCount(0);
  const animations = () => mark.evaluate(node => node.getAnimations({ subtree: true }).map(animation => ({ state: animation.playState, iterations: animation.effect?.getTiming().iterations })));
  expect((await animations()).length).toBeGreaterThan(0);
  await expect.poll(async () => (await animations()).every(animation => animation.state === 'finished' && animation.iterations === 1)).toBe(true);
  await brand.focus();
  await expect(brand).toBeFocused();
  await expect(brand).toHaveCSS('outline-style', 'solid');
  await expect.poll(async () => (await animations()).some(animation => animation.state === 'running')).toBe(true);
  await expect.poll(async () => (await animations()).every(animation => animation.state === 'finished' && animation.iterations === 1)).toBe(true);
  await expectNoHorizontalOverflow(page);
  await page.goto('/amm/editions');
  await expect(page.locator('.amm-footer .amm-mark')).toBeVisible();
  // Multiple marks must resolve their own gradients, including the still footer.
  const gradients = await page.locator('.amm-mark linearGradient').evaluateAll(nodes => nodes.map(node => node.id));
  expect(gradients.length).toBeGreaterThanOrEqual(4);
  expect(new Set(gradients).size).toBe(gradients.length);
  expect(await page.locator('.amm-footer .amm-mark').evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
});

for (const mode of ['system reduced motion', 'saved stillness', 'field switched off before'] as const) {
  test(`${mode} keeps the AMM flame still on entry and focus`, async ({ page }) => {
    if (mode === 'field switched off before') await page.addInitScript(() => localStorage.setItem('dot_organism', JSON.stringify({ enabled: false })));
    await page.emulateMedia({ reducedMotion: mode === 'system reduced motion' ? 'reduce' : 'no-preference' });
    await page.goto('/amm');
    await expect(page.locator('.amm-brand .amm-mark')).toBeVisible();
    if (mode === 'saved stillness') {
      const panel = await openAppearancePanel(page);
      await panel.getByRole('switch', { name: 'Hold the page still' }).click();
      await page.reload();
    }
    const brand = page.locator('.amm-brand');
    const mark = brand.locator('.amm-mark');
    await expect(mark).toBeVisible();
    await brand.focus();
    expect(await mark.evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
    await expect(mark.locator('.amm-mark-core')).toHaveCSS('opacity', '1');
    await expect(page.locator('.amm-feature video')).toHaveCount(0);
  });
}

test('the Inversion burns once as the reader arrives, goes down to embers, and never covers the words', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/amm');
  const screen = page.locator('#amm-inversion');
  const hearth = screen.locator('.hearth');
  await expect(hearth).toHaveAttribute('data-state', 'unlit');
  await expect(hearth).toHaveAttribute('aria-hidden', 'true');
  await expect(hearth).toHaveCSS('pointer-events', 'none');
  await screen.locator('.amm-term').scrollIntoViewIfNeeded();
  // The words stand in ink, catch from the baseline, and settle in the flame.
  const burn = () => screen.locator('.amm-term .amm-lit').first().evaluate(node => parseFloat(getComputedStyle(node).getPropertyValue('--amm-burn')));
  await expect.poll(burn).toBe(135);
  await hearth.evaluate(node => node.scrollIntoView({ block: 'end', behavior: 'instant' }));
  // Reached (a browser without a graphics chip, like the one CI runs, goes straight to the embers), then over, for good.
  await expect(hearth).not.toHaveAttribute('data-state', 'unlit');
  await expect(hearth).toHaveAttribute('data-state', 'embers', { timeout: 25_000 });
  await expect(hearth.locator('canvas')).toHaveCount(0);
  // The bed keeps to the foot of the screen, below the last line of the words.
  const bed = await hearth.boundingBox();
  const words = await screen.locator('.amm-screen-foot').boundingBox();
  if (page.viewportSize()!.width > 960) expect(bed!.y + bed!.height / 2).toBeGreaterThan(words!.y + words!.height);
  await expectNoHorizontalOverflow(page);
});

test('every screen arrives alike: display lines wait in ink, and the Inversion turns only after it burns', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/amm');
  const lines = page.locator('.amm-home-screens .amm-lit');
  await expect(page.locator('.amm-home-screens .inq-scene-body[data-reveal-pending]').first()).toBeAttached();
  // Not one of them is lit before the reader comes, wherever it sits in its screen.
  expect(await lines.evaluateAll(all => all.filter(node => node.closest('[data-reveal-pending]') && getComputedStyle(node).getPropertyValue('--amm-burn') !== '0%').map(node => node.textContent))).toEqual([]);
  // The paint holds every letter whole: the tails of g, p and y reach below a tight line.
  expect(await page.locator('.amm-lit').evaluateAll(all => all.filter(node => {
    const letters = document.createRange();
    letters.selectNodeContents(node);
    return [...letters.getClientRects()].at(-1)!.bottom > node.getBoundingClientRect().bottom + 1;
  }).map(node => node.textContent))).toEqual([]);
  // A word turned inside text that is itself filled with a gradient is painted twice, once out of place.
  const nested = await page.locator('.amm-invert').evaluateAll(all => all.filter(node => {
    for (let up = node.parentElement; up; up = up.parentElement) if (getComputedStyle(up).backgroundClip.includes('text')) return true;
    return false;
  }).length);
  expect(nested).toBe(0);
  const seen = await page.locator('#amm-inversion .amm-term .amm-invert').evaluate(async word => {
    word.scrollIntoView({ block: 'center', behavior: 'instant' });
    const samples: { burn: number; up: number }[] = [];
    const end = performance.now() + 4500;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      const style = getComputedStyle(word);
      samples.push({ burn: parseFloat(style.getPropertyValue('--amm-burn')), up: new DOMMatrix(style.transform).m22 });
    }
    return samples;
  });
  expect(seen[0].up).toBeCloseTo(1);
  expect(seen.filter(({ burn, up }) => burn < 100 && up < .95)).toEqual([]);
  expect(seen.at(-1)!.up).toBeCloseTo(-1);
});

const CHAPTERS = ['Chapter One: The Leech — The Attitude of Dominance', 'Chapter Two: The Anatomy of Dominance', 'Chapter Three: The Host and the Infection', 'Chapter Four: Authorship Without Dominance'];
const DIAGNOSIS = '/essays/amm-book-chapter-three-the-host-and-the-infection#3-the-inversion-in-practice';

test('the opening leads straight to the declaration and keeps a timed link to Chapter One', async ({ page }) => {
  await page.goto('/amm');
  const hero = page.locator('.amm-hero');
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText(AMM.model.heroTitle);
  await expect(hero.locator('.amm-home-premise')).toHaveText(AMM.model.heroLine);
  await expect(hero.locator('.amm-hero-context')).toHaveText(AMM.model.heroContext);
  await expect(hero.getByText('The system is dying')).toHaveCount(0);
  await expect(hero.getByRole('button', { name: 'Explore the AMM model', exact: true })).toBeVisible();
  await expect(hero.locator('.amm-feature picture img')).toHaveAttribute('alt', /cow/i);
  // One primary action, with the longer chapter available separately.
  const action = hero.locator('.amm-hero-actions .amm-button');
  await expect(action).toHaveCount(1);
  await expect(action).toHaveAccessibleName(AMM.model.thesisAction);
  await expect(action).toHaveAttribute('href', '#amm-thesis');
  const chapter = hero.getByRole('link', { name: AMM.heroAction, exact: true });
  await expect(chapter).toHaveAccessibleDescription(/^\d+ min$/);
  await expect(chapter).toHaveAttribute('href', AMM.introduction.route);
  await expect(hero.locator('a[href="#amm-model"]')).toHaveCount(0);
  const picture = await hero.locator('.amm-feature').boundingBox();
  const copy = await hero.locator('.amm-hero-copy').boundingBox();
  const button = await action.boundingBox();
  if (page.viewportSize()!.width > 900) {
    expect(picture!.x).toBeGreaterThanOrEqual(copy!.x + copy!.width + 32);
    expect(button!.height).toBeGreaterThanOrEqual(44);
    expect(button!.width).toBeLessThan(copy!.width);
  } else {
    expect(button!.y).toBeGreaterThanOrEqual(picture!.y + picture!.height);
  }
  await expect(hero.locator('.amm-eyebrow, .amm-hero-guide, .amm-screen-foot')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await action.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#amm-thesis-title')).toBeInViewport();
  await chapter.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: CHAPTERS[0] })).toBeVisible();
});

const SCREENS = ['amm-thesis', 'amm-myth', 'amm-inversion', 'amm-erosion', 'amm-host', 'amm-leech', 'amm-anatomy', 'amm-feeding', 'amm-way-out', 'amm-book'];
const marks = (lines: ReadonlyArray<{ mark?: string }>) => lines.filter(line => line.mark).length;

async function openHero(page: Page) {
  await page.goto('/amm');
  return page.locator('.amm-hero');
}

async function openInquiryExample(page: Page) {
  await page.goto(`${AMM.inquiry.route}#inquiry-method`);
  const example = page.locator('#inquiry-method details#inquiry-example');
  const summary = example.locator(':scope > summary');
  await expect(summary).toContainText(AMM.model.studyTitle);
  await expect(example).toHaveJSProperty('open', false);
  await expect(example.locator('.amm-study-premise')).toBeHidden();
  await summary.click();
  await expect(example).toHaveJSProperty('open', true);
  await expect(example.locator('.amm-study-premise')).toBeVisible();
  return example;
}

for (const painting of [
  { location: 'the opening', open: openHero, action: AMM.artwork.guideAction, title: AMM.artwork.guideTitle, caption: AMM.model.mirrorKey, points: AMM.artwork.guide },
  { location: 'the inquiry example', open: openInquiryExample, action: AMM.model.loadAction, title: AMM.model.loadTitle, caption: AMM.model.loadCaption, points: AMM.model.loadGuide },
]) {
  test(`the numbered painting and its key agree in ${painting.location}`, async ({ page }) => {
    const section = await painting.open(page);
    await section.getByRole('button', { name: painting.action, exact: true }).click();
    const guide = page.getByRole('dialog', { name: painting.title, exact: true });
    await expect(guide.getByText(painting.caption, { exact: true })).toBeVisible();
    await expect(guide.getByText(painting.points[0].meaning, { exact: true })).toBeVisible();
    for (const [index, point] of painting.points.entries()) {
      const pin = guide.getByRole('button', { name: `${index + 1}. ${point.label}`, exact: true });
      const key = guide.getByRole('button', { name: point.label, exact: true });
      await (index % 2 ? pin : key).click();
      await expect(pin).toHaveAttribute('aria-pressed', 'true');
      await expect(key).toHaveAttribute('aria-pressed', 'true');
      await expect(guide.getByText(point.meaning, { exact: true })).toBeVisible();
    }
    await expectNoHorizontalOverflow(page);
  });
}

test('the Host and Leech examples connect the manager’s choices to the pressure on the driver', async ({ page }) => {
  await page.goto('/amm');
  const host = page.locator('#amm-host');
  await expect(host).toContainText(AMM.model.hostErosion);
  const example = host.locator('details');
  await expect(example.locator('summary')).toHaveText(AMM.model.hostExample);
  await expect(example.getByText(AMM.model.hostConflict, { exact: true })).toBeHidden();
  await example.locator('summary').click();
  await expect(example.locator('p')).toHaveText([AMM.model.hostConflict, AMM.model.hostChurch, AMM.model.hostJudgment, AMM.model.hostQuestion]);
  await expect(example.getByText(AMM.model.hostChurch, { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  const leech = page.locator('#amm-leech');
  await expect(leech).toContainText(AMM.model.leechPressure);
  const trace = leech.locator('details');
  await expect(trace.locator('summary')).toHaveText(AMM.model.leechExample);
  await expect(trace.getByText(AMM.model.leechCheck, { exact: true })).toBeHidden();
  await trace.locator('summary').click();
  await expect(trace.locator('li')).toHaveText(AMM.model.leechChain);
  await expect(trace.getByText(AMM.model.leechCheck, { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the optional inquiry example compares driver protections and links a prediction and a challenge to the records', async ({ page }) => {
  const model = await openInquiryExample(page);
  await expect(model.locator('.amm-study-premise')).toHaveText(AMM.model.studyPremise);
  const cycle = model.locator('.amm-study-cycle a');
  await expect(cycle.locator('abbr')).toHaveText(['DOT', 'AMM']);
  await expect(model.locator('.amm-study-cycle a > span:last-child')).toHaveText([AMM.model.dotExperience, AMM.model.ammExperience]);
  await expect(cycle.first()).toHaveAttribute('href', AMM.analysis.lineageRoute);
  await expect(cycle.last()).toHaveAttribute('href', `${AMM.introduction.route}#from-an-individual-loop-to-a-shared-world`);
  await expect(model.locator('picture img')).toHaveAttribute('src', '/amm/media/reflect/host-and-winch-1024.webp');
  await expect(model.locator('.editorial-caption__meta')).toHaveText(AMM.reflect.disclosure);
  const protection = model.getByRole('switch', { name: AMM.model.protectAction, exact: true });
  const lines = model.locator('ol li span');
  await expect(protection).not.toBeChecked();
  await expect(model.locator('ol li strong')).toHaveText(AMM.model.studySteps.map(step => step.term));
  await expect(lines).toHaveText(AMM.model.studySteps.map(step => step.line));
  await protection.click();
  await expect(protection).toBeChecked();
  await expect(lines).toHaveText(AMM.model.studySteps.map(step => step.protectedLine));
  await expectNoHorizontalOverflow(page);
  await protection.click();
  await expect(protection).not.toBeChecked();
  await expect(lines).toHaveText(AMM.model.studySteps.map(step => step.line));
  await expect(model.locator('dt')).toHaveText([AMM.model.predictionLabel, AMM.model.challengeLabel]);
  await expect(model.locator('dd')).toHaveText([AMM.model.prediction, AMM.model.challenge]);
  await expect(model.getByRole('link', { name: AMM.model.testAction })).toHaveAttribute('href', '#inquiry-records');
});

test('the declaration and the two fathers frame the five-part model before the reading path', async ({ page }) => {
  await page.goto('/amm');
  await expect(page.locator('#amm-way-out')).toBeAttached();
  const narrative = page.locator('.amm-home-screens');
  const ids = await narrative.locator('section[id]').evaluateAll(nodes => nodes.map(node => node.id));
  expect(ids).toEqual(SCREENS);
  await expect(page.locator('#amm-model, #inquiry-example, img[src*="host-and-winch"]')).toHaveCount(0);

  await expect(page.locator('.amm-hero .amm-hero-key')).toHaveText(AMM.model.mirrorKey);
  const myth = page.locator('#amm-myth');
  await expect(myth.getByRole('heading', { level: 2 })).toHaveText(AMM.model.mythTitle);
  await expect(myth.locator('p')).toHaveText([AMM.model.mythPromise, AMM.model.mythReality, AMM.model.mythQuestion]);
  const erosion = page.locator('#amm-erosion');
  await expect(erosion.getByRole('heading', { level: 2 })).toHaveText(AMM.model.erosionTitle);
  await expect(erosion.locator('.inq-scene-body p')).toHaveText([AMM.model.erosionHabit, AMM.model.erosionFamily, AMM.model.erosionReply, AMM.model.erosionLesson]);
  await expect(erosion.locator('mark')).toHaveText('Moral erosion');
  await expect(erosion.locator('img:visible')).toHaveAttribute('alt', /cow.*screens/);

  // The reader's question and the driver's experience lead into the passage from Chapter Three.
  const inversion = page.locator('#amm-inversion');
  await expect(inversion.getByRole('heading', { level: 2 })).toHaveText(MODEL.home.inversion.heading.text);
  // The Inversion turns only in the model heading.
  await expect(inversion.locator('h2 .amm-term')).toHaveText('The Inversion');
  // The word turns over once its screen arrives and stays inverted (2026-11-22); it still reads "The Inversion".
  await inversion.locator('h2 .amm-invert').scrollIntoViewIfNeeded();
  await expect.poll(() => inversion.locator('h2 .amm-invert').evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m22)).toBeLessThan(0);
  await expect(page.locator('#amm-thesis .amm-thesis-column-label .amm-invert')).toHaveCount(0);
  await expect(inversion.locator('h2 .amm-term-cue')).toHaveText('professing virtue, and practicing the exact opposite.');
  await expect(inversion.locator('.amm-reader-question, .amm-case-lead, .amm-screen-line')).toHaveText([
    AMM.model.inversionQuestion, AMM.model.inversionExperience, ...MODEL.home.inversion.lines.map(line => line.text),
  ]);
  await expect(inversion.locator('a.amm-button')).toHaveCount(1);
  await expect(inversion.getByRole('link', { name: AMM.model.readDiagnosis })).toHaveAttribute('href', DIAGNOSIS);
  await expect(inversion.locator('.amm-screen-source a')).toHaveText('Chapter Three');
  await expect(inversion.locator('.amm-screen-source a')).toHaveAttribute('href', DIAGNOSIS);

  // Each part of the model: where it sits among the five, its term over what it means (read
  // aloud as one heading), the book's sentences with their key phrases in the flame, its sources, and its painting.
  const PATH = ['Inversion', 'Host', 'Leech', 'Oligarchy', 'Feeding point'];
  await expect(inversion.locator('.amm-model-path li')).toHaveText(PATH);
  await expect(inversion.locator('.amm-model-path [aria-current="step"]')).toHaveText('Inversion');
  for (const [index, [id, title, quotes]] of ([
    ['amm-host', AMM.model.hostTitle, MODEL.home.host],
    ['amm-leech', AMM.model.leechTitle, MODEL.home.leech],
    ['amm-anatomy', AMM.model.anatomyTitle, MODEL.home.anatomy],
    ['amm-feeding', AMM.model.feedingTitle, MODEL.home.feeding],
  ] as const).entries()) {
    const screen = page.locator(`#${id}`);
    await expect(screen.getByRole('heading', { level: 2 })).toHaveText(title);
    await expect(screen.locator('.amm-term')).toHaveText(title.split(': ')[0]);
    await expect(screen.locator('.amm-term-cue')).toHaveText(title.split(': ')[1]);
    await expect(screen.locator('.amm-model-path [aria-current="step"]')).toHaveText(PATH[index + 1]);
    await expect(screen.locator('.amm-screen-line')).toHaveText(quotes.lines.map(line => line.text));
    await expect(screen.locator('.amm-screen-line .inq-mark')).toHaveCount(marks(quotes.lines));
    await expect(screen.locator('.amm-screen-source a').first()).toBeVisible();
    await expect(screen.getByText(AMM.reflect.disclosure, { exact: true })).toHaveCount(1);
  }
  const host = page.locator('#amm-host');
  await expect(host.locator('img[src$="/host-society-1024.webp"]')).toHaveAttribute('alt', /cattle.*two-headed Leech/);
  await expect(host.getByRole('link', { name: 'Chapter Three', exact: true })).toHaveAttribute('href', /#4-the-citizen-enforces$/);
  await expect(host.getByRole('link', { name: 'Chapter Three, earlier edition', exact: true })).toHaveAttribute('href', /#the-anatomy-of-the-host$/);
  await expect(page.locator('#amm-feeding img[src$="/belief-1-host-at-home-1024.webp"]')).toHaveAttribute('alt', /bills/);
  // The oligarchy draws on the earlier Chapter Three and the working book's Chapter Two.
  const anatomy = page.locator('#amm-anatomy');
  await expect(anatomy.locator('.amm-case-lead')).toHaveText(AMM.model.anatomyBridge);
  await expect(page.locator('#amm-feeding .amm-case-lead')).toHaveText(AMM.model.feedingCost);
  await expect(anatomy.locator('.amm-screen-note')).toHaveText(MODEL.home.anatomy.note.text);
  await expect(anatomy.getByRole('link', { name: AMM.model.figuresLink })).toHaveAttribute('href', AMM.power.figuresRoute);
  await expect(anatomy.getByRole('link', { name: 'Chapter Three, earlier edition', exact: true })).toHaveAttribute('href', '/essays/amm-chapter-three-the-host-and-the-infection#the-leech-and-the-logic-it-carries');
  await expect(anatomy.getByRole('link', { name: 'Chapter Two', exact: true })).toHaveAttribute('href', '/essays/amm-book-chapter-two-the-anatomy-of-dominance#2-two-strategic-expressions-of-control');
  // Each painting appears once on the page.
  for (const name of ['born-free', 'inversion-liberty', 'belief-3-screens', 'host-society', 'the-leech-portrait', 'leech-anatomy', 'belief-1-host-at-home', 'free-together']) {
    await expect(narrative.locator(`img[src$="/${name}-1024.webp"]`)).toHaveCount(1);
  }
  await expect(inversion.locator('img[src$="/inversion-liberty-1024.webp"]')).toHaveAttribute('alt', /LIBERTY/);

  // The Chapter Four passage and the young Host introduce the six numbered articles.
  const thesis = page.locator('#amm-thesis');
  const calf = thesis.getByRole('button', { name: 'Inspect Born free' });
  await expect(calf.locator('img')).toHaveAttribute('alt', /calf leaps/);
  await calf.click();
  const viewer = thesis.getByRole('dialog', { name: 'Born free' });
  await expect(viewer.locator('img')).toHaveAttribute('src', /born-free-1536\.webp$/);
  await viewer.locator('img').evaluate(image => (image as HTMLImageElement).decode());
  await page.keyboard.press('Escape');
  await expect(calf).toBeFocused();
  await expect(thesis.getByRole('heading', { level: 2 })).toHaveText(AMM.model.thesisTitle);
  await expect(thesis.locator('.amm-thesis-conviction')).toHaveText(MODEL.home.thesis.worth.text);
  await expect(thesis.getByRole('heading', { level: 3 })).toHaveText([AMM.model.thesisRejectLabel, AMM.model.thesisPurposeLabel]);
  await expect(thesis.locator('.amm-article-number')).toHaveText(['01', '02', '03', '04', '05', '06']);
  await expect(thesis.locator('.amm-article-text')).toHaveText([AMM.model.thesisReject, AMM.model.thesisPower, AMM.model.thesisMeasure, AMM.model.thesisSociety, AMM.model.thesisLove, AMM.model.thesisHonor]);
  await expect(thesis.locator('.amm-article-text mark.inq-mark')).toHaveText(['dominance', 'Love']);
  // Both columns use the same reading surface and ink in either theme.
  await expect(thesis.locator('.amm-article--lead .amm-article-text')).toHaveText([AMM.model.thesisReject, AMM.model.thesisSociety]);
  const columns = thesis.locator('.amm-thesis-column');
  const ink = await columns.first().locator('.amm-article-text').first().evaluate(el => getComputedStyle(el).color);
  await expect(columns.last().locator('.amm-article-text').first()).toHaveCSS('color', ink);
  await expect(columns.last()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await columns.last().evaluate(el => getComputedStyle(el, '::before').boxShadow)).toBe('none');
  await expect(page.getByText('A society must be judged by whether its institutions')).toHaveCount(0);
  await expect(thesis.getByRole('link', { name: 'Chapter Four', exact: true })).toHaveAttribute('href', '/essays/amm-book-chapter-four-authorship-without-dominance#13-what-we-owe-the-next-life');
  // Set in type, not boxes: no card background or shadow on the articles.
  await expect(thesis.locator('.amm-articles').first()).toHaveCSS('box-shadow', 'none');
  const [reject, purpose] = [await columns.first().boundingBox(), await columns.last().boundingBox()];
  if ((page.viewportSize()?.width ?? 0) >= 900) expect(purpose!.x).toBeGreaterThan(reject!.x + reject!.width / 2);
  else expect(purpose!.y).toBeGreaterThan(reject!.y + reject!.height / 2);
  await expect(page.getByText('worthy of care')).toHaveCount(0);
  await expect(page.getByText('Why stability matters')).toHaveCount(0);
  await expect(page.getByText('Every person needs some degree of safety')).toHaveCount(0);
  await expect(page.getByText('The purpose of life is Love.')).toHaveCount(0);

  // The book: four chapters in order, without paintings (the screens above show them), and one way to every edition.
  const book = page.locator('#amm-book');
  await expect(book.locator('.amm-chapter-title')).toHaveText(CHAPTERS.map(name => name.split(': ')[1]));
  for (const [index, name] of CHAPTERS.entries()) await expect(book.getByRole('link', { name, exact: true })).toHaveAttribute('href', `/essays/${AMM.chapterSection.chapters[index].id}`);
  await expect(book.locator('img')).toHaveCount(0);
  await expect(book.getByRole('link', { name: AMM.model.closingBook })).toHaveAttribute('href', '/amm/editions');
  await expect(book.locator('.amm-chapter-number').first()).toHaveCSS('text-transform', 'uppercase');

  // What AMM proposes, framed as an open proposal rather than dogma (the author, 2026-12-11).
  const wayOut = page.locator('#amm-way-out');
  await expect(wayOut.locator('.amm-way-out-eyebrow')).toHaveText(AMM.model.revolutionEyebrow);
  await expect(wayOut.getByRole('heading', { level: 2 })).toHaveText(AMM.model.revolutionLine);
  await expect(wayOut.locator('img[src$="/free-together-1024.webp"]')).toHaveAttribute('alt', /cow walks free/i);
  await expect(wayOut.locator('.amm-way-out-position')).toHaveText(AMM.model.revolutionPosition);
  await expect(wayOut.locator('.amm-case-lead')).toHaveText([AMM.model.revolutionPractice, AMM.model.revolutionMovement]);
  await expect(page.getByText('The way out')).toHaveCount(0);
  await expect(page.getByText('Only a cultural revolution is our way out.')).toHaveCount(0);
  await expect(wayOut.locator('.amm-way-out-line')).toHaveText(MODEL.home.revolution.lines.map(line => line.text));
  await expect(wayOut.locator('.amm-screen-source a')).toHaveText('Chapter Four');
  await expect(wayOut.getByRole('link', { name: AMM.model.revolutionAction })).toHaveAttribute('href', `/essays/${AMM.chapterSection.chapters[3].id}`);
  if (page.viewportSize()!.width > 960) {
    const tops = await book.locator('.amm-chapter').evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  }

  // The opening, manifesto, erosion, five model sections and free Host each carry a disclosure.
  await expect(page.locator('main .amm-model-step, main .amm-share')).toHaveCount(0);
  const opening = page.locator('.amm-hero');
  await expect(opening.or(narrative).locator('.editorial-caption__meta')).toHaveText(Array(9).fill(AMM.reflect.disclosure));
  const visibleText = [await opening.innerText(), await narrative.innerText()].join(' ');
  expect(visibleText).not.toMatch(/\bwolf\b/i);
  // Bound the reading itself, excluding repeated controls, artwork credits and source links.
  const prose = await opening.or(narrative).locator('h1, h2, h3, p:not(.amm-screen-foot, .amm-book-status)').evaluateAll(nodes =>
    nodes.filter(node => node.checkVisibility() && !node.closest('.editorial-caption')).map(node => node.textContent).join(' '));
  expect(prose.split(/\s+/).filter(Boolean).length).toBeLessThan(700);
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  expect(screens).toBeLessThan(page.viewportSize()!.width > 900 ? 10.5 : 14);
  await expectNoHorizontalOverflow(page);
});

for (const mode of ['system reduced motion', 'saved stillness', 'field switched off before'] as const) {
  test(`${mode} keeps the home and its paintings still`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: mode === 'system reduced motion' ? 'reduce' : 'no-preference' });
    if (mode === 'field switched off before') await page.addInitScript(() => localStorage.setItem('dot_organism', JSON.stringify({ enabled: false })));
    await page.goto('/amm');
    await expect(page.locator('.amm-brand .amm-mark')).toBeVisible();
    if (mode === 'saved stillness') {
      const panel = await openAppearancePanel(page);
      await panel.getByRole('switch', { name: 'Hold the page still' }).click();
      await page.reload();
    }
    await page.locator('#amm-book').scrollIntoViewIfNeeded();
    expect(await page.locator('.amm-home-screens').evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
    // No fire either: only the embers it leaves, and words already in the flame.
    await expect(page.locator('.hearth canvas')).toHaveCount(0);
    for (const hearth of await page.locator('.hearth').all()) await expect(hearth).toHaveAttribute('data-state', 'embers');
    await expect(page.locator('.amm-feature video')).toHaveCount(0);
  });
}

test('published copy reaches the public page, including the opening; retired headline overrides do not', async ({ page }) => {
  await page.route('**/v1/site-content', route => route.fulfill({ json: { blocks: {
    'amm.opening.chapteroneaction': 'Published reading invitation',
    'amm.heroaction': 'Retired reading link',
    'amm.model.readdiagnosis': 'Published way into the diagnosis',
    'amm.headline.0': 'Retired headline override',
    'amm.model.herotitle': 'A published opening',
    'amm.model.heroline': 'Retired warning',
    'amm.opening.warning': 'A published introduction',
    'amm.declaration.love': 'A published definition of love.',
    'amm.model.erosionreply': 'A published reply.',
    'amm.model.thesisinverts': 'Retired inversion line',
    'amm.model.thesismyth': 'Retired myth line',
    'amm.model.heromessage': 'Retired message to the citizen.',
    'amm.model.revolutioneyebrow': 'The way out',
    'amm.model.proposaleyebrow': 'Published AMM proposal label',
    'amm.home.thesis.worth': 'Human-edited thesis conviction on the home page.',
    'amm.model.inversionquestion': 'Published question for the reader?',
    'amm.home.inversion.line1': 'Human-edited Inversion line from Studio.',
    'amm.home.inversion.line2': 'Published second Inversion line.',
  } } }));
  await page.goto('/amm');
  await expect(page.locator('.amm-hero-threshold .amm-button')).toContainText('Published reading invitation');
  await expect(page.getByText('Retired reading link')).toHaveCount(0);
  await expect(page.locator('#amm-inversion').getByRole('link', { name: 'Published way into the diagnosis' })).toHaveAttribute('href', DIAGNOSIS);
  await expect(page.locator('.amm-hero h1')).toHaveText('A published opening');
  await expect(page.locator('.amm-home-premise')).toHaveText('A published introduction');
  await expect(page.getByText('Retired warning')).toHaveCount(0);
  await expect(page.locator('#amm-thesis')).toContainText('A published definition of love.');
  await expect(page.locator('#amm-erosion')).toContainText('A published reply.');
  await expect(page.getByText('Retired message to the citizen.')).toHaveCount(0);
  await expect(page.getByText('Retired headline override')).toHaveCount(0);
  // Earlier thesis lines stay in Studio, off the page.
  await expect(page.getByText(/^Retired (inversion|myth) line$/)).toHaveCount(0);
  await expect(page.locator('#amm-way-out .amm-way-out-eyebrow')).toHaveText('Published AMM proposal label');
  await expect(page.locator('#amm-thesis .amm-thesis-conviction')).toHaveText('Human-edited thesis conviction on the home page.');
  await expect(page.locator('#amm-inversion .amm-reader-question')).toHaveText('Published question for the reader?');
  await expect(page.locator('#amm-inversion .amm-case-lead')).toHaveText('Human-edited Inversion line from Studio.');
  await expect(page.locator('#amm-inversion .amm-screen-line')).toHaveText('Published second Inversion line.');
  await expect(page.getByText('The way out')).toHaveCount(0);
  // First-time visitor construction popup dismisses once and stays hidden on reload.
  const notice = page.getByRole('complementary', { name: 'Site construction and AI disclosure' });
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'Dismiss construction notice' }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('complementary', { name: 'Site construction and AI disclosure' })).toHaveCount(0);
});

test('the inquiry example uses the published driver expectation and counterexample', async ({ page }) => {
  await page.route('**/v1/site-content', route => route.fulfill({ json: { blocks: {
    'amm.model.studysteps.1.line': 'Published expectation',
    'amm.model.challenge': 'Published counterexample',
  } } }));
  const example = await openInquiryExample(page);
  await expect(example.locator('ol li').nth(1)).toContainText('Published expectation');
  await expect(example.locator('dd').last()).toHaveText('Published counterexample');
});

test('a narrow phone keeps every screen readable, including at double text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/amm');
  await expect(page.locator('#amm-title')).toBeVisible();
  for (const selector of ['#amm-title', '.amm-article-text', '.amm-reader-question', '.amm-term-cue', '.amm-case-lead', '.amm-screen-line', '.amm-chapter-title', '.amm-footer-signature']) {
    const rows = page.locator(selector);
    await expect(rows.first()).toBeAttached();
    expect(await rows.evaluateAll(nodes => nodes.every(node => getComputedStyle(node).textAlign === 'center')), selector).toBe(true);
  }
  for (const selector of ['.amm-hero-thesis-link', '#amm-host .amm-model-path', '#amm-host .amm-screen-source', '#amm-book .amm-chapter-arrow']) {
    const x = await page.locator(selector).first().evaluate(node => {
      const rect = node.getBoundingClientRect();
      return Math.abs(rect.left + rect.width / 2 - document.documentElement.clientWidth / 2);
    });
    expect(x, selector).toBeLessThan(1);
  }
  for (const id of SCREENS) {
    const heading = page.locator(`#${id} h2`).first();
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeInViewport();
    await expectNoHorizontalOverflow(page);
  }
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  for (const id of SCREENS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
  }
});
