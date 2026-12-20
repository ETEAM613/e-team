import "server-only";
import { execute, query } from "./db";
import { notify, siteUrl } from "./mail";

/**
 * Un jour après l'inscription, si l'élève n'a pas encore rempli son profil,
 * un seul e-mail l'invite à le compléter (tout reste facultatif).
 */
export async function sendProfileReminders() {
  const rows = await query<{ id: string; email: string; first_name: string }>(
    `SELECT id, email, first_name FROM users
      WHERE role IN ('eleve','parent') AND status = 'active'
        AND profile_saved_at IS NULL AND profile_reminder_sent = 0
        AND created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY
      LIMIT 50`,
  );
  for (const u of rows) {
    await execute("UPDATE users SET profile_reminder_sent = 1 WHERE id = ?", [u.id]);
    await notify(
      u.email,
      "Finissez votre inscription sur e-team (1 minute)",
      `Bonjour ${u.first_name},

Bienvenue encore sur e-team ! Pour que vos enseignants vous connaissent mieux, vous pouvez compléter votre profil :

- le pays et la ville où vous habitez (pour voir les cours à votre heure),
- votre téléphone (jamais affiché),
- les langues que vous parlez,
- une photo, si vous le souhaitez.

Tout est facultatif, remplissez seulement ce que vous voulez :
${siteUrl()}/mon-compte#profil

À très vite,
L'équipe e-team`,
    );
  }
}
