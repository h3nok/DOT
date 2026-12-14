import { lazy, Suspense, useId } from "react";
import { doctrineNodes } from "../../content/doctrine/doctrineData";
import { useIllustrationPlayback } from "../../attention-os/reader/useIllustrationPlayback";
import { IllustrationControl } from "./BookDiagram";

const BookConceptArt = lazy(() => import("./BookConceptArt"));

// The Concept Map summaries also serve as the timed script for the recorded films.
const captions = {
  "subjective-data": "A feeling tells you something about your experience. Its cause and meaning still need to be examined.",
  "digital-organism": "In DOT, a system that stays organized through change by retaining the effects of past encounters and adapting to new information. Whether it has an experience of its own is a separate question.",
  "big-c": "DOT proposes Big C as a living, conscious process within which Reality Frames and local experiencers develop.",
  "little-c": "In DOT, the local experiencer within Big C, outside RF₀. Little c receives RF₀’s Reality Stream and acts in that world through its living body, the Avatar.",
  "decoupling-principle": "DOT proposes that Little c and its living body play distinct roles. The body connects Little c to what happens in RF₀ and lets it act there.",
  "reality-frame": "A shared world whose rules shape what can happen. In DOT, our physical universe, RF₀, is an experience laboratory that Little c takes part in through an Avatar.",
  "world-invariants": "Physics describes the regular patterns of our universe. DOT treats those patterns as rules of RF₀ that its model has to account for.",
  "reality-stream": "The flow of information Little c receives from RF₀ through its living body, the Avatar. What reaches Little c depends on the body and where it is.",
  "intent": "Intent is the commitment that moves you toward an action. You can consider several responses before committing to one.",
  "experience-loop": "You interpret a new experience through the Painting. Intent guides your action, and the consequences can change how you interpret and act the next time.",
  "canvas": "The capacity to hold and update the effects of experience over time. The Painting is the pattern that takes shape in it.",
  "painting": "The expectations, habits, and associations built up through experience. They shape what you notice and how you interpret it.",
  "character": "Your recurring ways of interpreting situations and responding to them. Repeated choices make those patterns visible.",
  "fear-gating": "When Fear governs, attention narrows around possible harm. Some responses become harder to see or consider.",
  "love": "Love is the condition in which Fear no longer governs you. You can consider evidence even when it challenges your view of yourself.",
  "conscious-authorship": "Notice the pattern guiding your first reaction, consider what else you could do, and choose how to respond.",
  "limits-and-debts": "Ask what DOT observes, what it models, and what it proposes as hypothesis or speculation. What evidence could change its account?",
};

export default function BookConceptIllustration({ concept }: { concept: keyof typeof captions }) {
  const node = doctrineNodes.find(entry => entry.id === concept)!;
  const playback = useIllustrationPlayback();
  const id = useId();
  return <figure className="book-concept-study" data-book-concept={concept} aria-labelledby={id}>
    <div ref={playback.ref} className="book-illustration" data-playback={playback.state}>
      <div className="book-concept-study__art">
        <Suspense fallback={<div className="book-concept-study__placeholder" />}><BookConceptArt concept={concept} time={playback.time} /></Suspense>
      </div>
      <IllustrationControl playback={playback} title={node.title} />
    </div>
    <figcaption className="book-concept-study__caption">
      <div className="book-concept-study__caption-heading">
        <strong id={id}>{node.title}</strong>{" "}
        <span className="book-figure__label">{node.source.claimLevel}</span>
      </div>
      <p>{captions[concept]}</p>
    </figcaption>
  </figure>;
}
