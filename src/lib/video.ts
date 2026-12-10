import { useEffect, useEffectEvent, type RefObject } from "react";
import type { Video } from "@/content/types";
import { BRAND_COLORS } from "@/components/ui/tokens";

/** Controles del player de Vimeo en el terracota de la marca (sin #). */
const VIMEO_COLOR = BRAND_COLORS.accentInk.slice(1);

/**
 * URL de embed según proveedor. El sitio nunca aloja video: solo embebe.
 * Vimeo privado: usar "Ocultar de Vimeo" + dominio permitido en la cuenta. `api=1`: el player avisa
 * sus eventos por postMessage (useVimeoEvents).
 */
export function embedUrl(video: Video, autoplay = false): string {
  const ap = autoplay ? 1 : 0;
  switch (video.provider) {
    case "vimeo":
      return `https://player.vimeo.com/video/${video.providerId}?autoplay=${ap}&title=0&byline=0&portrait=0&color=${VIMEO_COLOR}&dnt=1&api=1`;
    case "mux":
      return `https://stream.mux.com/${video.providerId}.m3u8`;
    case "youtube":
      return `https://www.youtube-nocookie.com/embed/${video.providerId}?autoplay=${ap}&rel=0&modestbranding=1`;
    case "bunny":
      return bunnyEmbedUrl(video.providerId, autoplay);
  }
}

/**
 * Player de Bunny Stream. `providerId` = "<libraryId>/<videoGuid>" (ver src/content/bunny.ts).
 *
 * De pago (Fase 2): activar "Embed view token authentication" en la librería y pasar `signed`, que
 * calcula un servidor (Supabase Edge Function o similar) con la llave de token, nunca el navegador:
 *   token = sha256_hex(TOKEN_KEY + videoGuid + expires), expires = unix (p. ej. ahora + 2 h).
 * Lo demás del player no cambia.
 */
export function bunnyEmbedUrl(providerId: string, autoplay = false, signed?: { token: string; expires: number }): string {
  const q = new URLSearchParams({ autoplay: String(autoplay), preload: "true", responsive: "true" });
  if (signed) {
    q.set("token", signed.token);
    q.set("expires", String(signed.expires));
  }
  return `https://iframe.mediadelivery.net/embed/${providerId}?${q}`;
}

/** Solo mensajes del player de Vimeo (no "algo-vimeo.com"). */
export const isVimeoOrigin = (origin: string) => {
  try {
    return /(^|\.)vimeo\.com$/.test(new URL(origin).hostname);
  } catch {
    return false;
  }
};

/** Eventos del player de Vimeo que usan los players del sitio. */
export type VimeoEvent = "play" | "ended";

/**
 * Escucha los eventos del player de Vimeo (Player API por postMessage) del iframe `frame` mientras
 * `active`. Cuando el player avisa "ready", se suscribe a cada evento que tenga handler. Solo atiende
 * a ese iframe (puede haber otro player en la página) y siempre llama a la versión más reciente de
 * los handlers. Lo comparten VideoPlayer y RoutinePlayer.
 */
export function useVimeoEvents(frame: RefObject<HTMLIFrameElement | null>, handlers: Partial<Record<VimeoEvent, () => void>>, active = true) {
  const subscribed = useEffectEvent(() => (Object.keys(handlers) as VimeoEvent[]).filter((k) => handlers[k]));
  const emit = useEffectEvent((event: VimeoEvent) => handlers[event]?.());

  useEffect(() => {
    if (!active) return;
    const onMessage = (e: MessageEvent) => {
      const win = frame.current?.contentWindow;
      if (!win || e.source !== win || !isVimeoOrigin(e.origin)) return;
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (data?.event === "ready") {
          for (const value of subscribed()) win.postMessage(JSON.stringify({ method: "addEventListener", value }), e.origin);
          return;
        }
        if (data?.event === "play" || data?.event === "ended") emit(data.event);
      } catch {}
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [active, frame]);
}
