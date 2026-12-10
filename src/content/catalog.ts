import { bunnyVideos, collectionOf, type BunnyVideo } from "./bunny";
import type { ClassStyle, ClassType, Focus } from "./types";

/**
 * Cómo se lee la organización de Bunny. Bunny no permite colecciones dentro de colecciones, así que los
 * niveles van en el nombre, separados por "|":
 *
 *   Movement | Pilates | Abs            → sección Movement, tipo Pilates, enfoque Abs
 *   Pilates | Lower Body                → sin sección: se asume Movement
 *   Barré | Lower Body | 20 minutos     → "20 minutos" se ignora (la duración sale del video)
 *   Cursos | 21 días para volver a ti   → sección Cursos (cuando se active)
 *
 * Mayúsculas y tildes dan igual. Lo que no se reconoce no rompe nada: el video entra igual, sin ese dato.
 */

export type Section = "movement" | "meditaciones" | "charlas" | "cursos";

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

/** Sección y niveles de un video según el nombre de su colección. Sin colección: Movement. */
export function placementOf(v: BunnyVideo): Placement {
  const parts = (collectionOf(v)?.name ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  const section = SECTIONS[norm(parts[0] ?? "")];
  return section ? { section, path: parts.slice(1) } : { section: "movement", path: parts };
}

export const typeOf = (segment: string | undefined) => TYPES[norm(segment ?? "")];

export const videosIn = (section: Section) => bunnyVideos.filter((v) => placementOf(v).section === section);

/** "10 MINUTOS DE BRAZOS" → "10 minutos de brazos". Los títulos con mayúsculas normales quedan igual. */
export function prettyTitle(title: string): string {
  const letters = title.replace(/[^\p{L}]/gu, "");
  if (!letters || letters !== letters.toUpperCase()) return title;
  const lower = title.toLocaleLowerCase("es");
  return lower.charAt(0).toLocaleUpperCase("es") + lower.slice(1);
}

export const slugify = (s: string) =>
  norm(s).replace(/ /g, "-") || "video";
