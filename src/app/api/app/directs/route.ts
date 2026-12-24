import { json, options, withVisitor } from "@/lib/server/app-api";
import { liveCard } from "@/lib/server/app-cards";
import { upcomingLives } from "@/lib/server/live";

export const OPTIONS = options;

/** Programme des cours en direct (celui des hommes ou celui des femmes). */
export const GET = withVisitor(async (user) => json({ lives: user?.isTest ? [] : (await upcomingLives(user)).map(liveCard) }));
