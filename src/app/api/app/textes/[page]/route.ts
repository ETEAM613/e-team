import { json, open, options } from "@/lib/server/app-api";
import { APP_PAGES } from "@/lib/server/app-pages";
import { LEGAL } from "@/lib/legal";

export const OPTIONS = options;

/** Pages d'information et textes légaux, lisibles sans compte. */
export const GET = open<{ page: string }>(async (_request, { page }) => {
  const pages: Record<string, object> = { ...APP_PAGES, ...LEGAL };
  return Object.hasOwn(pages, page) ? json(pages[page]) : json({ error: "Cette page n'existe pas." }, 404);
});
