import data from "./bunny.json";
import type { Video } from "./types";

/**
 * Videos de Bunny Stream. bunny.json lo genera scripts/bunny/sync.mjs: no se edita a mano.
 * Una librería de Bunny por sección (Movement, Cursos…); sus colecciones son los tipos (Pilates, Barre…).
 */

export type Section = "movement" | "meditaciones" | "charlas" | "cursos";

export interface BunnyLibrary {
  id: string;
  section: Section;
  name: string;
}

export interface BunnyCollection {
  id: string;
  libraryId: string;
  slug: string;
  name: string;
}

export interface BunnyVideo {
  id: string;
  libraryId: string;
  title: string;
  description?: string;
  collectionId: string | null;
  durationSec: number;
  width: number | null;
  height: number | null;
  thumbnail: string;
  uploadedAt: string;
  tags: string[];
}

interface BunnyData {
  libraries: BunnyLibrary[];
  collections: BunnyCollection[];
  videos: BunnyVideo[];
}

const bunny = data as BunnyData;

export const bunnyLibraries: BunnyLibrary[] = bunny.libraries;
export const bunnyCollections: BunnyCollection[] = bunny.collections;
export const bunnyVideos: BunnyVideo[] = bunny.videos;

const collectionById = new Map(bunnyCollections.map((c) => [c.id, c]));
export const collectionOf = (v: BunnyVideo): BunnyCollection | undefined => (v.collectionId ? collectionById.get(v.collectionId) : undefined);

const libraryById = new Map(bunnyLibraries.map((l) => [l.id, l]));
export const libraryOf = (v: BunnyVideo): BunnyLibrary | undefined => libraryById.get(v.libraryId);

/** El video de Bunny con la forma de Video del sitio, para el mismo VideoPlayer de todas las secciones. */
export const toVideo = (v: BunnyVideo): Video => ({
  id: `bunny-${v.id}`,
  provider: "bunny",
  providerId: `${v.libraryId}/${v.id}`,
  durationSec: v.durationSec,
  thumbnail: v.thumbnail,
  kind: "library",
});
