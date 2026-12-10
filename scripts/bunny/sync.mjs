#!/usr/bin/env node
/**
 * Sincroniza la Video Library de Bunny Stream con src/content/bunny.json (la lee la página /videos).
 *
 * Lo corre la GitHub Action .github/workflows/bunny-sync.yml cada 15 min y a mano (workflow_dispatch).
 * Las colecciones de Bunny son las categorías de la página: Mariana sube cada video a su colección y
 * no hace falta nada más. Solo entran los videos ya procesados (status 4).
 *
 * Variables:
 *   BUNNY_API_KEY       llave de la librería (basta la de solo lectura). Secreto del repo, nunca en código.
 *   BUNNY_LIBRARY_ID    id de la Video Library (público: va en cada URL de embed).
 *   BUNNY_CDN_HOSTNAME  host del CDN de la librería (público: sirve las miniaturas).
 *
 * El archivo no lleva fecha de sincronización: si Bunny no cambió, el JSON queda idéntico y la
 * Action no hace commit ni vuelve a publicar.
 */
import { writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../../src/content/bunny.json", import.meta.url));
const { BUNNY_API_KEY: key, BUNNY_LIBRARY_ID: libraryId, BUNNY_CDN_HOSTNAME: cdnHost } = process.env;

if (!key || !libraryId || !cdnHost) {
  console.error("Faltan BUNNY_API_KEY, BUNNY_LIBRARY_ID o BUNNY_CDN_HOSTNAME.");
  process.exit(1);
}

const API = `https://video.bunnycdn.com/library/${libraryId}`;

async function get(path) {
  const res = await fetch(`${API}${path}`, { headers: { AccessKey: key, accept: "application/json" } });
  if (!res.ok) throw new Error(`Bunny ${res.status} en ${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** Recorre todas las páginas de un listado de Bunny ({ items, totalItems }). */
async function all(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const data = await get(`${path}${sep}page=${page}&itemsPerPage=100`);
    out.push(...data.items);
    if (!data.items.length || out.length >= data.totalItems) return out;
  }
}

/** "Pilates Flow 20 min" → "pilates-flow-20-min" (slug estable para la URL de la categoría). */
const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "sin-nombre";

/** Etiquetas opcionales: metaTag "tags" o "keywords" de Bunny, separadas por coma. */
const tagsOf = (v) =>
  (v.metaTags ?? [])
    .filter((t) => /^(tags?|keywords|etiquetas)$/i.test(t.property ?? ""))
    .flatMap((t) => String(t.value ?? "").split(","))
    .map((t) => t.trim())
    .filter(Boolean);

const descriptionOf = (v) => (v.metaTags ?? []).find((t) => /^(description|descripcion|descripción)$/i.test(t.property ?? ""))?.value?.trim() || undefined;

const [rawCollections, rawVideos] = await Promise.all([all("/collections?orderBy=date"), all("/videos?orderBy=date")]);

const collections = rawCollections
  .map((c) => ({ id: c.guid, slug: slugify(c.name), name: c.name.trim() }))
  .sort((a, b) => a.name.localeCompare(b.name, "es"));
const byId = new Map(collections.map((c) => [c.id, c]));

const videos = rawVideos
  .filter((v) => v.status === 4)
  .map((v) => ({
    id: v.guid,
    title: (v.title ?? "").replace(/\.(mp4|mov|m4v|webm|mkv)$/i, "").trim() || "Sin título",
    description: descriptionOf(v),
    collectionId: byId.has(v.collectionId) ? v.collectionId : null,
    durationSec: Math.round(v.length ?? 0),
    width: v.width ?? null,
    height: v.height ?? null,
    thumbnail: `https://${cdnHost}/${v.guid}/${v.thumbnailFileName || "thumbnail.jpg"}`,
    uploadedAt: v.dateUploaded,
    tags: tagsOf(v),
  }))
  .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

// Solo las colecciones que tienen algún video listo (una colección vacía no es una pestaña útil)
const used = new Set(videos.map((v) => v.collectionId));
const data = { libraryId: String(libraryId), cdnHost, collections: collections.filter((c) => used.has(c.id)), videos };
const json = `${JSON.stringify(data, null, 2)}\n`;

const prev = await readFile(OUT, "utf8").catch(() => "");
if (prev === json) {
  console.log(`Sin cambios: ${videos.length} videos en ${data.collections.length} colecciones.`);
} else {
  await writeFile(OUT, json);
  console.log(`Actualizado: ${videos.length} videos en ${data.collections.length} colecciones (${rawVideos.length - videos.length} aún procesando).`);
}
