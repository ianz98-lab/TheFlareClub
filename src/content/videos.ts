import { EVENT_GALLERIES, MEDITATION_PHOTOS, STUDIO_PHOTOS } from "./media";
import { bunnyVideos, toVideo } from "./bunny";
import type { Photo, Video } from "./types";

/**
 * Assets de video. Los providerId son placeholders (Vimeo) hasta subir los reales: van con
 * `placeholder: true` y el player muestra un aviso en vez de la pantalla de error de Vimeo.
 * Un mismo video puede usarse en varias clases, lecciones o como warm-up compartido.
 *
 * Miniaturas (mientras no haya portadas de Vimeo): fotos reales de clases y eventos, cada una
 * con su punto focal de media.ts. Reglas: una foto por clase en lo posible (las pocas que se
 * repiten nunca quedan contiguas en Movement, con ningún orden ni pestaña); sin la foto de
 * portada de Inicio; sin cuadros donde se vea un letrero de salida.
 */
const ev = (slug: string, n: number): Photo => {
  const photo = EVENT_GALLERIES[slug]?.[n - 1];
  if (!photo) throw new Error(`Foto no encontrada: ${slug} ${n}`);
  return photo;
};

const T = {
  ...STUDIO_PHOTOS,
  // Eventos: clase en movimiento
  charmsNino: ev("pilates-charms-sep-2026", 1),
  charmsBrazos: ev("pilates-charms-sep-2026", 7),
  charmsRodillas: ev("pilates-charms-sep-2026", 8),
  paintPiernas: ev("pilates-paint-jul-2026", 9),
  paintPerro: ev("pilates-paint-jul-2026", 10),
  mindEstocada: ev("pilates-mindfulness-may-2026", 1),
  mindRodillas: ev("pilates-mindfulness-may-2026", 2),
  mindArriba: ev("pilates-mindfulness-may-2026", 3),
  mindCruz: ev("pilates-mindfulness-may-2026", 4),
  mindNino: ev("pilates-mindfulness-may-2026", 5),
  bwPuente: ev("pilates-breathwork-abr-2026", 1),
  visArriba: ev("pilates-vision-board-mar-2026", 1),
  visLateral: ev("pilates-vision-board-mar-2026", 2),
  visAbdomen: ev("pilates-vision-board-mar-2026", 7),
  jouPatada: ev("pilates-journaling-feb-2026", 2),
  // Eventos: meditación, talleres y pausas
  charmsMedita: ev("pilates-charms-sep-2026", 5),
  paintCuencos: ev("pilates-paint-jul-2026", 1),
  bwAudifonos: ev("pilates-breathwork-abr-2026", 7),
  visTaller: ev("pilates-vision-board-mar-2026", 4),
  visMedita: ev("pilates-vision-board-mar-2026", 5),
  visMatcha: ev("pilates-vision-board-mar-2026", 6),
  visSnack: ev("pilates-vision-board-mar-2026", 8),
  jouEscribe: ev("pilates-journaling-feb-2026", 1),
  jouSonrie: ev("pilates-journaling-feb-2026", 3),
  jouVentanal: ev("pilates-journaling-feb-2026", 5),
  // Sección de meditaciones (MEDITATION_PHOTOS[0] es la portada de /meditaciones: no se repite abajo)
  med2: MEDITATION_PHOTOS[1],
  med3: MEDITATION_PHOTOS[2],
  med4: MEDITATION_PHOTOS[3],
  med5: MEDITATION_PHOTOS[4],
  med6: MEDITATION_PHOTOS[5],
} satisfies Record<string, Photo>;

const v = (id: string, kind: Video["kind"], durationSec: number, thumb: Photo): Video => ({
  id,
  provider: "vimeo",
  providerId: `9${id.replace(/\D/g, "").padStart(8, "0")}`,
  durationSec,
  thumbnail: thumb.src,
  thumbnailFocal: thumb.focal,
  kind,
  placeholder: true,
});

/**
 * Videos de muestra que quedan: solo los de Cursos y Charlas, que hoy no se ven en la web (Cursos
 * está "Próximamente" y ninguna charla está publicada). Los reales llegan de Bunny.
 */
const samples: Video[] = [
  // ---- Lecciones de cursos (la portada de cada curso, ver courses.ts) ----
  v("l-21-01", "lesson", 12 * 60, T.gorra),
  v("l-21-02", "lesson", 9 * 60, T.gorra),
  v("l-21-03", "lesson", 14 * 60, T.gorra),
  v("l-pil-01", "lesson", 8 * 60, T.estocada),
  v("l-pil-02", "lesson", 11 * 60, T.estocada),
  v("l-hab-01", "lesson", 10 * 60, T.jouVentanal),
  v("l-hab-02", "lesson", 13 * 60, T.jouVentanal),
  v("l-jour-01", "lesson", 7 * 60, T.jouEscribe),

  // ---- Charlas ----
  v("t-nutri", "talk", 42 * 60, T.visMatcha),
  v("t-auto", "talk", 38 * 60, T.charla),
  v("t-fin", "talk", 45 * 60, T.visTaller),
  v("t-sueno", "talk", 35 * 60, T.bwAudifonos),
  v("t-hab", "talk", 40 * 60, T.visSnack),
];

export const videos: Video[] = [...samples, ...bunnyVideos.map(toVideo)];

export const videoById = (id: string): Video => {
  const found = videos.find((x) => x.id === id);
  if (!found) throw new Error(`Video no encontrado: ${id}`);
  return found;
};
