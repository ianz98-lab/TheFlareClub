import { bunnyVideos, collectionOf, libraryOf, type BunnyVideo, type Section } from "./bunny";
import type { ClassStyle, ClassType, Focus } from "./types";

/**
 * Cómo se lee la organización de Bunny (Bunny no permite colecciones dentro de colecciones):
 *
 *   Librería  = sección del sitio       Movement, Cursos, Meditaciones, Charlas (scripts/bunny/libraries.json)
 *   Colección = tipo, o curso            Pilates, Barre, Estiramientos, Calentamientos · "21 días para volver a ti"
 *   Título    = qué es el video          "Abs · 7 min", "Pierna y glúteo · 16 min"
 *
 * Los minutos del título son solo para encontrarlo en Bunny: el sitio los quita y muestra la duración
 * real del video. Todavía se entiende el formato viejo con barras en la colección ("Pilates | Abs").
 * Mayúsculas y tildes dan igual. Lo que no se reconoce no rompe nada: el video entra igual, sin ese dato.
 */

export type { Section };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const SECTIONS: Record<string, Section> = {
  movement: "movement",
  meditaciones: "meditaciones",
  meditacion: "meditaciones",
  charlas: "charlas",
  charla: "charlas",
  cursos: "cursos",
  curso: "cursos",
};

const TYPES: Record<string, { type: ClassType; style: ClassStyle }> = {
  pilates: { type: "pilates", style: "pilates-flow" },
  "pilates flow": { type: "pilates", style: "pilates-flow" },
  "pilates strength": { type: "pilates", style: "pilates-strength" },
  barre: { type: "barre", style: "barre" },
  estiramiento: { type: "stretching", style: "stretching" },
  estiramientos: { type: "stretching", style: "stretching" },
  stretching: { type: "stretching", style: "stretching" },
  calentamiento: { type: "warmup", style: "warmup" },
  calentamientos: { type: "warmup", style: "warmup" },
  "warm up": { type: "warmup", style: "warmup" },
  warmup: { type: "warmup", style: "warmup" },
};

/** Enfoques en inglés (como los usa la marca) y en español. */
const FOCUS_WORDS: [RegExp, Focus][] = [
  [/\bfull body\b|\bcuerpo completo\b/, "full-body"],
  [/\bupper body\b|\btren superior\b/, "upper-body"],
  [/\blower body\b|\btren inferior\b/, "lower-body"],
  [/\babs?\b|\babdomen\b|\babdominales?\b|\bcore\b/, "abs"],
  [/\barms?\b|\bbrazos?\b/, "arms"],
  [/\bglutes?\b|\bgluteos?\b/, "glutes"],
  [/\bback\b|\bespalda\b/, "back"],
  [/\blegs?\b|\bpiernas?\b/, "legs"],
  [/\binner thighs?\b|\baductores\b/, "inner-thighs"],
  [/\bbiceps\b/, "biceps"],
  [/\bshoulders?\b|\bhombros?\b/, "shoulders"],
  [/\btriceps\b/, "triceps"],
  [/\bhamstrings?\b|\bisquiotibiales\b/, "hamstrings"],
  [/\bquads?\b|\bcuadriceps\b/, "quads"],
];

/** Zonas que suman su tren: brazos y espalda → Upper Body; piernas y glúteos → Lower Body. */
const UPPER: Focus[] = ["arms", "back", "biceps", "shoulders", "triceps"];
const LOWER: Focus[] = ["glutes", "legs", "inner-thighs", "hamstrings", "quads"];

export function focusOf(...texts: string[]): Focus[] {
  const t = norm(texts.join(" "));
  const found = new Set<Focus>(FOCUS_WORDS.filter(([re]) => re.test(t)).map(([, f]) => f));
  if ([...found].some((f) => UPPER.includes(f))) found.add("upper-body");
  if ([...found].some((f) => LOWER.includes(f))) found.add("lower-body");
  // Orden fijo (el de FOCUS_WORDS): las zonas concretas primero en la tarjeta, el tren después
  const order = FOCUS_WORDS.map(([, f]) => f);
  return [...found].sort((a, b) => {
    const general = (f: Focus) => (f === "upper-body" || f === "lower-body" || f === "full-body" ? 1 : 0);
    return general(a) - general(b) || order.indexOf(a) - order.indexOf(b);
  });
}

export interface Placement {
  section: Section;
  /** Segmentos que quedan después de la sección (tipo, enfoque, curso…) */
  path: string[];
}

/** Sección (la de su librería) y niveles (los de su colección) de un video. */
export function placementOf(v: BunnyVideo): Placement {
  const parts = (collectionOf(v)?.name ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  const named = SECTIONS[norm(parts[0] ?? "")];
  const path = named ? parts.slice(1) : parts;
  return { section: libraryOf(v)?.section ?? named ?? "movement", path };
}

export const typeOf = (segment: string | undefined) => TYPES[norm(segment ?? "")];

export const videosIn = (section: Section) => bunnyVideos.filter((v) => placementOf(v).section === section);

/**
 * Título para el sitio, sin los minutos (la duración real va aparte):
 * "Abs · 7 min" → "Abs"; "10 MINUTOS DE BRAZOS" → "Brazos". Si solo quedan minutos, el título queda igual.
 */
export function prettyTitle(title: string): string {
  const stripped =
    title
      .replace(/^\s*\d+\s*(min(utos?)?|mins?)\.?\s*(de\s+)?/i, "")
      .replace(/\s*[·|\-–—,]?\s*\d+\s*(min(utos?)?|mins?)\.?\s*$/i, "")
      .trim() || title;
  const letters = stripped.replace(/[^\p{L}]/gu, "");
  const base = letters && letters === letters.toUpperCase() ? stripped.toLocaleLowerCase("es") : stripped;
  return base.charAt(0).toLocaleUpperCase("es") + base.slice(1);
}

export const slugify = (s: string) =>
  norm(s).replace(/ /g, "-") || "video";
