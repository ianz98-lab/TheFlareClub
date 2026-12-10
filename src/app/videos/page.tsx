import { PageHero } from "@/components/PageHero";
import { RevealHeading } from "@/components/motion/Reveal";
import { BunnyLibrary } from "@/components/libraries/BunnyLibrary";
import { bunnyVideos } from "@/content/bunny";
import { STUDIO_PHOTOS } from "@/content/media";
import { VIDEO_LIBRARY } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

const HERO = STUDIO_PHOTOS.instructora;

/** En prueba: fuera del menú y sin indexar hasta definir dónde vive cada colección de Bunny. */
export const metadata = { ...pageMetadata({ title: VIDEO_LIBRARY.title, description: VIDEO_LIBRARY.description, path: "/videos", image: HERO }), robots: { index: false, follow: false } };

/**
 * Videos: la Video Library de Bunny Stream (src/content/bunny.json, sincronizada cada 15 min por la
 * GitHub Action bunny-sync). Las colecciones de Bunny son las pestañas.
 */
export default function VideosPage() {
  return (
    <>
      <PageHero compact title={VIDEO_LIBRARY.title} description={VIDEO_LIBRARY.description} image={HERO} />
      {bunnyVideos.length > 0 ? (
        <BunnyLibrary />
      ) : (
        <section className="container-x pb-16 pt-6 sm:pb-24 sm:pt-10">
          <div className="rule pt-8 sm:pt-10">
            <RevealHeading className="max-w-[22ch] font-display text-display-lg">{VIDEO_LIBRARY.empty.title}</RevealHeading>
            <p className="mt-5 max-w-md text-base leading-relaxed text-ink-muted sm:text-lead">{VIDEO_LIBRARY.empty.description}</p>
          </div>
        </section>
      )}
    </>
  );
}
