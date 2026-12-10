import { bunnyVideos } from "./bunny";
import { focusOf, placementOf, prettyTitle, slugify, typeOf } from "./catalog";
import type { DurationBucket, MovementClass } from "./types";

/**
 * Clases de Movement: los videos de Bunny de la librería Movement (ver catalog.ts).
 * - Tipo (Pilates, Barre, Estiramientos, Calentamientos): la colección de Bunny.
 * - Enfoque: el título ("Glúteo · 6 min" → Glutes) y lo que quede en la colección.
 * - Duración: la real del video (los minutos del título se ignoran). Descripción: la de Bunny si la tiene.
 * Nivel, instructora y equipo aún no vienen de Bunny: valores por defecto hasta tener dónde editarlos.
 */

const BUCKETS: DurationBucket[] = [5, 10, 15, 20, 30, 40];
const bucketOf = (min: number) => BUCKETS.reduce((best, b) => (Math.abs(b - min) < Math.abs(best - min) ? b : best));

const TYPE_ES = { pilates: "Pilates", barre: "Barre", warmup: "calentamiento", stretching: "estiramiento" } as const;

/**
 * Nuevas: subidas hasta 3 semanas antes del video más reciente. Se mide contra Bunny y no contra el
 * reloj: así el HTML estático y el navegador siempre coinciden.
 */
const NEW_MS = 21 * 24 * 3600 * 1000;
const latest = Math.max(0, ...bunnyVideos.map((v) => new Date(v.uploadedAt).getTime()));

const used = new Set<string>();
const uniqueSlug = (base: string, id: string) => {
  const slug = used.has(base) ? `${base}-${id.slice(0, 6)}` : base;
  used.add(slug);
  return slug;
};

export const classes: MovementClass[] = bunnyVideos.flatMap((v): MovementClass[] => {
  const { section, path } = placementOf(v);
  if (section !== "movement") return [];
  const kind = typeOf(path[0]) ?? { type: "pilates" as const, style: "pilates-flow" as const };
  const title = prettyTitle(v.title);
  const duration = Math.max(1, Math.round(v.durationSec / 60));
  const focus = focusOf(title, ...path.slice(1));
  const label = TYPE_ES[kind.type];
  return [
    {
      id: `cls-${v.id}`,
      slug: uniqueSlug(slugify(`${title} ${duration} min`), v.id),
      title,
      description: v.description ?? (kind.type === "pilates" || kind.type === "barre" ? `Clase de ${label} de ${duration} minutos.` : `Un ${label} de ${duration} minutos.`),
      videoId: `bunny-${v.id}`,
      instructorId: "mariana",
      type: kind.type,
      style: kind.style,
      duration,
      bucket: bucketOf(duration),
      focus: focus.length ? focus : ["full-body"],
      level: "todos",
      equipment: ["Mat"],
      access: "member",
      isNew: latest - new Date(v.uploadedAt).getTime() < NEW_MS,
      publishedAt: v.uploadedAt.slice(0, 10),
    },
  ];
});

export const classBySlug = (slug: string) => classes.find((c) => c.slug === slug);
