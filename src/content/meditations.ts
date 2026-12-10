import type { Meditation } from "./types";

const mk = (m: Omit<Meditation, "id" | "access" | "publishedAt"> & Partial<Pick<Meditation, "access">>): Meditation => ({
  id: `med-${m.slug}`,
  access: "member",
  publishedAt: "2026-08-01",
  ...m,
});

/**
 * Meditaciones: vacías hasta subir las reales a Bunny (colección "Meditaciones | …"). Las de muestra se
 * quitaron (10-dic-2026). `mk` queda para cuando se conecten.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _mk = mk;
export const meditations: Meditation[] = [];

export const meditationBySlug = (slug: string) => meditations.find((m) => m.slug === slug);
