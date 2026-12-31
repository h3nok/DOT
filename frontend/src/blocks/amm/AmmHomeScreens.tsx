import { ArrowRight, FilePenLine } from "lucide-react";
import { Link } from "react-router-dom";
import { Hearth } from "../../attention-os/hearth";
import { Scene } from "../../attention-os/inquiry";
import { AMM_MODEL as M, cite, splitTerm, type ModelQuote } from "../../content/ammModel";
import { useAmmContent } from "../../content/editable/useAmmContent";
import { useAmmHomeModel } from "../../content/editable/useAmmHomeModel";
import { useAuth } from "../../dot/useAuth";
import { AmmButton } from "./AmmControls";
import { AmmMark } from "./AmmMark";
import { AMM_PARTS } from "./ammReading";
import { DIAGNOSIS_ADDRESS } from "./ammPowerMoves";
import { AmmMarked, Art, Screen, ScreenFoot } from "./AmmScreens";

export const HOME = M.home;
export { ScreenFoot };

/** The paintings of the model's screens, each shown once on the home. */
const HOME_ART = {
  thesis: "born-free",
  inversion: "inversion-liberty",
  erosion: "belief-3-screens",
  host: "host-society",
  leech: "the-leech-portrait",
  anatomy: "leechAnatomy",
  feeding: "belief-1-host-at-home",
  freedom: "free-together",
} as const;

const MODEL_SCREEN_IDS = [
  "amm-inversion",
  "amm-host",
  "amm-leech",
  "amm-anatomy",
  "amm-feeding",
] as const;

/** Quiet owner-only shortcut into the exact Studio section for this screen. */
function OwnerSectionEditLink({ group, isOwner }: { group: string; isOwner: boolean }) {
  if (!isOwner) return null;
  return (
    <Link
      to={`/studio/pages/amm?section=${encodeURIComponent(group)}`}
      className="amm-section-edit-link"
    >
      <FilePenLine aria-hidden="true" />
      <span>Edit section</span>
    </Link>
  );
}

/**
 * The model's parts in order, with each part linking straight to its screen and
 * the current screen marked, so a reader can orient or jump between parts freely.
 */
function ModelPath({ terms, current, label }: { terms: ReadonlyArray<string>; current: number; label: string }) {
  return (
    <ol className="amm-model-path" aria-label={label}>
      {terms.map((term, index) => {
        const name = term.replace(/^The /, "");
        const display = name.charAt(0).toUpperCase() + name.slice(1);
        return (
          <li key={MODEL_SCREEN_IDS[index] ?? term}>
            <a
              href={`#${MODEL_SCREEN_IDS[index]}`}
              aria-current={index === current ? "step" : undefined}
            >
              {index === current && <AmmMark className="amm-path-flame" />}
              {display}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * One part of the model on one screen: its term as the heading, what it means beneath it,
 * the sentences that define it (defaulting to the book, editable in Studio), and the painting
 * that carries it.
 */
function ModelScreen({ id, title, heading, lines, note, art, tone, reverse, ground, path, isOwner, question, lead, children }: {
  id: string;
  path: React.ReactNode;
  question?: string;
  lead?: string;
  title?: string;
  heading?: ModelQuote;
  lines: ReadonlyArray<ModelQuote>;
  note?: ModelQuote;
  art: string;
  tone: "paper" | "night";
  reverse?: boolean;
  ground?: React.ReactNode;
  isOwner: boolean;
  children?: React.ReactNode;
}) {
  const quotes = [...(heading ? [heading] : []), ...lines, ...(note ? [note] : [])];
  const body = <>
    {question && <p className="amm-reader-question">{question}</p>}
    {lead && <p className="amm-case-lead">{lead}</p>}
  </>;
  return (
    <Screen id={id} title={title} heading={heading} lines={lines} art={art} tone={tone} reverse={reverse} ground={ground} eyebrow={path} body={body} asTerm>
      {note && <p className="amm-screen-note"><AmmMarked text={cite(note).text} /></p>}
      {children}
      <ScreenFoot quotes={quotes} extra={<OwnerSectionEditLink group="Home · The model" isOwner={isOwner} />} />
    </Screen>
  );
}

/** One numbered article of the thesis; each column opens on its lead article. */
function Article({ n, text, mark, lead }: { n: number; text: string; mark?: string; lead?: boolean }) {
  return (
    <li className={`amm-article${lead ? " amm-article--lead" : ""}`}>
      <span className="amm-article-number" aria-hidden="true">{String(n).padStart(2, "0")}</span>
      <p className="amm-article-text"><AmmMarked text={text} mark={mark} /></p>
    </li>
  );
}

/** The Chapter Four passage and the young Host precede the six articles of the manifesto. */
function ThesisScreen({ isOwner }: { isOwner: boolean }) {
  const { model: L } = useAmmContent();
  const home = useAmmHomeModel();
  const { worth } = home.thesis;
  const conviction = cite(worth).text;
  // Let the two phrases sit on separate lines when space allows. Studio edits still flow as written.
  const secondLine = conviction.indexOf(" before you ");
  return (
    <Scene id="amm-thesis" labelledBy="amm-thesis-title" tone="night" wide reveal>
      <div className="amm-thesis-opening">
        <div className="amm-thesis-passage">
          <h2 id="amm-thesis-title" tabIndex={-1} className="amm-thesis-title"><AmmMark className="amm-thesis-flame amm-mark--arrive" /><span>{L.thesisTitle}</span></h2>
          <p className="amm-thesis-conviction amm-lit">
            {secondLine < 0 ? conviction : <>{conviction.slice(0, secondLine)}<span>{conviction.slice(secondLine)}</span></>}
          </p>
          <ScreenFoot quotes={[worth]} extra={<OwnerSectionEditLink group="Home · The thesis" isOwner={isOwner} />} />
        </div>
        <Art name={HOME_ART.thesis} />
      </div>
      <div className="amm-thesis-columns">
        <div className="amm-thesis-column">
          <h3 className="amm-thesis-column-label">{L.thesisRejectLabel}</h3>
          <ol className="amm-articles">
            <Article n={1} text={L.thesisReject} mark="dominance" lead />
            <Article n={2} text={L.thesisPower} />
            <Article n={3} text={L.thesisMeasure} />
          </ol>
        </div>
        <div className="amm-thesis-column">
          <h3 className="amm-thesis-column-label">{L.thesisPurposeLabel}</h3>
          <ol className="amm-articles" start={4}>
            <Article n={4} text={L.thesisSociety} lead />
            <Article n={5} text={L.thesisLove} mark="Love" />
            <Article n={6} text={L.thesisHonor} />
          </ol>
        </div>
      </div>
    </Scene>
  );
}

/** The reader's experience counts as evidence alongside the public measures. */
function MythScreen({ isOwner }: { isOwner: boolean }) {
  const { model: L } = useAmmContent();
  return (
    <Scene id="amm-myth" labelledBy="amm-myth-title" align="center" reveal>
      <h2 id="amm-myth-title" className="amm-screen-heading">{L.mythTitle}</h2>
      <p className="amm-myth-promise amm-lit">{L.mythPromise}</p>
      <p className="amm-case-lead">{L.mythReality}</p>
      <p className="amm-reader-question">{L.mythQuestion}</p>
      <OwnerSectionEditLink group="Home · The thesis" isOwner={isOwner} />
    </Scene>
  );
}

/** Keep the human consequence in view without asking the reader to open a case study. */
function ErosionScreen({ isOwner }: { isOwner: boolean }) {
  const { model: L } = useAmmContent();
  return (
    <Scene id="amm-erosion" labelledBy="amm-erosion-title" media={<Art name={HOME_ART.erosion} />} tone="night" reverse reveal>
      <h2 id="amm-erosion-title" className="amm-screen-heading amm-lit">{L.erosionTitle}</h2>
      <p className="amm-case-lead">{L.erosionHabit}</p>
      <p className="amm-case-lead">{L.erosionFamily}</p>
      <p className="amm-screen-line">{L.erosionReply}</p>
      <p className="amm-case-lead"><AmmMarked text={L.erosionLesson} mark="Moral erosion" /></p>
      <OwnerSectionEditLink group="Home · The model" isOwner={isOwner} />
    </Scene>
  );
}

/** Return to both the father and the driver beside the uncollared Host. */
function WayOutScreen({ isOwner }: { isOwner: boolean }) {
  const { model: L } = useAmmContent();
  const home = useAmmHomeModel();
  const { lines } = home.revolution;
  return (
    <Scene id="amm-way-out" labelledBy="amm-way-out-title" tone="night" media={<Art name={HOME_ART.freedom} />} reverse reveal>
      <p className="amm-way-out-eyebrow"><AmmMark className="amm-way-out-flame amm-mark--arrive" /><span>{L.revolutionEyebrow}</span></p>
      <h2 id="amm-way-out-title" className="amm-way-out-title amm-lit">{L.revolutionLine}</h2>
      {L.revolutionPosition && <p className="amm-way-out-position">{L.revolutionPosition}</p>}
      <p className="amm-case-lead">{L.revolutionPractice}</p>
      <p className="amm-case-lead">{L.revolutionMovement}</p>
      {lines.map((line, index) => <p key={index} className="amm-way-out-line"><AmmMarked text={cite(line).text} mark={line.mark} /></p>)}
      <ScreenFoot quotes={lines} extra={<OwnerSectionEditLink group="Home · What AMM proposes" isOwner={isOwner} />} />
      <div className="amm-screen-action"><AmmButton variant="primary" to={AMM_PARTS[AMM_PARTS.length - 1].route} label={L.revolutionAction} endIcon={<ArrowRight />} /></div>
    </Scene>
  );
}

/** The book: the four chapters, in order, each opening its chapter. */
function BookScreen({ isOwner }: { isOwner: boolean }) {
  const AMM = useAmmContent();
  const L = AMM.model;
  return (
    <Scene id="amm-book" labelledBy="amm-book-title" tone="paper" wide reveal>
      <header className="amm-book-header">
        <h2 id="amm-book-title" className="amm-screen-heading">{L.bookTitle}</h2>
        <p className="amm-book-status">{AMM.manuscript.status}</p>
      </header>
      <ol className="amm-book-chapters" aria-labelledby="amm-book-title">
        {AMM_PARTS.map((part) => (
          <li key={part.slug} id={`amm-chapter-${part.part}`} className="amm-chapter">
            <Link to={part.route} className="amm-chapter-link" aria-label={`${part.label}: ${part.title}`}>
              <span className="amm-chapter-number">{part.label}</span>
              <span className="amm-chapter-title">{part.title}</span>
              <ArrowRight className="amm-chapter-arrow" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
      <div className="amm-book-foot">
        <AmmButton variant="secondary" to="/amm/editions" label={L.closingBook} endIcon={<ArrowRight />} />
        <OwnerSectionEditLink group="Home · The book" isOwner={isOwner} />
      </div>
    </Scene>
  );
}

/**
 * The declaration and the American myth precede the five-part model.
 * The two fathers show the cost of the Inversion before the Host passes it on.
 */
export function AmmHomeScreens() {
  const AMM = useAmmContent();
  const home = useAmmHomeModel();
  const { isOwner } = useAuth();
  const L = AMM.model;
  const terms = [cite(home.inversion.heading).text, L.hostTitle, L.leechTitle, L.anatomyTitle, L.feedingTitle].map((title) => splitTerm(title).term);
  const path = (current: number) => <ModelPath terms={terms} current={current} label={L.mapLabel} />;
  return <div className="amm-home-screens">
    <ThesisScreen isOwner={isOwner} />
    <MythScreen isOwner={isOwner} />
    <ModelScreen id="amm-inversion" heading={home.inversion.heading} question={L.inversionQuestion} lead={L.inversionExperience} lines={home.inversion.lines} art={HOME_ART.inversion} tone="paper" ground={<Hearth seed={2} seconds={10} />} path={path(0)} isOwner={isOwner}>
      <div className="amm-screen-action"><AmmButton variant="primary" to={DIAGNOSIS_ADDRESS} label={L.readDiagnosis} endIcon={<ArrowRight />} /></div>
    </ModelScreen>
    <ErosionScreen isOwner={isOwner} />
    <ModelScreen id="amm-host" title={L.hostTitle} lead={L.hostErosion} lines={home.host.lines} art={HOME_ART.host} tone="paper" path={path(1)} isOwner={isOwner}>
      <details className="amm-case">
        <summary>{L.hostExample}</summary>
        <p>{L.hostConflict}</p>
        <p>{L.hostChurch}</p>
        <p>{L.hostJudgment}</p>
        <p><em>{L.hostQuestion}</em></p>
      </details>
    </ModelScreen>
    <ModelScreen id="amm-leech" title={L.leechTitle} lines={home.leech.lines} art={HOME_ART.leech} tone="night" reverse path={path(2)} isOwner={isOwner}>
      <p className="amm-case-lead">{L.leechPressure}</p>
      <details className="amm-case">
        <summary>{L.leechExample}</summary>
        <ol>{L.leechChain.map((line, index) => <li key={index}>{line}</li>)}</ol>
        <p>{L.leechCheck}</p>
      </details>
    </ModelScreen>
    <ModelScreen id="amm-anatomy" title={L.anatomyTitle} lead={L.anatomyBridge} lines={home.anatomy.lines} note={home.anatomy.note} art={HOME_ART.anatomy} tone="paper" path={path(3)} isOwner={isOwner}>
      <p className="amm-screen-more"><Link to={AMM.power.figuresRoute}>{L.figuresLink}</Link></p>
    </ModelScreen>
    <ModelScreen id="amm-feeding" title={L.feedingTitle} lead={L.feedingCost} lines={home.feeding.lines} art={HOME_ART.feeding} tone="paper" path={path(4)} isOwner={isOwner} />
    <WayOutScreen isOwner={isOwner} />
    <BookScreen isOwner={isOwner} />
  </div>;
}
