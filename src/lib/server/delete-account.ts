import "server-only";
import { pool, query } from "./db";
import { adminEmails, notify, siteUrl } from "./mail";
import { stripe, stripeEnabled } from "./stripe";
import type { CurrentUser } from "./auth";
import { pushTeam } from "./push-team";

// Suppression d'un compte par la personne elle-même.
// Les données personnelles sont effacées. La ligne du compte reste, vidée de toute identité, pour ne pas casser
// l'historique des autres (cours passés). Les dons et reçus fiscaux sont gardés : c'est une obligation légale.

export const DELETED_DOMAIN = "@supprime.invalid";

const fmt = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);

/** Arrête les dons mensuels du compte. Une erreur remonte : on ne supprime jamais un compte qui serait encore débité. */
async function stopMonthlyDonations(userId: string) {
  const subs = await query<{ stripe_id: string }>(
    "SELECT DISTINCT stripe_id FROM donations WHERE user_id = ? AND kind = 'don_mensuel' AND stripe_id LIKE 'sub\\_%'",
    [userId],
  );
  for (const { stripe_id } of subs) {
    try {
      const s = await stripe<{ status: string; cancel_at_period_end: boolean }>("GET", `subscriptions/${stripe_id}`);
      if (s.status === "canceled" || s.status === "incomplete" || s.status === "incomplete_expired" || s.cancel_at_period_end) continue;
      await stripe("POST", `subscriptions/${stripe_id}`, { cancel_at_period_end: true });
    } catch (err) {
      if ((err as { code?: string }).code === "resource_missing") continue;
      throw err;
    }
  }
}

async function forgetCard(userId: string) {
  const [u] = await query<{ stripe_customer_id: string | null }>("SELECT stripe_customer_id FROM users WHERE id = ?", [userId]);
  if (!u?.stripe_customer_id || !stripeEnabled()) return;
  const list = await stripe<{ data: { id: string }[] }>("GET", "payment_methods", { customer: u.stripe_customer_id, type: "card" });
  for (const pm of list.data) await stripe("POST", `payment_methods/${pm.id}/detach`);
}

export async function deleteAccount(user: CurrentUser) {
  await stopMonthlyDonations(user.id);
  // La carte n'est plus jamais utilisée (compte vidé plus bas) ; on demande en plus à Stripe de l'oublier
  await forgetCard(user.id).catch((err) => console.error("[e-team] suppression de compte, carte :", err));

  const [profile] = await query<{ id: string; display_name: string }>("SELECT id, display_name FROM teacher_profiles WHERE user_id = ?", [user.id]);
  const code = user.id.slice(0, 4);

  // Personnes à prévenir, relevées avant l'effacement
  const lessons = await query<{ id: string; starts_at: Date; email: string; first_name: string; tz: string }>(
    `SELECT l.id, l.starts_at, o.email, o.first_name, IF(l.student_id = ?, t.timezone, l.student_timezone) AS tz
       FROM lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id
       JOIN users o ON o.id = IF(l.student_id = ?, t.user_id, l.student_id)
      WHERE (l.student_id = ? OR t.user_id = ?) AND l.status = 'booked' AND l.starts_at > UTC_TIMESTAMP()`,
    [user.id, user.id, user.id, user.id],
  );
  const lives = profile
    ? await query<{ title: string; email: string; first_name: string }>(
        `SELECT c.title, u.email, u.first_name FROM live_courses c JOIN live_registrations r ON r.live_id = c.id JOIN users u ON u.id = r.user_id
          WHERE c.teacher_profile_id = ? AND c.status = 'approved' AND c.starts_at > UTC_TIMESTAMP()`,
        [profile.id],
      )
    : [];
  const [{ given }] = profile
    ? await query<{ given: number }>(
        "SELECT COUNT(*) AS given FROM lessons WHERE teacher_profile_id = ? AND status = 'booked' AND starts_at < UTC_TIMESTAMP() AND starts_at >= DATE_FORMAT(UTC_DATE() - INTERVAL 1 MONTH, '%Y-%m-01')",
        [profile.id],
      )
    : [{ given: 0 }];

  // Tout ou rien
  const conn = await pool().getConnection();
  try {
    await conn.beginTransaction();
    const run = (sql: string, params: string[]) => conn.execute(sql, params);
    const id = user.id;
    await run(
      `UPDATE lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id SET l.status = 'cancelled', l.cancelled_by = ?
        WHERE (l.student_id = ? OR t.user_id = ?) AND l.status = 'booked' AND l.starts_at > UTC_TIMESTAMP()`,
      [id, id, id],
    );
    await run("UPDATE sos_requests SET status = IF(status = 'open', 'cancelled', status), question = '' WHERE student_id = ?", [id]);
    await run("UPDATE lesson_feedback SET comment = '' WHERE student_id = ?", [id]);
    await run("DELETE FROM messages WHERE sender_id = ?", [id]);
    await run("DELETE FROM conversations WHERE team_for = ?", [id]);
    await run(
      `DELETE c FROM conversations c LEFT JOIN teacher_profiles t ON t.id = c.teacher_profile_id
        WHERE (c.student_id = ? OR t.user_id = ? OR c.peer_id = ?) AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id)`,
      [id, id, id],
    );
    for (const sql of [
      "DELETE FROM children WHERE parent_id = ?",
      "DELETE FROM binome_requests WHERE user_id = ?",
      "DELETE FROM live_registrations WHERE user_id = ?",
      "DELETE FROM user_blocks WHERE blocker_id = ?",
      "DELETE FROM user_blocks WHERE blocked_id = ?",
      "DELETE FROM password_resets WHERE user_id = ?",
      "DELETE FROM sessions WHERE user_id = ?",
      "DELETE FROM analytics_events WHERE user_id = ?",
      "DELETE FROM analytics_visits WHERE user_id = ?",
      "DELETE FROM analytics_visitors WHERE user_id = ?",
    ])
      await run(sql, [id]);
    if (profile) {
      await run("DELETE FROM teacher_availability WHERE teacher_profile_id = ?", [profile.id]);
      await run("DELETE FROM availability_days WHERE teacher_profile_id = ?", [profile.id]);
      await run("UPDATE live_courses SET status = 'cancelled' WHERE teacher_profile_id = ? AND status IN ('pending','approved') AND starts_at > UTC_TIMESTAMP()", [profile.id]);
      await run(
        `UPDATE teacher_profiles SET status = 'rejected', slug = ?, display_name = ?, title = '', headline = '', bio = '', country = '', experience = '[]',
                photo = NULL, phone = NULL, admin_note = NULL, available_now = 0 WHERE id = ?`,
        [`supprime-${profile.id}`, `Enseignant supprimé (${code})`, profile.id],
      );
    }
    await run(
      `UPDATE users SET email = ?, password_hash = '!', first_name = 'Compte', last_name = 'supprimé', status = 'suspended', deleted_at = UTC_TIMESTAMP(),
              sos_opt_in = 0, engagement = 'none', sponsor_tier = NULL, sponsored_minutes = 0, plan_kind = NULL, plan_note = NULL, sponsor_request = NULL, stripe_customer_id = NULL, card_label = NULL,
              phone = NULL, city = NULL, languages = NULL, photo = NULL, timezone = 'Europe/Paris', profile_reminder_sent = 1, choice_email_sent = 1 WHERE id = ?`,
      [`${id}${DELETED_DOMAIN}`, id],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const who = profile?.display_name ?? user.firstName;
  for (const l of lessons)
    await notify(
      l.email,
      "Cours annulé",
      `Bonjour ${l.first_name},\n\nLe cours du ${fmt(new Date(l.starts_at), l.tz)} avec ${who} est annulé : cette personne a quitté e-team.\n\nL'équipe e-team`,
    );
  for (const l of lives)
    await notify(l.email, `Cours en direct annulé : ${l.title}`, `Bonjour ${l.first_name},\n\nLe cours en direct « ${l.title} » avec ${who} est annulé. Nous sommes désolés.\n\nL'équipe e-team`);
  pushTeam(profile ? "Un enseignant a supprimé son compte" : "Un compte est supprimé", "/admin", { body: who, test: user.isTest });
  if (profile && !user.isTest)
    await notify(
      adminEmails(),
      `Un enseignant a supprimé son compte : ${who}`,
      `${who} a supprimé son compte.\n\nCours passés depuis le début du mois dernier : ${given}. Vérifiez s'il reste des cours à lui régler.\nDans l'administration, il apparaît sous le nom « Enseignant supprimé (${code}) ».\n\n${siteUrl()}/admin`,
    );
  await notify(
    user.email,
    "Votre compte e-team est supprimé",
    `Bonjour ${user.firstName},\n\nVotre compte e-team et vos informations personnelles sont supprimés. Vos dons mensuels et votre parrainage faits depuis ce compte sont arrêtés.\n\nSeuls vos éventuels dons et reçus fiscaux sont gardés, car la loi nous y oblige.\n\nSi ce n'est pas vous, écrivez-nous vite : contact@e-team.fr\n\nMerci d'avoir étudié avec nous,\nL'équipe e-team`,
  );
}
