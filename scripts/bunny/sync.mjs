#!/usr/bin/env node
/**
 * Sincroniza las Video Libraries de Bunny Stream con src/content/bunny.json (lo leen Movement y /videos).
 *
 * Organización en Bunny (Ian, 10-dic): una librería por sección del sitio (Movement, Cursos,
 * Meditaciones, Charlas); dentro, una colección por tipo (Pilates, Barre, Estiramientos, Calentamientos;
 * en Cursos, una por curso); el título del video dice qué es ("Abs · 7 min"). La duración que muestra el
 * sitio es siempre la real del video, no la del título. Solo entran los videos procesados (status 4).
 *
 * Las librerías y su sección están en scripts/bunny/libraries.json (datos públicos).
 * Llaves (nunca en código, el repo es público), en variables de entorno:
 *   BUNNY_ACCOUNT_KEY  API key de la cuenta: con ella el sync pide la llave de solo lectura de cada librería
 *   BUNNY_KEYS     JSON { "<libraryId>": "<llave>" } con la llave de cada librería (basta la de solo lectura)
 *   BUNNY_API_KEY  alternativa: una sola llave para todas (sirve mientras haya una sola librería)
 *
 * El archivo no lleva fecha de sincronización: si Bunny no cambió, el JSON queda idéntico.
 */
import { writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../../src/content/bunny.json", import.meta.url));
const CONFIG = fileURLToPath(new URL("./libraries.json", import.meta.url));
const { libraries } = JSON.parse(await readFile(CONFIG, "utf8"));
const keys = process.env.BUNNY_KEYS ? JSON.parse(process.env.BUNNY_KEYS) : {};
if (process.env.BUNNY_ACCOUNT_KEY) {
  for (const l of libraries) {
    if (keys[l.id]) continue;
    const res = await fetch(`https://api.bunny.net/videolibrary/${l.id}`, { headers: { AccessKey: process.env.BUNNY_ACCOUNT_KEY, accept: "application/json" } });
    if (!res.ok) throw new Error(`Bunny ${res.status} al leer la librería ${l.name} (${l.id})`);
    keys[l.id] = (await res.json()).ReadOnlyApiKey;
  }
}
const keyOf = (id) => keys[id] ?? process.env.BUNNY_API_KEY;

const missing = libraries.filter((l) => !keyOf(l.id));
if (missing.length) {
  console.error(`Falta la llave de: ${missing.map((l) => `${l.name} (${l.id})`).join(", ")}. Usa BUNNY_ACCOUNT_KEY, BUNNY_KEYS o BUNNY_API_KEY.`);
  process.exit(1);
}

async function get(libraryId, path) {
  const res = await fetch(`https://video.bunnycdn.com/library/${libraryId}${path}`, { headers: { AccessKey: keyOf(libraryId), accept: "application/json" } });
  if (!res.ok) throw new Error(`Bunny ${res.status} en ${libraryId}${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** Recorre todas las páginas de un listado de Bunny ({ items, totalItems }). */
async function all(libraryId, path) {
  const out = [];
  for (let page = 1; ; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const data = await get(libraryId, `${path}${sep}page=${page}&itemsPerPage=100`);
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

const collections = [];
const videos = [];
let processing = 0;

for (const lib of libraries) {
  const [rawCollections, rawVideos] = await Promise.all([all(lib.id, "/collections?orderBy=date"), all(lib.id, "/videos?orderBy=date")]);
  const ids = new Set(rawCollections.map((c) => c.guid));
  processing += rawVideos.filter((v) => v.status !== 4).length;
  collections.push(...rawCollections.map((c) => ({ id: c.guid, libraryId: lib.id, slug: slugify(c.name), name: c.name.trim() })));
  videos.push(
    ...rawVideos
      .filter((v) => v.status === 4)
      .map((v) => ({
        id: v.guid,
        libraryId: lib.id,
        title: (v.title ?? "").replace(/\.(mp4|mov|m4v|webm|mkv)$/i, "").trim() || "Sin título",
        description: v.description?.trim() || descriptionOf(v),
        collectionId: ids.has(v.collectionId) ? v.collectionId : null,
        durationSec: Math.round(v.length ?? 0),
        width: v.width ?? null,
        height: v.height ?? null,
        thumbnail: v.thumbnailUrl ?? "",
        uploadedAt: v.dateUploaded,
        tags: tagsOf(v),
      })),
  );
}

collections.sort((a, b) => a.name.localeCompare(b.name, "es"));
videos.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

// Solo las colecciones que tienen algún video listo (una colección vacía no es una pestaña útil)
const used = new Set(videos.map((v) => v.collectionId));
const data = {
  libraries: libraries.map(({ id, section, name }) => ({ id, section, name })),
  collections: collections.filter((c) => used.has(c.id)),
  videos,
};
const json = `${JSON.stringify(data, null, 2)}\n`;

const prev = await readFile(OUT, "utf8").catch(() => "");
const summary = `${videos.length} videos en ${data.collections.length} colecciones de ${libraries.length} librería(s)`;
if (prev === json) {
  console.log(`Sin cambios: ${summary}.`);
} else {
  await writeFile(OUT, json);
  console.log(`Actualizado: ${summary} (${processing} aún procesando).`);
}
