export type CinemaSurface = "dot" | "amm" | "both";

export type CinemaPlacementSlot =
  | "dot_home"
  | "amm_home"
  | "book_one"
  | "academy_lead";

export interface CinemaChapter {
  id: string;
  number: string;
  title: string;
  subtitle?: string;
  start: number;
  end: number;
}

export interface CinemaSourceLink {
  label: string;
  detail: string;
  href: string;
  external?: boolean;
}

export interface CinemaNextAction {
  label: string;
  to: string;
  primary?: boolean;
}

export interface CinemaFilm {
  id?: string;
  slug: string;
  version: number;
  surface: CinemaSurface;
  kind: "Trailer" | "Visual essay" | "Short story";
  eyebrow: string;
  title: string;
  shortTitle: string;
  lead: string;
  description: string;
  durationSeconds: number;
  width: number;
  height: number;
  posterUrl: string;
  posterAlt: string;
  captionsUrl: string | null;
  chaptersVttUrl: string | null;
  /** Optional per-release streaming prefix returned by Orchestrator/CDN. */
  streamBaseUrl?: string | null;
  hasHls?: boolean;
  contentNote?: string;
  companionLink?: {
    label: string;
    to: string;
  };
  aiDisclosure: string;
  youtubeUrl?: string;
  chapters: CinemaChapter[];
  sources: CinemaSourceLink[];
  nextActions: CinemaNextAction[];
}

export type CinemaPlacements = Record<CinemaPlacementSlot, string | null>;

export const DEFAULT_MEDIA_CDN_URL = "https://media.dotheory.org";

export const RELEASED_CINEMA_PLACEMENTS: CinemaPlacements = {
  dot_home: "digital-organism-theory",
  amm_home: "the-american-millennial-manifesto",
  book_one: "digital-organism-theory",
  academy_lead: "the-missing-witness",
};

export const CINEMA_PLACEMENT_LABELS: Record<
  CinemaPlacementSlot,
  { label: string; route: string; note: string }
> = {
  dot_home: {
    label: "DOT Home Hero",
    route: "/",
    note: "Trailer button in the main Digital Organism Theory hero",
  },
  amm_home: {
    label: "AMM Home Hero",
    route: "/amm",
    note: "Trailer button beside Read Chapter One on The American Millennial Manifesto",
  },
  book_one: {
    label: "Book One Frontispiece",
    route: "/book/digital-organism-theory",
    note: "Trailer button on the Book One landing page",
  },
  academy_lead: {
    label: "Academy Films Lead",
    route: "/academy/films",
    note: "Lead featured film at the top of the Academy screening catalogue",
  },
};

export function cinemaRoute(slug: string): string {
  return `/films/${slug}`;
}

export function resolveCinemaStreamBase(options?: {
  cdnUrl?: string;
  isDev?: boolean;
  hostname?: string;
}): string {
  const configured = options?.cdnUrl?.trim();
  if (configured) {
    return `${configured.replace(/\/+$/, "")}/films`;
  }
  const host = options?.hostname ?? "";
  if (options?.isDev || host === "localhost" || host === "127.0.0.1") {
    return "/__cinema/films";
  }
  return `${DEFAULT_MEDIA_CDN_URL}/films`;
}

export function resolveCinemaAssetUrl(
  film: Pick<CinemaFilm, "slug" | "version" | "streamBaseUrl">,
  filename: string,
  options?: {
    cdnUrl?: string;
    isDev?: boolean;
    hostname?: string;
    streamBaseUrl?: string | null;
  },
): string {
  const explicitBase = (options?.streamBaseUrl ?? film.streamBaseUrl)?.trim();
  if (explicitBase) {
    return `${explicitBase.replace(/\/+$/, "")}/${filename}`;
  }
  const base = resolveCinemaStreamBase(options);
  return `${base}/${film.slug}/v${film.version}/${filename}`;
}

/**
 * Baseline release switch for bundled static films (ADR-0070). While false,
 * only films explicitly uploaded and published via `/v1/cinema` appear on public
 * pages, placement slots, and static route materialization.
 */
export const CINEMA_RELEASED: boolean = false;

export const CINEMA_FILMS: readonly CinemaFilm[] = [
  {
    slug: "the-missing-witness",
    version: 18,
    surface: "both",
    kind: "Visual essay",
    eyebrow: "Digital Organism Theory · The American Millennial Manifesto",
    title: "The Missing Witness",
    shortTitle: "The Missing Witness",
    lead: "How often have you said “Fine” because the real answer would take all evening?",
    description:
      "At 11:58 p.m., a question about your day opens a much larger one. How does a culture get inside us so deeply that we begin to doubt our own experience? A visual essay about faith, power, and the quiet erosion of our capacity to care.",
    durationSeconds: 1190.5,
    width: 1920,
    height: 1080,
    posterUrl: "/cinema/the-missing-witness/poster.webp",
    posterAlt:
      "A close view of the Host’s eye, with an empty yellow chair under a light reflected in it. Title: The Missing Witness.",
    captionsUrl: "/cinema/the-missing-witness/captions.en.vtt",
    chaptersVttUrl: "/cinema/the-missing-witness/chapters.vtt",
    hasHls: true,
    contentNote:
      "Chapter 4 includes written testimony about child sexual abuse. No abuse is shown.",
    companionLink: {
      label: "Read the companion letter: My Silence, and Yours",
      to: "/writing/my-silence-and-yours",
    },
    aiDisclosure:
      "Written and directed by Henok Ghebrechristos · Visuals and sound built with AI generation and procedural tools under the author’s frame-by-frame direction.",
    youtubeUrl: "https://www.youtube.com/@dotheory",
    chapters: [
      { id: "prologue", number: "00", title: "Prologue", subtitle: "11:58 p.m.", start: 0, end: 73.33 },
      {
        id: "ch-01",
        number: "01",
        title: "The Apple and the Tree",
        subtitle: "The Faith We Practice",
        start: 73.33,
        end: 236.13,
      },
      {
        id: "ch-02",
        number: "02",
        title: "The Second Bell",
        subtitle: "Epistemology",
        start: 236.13,
        end: 353.04,
      },
      {
        id: "ch-03",
        number: "03",
        title: "The 300,000-Year House",
        subtitle: "Human history",
        start: 353.04,
        end: 499.04,
      },
      {
        id: "ch-04",
        number: "04",
        title: "Whom We Protect",
        subtitle: "Moral inversion",
        start: 499.04,
        end: 652.04,
      },
      {
        id: "ch-05",
        number: "05",
        title: "Halfway Through a Thought",
        subtitle: "Moral erosion",
        start: 652.04,
        end: 815.04,
      },
      {
        id: "ch-06",
        number: "06",
        title: "The Leech",
        subtitle: "Power and isolation",
        start: 815.04,
        end: 1016.54,
      },
      {
        id: "ch-07",
        number: "07",
        title: "Out of the Well",
        subtitle: "Moral injury",
        start: 1016.54,
        end: 1190.5,
      },
    ],
    sources: [
      {
        label: "Book One · Consciousness: A Digital Organism",
        detail: "The Observer Belongs in the Inquiry & Love as epistemic clarity",
        href: "/book/digital-organism-theory/preface",
      },
      {
        label: "The American Millennial Manifesto · Chapter One",
        detail: "The Leech — The Attitude of Dominance",
        href: "/essays/amm-book-chapter-one-the-leech",
      },
      {
        label: "Inaugural address (January 20, 2025)",
        detail: "Donald Trump · The White House",
        href: "https://www.whitehouse.gov/remarks/2025/01/the-inaugural-address/",
        external: true,
      },
      {
        label: "Johnson v. M’Intosh (1823)",
        detail: "U.S. Supreme Court, 21 U.S. 543, p. 573",
        href: "https://supreme.justia.com/cases/federal/us/21/543/",
        external: true,
      },
      {
        label: "McKayla Maroney & Simone Biles (2021)",
        detail: "U.S. Senate Judiciary Committee testimony, September 15, 2021",
        href: "https://www.judiciary.senate.gov/committee-activity/hearings/dereliction-of-duty-examining-the-inspector-generals-report-on-the-fbis-handling-of-the-larry-nassar-investigation",
        external: true,
      },
      {
        label: "Kalla & Broockman (2016)",
        detail: "Campaign Contributions Facilitate Access to Congressional Officials · AJPS",
        href: "https://doi.org/10.1111/ajps.12180",
        external: true,
      },
    ],
    nextActions: [
      {
        label: "Read Chapter One of the Manifesto",
        to: "/essays/amm-book-chapter-one-the-leech",
        primary: true,
      },
      {
        label: "Read Book One",
        to: "/book/digital-organism-theory/preface?path=start-where-you-live",
      },
      {
        label: "Explore the Manifesto",
        to: "/amm",
      },
      {
        label: "All films in the Academy",
        to: "/academy/films",
      },
    ],
  },
  {
    slug: "digital-organism-theory",
    version: 1,
    surface: "dot",
    kind: "Trailer",
    eyebrow: "Digital Organism Theory · Channel Trailer",
    title: "Digital Organism Theory — The Observer Belongs in the Inquiry",
    shortTitle: "DOT Trailer",
    lead: "What if Consciousness comes first?",
    description:
      "In Digital Organism Theory, Henok Ghebrechristos proposes that Consciousness emerged as a living process. What it learns changes what it can do next. The trailer follows that idea from a single point of light to a question about you.",
    durationSeconds: 74,
    width: 1920,
    height: 960,
    posterUrl: "/cinema/digital-organism-theory/poster.webp",
    posterAlt:
      "A close view of an eye with a spiral galaxy in its iris and green threads of light growing from it. Title: The Observer Belongs in the Inquiry.",
    captionsUrl: "/cinema/digital-organism-theory/captions.en.vtt",
    chaptersVttUrl: null,
    hasHls: true,
    aiDisclosure:
      "Written and directed by Henok Ghebrechristos · Visuals and sound built with AI generation and procedural tools under the author’s direction.",
    youtubeUrl: "https://www.youtube.com/@dotheory",
    chapters: [],
    sources: [
      {
        label: "Book One · Preface",
        detail: "The Observer Belongs in the Inquiry",
        href: "/book/digital-organism-theory/preface",
      },
      {
        label: "Academy · 17 Concept Films",
        detail: "Each concept in Book One with its own sixteen-second silent film",
        href: "/academy#academy-concepts",
      },
    ],
    nextActions: [
      {
        label: "Read Book One",
        to: "/book/digital-organism-theory/preface?path=start-where-you-live",
        primary: true,
      },
      {
        label: "Watch The Missing Witness",
        to: "/films/the-missing-witness",
      },
      {
        label: "Explore the 17 concepts",
        to: "/academy#academy-concepts",
      },
    ],
  },
  {
    slug: "the-american-millennial-manifesto",
    version: 1,
    surface: "amm",
    kind: "Trailer",
    eyebrow: "The American Millennial Manifesto · Channel Trailer",
    title: "The American Millennial Manifesto — When Did You Learn to Silence Yourself?",
    shortTitle: "AMM Trailer",
    lead: "“I said I’m fine.” “You scared me.”",
    description:
      "The American Millennial Manifesto asks how we learn to silence ourselves, how someone else pays for that silence, and who benefits when we’re too afraid to question it.",
    durationSeconds: 80,
    width: 1920,
    height: 960,
    posterUrl: "/cinema/the-american-millennial-manifesto/poster.webp",
    posterAlt:
      "The Host, a cow with stars and stripes in its coat, looks out from between metal bars. Title: Made in America.",
    captionsUrl: "/cinema/the-american-millennial-manifesto/captions.en.vtt",
    chaptersVttUrl: null,
    hasHls: true,
    aiDisclosure:
      "Written and directed by Henok Ghebrechristos · Visual metaphors built with AI generation and editing under the author’s direction.",
    youtubeUrl: "https://www.youtube.com/@dotheory",
    chapters: [],
    sources: [
      {
        label: "Chapter One · The Leech",
        detail: "The Attitude of Dominance",
        href: "/essays/amm-book-chapter-one-the-leech",
      },
      {
        label: "Chapter Three · The Host and the Infection",
        detail: "How the Inversion enters daily conduct",
        href: "/essays/amm-book-chapter-three-the-host-and-the-infection",
      },
      {
        label: "Chapter Four · Authorship Without Dominance",
        detail: "Conditions that make another response credible",
        href: "/essays/amm-book-chapter-four-authorship-without-dominance",
      },
    ],
    nextActions: [
      {
        label: "Read Chapter One",
        to: "/essays/amm-book-chapter-one-the-leech",
        primary: true,
      },
      {
        label: "Watch The Missing Witness",
        to: "/films/the-missing-witness",
      },
      {
        label: "Return to the Manifesto",
        to: "/amm",
      },
    ],
  },
  {
    slug: "who-are-you-becoming",
    version: 1,
    surface: "amm",
    kind: "Short story",
    eyebrow: "The American Millennial Manifesto · Short Story",
    title: "Who Are You Becoming? — Thursday",
    shortTitle: "Who Are You Becoming?",
    lead: "They gave me three days to bury my mother. On Thursday, I was back at my desk.",
    description:
      "A four-minute visual story on how institutional extraction trains compliance, rewards self-erasure as reliability, and asks us years later to pass the same injury on—until someone refuses.",
    durationSeconds: 256,
    width: 1920,
    height: 1080,
    posterUrl: "/cinema/who-are-you-becoming/poster.webp",
    posterAlt: "Who Are You Becoming? — Thursday short film frame.",
    captionsUrl: "/cinema/who-are-you-becoming/captions.en.vtt",
    chaptersVttUrl: null,
    hasHls: true,
    aiDisclosure:
      "Written and directed by Henok Ghebrechristos · Visuals and sound built with AI generation and procedural tools under the author’s direction.",
    youtubeUrl: "https://www.youtube.com/@dotheory",
    chapters: [],
    sources: [
      {
        label: "Chapter Three · The Host and the Infection",
        detail: "Moral erosion — when what you endured becomes the standard you impose",
        href: "/essays/amm-book-chapter-three-the-host-and-the-infection",
      },
      {
        label: "Chapter Four · Authorship Without Dominance",
        detail: "Refusing to pass the injury forward",
        href: "/essays/amm-book-chapter-four-authorship-without-dominance",
      },
    ],
    nextActions: [
      {
        label: "Read Chapter Three: The Host and the Infection",
        to: "/essays/amm-book-chapter-three-the-host-and-the-infection",
        primary: true,
      },
      {
        label: "Watch The Missing Witness",
        to: "/films/the-missing-witness",
      },
      {
        label: "Explore the Manifesto",
        to: "/amm",
      },
    ],
  },
];

export const PUBLIC_CINEMA_FILMS: readonly CinemaFilm[] = CINEMA_RELEASED
  ? CINEMA_FILMS
  : [];

export const PUBLIC_CINEMA_PLACEMENTS: CinemaPlacements = CINEMA_RELEASED
  ? RELEASED_CINEMA_PLACEMENTS
  : {
      dot_home: null,
      amm_home: null,
      book_one: null,
      academy_lead: null,
    };

export const SECTION_TRAILER_SLUGS = {
  dotHome: RELEASED_CINEMA_PLACEMENTS.dot_home!,
  bookOne: RELEASED_CINEMA_PLACEMENTS.book_one!,
  ammHome: RELEASED_CINEMA_PLACEMENTS.amm_home!,
} as const;

export function mergeCinemaCatalog(
  liveFilms?: readonly CinemaFilm[] | null,
  livePlacements?: Partial<CinemaPlacements> | null,
): { films: CinemaFilm[]; placements: CinemaPlacements } {
  const bySlug = new Map<string, CinemaFilm>();
  for (const base of PUBLIC_CINEMA_FILMS) {
    bySlug.set(base.slug, base);
  }
  if (liveFilms) {
    for (const item of liveFilms) {
      bySlug.set(item.slug, item);
    }
  }

  const placements: CinemaPlacements = {
    ...PUBLIC_CINEMA_PLACEMENTS,
    ...(livePlacements ?? {}),
  };

  const films = [...bySlug.values()];
  const leadSlug = placements.academy_lead;
  if (leadSlug) {
    films.sort((a, b) =>
      a.slug === leadSlug ? -1 : b.slug === leadSlug ? 1 : 0,
    );
  }

  return { films, placements };
}

export function findCinemaFilm(
  slug: string | null | undefined,
  films: readonly CinemaFilm[] = CINEMA_FILMS,
): CinemaFilm | null {
  if (!slug) return null;
  const clean = slug.trim().toLowerCase();
  return films.find((film) => film.slug === clean) ?? null;
}

export function activeChapterAt(
  chapters: readonly CinemaChapter[],
  seconds: number,
): { chapter: CinemaChapter; index: number } | null {
  if (!chapters.length) return null;
  let idx = 0;
  for (let i = 0; i < chapters.length; i += 1) {
    if (chapters[i].start <= seconds + 0.05) idx = i;
  }
  return { chapter: chapters[idx], index: idx };
}
