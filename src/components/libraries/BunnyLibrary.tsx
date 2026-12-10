"use client";

import { useEffect, useMemo, useRef, type MouseEvent } from "react";
import { ContentFinder } from "@/components/finder/ContentFinder";
import { useUrlSearch } from "@/components/finder/use-url-search";
import { MediaCard } from "@/components/cards/MediaCard";
import { VideoPlayer } from "@/components/VideoPlayer";
import { Icon } from "@/components/ui/Icon";
import { bunnyCollections, bunnyVideos, collectionOf, toVideo, type BunnyVideo } from "@/content/bunny";
import { minutes } from "@/lib/format";
import { prefersReducedMotion } from "@/lib/motion";

/** Rangos de duración para el filtro (los videos de Bunny traen su duración exacta). */
const DURATION_RANGES = [
  { value: "10", label: "Hasta 10 min", min: 0, max: 10 * 60 + 30 },
  { value: "20", label: "10 a 20 min", min: 10 * 60 + 30, max: 20 * 60 + 30 },
  { value: "40", label: "20 a 40 min", min: 20 * 60 + 30, max: 40 * 60 + 30 },
  { value: "40+", label: "Más de 40 min", min: 40 * 60 + 30, max: Infinity },
] as const;

const meta = (v: BunnyVideo) => [minutes(v.durationSec), collectionOf(v)?.name].filter(Boolean).join(" · ");
const href = (v: BunnyVideo) => `/videos?v=${v.id}`;

/**
 * Cambia ?v= con historial (atrás cierra el video) sin navegar. Una navegación de Next a la misma
 * página no vuelve a pintar este componente, así que se avisa a useUrlSearch con su evento.
 */
function setVideoParam(id: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (id) params.set("v", id);
  else params.delete("v");
  const search = params.toString();
  window.history.pushState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  window.dispatchEvent(new Event("tfc:url-search"));
}

/** Clic en una tarjeta (link a ?v=…): abre el video aquí mismo. Ctrl/⌘-clic sigue abriendo otra pestaña. */
function onCardClick(e: MouseEvent<HTMLDivElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href*='?v=']");
  const id = a && new URL(a.href).searchParams.get("v");
  if (!id) return;
  // En captura y sin propagar: el Link de la tarjeta no llega a navegar
  e.preventDefault();
  e.stopPropagation();
  setVideoParam(id);
}

/**
 * Biblioteca de Bunny Stream: una pestaña por colección de Bunny, filtro de duración (y de etiquetas
 * si los videos las traen), búsqueda por título y etiqueta. Al tocar un video se abre arriba en el
 * mismo player del sitio (?v=<guid> en la URL, para poder compartirlo y volver atrás).
 */
export function BunnyLibrary() {
  const sp = new URLSearchParams(useUrlSearch());
  const selectedId = sp.get("v");
  const selected = selectedId ? bunnyVideos.find((v) => v.id === selectedId) : undefined;
  const stage = useRef<HTMLElement>(null);

  // Al elegir un video, el player queda a la vista (en el celular la grilla está más abajo)
  useEffect(() => {
    if (!selected) return;
    stage.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }, [selected]);

  const tags = useMemo(() => [...new Set(bunnyVideos.flatMap((v) => v.tags))].sort((a, b) => a.localeCompare(b, "es")), []);

  return (
    <>
      {selected && (
        <section ref={stage} aria-label="Video" className="container-x scroll-mt-[var(--header-h)] pt-6 sm:pt-10">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] lg:gap-10">
            <VideoPlayer key={selected.id} video={toVideo(selected)} title={selected.title} contentKey={`bunny:${selected.id}`} label={meta(selected)} />
            <div>
              <h2 className="min-w-0 font-display text-display-xl lg:text-display-lg">{selected.title}</h2>
              {selected.description && <p className="mt-3 text-body-sm leading-relaxed text-ink-muted">{selected.description}</p>}
              {selected.tags.length > 0 && <p className="mt-3 text-body-sm text-ink-muted">{selected.tags.join(" · ")}</p>}
              <button type="button" onClick={() => setVideoParam(null)} className="link-action mt-6 min-h-11 text-ink-muted">
                <Icon name="arrow-left" size={16} />
                Cerrar video
              </button>
            </div>
          </div>
        </section>
      )}
      <div onClickCapture={onCardClick}>
      <ContentFinder
        items={bunnyVideos}
        getKey={(v) => v.id}
        renderItem={(v) => <MediaCard href={href(v)} image={v.thumbnail} title={v.title} meta={meta(v)} aspect="aspect-video" />}
        tabParam="coleccion"
        tabs={[{ value: "", label: "Todos" }, ...bunnyCollections.map((c) => ({ value: c.slug, label: c.name, match: (v: BunnyVideo) => v.collectionId === c.id }))]}
        facets={[
          {
            key: "duration",
            label: "Duración",
            multi: true,
            options: DURATION_RANGES.map(({ value, label }) => ({ value, label })),
            match: (v, vals) => DURATION_RANGES.some((r) => vals.includes(r.value) && v.durationSec >= r.min && v.durationSec < r.max),
          },
          ...(tags.length
            ? [{ key: "tag", label: "Etiquetas", multi: true, options: tags.map((t) => ({ value: t, label: t })), match: (v: BunnyVideo, vals: string[]) => vals.some((t) => v.tags.includes(t)) }]
            : []),
        ]}
        search={(v, q) => {
          const s = q.toLowerCase();
          return v.title.toLowerCase().includes(s) || v.tags.some((t) => t.toLowerCase().includes(s)) || (collectionOf(v)?.name.toLowerCase().includes(s) ?? false);
        }}
        searchPlaceholder="Buscar video"
        sorts={[
          { value: "new", label: "Más nuevos", cmp: (a, b) => b.uploadedAt.localeCompare(a.uploadedAt) },
          { value: "short", label: "Más cortos", cmp: (a, b) => a.durationSec - b.durationSec },
          { value: "long", label: "Más largos", cmp: (a, b) => b.durationSec - a.durationSec },
        ]}
        noun={["video", "videos"]}
        gridClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      />
      </div>
    </>
  );
}
