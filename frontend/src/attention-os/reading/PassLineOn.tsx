import { useState } from "react";

import { plainText } from "../reader/passages";
import { copyText, passageHash, useSharedPiece } from "../share";
import { DotButton } from "../../shared/DotButton";

/** One of the author's key lines, passed on as a link that opens the piece at that sentence. */
export function PassLineOn({ source }: { source: string }) {
  const piece = useSharedPiece();
  const [state, setState] = useState<"idle" | "copied" | "refused">("idle");
  const hash = piece && passageHash(plainText(source));
  if (!piece || !hash) return null;
  return (
    <span className="pass-line-on">
      <DotButton variant="quiet" onClick={async () => setState((await copyText(piece.url + hash)) ? "copied" : "refused")} label={state === "copied" ? "Link copied" : "Copy link to this line"} />
      <span role="status" className={state === "refused" ? "pass-line-address" : "sr-only"}>
        {state === "copied" ? "Link to this line copied." : state === "refused" ? piece.url + hash : ""}
      </span>
    </span>
  );
}
