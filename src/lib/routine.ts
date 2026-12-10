import { classes } from "@/content/classes";
import { meditations } from "@/content/meditations";
import { videoById } from "@/content/videos";
import type { Meditation, MovementClass, Video } from "@/content/types";

/**
 * Rutinas: el usuario arma una sesión por pasos. Cada paso solo ofrece el
 * contenido que tiene sentido ahí (calentamiento → clase → estiramiento → cierre).
 * Se reproduce en un solo player con transición automática entre videos.
 */

export type StepKey = "warmup" | "classes" | "stretch" | "close";

export interface RoutineStepDef {
  key: StepKey;
  title: string;
  hint: string;
  optional: boolean;
  /** cuántos ítems admite el paso */
  max: number;
}

const ALL_STEPS: RoutineStepDef[] = [
  { key: "warmup", title: "Calentamiento", hint: "De 5 a 10 minutos para activar el cuerpo.", optional: true, max: 1 },
  { key: "classes", title: "Clase", hint: "Pilates o Barre. Puedes combinar hasta tres.", optional: false, max: 3 },
  { key: "stretch", title: "Estiramiento", hint: "Cierra el cuerpo con un estiramiento.", optional: true, max: 1 },
  { key: "close", title: "Meditación", hint: "Si quieres, una meditación corta para cerrar y volver a ti.", optional: true, max: 1 },
];

export interface Routine {
  id: string;
  name: string;
  warmup?: string;
  classes: string[];
  stretch?: string;
  close?: string;
  createdAt: number;
}

export interface QueueItem {
  kind: "class" | "meditation";
  stepKey: StepKey;
  id: string;
  slug: string;
  title: string;
  video: Video;
  durationMin: number;
}

/* ---------- pools por paso: solo lo que tiene sentido ---------- */
export const poolFor = (key: StepKey): (MovementClass | Meditation)[] => {
  switch (key) {
    case "warmup":
      return classes.filter((c) => c.type === "warmup");
    case "classes":
      return classes.filter((c) => c.type === "pilates" || c.type === "barre");
    case "stretch":
      return classes.filter((c) => c.type === "stretching");
    case "close":
      return meditations.filter((m) => m.duration <= 10);
  }
};

/**
 * Pasos que tienen contenido: sin calentamientos, estiramientos o meditaciones en Bunny, ese paso no se
 * muestra (la clase siempre está).
 */
export const STEPS: RoutineStepDef[] = ALL_STEPS.filter((s) => s.key === "classes" || poolFor(s.key).length > 0);

/** Rango de duración para filtrar: el de la clase, o los minutos de la meditación. */
export const durOf = (x: MovementClass | Meditation): number => ("bucket" in x ? x.bucket : x.duration);

export const isClass = (x: MovementClass | Meditation): x is MovementClass => "type" in x;

export function idsOf(r: Routine, key: StepKey): string[] {
  if (key === "classes") return r.classes;
  const v = r[key];
  return v ? [v] : [];
}

export function withIds(r: Routine, key: StepKey, ids: string[]): Routine {
  if (key === "classes") return { ...r, classes: ids };
  return { ...r, [key]: ids[0] };
}

export function toQueue(r: Routine): QueueItem[] {
  const out: QueueItem[] = [];
  for (const step of STEPS) {
    for (const id of idsOf(r, step.key)) {
      if (step.key === "close") {
        const m = meditations.find((x) => x.id === id);
        if (m) out.push({ kind: "meditation", stepKey: step.key, id: m.id, slug: m.slug, title: m.title, video: videoById(m.videoId), durationMin: m.duration });
      } else {
        const c = classes.find((x) => x.id === id);
        if (c) out.push({ kind: "class", stepKey: step.key, id: c.id, slug: c.slug, title: c.title, video: videoById(c.videoId), durationMin: c.duration });
      }
    }
  }
  return out;
}

export const totalMinutes = (r: Routine) => toQueue(r).reduce((a, q) => a + q.durationMin, 0);

export const emptyRoutine = (): Routine => ({ id: `r-${Date.now().toString(36)}`, name: "", classes: [], createdAt: Date.now() });

/* ---------- rutinas predeterminadas (CAMBIOS PAGINA WEB.docx) ----------
 * Se arman solas con las clases que hay en Bunny: calentamiento y estiramiento si existen, y hasta tres
 * clases que llenen los minutos. Una rutina que no llega al 80 % de sus minutos no se muestra.
 */
export interface RoutinePreset extends Routine {
  /** "Reset rápido", "Express"... (va junto a los minutos: "5 min — Reset rápido") */
  kicker: string;
  blurb: string;
}

const closest = (pool: MovementClass[], min: number) =>
  pool.reduce<MovementClass | undefined>((best, c) => (!best || Math.abs(c.duration - min) < Math.abs(best.duration - min) ? c : best), undefined);

function buildPreset(base: Omit<RoutinePreset, "classes" | "createdAt">, target: number, extras: { warmup?: number; stretch?: number }): RoutinePreset | null {
  const warmup = extras.warmup ? closest(poolFor("warmup") as MovementClass[], extras.warmup) : undefined;
  const stretch = extras.stretch ? closest(poolFor("stretch") as MovementClass[], extras.stretch) : undefined;
  let left = target - (warmup?.duration ?? 0) - (stretch?.duration ?? 0);
  const picked: MovementClass[] = [];
  // De la más larga a la más corta, mientras quepa (con 2 min de margen)
  const pool = [...(poolFor("classes") as MovementClass[])].sort((a, b) => b.duration - a.duration);
  for (const c of pool) {
    if (picked.length === 3) break;
    if (c.duration <= left + 2) {
      picked.push(c);
      left -= c.duration;
    }
  }
  const total = target - left;
  if (!picked.length || total < target * 0.8) return null;
  return { ...base, warmup: warmup?.id, classes: picked.map((c) => c.id), stretch: stretch?.id, createdAt: 0 };
}

export const PRESETS: RoutinePreset[] = [
  buildPreset({ id: "preset-5", kicker: "Reset rápido", name: "Solo 5", blurb: "Unos minutos de movimiento para esos días en los que el tiempo es poco." }, 5, {}),
  buildPreset({ id: "preset-15", kicker: "Express", name: "Muévete 15", blurb: "Una rutina corta y efectiva para hacer espacio para el movimiento en tu día." }, 15, { warmup: 5 }),
  buildPreset({ id: "preset-30", kicker: "Movement", name: "Tu media hora", blurb: "Una sesión completa para moverte, conectar con tu cuerpo y seguir con tu día." }, 30, { warmup: 5, stretch: 5 }),
  buildPreset({ id: "preset-60", kicker: "Full session", name: "Una hora para ti", blurb: "Calentamiento, clase y estiramiento para regalarte una sesión completa." }, 60, { warmup: 10, stretch: 10 }),
].filter((p): p is RoutinePreset => p !== null);

export const ROUTINE_KEYS = {
  saved: "tfc:routines",
  current: "tfc:routine-current",
  last: "tfc:routine-last",
} as const;
