import PageHero from "@/components/PageHero";

/** Mise en page commune des pages légales (mentions, confidentialité, conditions). */
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <PageHero eyebrow="Informations légales" title={title} text={`Dernière mise à jour : ${updated}`} gradient="from-ink via-slate-800 to-brand-900" />
      <article className="container-page max-w-3xl py-14 text-[15px] leading-relaxed text-ink/85 [&_a]:font-semibold [&_a]:text-brand-700 [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:text-ink [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </article>
    </>
  );
}
