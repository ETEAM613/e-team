import Link from "next/link";
import PageHero from "@/components/PageHero";
import type { LegalText } from "@/lib/legal";

/** Gras et liens d'un texte légal. */
function Rich({ text }: { text: string }) {
  return text.split(/(\*\*.+?\*\*|\[.+?\]\(.+?\))/).map((part, i) => {
    const link = /^\[(.+)\]\((.+)\)$/.exec(part);
    if (link) return link[2].startsWith("/") ? <Link key={i} href={link[2]}>{link[1]}</Link> : <a key={i} href={link[2]}>{link[1]}</a>;
    return part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part;
  });
}

/** Mise en page commune des pages légales (mentions, confidentialité, conditions). */
export default function LegalPage({ text }: { text: LegalText }) {
  return (
    <>
      <PageHero eyebrow="Informations légales" title={text.title} text={`Dernière mise à jour : ${text.updated}`} gradient="from-ink via-slate-800 to-brand-900" />
      <article className="container-page max-w-3xl py-14 text-[15px] leading-relaxed text-ink/85 [&_a]:font-semibold [&_a]:text-brand-700 [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:text-ink [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        {text.blocks.map((b, i) =>
          "h2" in b ? <h2 key={i}>{b.h2}</h2> : "p" in b ? <p key={i}><Rich text={b.p} /></p> : <ul key={i}>{b.list.map((x) => <li key={x}><Rich text={x} /></li>)}</ul>,
        )}
      </article>
    </>
  );
}
