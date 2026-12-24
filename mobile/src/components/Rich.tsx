import { openPath } from "@/lib/links";
import { C, F } from "@/lib/theme";
import { T } from "./ui";

/** Texte du site avec **gras** et [liens](/adresse). */
export default function Rich({ text }: { text: string }) {
  return (
    <T>
      {text.split(/(\*\*.+?\*\*|\[.+?\]\(.+?\))/).map((part, i) => {
        const link = /^\[(.+)\]\((.+)\)$/.exec(part);
        if (link) return <T key={i} accessibilityRole="link" color={C.brand700} style={{ fontFamily: F.bold, textDecorationLine: "underline" }} onPress={() => openPath(link[2])}>{link[1]}</T>;
        return part.startsWith("**") ? <T key={i} style={{ fontFamily: F.bold }}>{part.slice(2, -2)}</T> : part;
      })}
    </T>
  );
}
