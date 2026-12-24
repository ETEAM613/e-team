import type { MetadataRoute } from "next";
import { query } from "@/lib/server/db";
import { migrate } from "@/lib/server/migrate";
import { SITE } from "@/lib/site";
import { TOPICS } from "@/lib/topics";


// Liste des pages publiques pour Google (avec les profils des enseignants validés).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/enseignants", "/cours-en-direct", "/sos", "/binome", "/enfants", "/femmes", "/comment-ca-marche", "/a-propos", "/don", "/devenir-enseignant", "/contact", "/inscription", "/etudier", ...TOPICS.map((t) => `/etudier/${t.slug}`)];
  let teachers: { slug: string }[] = [];
  try {
    await migrate();
    teachers = await query<{ slug: string }>("SELECT slug FROM teacher_profiles WHERE status = 'approved' AND is_demo = 0 AND is_test = 0 AND gender = 'homme'");
  } catch {
    // base indisponible pendant la construction : on publie au moins les pages fixes
  }
  return [
    ...pages.map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...teachers.map((t) => ({ url: `${SITE}/enseignants/${t.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
