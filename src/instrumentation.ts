// Exécuté une fois au démarrage du serveur : met la base de données à jour,
// puis lance chaque heure les prélèvements de parrainage (selon le rythme choisi par chaque parrain).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  const { migrate } = await import("./lib/server/migrate");
  try {
    await migrate();
  } catch (err) {
    console.error("[e-team] échec de la mise à jour de la base :", err);
  }

  // Relance « complétez votre profil » (un seul e-mail, un jour après l'inscription)
  const g = globalThis as { __eteamBilling?: boolean; __eteamReminders?: boolean };
  if (!g.__eteamReminders) {
    g.__eteamReminders = true;
    const { sendProfileReminders } = await import("./lib/server/reminders");
    const remind = () => sendProfileReminders().catch((err) => console.error("[e-team] relances :", err));
    setTimeout(remind, 90_000);
    setInterval(remind, 60 * 60_000);
    // Application mobile : rappel un quart d'heure avant chaque cours
    const { sendLessonReminders } = await import("./lib/server/push");
    setInterval(() => sendLessonReminders().catch((err) => console.error("[e-team] rappels de cours :", err)), 60_000);
    // Messagerie : un e-mail pour les messages restés fermés
    const { sendUnreadMails } = await import("./lib/server/message-mails");
    setInterval(() => sendUnreadMails().catch((err) => console.error("[e-team] e-mails de messagerie :", err)), 20_000);
    // Statistiques : effacement automatique des données de plus de 13 mois (une fois par jour)
    const { purgeOldAnalytics } = await import("./lib/server/analytics");
    const purge = () => purgeOldAnalytics().catch((err) => console.error("[e-team] statistiques :", err));
    setTimeout(purge, 120_000);
    setInterval(purge, 24 * 60 * 60_000);
  }

  if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_AUTO_BILLING === "off") return;
  if (g.__eteamBilling) return;
  g.__eteamBilling = true;
  const { runSponsorBilling } = await import("./lib/server/payments");
  const tick = () => runSponsorBilling().catch((err) => console.error("[e-team] prélèvements :", err));
  setTimeout(tick, 60_000);
  setInterval(tick, 60 * 60_000);
}
