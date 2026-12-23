import { Check, Copy, Mail, Share2 } from "lucide-react";
import { useState } from "react";

import { canShareFromDevice, copyText, shareDestinations, shareFromDevice, type Shared } from "./shared";
import "./share.css";

/** The ways to pass a piece on: its address first, then the places people already talk. */
export function ShareActions({ url, title }: Pick<Shared, "url" | "title">) {
  const [state, setState] = useState<"idle" | "copied" | "refused">("idle");
  const [email, ...places] = shareDestinations({ url, title });
  return (
    <div className="share-actions">
      <button type="button" className="share-copy" onClick={async () => setState((await copyText(url)) ? "copied" : "refused")}>
        {state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span>{state === "copied" ? "Link copied" : "Copy link"}</span>
      </button>
      <p className="share-address">{url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</p>
      <p role="status" className={state === "refused" ? "share-status" : "sr-only"}>
        {state === "copied" ? "Link copied." : state === "refused" ? "Your browser did not allow copying. Select the address above." : ""}
      </p>
      <ul className="share-places">
        <li><a href={email.href}><Mail aria-hidden="true" />{email.label}</a></li>
        {places.map((place) => <li key={place.id}><a href={place.href} target="_blank" rel="noopener noreferrer">{place.label}</a></li>)}
        {canShareFromDevice() && <li><button type="button" onClick={() => void shareFromDevice({ title, url })}><Share2 aria-hidden="true" />More…</button></li>}
      </ul>
    </div>
  );
}
