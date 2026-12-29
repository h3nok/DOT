import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { ArrowRight, Download } from "lucide-react";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { DotButton, type ActionState } from "../../shared/DotButton";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { EditorialDisclosure, EditorialSection, PageIntro, PageSectionNav, TextLink } from "../../shared/design-system/Editorial";
import { AmmButton } from "../amm/AmmControls";
import { FeaturedReading } from "../../attention-os/feature";
import { Hearth } from "../../attention-os/hearth";
import { Piece } from "../../attention-os/piece";
import { ReadingViews } from "../../attention-os/reading";
import { ShareMenu } from "../../attention-os/share";
import { Cited, CiteThis, Eyebrow, LevelKey, LevelMark, Locator, ModelMap, Notebook, Records, Scene, ShareLink, Terms, type ModelPlace } from "../../attention-os/inquiry";
import { AMM_LEVELS, AMM_MODEL, AMM_RECORDS, AMM_TERMS, ammParts, cite } from "../../content/ammModel";
import "../amm/amm-flame.css";
import "./design-system-lab.css";

const SWATCHES = ["--background", "--foreground", "--muted", "--muted-foreground", "--border", "--primary", "--space-accent", "--scene-band"] as const;
/** Space tokens are unset until a space sets them; primitives then use these. */
const FALLBACK: Partial<Record<string, string>> = { "--space-accent": "var(--primary)", "--scene-band": "color-mix(in oklab, var(--foreground) 7%, var(--background))" };
const PLACES: ModelPlace[] = ["above", "line", "on", "below", "outside"];
const TYPE = [
  ["Display", "var(--inq-display)", "var(--font-serif)"],
  ["Statement", "var(--inq-statement)", "var(--font-serif)"],
  ["Lead", "var(--inq-lead)", "var(--font-serif)"],
  ["Body", "var(--inq-body)", "var(--font-sans)"],
  ["Small", "var(--inq-small)", "var(--font-sans)"],
] as const;

const READING_SAMPLE = [
  "Sample text for the Reader. ==A key line is the words themselves==, in the space's own colour, with nothing around them.",
  "==A large line stands alone.==",
  "**Hypothesis:** ==A marked claim keeps its level.== It travels with the line wherever the line goes.",
  "> **Working definition**\n>\n> A callout is one hairline, a label and the words.",
  "> **Said and done**\n>\n> **Said:** What the sample promises.\n>\n> **Done:** What the sample does.",
  "> **Ask yourself**\n>\n> Would this page read better with fewer marks?",
  "The last paragraph carries ==one more mark== so the lines can be folded.",
].join("\n\n");

/** Every weight, mark and state of the action primitive, in whichever house it is given. */
function ActionHouse({ as: Action = DotButton }: { as?: typeof DotButton }) {
  const [state, setState] = useState<ActionState>("idle");
  useEffect(() => {
    if (state === "idle") return;
    const next = window.setTimeout(() => setState(state === "working" ? "done" : "idle"), state === "working" ? 2600 : 2200);
    return () => window.clearTimeout(next);
  }, [state]);
  const way = <ArrowRight />;
  return (
    <div className="ds-actions">
      <div className="ds-row">
        <Action variant="primary" to="/blog" label="The one thing" endIcon={way} />
        <Action variant="secondary" to="/blog" label="An alternative" endIcon={way} />
        <Action variant="quiet" to="/blog" label="Everything else" endIcon={way} />
      </div>
      <div className="ds-row">
        <Action variant="primary" to="/blog" label="Read a chapter" asks="26 min" endIcon={way} />
        <Action variant="secondary" to="/blog" label="Read a letter" asks="4 min" endIcon={way} />
        <Action variant="quiet" href="https://example.org" target="_blank" rel="noreferrer" label="Leaves this site" endIcon={way} />
      </div>
      <div className="ds-row">
        <Action variant="primary" state={state} label="Send" workingLabel="Sending…" doneLabel="Sent" onClick={() => setState("working")} />
        <Action variant="secondary" state={state} label="Save a copy" workingLabel="Saving…" doneLabel="Saved" onClick={() => setState("working")} />
        <Action variant="quiet" icon={<Download />} label="Download" onClick={() => undefined} />
        <Action variant="primary" disabled label="Not available" />
      </div>
    </div>
  );
}

/**
 * The design-system lab (development only, /_preview/design-system), after Sullix's
 * protected lab: every token and inquiry primitive on one page, drawn with real
 * AMM data, in the reader's current theme and in the AMM space. Switch the theme
 * with the appearance control to check both lights. It proves the system; it is
 * not a page readers see.
 */
export default function DesignSystemLab() {
  const space = (name: string, accent?: string) => (
    <section className="ds-space" style={accent ? ({ "--space-accent": accent } as React.CSSProperties) : undefined} aria-label={name}>
      <h2>{name}</h2>
      <div className="ds-row">{SWATCHES.map((token) => <figure key={token} className="ds-swatch"><span style={{ background: `var(${token}, ${FALLBACK[token] ?? "transparent"})` }} /><figcaption>{token}{FALLBACK[token] ? " (falls back)" : ""}</figcaption></figure>)}</div>
      <div className="ds-row">{AMM_LEVELS.map((level) => <LevelMark key={level.id} level={level} />)}</div>
      <div className="ds-row">{PLACES.map((place) => <span key={place} className="ds-locator"><Locator lit={place} /><span>{place}</span></span>)}</div>
    </section>
  );
  return <PageShell wide header={<PageHeader controls={<AppearanceControl placement="inline" />} />}>
    <Helmet><title>Design system lab</title><meta name="robots" content="noindex" /></Helmet>
    <div className="ds-lab">
      <PageIntro
        eyebrow="Design foundations · Development lab"
        title="Design system lab"
        lede="Layers: raw values → roles (shared/design-system/tokens.css) → shared shells & editorial primitives (shared/PageShell.tsx, shared/design-system/Editorial.tsx) → Attention OS primitives (attention-os/*) → page patterns (blocks/*)."
        ruled
      />
      <PageSectionNav
        items={[
          { href: "#lab-editorial", label: "Editorial primitives" },
          { href: "#lab-tokens", label: "Tokens & actions" },
          { href: "#lab-scene", label: "Inquiry primitives" },
        ]}
      />
      <EditorialSection id="lab-editorial" eyebrow="Page shell & layout" title="Editorial primitives" layout="split">
        <p className="ds-note">Every public and internal surface shares one aligned header/main/colophon measure, hairline rules, finite section navigation, and native reader-controlled disclosures.</p>
        <EditorialDisclosure summary="Inspect disclosure primitive">
          <p>Markers sit directly beside the summary label with a 44px touch target, and collapse animation stops automatically under reduced motion or Hold still.</p>
        </EditorialDisclosure>
        <TextLink to="/about">Inspect live on About</TextLink>
      </EditorialSection>

      <h2 id="lab-tokens" className="ds-group">Tokens</h2>
      {space("Digital Organism Theory")}
      <div className="amm-shell">{space("American Millennial Manifesto", "var(--amm-rust, #a73524)")}</div>
      <section className="ds-space" aria-label="Type scale">
        <h2>Type scale (follows the reader's text size)</h2>
        {TYPE.map(([name, size, family]) => <p key={name} style={{ margin: ".35rem 0", fontSize: size, fontFamily: family, lineHeight: 1.2 }}>{name} · The observer belongs in the inquiry.</p>)}
      </section>
      <section className="ds-space" aria-label="Focus and motion">
        <h2>Focus and motion</h2>
        <p><a href="#lab-focus" id="lab-focus">Tab to this link</a> to see the shared focus ring. Motion uses --motion-quick, --motion-base and --motion-reveal, and stops for reduced motion, "Hold still" and environment off.</p>
      </section>
      <section className="ds-space" aria-label="Hearth">
        <h2>Hearth</h2>
        <div className="ds-hearth"><p>A bed of fire along the foot of a screen. It catches once, on arrival, burns down, and leaves still embers. Under stillness there are only the embers.</p><Hearth /></div>
      </section>
      <section className="ds-space" aria-label="Action primitives">
        <h2>Actions · one primitive, two houses (ADR-0072)</h2>
        <ActionHouse />
        <div className="amm-shell ds-house"><ActionHouse as={AmmButton} /></div>
        <ShareLink target="lab-scene" labels={{ action: "Copy a link to this idea", done: "Link copied.", unavailable: "Address:" }} />
      </section>

      <section className="ds-space" aria-label="Featured reading">
        <h2>Featured reading · one piece, one screen (P3)</h2>
        <FeaturedReading
          headingId="lab-featured-title"
          eyebrow="Latest letter"
          series="Series name"
          title="The piece's own title, set to hold the screen"
          summary="The piece's own summary reads as the lede. Without a cover the screen is set as type alone; with one, the cover takes the larger column."
          date={{ iso: "2026-12-09", label: "December 9, 2026" }}
          note="Version 2"
          href="/blog"
          action="Read the letter"
          more={{ to: "/blog", label: "All writing" }}
        />
      </section>
      <section className="ds-space" aria-label="Piece shell">
        <h2>Piece · the page every essay, letter, case study and chapter stands on (ADR-0066)</h2>
        <div className="book-surface">
          <Piece
            kicker="Letter"
            title="A sample title for the shell"
            standfirst="One sentence that says what the piece is about."
            author={{ name: "Author", to: "/about" }}
            facts={["December 23, 2026", "4 min read"]}
            address="https://dotheory.org/writing/a-sample-title/"
            text={<ReadingViews title="A sample title for the shell" content="Select a few of these words to see what a reader can pass on. The offer waits until the selection is finished and leaves with it." />}
            end="End of letter"
          />
        </div>
        <div className="ds-row"><ShareMenu piece={{ title: "On its own", url: "https://dotheory.org/writing/a-sample-title/" }} align="start" /></div>
      </section>
      <section className="ds-space" aria-label="Reading views">
        <h2>Reading views · key lines, callouts, one thought at a time, recall (ADR-0065)</h2>
        <div className="book-surface post-reading-column"><ReadingViews title="Reading sample" content={READING_SAMPLE} /></div>
        <div className="amm-shell" style={{ minHeight: "auto", padding: ".75rem" }}><div className="book-surface post-reading-column"><ReadingViews title="Reading sample in AMM" content={READING_SAMPLE} /></div></div>
      </section>
      <h2 className="ds-group">Inquiry primitives</h2>
      <Scene id="lab-scene" labelledBy="lab-scene-title" wide>
        <Eyebrow><Locator lit="above" /><span>Scene · paper · Eyebrow with locator</span></Eyebrow>
        <Cited heading={2} id="lab-scene-title" size="display" quote={cite(AMM_MODEL.scenes.model.heading)} />
        <ModelMap parts={ammParts()} label="ModelMap" caption="ModelMap: the drawing for the eye, the list for everyone." current="leech" />
      </Scene>
      <Scene id="lab-night" labelledBy="lab-night-title" tone="night" wide>
        <h2 id="lab-night-title">Scene · night · LevelKey</h2>
        <LevelKey levels={AMM_LEVELS} label="LevelKey" />
      </Scene>
      <Scene id="lab-cited" labelledBy="lab-cited-title" wide>
        <h2 id="lab-cited-title">Cited · statement and line</h2>
        <Cited size="statement" quote={{ ...cite(AMM_MODEL.scenes.inquire.heading), level: "observation" }} levels={AMM_LEVELS} />
        <Cited quote={cite(AMM_MODEL.scenes.division.lines[0])} />
      </Scene>
      <Scene id="lab-terms" labelledBy="lab-terms-title" tone="night" wide>
        <h2 id="lab-terms-title">Terms and Records</h2>
        <Terms terms={AMM_TERMS.filter((term) => ["canvas", "painting", "moral-erosion"].includes(term.id))} label="Terms" appliesLabel="Applies:" />
        <Records records={AMM_RECORDS.slice(0, 3)} label="Records" />
      </Scene>
      <Scene id="lab-notebook" labelledBy="lab-notebook-title" wide>
        <h2 id="lab-notebook-title">Notebook and CiteThis</h2>
        <Notebook storageKey="design-lab-notebook" title="Notebook" fileName="lab.txt" privacy="Stays in this tab."
          prompts={AMM_MODEL.method.steps.slice(0, 2).map((step) => ({ id: step.id, label: step.label, prompt: step.prompt.text }))}
          labels={{ save: "Save as a text file", clear: "Clear", confirmClear: "Clear everything", keep: "Keep", saved: "Saved.", cleared: "Cleared." }} />
        <CiteThis citations={[{ id: "lab", label: "Example", text: "Author. “Title.” Work. Edition. Date. https://dotheory.org/" }]} labels={{ copy: "Copy", copied: "Copied.", unavailable: "Select the text to copy it." }} />
      </Scene>
    </div>
  </PageShell>;
}
