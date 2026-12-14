/**
 * Shared by the reader, owner editor, and static build (ADR-0021).
 *
 * Covers both `amm.json` page copy and the 14 passages on `/amm` drawn by
 * default from `amm-model.json`, so a human author can maintain every visible
 * sentence on the AMM home page in Studio while keeping book-verified defaults
 * intact for restoration.
 */

const getAt = (root, path) => path.split('.').reduce((value, part) => value[part], root);

const setAt = (root, path, nextValue) => {
  const parts = path.split('.');
  const last = parts.pop();
  const parent = parts.reduce((value, part) => value[part], root);
  parent[last] = nextValue;
};

/** Every home-screen passage whose default text comes from amm-model.json. */
export const AMM_HOME_MODEL_ENTRIES = [
  { group: 'Home · The thesis', path: 'thesis.worth.text', label: 'Conviction (above the articles)', key: 'amm.home.thesis.worth', after: 'model.thesisTitle', hint: 'Displayed large in the flame above Articles 01–06. Defaults to Chapter Four.' },
  { group: 'Home · The model', path: 'inversion.heading.text', label: 'Inversion heading (term: what it means)', key: 'amm.home.inversion.heading', before: 'model.readDiagnosis', hint: 'Text before the colon is set in the flame; the word "Inversion" turns over.' },
  { group: 'Home · The model', path: 'inversion.lines.0.text', label: 'Inversion · Line 1', key: 'amm.home.inversion.line1', before: 'model.readDiagnosis', hint: 'Lead statement on the Inversion screen. Defaults to Chapter Three.' },
  { group: 'Home · The model', path: 'inversion.lines.1.text', label: 'Inversion · Line 2', key: 'amm.home.inversion.line2', before: 'model.readDiagnosis', hint: 'Follow-up statement on the Inversion screen. Defaults to Chapter Three.' },
  { group: 'Home · The model', path: 'host.lines.0.text', label: 'Host · Line 1', key: 'amm.home.host.line1', after: 'model.hostTitle', hint: 'Lead statement on the Host screen. Defaults to Chapter Three.' },
  { group: 'Home · The model', path: 'host.lines.1.text', label: 'Host · Line 2', key: 'amm.home.host.line2', after: 'model.hostTitle', hint: 'Follow-up statement on the Host screen. Defaults to Chapter Three.' },
  { group: 'Home · The model', path: 'leech.lines.0.text', label: 'Leech · Line 1', key: 'amm.home.leech.line1', after: 'model.leechTitle', hint: 'Lead statement on the Leech screen. Defaults to Chapter One.' },
  { group: 'Home · The model', path: 'leech.lines.1.text', label: 'Leech · Line 2', key: 'amm.home.leech.line2', after: 'model.leechTitle', hint: 'Follow-up statement on the Leech screen. Defaults to Chapter One.' },
  { group: 'Home · The model', path: 'anatomy.lines.0.text', label: 'Oligarchy · Line 1', key: 'amm.home.anatomy.line1', after: 'model.anatomyTitle', hint: 'Lead statement on the Oligarchy screen.' },
  { group: 'Home · The model', path: 'anatomy.lines.1.text', label: 'Oligarchy · Line 2', key: 'amm.home.anatomy.line2', after: 'model.anatomyTitle', hint: 'Follow-up statement on the Oligarchy screen.' },
  { group: 'Home · The model', path: 'anatomy.note.text', label: 'Oligarchy · Caution note', key: 'amm.home.anatomy.note', after: 'model.anatomyTitle', hint: 'Quiet scope note beneath the Oligarchy sentences.' },
  { group: 'Home · The model', path: 'feeding.lines.0.text', label: 'Feeding · Line 1', key: 'amm.home.feeding.line1', after: 'model.feedingTitle', hint: 'Lead statement on the Feeding point screen.' },
  { group: 'Home · The model', path: 'feeding.lines.1.text', label: 'Feeding · Line 2', key: 'amm.home.feeding.line2', after: 'model.feedingTitle', hint: 'Follow-up statement on the Feeding point screen.' },
  { group: 'Home · What AMM proposes', path: 'revolution.lines.0.text', label: 'Closing line (from Chapter Four)', key: 'amm.home.revolution.line1', after: 'model.revolutionPosition', hint: 'Closing sentence above the Chapter Four action.' },
];

/** Page buckets and live anchors so Studio can filter by surface and jump straight to live sections. */
export const AMM_GROUP_META = {
  Opening: { bucket: 'home', href: '/amm', sectionId: 'opening' },
  'Home · The thesis': { bucket: 'home', href: '/amm#amm-thesis', sectionId: 'amm-thesis' },
  'Home · The model': { bucket: 'home', href: '/amm#amm-inversion', sectionId: 'amm-model' },
  'Home · What AMM proposes': { bucket: 'home', href: '/amm#amm-way-out', sectionId: 'amm-way-out' },
  'Home · The book': { bucket: 'home', href: '/amm#amm-book', sectionId: 'amm-book' },
  'Figures page': { bucket: 'figures', href: '/amm/figures', sectionId: 'figures' },
  'Inquiry page': { bucket: 'inquiry', href: '/amm/inquiry', sectionId: 'inquiry' },
  Chapters: { bucket: 'archive', href: '/amm/editions#amm-chapters', sectionId: 'chapters' },
  'Reading order': { bucket: 'archive', href: '/amm/editions', sectionId: 'reading-order' },
  'End of each edition': { bucket: 'archive', href: '/amm/editions', sectionId: 'edition-end' },
  'Readers and membership': { bucket: 'archive', href: '/amm/membership', sectionId: 'membership' },
  Subscription: { bucket: 'archive', href: '/amm/editions#amm-subscribe', sectionId: 'subscription' },
  Archive: { bucket: 'archive', href: '/amm/editions', sectionId: 'archive' },
  'Shared labels': { bucket: 'shared', href: '/amm', sectionId: 'shared' },
  Footer: { bucket: 'shared', href: '/amm', sectionId: 'footer' },
};

export function ammCopyFields(content, homeModel) {
  const fields = [];
  const words = field => field.replace(/([A-Z])/g, ' $1').replace(/^./, letter => letter.toUpperCase());
  const addModelEntries = (entries) => {
    if (!homeModel) return;
    for (const entry of entries) {
      fields.push({
        group: entry.group,
        path: entry.path,
        label: entry.label,
        key: entry.key,
        text: getAt(homeModel, entry.path),
        source: 'model',
        hint: entry.hint,
      });
    }
  };
  const add = (group, path, label, key = path, hint) => {
    if (homeModel) {
      addModelEntries(AMM_HOME_MODEL_ENTRIES.filter(entry => entry.group === group && entry.before === path));
    }
    const text = getAt(content, path);
    fields.push({ group, path, label, key: `amm.${key.toLowerCase()}`, text, source: 'copy', ...(hint ? { hint } : {}) });
    if (homeModel) {
      addModelEntries(AMM_HOME_MODEL_ENTRIES.filter(entry => entry.group === group && entry.after === path));
    }
  };

  // The opening's words: by default the author's title and line as he published them in Studio
  // ("The American Culture", "Profess values we never practice.", 2026-11-22).
  add('Opening', 'model.heroTitle', 'Opening heading', undefined, 'Set large in the flame gradient on the opening screen.');
  add('Opening', 'model.heroLine', 'Opening line', undefined, 'Subtitle directly below the opening heading.');
  // The Chapter One action has its own field so an earlier invitation stays in its original slot.
  add('Opening', 'heroAction', 'Primary reading link', 'opening.chapteroneaction');
  add('Opening', 'description', 'Search description');
  add('Opening', 'artwork.alt', 'Image description');
  add('Opening', 'introduction.label', 'Introduction link label');
  add('Opening', 'model.mirrorKey', 'Painting caption');
  add('Opening', 'disclosure.banner', 'First-visit construction notice');
  add('Footer', 'dot.footer', 'Digital Organism Theory line');
  add('Footer', 'movement.footer', '4Us line');
  add('Footer', 'disclosure.footer', 'Construction and AI disclosure');
  add('Footer', 'disclosure.linkLabel', 'AI disclosure link label');

  const each = (group, entries) => entries.forEach(([path, label, key, hint]) => add(group, path, label, key, hint));

  each('Home · The thesis', [
    ['model.thesisTitle', 'Label above the thesis'],
    ['model.thesisPurposeLabel', 'Left column label'],
    ['model.thesisSociety', 'Article 1: what a society is for'],
    ['model.thesisHonor', 'Article 2: how a society honors your worth'],
    ['model.thesisInversionLabel', 'Right column label'],
    ['model.thesisInverts', 'Article 3: the inversion'],
    ['model.thesisMyth', 'Article 4: the myth'],
    ['model.thesisBelief', 'Article 5: the belief'],
    ['model.thesisCharacter', 'Article 6: the conditioned character'],
  ]);
  each('Home · The model', [
    ['model.readDiagnosis', 'Diagnosis link'],
    // Each part's heading is "Term: what it means"; the term before the colon is set in the flame.
    ['model.hostTitle', 'Host heading (term: what it means)', undefined, 'Text before the colon is set in the flame.'],
    ['model.leechTitle', 'Leech heading (term: what it means)', undefined, 'Text before the colon is set in the flame.'],
    ['model.anatomyTitle', 'Oligarchy heading (term: what it means)', undefined, 'Text before the colon is set in the flame.'],
    ['model.figuresLink', 'Chapter Two figures link'],
    ['model.feedingTitle', 'Feeding heading (term: what it means)', undefined, 'Text before the colon is set in the flame.'],
  ]);
  each('Home · What AMM proposes', [
    // Its own slot so an earlier "The way out" override in site_content never resurfaces.
    ['model.revolutionEyebrow', 'Label', 'model.proposaleyebrow'],
    ['model.revolutionLine', 'Heading: what AMM proposes'],
    ['model.revolutionPosition', 'Your position: what comes first'],
    ['model.revolutionAction', 'Link to Chapter Four'],
  ]);
  each('Home · The book', [
    ['model.bookTitle', 'Book heading'],
    ['model.closingBook', 'All chapters link'],
  ]);
  each('Figures page', [
    ['power.figuresNav', 'Footer link'],
    ['power.figuresTitle', 'Page heading'],
    ['power.figuresIntro', 'Introduction'],
    ['power.figuresBack', 'Link back to Chapter Two'],
    ...['wealth', 'equity', 'savings', 'housing'].map(id => [`power.screens.${id}`, `Heading: ${id}`]),
    ['power.wealthTitle', 'Wealth chart title'],
    ['power.wealthBottom', 'Wealth figure caption'],
    ['power.equityTop', 'Equity: top 1% caption'],
    ['power.equityBottom', 'Equity: bottom half caption'],
    ['power.savingsTitle', 'Savings chart title'],
    ['power.managers', 'Savings figure caption'],
    ['power.homesLabel', 'Housing figure caption'],
    ['power.metrosTitle', 'Housing chart title'],
    ['power.sourcesTitle', 'Sources heading'],
  ]);
  each('Shared labels', [
    ['model.sourceLabel', 'Source line prefix'],
    ['model.shareAction', 'Copy link button'],
    ['model.shareDone', 'Copy link confirmation'],
    ['model.shareUnavailable', 'Copy link fallback'],
    ['reflect.disclosure', 'AI illustration note (under every painting)'],
  ]);
  for (const [field, text] of Object.entries(content.inquiry)) {
    if (typeof text === 'string' && field !== 'route') add('Inquiry page', `inquiry.${field}`, words(field));
  }
  each('Inquiry page', [['model.mapLabel', 'Map label'], ['model.mapCaption', 'Map caption']]);
  add('Chapters', 'chapterSection.title', 'Section heading');
  add('Chapters', 'chapterSection.description', 'Section introduction');
  add('Chapters', 'manuscript.status', 'Working edition status', 'manuscript.constructionstatus');
  for (const field of Object.keys(content.participation)) add('Readers and membership', `participation.${field}`, words(field));
  content.chapterSection.chapters.forEach((chapter, index) => add('Chapters', `chapterSection.chapters.${index}.line`, `Chapter ${index + 1} — one line`, `chapterSection.chapters.${chapter.id}.line`));
  for (const [field, label] of Object.entries({ orderLabel: 'Orientation label', contentsLabel: 'Contents label', letterLabel: 'Letter orientation label', lettersEyebrow: 'Letters label', lettersTitle: 'Letters heading', lettersDescription: 'Letters introduction', nextLabel: 'Next part label', beginLabel: 'Begin label', latestNote: 'Latest part note' })) {
    add('Reading order', `reading.${field}`, label);
  }
  for (const [field, label] of Object.entries({ signupTitle: 'Signup heading', signupDescription: 'Signup description', supportTitle: 'Support heading', supportDescription: 'Support description', supportAction: 'Support link label', supportNote: 'Support note' })) {
    add('End of each edition', `reading.${field}`, label);
  }
  // Archive summaries for the earlier serialized editions (their keys predate the archive).
  content.money.companions.forEach((item, index) => {
    for (const [field, label] of Object.entries({ title: 'Heading', text: 'Explanation', summary: 'Archive summary' })) add(`Archive · ${item.title}`, `money.companions.${index}.${field}`, label, `money.companions.${item.id}.${field}`);
  });
  add('Archive', 'archiveTitle', 'Archive heading');
  add('Archive', 'archiveDescription', 'Archive introduction');
  add('Archive', 'emptyTitle', 'Empty archive heading');
  add('Archive', 'emptyDescription', 'Empty archive description');
  add('Subscription', 'signupTitle', 'Signup heading');
  add('Subscription', 'signupDescription', 'Signup description');
  // Studio lists the groups in the order a reader meets them (2026-11-22): the home from top to
  // bottom, then the other pages, the archive, and what every page shares.
  const order = ['Opening', 'Home · The thesis', 'Home · The model', 'Home · What AMM proposes', 'Home · The book', 'Figures page', 'Inquiry page', 'Chapters', 'Reading order', 'End of each edition', 'Readers and membership', 'Subscription', 'Archive', 'Shared labels', 'Footer'];
  const rank = group => {
    const at = order.indexOf(group.startsWith('Archive · ') ? 'Archive' : group);
    return (at < 0 ? order.length : at) + (group.startsWith('Archive · ') ? 0.5 : 0);
  };
  return fields.map((field, index) => ({ field, index })).sort((a, b) => rank(a.field.group) - rank(b.field.group) || a.index - b.index).map(({ field }) => field);
}

export function resolveAmmCopy(content, resolve) {
  const result = structuredClone(content);
  for (const field of ammCopyFields(content)) {
    setAt(result, field.path, resolve(field.key, field.text));
  }
  return result;
}

/** Resolve AMM home passages from amm-model.json through published Studio overrides. */
export function resolveAmmHomeModel(homeModel, resolve) {
  const result = structuredClone(homeModel);
  for (const entry of AMM_HOME_MODEL_ENTRIES) {
    const released = getAt(result, entry.path);
    const next = resolve(entry.key, released);
    if (typeof next === 'string' && next.trim()) {
      setAt(result, entry.path, next.trim());
    }
  }
  return result;
}
