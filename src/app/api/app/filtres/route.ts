import { json, options, withUser } from "@/lib/server/app-api";
import { LANGUAGES, MOMENTS } from "@/lib/data";
import { catalogsFor, DAYS, LEVELS } from "@/lib/teacher-filters";

export const OPTIONS = options;

/** Choix proposés dans les filtres de la recherche (matières selon le compte). */
export const GET = withUser(async (user) => json({ catalogs: catalogsFor(user.gender), levels: LEVELS, languages: LANGUAGES, days: DAYS, moments: MOMENTS }));
