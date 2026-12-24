import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "./auth";
import { execute, query } from "./db";
import { TEST_DOMAIN } from "./mail";

// Comptes de démonstration pour les équipes de vérification d'Apple et de Google.
// Ils vivent à part : ils ne voient que l'enseignant de démonstration, et personne d'autre ne les voit.

const STUDENT = `eleve${TEST_DOMAIN}`;
const TEACHER = `enseignant${TEST_DOMAIN}`;

async function upsertUser(email: string, first: string, last: string, role: "eleve" | "enseignant", password: string) {
  const hash = await hashPassword(password);
  const [u] = await query<{ id: string }>("SELECT id FROM users WHERE email = ?", [email]);
  const id = u?.id ?? randomUUID();
  if (u) {
    await execute("UPDATE users SET password_hash = ?, status = 'active' WHERE id = ?", [hash, id]);
    await execute("DELETE FROM sessions WHERE user_id = ?", [id]);
  } else
    await execute(
      "INSERT INTO users (id, email, password_hash, first_name, last_name, gender, role, is_test, profile_reminder_sent, choice_email_sent) VALUES (?, ?, ?, ?, ?, 'homme', ?, 1, 1, 1)",
      [id, email, hash, first, last, role],
    );
  return id;
}

/** Crée (ou remet à neuf) les deux comptes et renvoie leurs nouveaux mots de passe, affichés une seule fois. */
export async function resetTestAccounts() {
  const studentPassword = randomBytes(9).toString("base64url");
  const teacherPassword = randomBytes(9).toString("base64url");
  const studentId = await upsertUser(STUDENT, "Démo", "Élève", "eleve", studentPassword);
  const teacherId = await upsertUser(TEACHER, "Démo", "Enseignant", "enseignant", teacherPassword);
  // Heures offertes : le testeur peut réserver sans payer
  await execute("UPDATE users SET engagement = 'sponsored', plan_kind = 'hours', sponsored_minutes = 600000, engagement_at = UTC_TIMESTAMP() WHERE id = ?", [studentId]);
  await execute("UPDATE users SET sos_opt_in = 1 WHERE id = ?", [teacherId]);

  const [p] = await query<{ id: string }>("SELECT id FROM teacher_profiles WHERE user_id = ?", [teacherId]);
  const profileId = p?.id ?? randomUUID();
  if (!p)
    await execute(
      `INSERT INTO teacher_profiles (id, user_id, slug, display_name, gender, accepts, subjects, languages, levels, available, experience, bio, status, available_now, is_test)
       VALUES (?, ?, ?, 'Rav Démo Enseignant', 'homme', '["homme","garcon"]', '[]', '["Français"]', '["Débutant","Intermédiaire","Avancé"]', '["matin","apres-midi","soir"]', '[]', ?, 'approved', 1, 1)`,
      [profileId, teacherId, `demo-enseignant-${profileId.slice(0, 6)}`, "Profil de démonstration réservé à la vérification de l'application. Il permet de tester la réservation, la messagerie et le cours en vidéo."],
    );
  else await execute("UPDATE teacher_profiles SET status = 'approved', available_now = 1 WHERE id = ?", [profileId]);
  await execute("DELETE FROM teacher_availability WHERE teacher_profile_id = ?", [profileId]);
  for (let w = 0; w <= 4; w++) for (let h = 8; h <= 21; h++) await execute("INSERT INTO teacher_availability (teacher_profile_id, weekday, hour) VALUES (?, ?, ?)", [profileId, w, h]);

  const [conv] = await query<{ id: string }>("SELECT id FROM conversations WHERE student_id = ? AND teacher_profile_id = ?", [studentId, profileId]);
  if (!conv) {
    const cid = randomUUID();
    await execute("INSERT INTO conversations (id, student_id, teacher_profile_id) VALUES (?, ?, ?)", [cid, studentId, profileId]);
    await execute("INSERT INTO messages (id, conversation_id, sender_id, body) VALUES (?, ?, ?, ?)", [randomUUID(), cid, teacherId, "Bonjour, bienvenue sur e-team ! Votre cours de démonstration est prêt."]);
  }
  await execute("DELETE FROM user_blocks WHERE blocker_id IN (?, ?)", [studentId, teacherId]);
  return { student: { email: STUDENT, password: studentPassword }, teacher: { email: TEACHER, password: teacherPassword } };
}

/** À chaque connexion d'un compte de démonstration : un cours est ouvert tout de suite, pour essayer la vidéo. */
export async function ensureDemoLesson() {
  const [s] = await query<{ id: string }>("SELECT id FROM users WHERE email = ?", [STUDENT]);
  const [t] = await query<{ id: string }>("SELECT p.id FROM teacher_profiles p JOIN users u ON u.id = p.user_id WHERE u.email = ?", [TEACHER]);
  if (!s || !t) return;
  const [open] = await query("SELECT id FROM lessons WHERE student_id = ? AND status = 'booked' AND starts_at <= UTC_TIMESTAMP() AND starts_at + INTERVAL 30 MINUTE > UTC_TIMESTAMP()", [s.id]);
  if (open) return;
  await execute(
    "INSERT INTO lessons (id, teacher_profile_id, student_id, starts_at, duration_min, subject, is_trial, student_timezone) VALUES (?, ?, ?, UTC_TIMESTAMP(), 60, NULL, 0, 'Europe/Paris')",
    [randomUUID(), t.id, s.id],
  );
}
