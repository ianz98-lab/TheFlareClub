import data from "./bunny.json";
import type { Video } from "./types";

/**
 * Videos de Bunny Stream. bunny.json lo genera scripts/bunny/sync.mjs (GitHub Action bunny-sync, a mano):
 * no se edita a mano. Las colecciones de Bunny son las categorías de /videos.
 */

export interface BunnyCollection {
  id: string;
  slug: string;
  name: string;
}

export interface BunnyVideo {
  id: string;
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
  libraryId: string;
  cdnHost: string;
  collections: BunnyCollection[];
  videos: BunnyVideo[];
}

const bunny = data as BunnyData;

export const bunnyCollections: BunnyCollection[] = bunny.collections;
export const bunnyVideos: BunnyVideo[] = bunny.videos;

const collectionById = new Map(bunnyCollections.map((c) => [c.id, c]));
export const collectionOf = (v: BunnyVideo): BunnyCollection | undefined => (v.collectionId ? collectionById.get(v.collectionId) : undefined);

/** El video de Bunny con la forma de Video del sitio, para el mismo VideoPlayer de todas las secciones. */
export const toVideo = (v: BunnyVideo): Video => ({
  id: `bunny-${v.id}`,
  provider: "bunny",
  providerId: `${bunny.libraryId}/${v.id}`,
  durationSec: v.durationSec,
  thumbnail: v.thumbnail,
  kind: "library",
});
