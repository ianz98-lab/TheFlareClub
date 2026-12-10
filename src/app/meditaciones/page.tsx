import { PageHero } from "@/components/PageHero";
import { RevealHeading } from "@/components/motion/Reveal";
import { meditations } from "@/content/meditations";
import { MeditationFinder } from "@/components/finder/finders";
import { MEDITATIONS } from "@/content/site";
import { MEDITATION_PHOTOS } from "@/content/media";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Meditaciones", description: MEDITATIONS.description, path: "/meditaciones", image: MEDITATION_PHOTOS[0] });

export default function MeditacionesPage() {
  return (
    <>
      {/* Sin eyebrow: repetiría el título ("Meditaciones") */}
      <PageHero compact title={MEDITATIONS.title} description={MEDITATIONS.description} image={MEDITATION_PHOTOS[0].src} />
      {/* Sin Suspense: el catálogo viene completo en el HTML y los filtros de la URL se aplican al hidratar */}
      {meditations.length > 0 ? (
        <MeditationFinder />
      ) : (
        <section className="container-x pb-16 pt-6 sm:pb-24 sm:pt-10">
          <div className="rule pt-8 sm:pt-10">
            <RevealHeading className="max-w-[22ch] font-display text-display-lg">{MEDITATIONS.empty.title}</RevealHeading>
            <p className="mt-5 max-w-md text-base leading-relaxed text-ink-muted sm:text-lead">{MEDITATIONS.empty.description}</p>
          </div>
        </section>
      )}
    </>
  );
}
