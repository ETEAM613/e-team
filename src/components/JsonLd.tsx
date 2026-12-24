/** Informations pour Google (invisibles à l'écran, format officiel schema.org). Elles doivent toujours dire la même chose que la page. */
export default function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }} />;
}
