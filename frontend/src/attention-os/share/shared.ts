import { createContext, useContext } from "react";

/** The piece a reader would pass on: its public address, its title, and who wrote it. */
export interface Shared { url: string; title: string; author: string }

export const SharedPiece = createContext<Shared | null>(null);
/** The piece around this component, or null where sharing makes no sense, such as a private draft. */
export const useSharedPiece = () => useContext(SharedPiece);

const at = (base: string, values: Record<string, string>) => `${base}?${new URLSearchParams(values)}`;

/**
 * Plain links to the places people already talk. No script, pixel or count comes from any of
 * them: nothing is contacted until the reader chooses one (L5, L9).
 */
export const shareDestinations = ({ url, title }: Pick<Shared, "url" | "title">) => [
  { id: "email", label: "Email", href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${title}\n\n${url}`)}` },
  { id: "whatsapp", label: "WhatsApp", href: at("https://wa.me/", { text: `${title}\n${url}` }) },
  { id: "facebook", label: "Facebook", href: at("https://www.facebook.com/sharer/sharer.php", { u: url }) },
  { id: "linkedin", label: "LinkedIn", href: at("https://www.linkedin.com/sharing/share-offsite/", { url }) },
  { id: "x", label: "X", href: at("https://x.com/intent/tweet", { text: title, url }) },
] as const;

export const quotation = (quote: string, { title, author }: Pick<Shared, "title" | "author">, url: string) =>
  `“${quote}”\n\n— ${author}, ${title}\n${url}`;

/** Copy text, or say that the browser refused, so a control can show the text instead. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const canShareFromDevice = () => typeof navigator !== "undefined" && typeof navigator.share === "function";
/** On a phone or tablet the device's own sheet is the one people know. */
export const prefersDeviceSheet = () => canShareFromDevice() && typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** True when the sheet opened, including when the reader closed it again. */
export async function shareFromDevice(data: ShareData): Promise<boolean> {
  try {
    await navigator.share(data);
    return true;
  } catch (reason) {
    return reason instanceof Error && reason.name === "AbortError";
  }
}
