import { createContext } from "react";

/** The film's two tones. Light lines glow on the dark stage; deeper inks hold their contrast on the light one. */
export type FilmTone = "dark" | "light";
export type Palette = { jade: string; ink: string; clay: string; gold: string; stage: string };
export const PALETTES: Record<FilmTone, Palette> = {
  dark: { jade: "#8ad6b9", ink: "#f2f0e8", clay: "#d4876d", gold: "#e6bc78", stage: "#081912" },
  light: { jade: "#23805f", ink: "#17271f", clay: "#ad5434", gold: "#9a6a1c", stage: "#f3efe5" },
};
/** The tone the drawings of a scene are made in. */
export const TrailerPalette = createContext<Palette>(PALETTES.dark);
