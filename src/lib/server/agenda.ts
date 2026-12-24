import "server-only";
import type { ResultSetHeader } from "mysql2";
import type { CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { pool } from "./db";
import { nowMs } from "./clock";
import { getAvailability, getDayOverrides, type LessonItem } from "./lessons";
import { holyWindows } from "./shabbat";
import { getTeacherRowByUser } from "./teachers";
import { dateKey, zonedParts } from "@/lib/time";

// Agenda de l'enseignant (semaine type + jours modifiés) : mêmes règles pour le site et pour l'application mobile.
// Les heures sont toujours celles du lieu de vie de l'enseignant ; une case s'écrit « 2026-12-24-18 ».

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export async function calendarOf(profile: { id: string; timezone: string }, lessons: LessonItem[]) {
  const tz = profile.timezone;
  const now = nowMs();
  const cell = (t: number) => {
    const p = zonedParts(new Date(t), tz);
    return `${dateKey(p)}-${p.hour}`;
  };
  const holy: Record<string, string> = {};
  for (const w of holyWindows(tz, new Date(now - 7 * DAY), new Date(now + 40 * DAY)))
    for (let t = Math.floor(w.start / HOUR) * HOUR; t < w.end; t += HOUR) holy[cell(t)] = w.label;
  const booked: Record<string, string> = {};
  for (const l of lessons) {
    if (l.status !== "booked") continue;
    for (let t = l.startsAt.getTime(); t < l.startsAt.getTime() + l.durationMin * 60_000; t += HOUR / 2) booked[cell(t)] = l.childName ?? l.studentName.split(" ")[0];
  }
  const [week, days] = await Promise.all([getAvailability(profile.id), getDayOverrides(profile.id)]);
  return {
    today: dateKey(zonedParts(new Date(now), tz)),
    week: [...week],
    overrides: Object.fromEntries([...days].map(([k, v]) => [k, [...v]])) as Record<string, number[]>,
    booked,
    holy,
  };
}

const NO_PROFILE: Fail = { code: "no_profile", error: "Complétez d'abord votre profil enseignant." };

async function transaction(work: (run: (sql: string, params: unknown[]) => Promise<unknown>) => Promise<void>) {
  const conn = await pool().getConnection();
  try {
    await conn.beginTransaction();
    await work((sql, params) => conn.query<ResultSetHeader>(sql, params));
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Remplace la semaine type. Cases « jour-heure » (0 = dimanche), dans l'heure de l'enseignant. */
export async function saveWeek(user: CurrentUser, slots: string[]): Promise<{ count: number } | Fail> {
  const row = await getTeacherRowByUser(user.id);
  if (!row) return NO_PROFILE;
  const cells = [...new Set(slots.filter((v) => /^[0-6]-(1?\d|2[0-3])$/.test(v)))];
  await transaction(async (run) => {
    await run("DELETE FROM teacher_availability WHERE teacher_profile_id = ?", [row.id]);
    if (cells.length) await run("INSERT INTO teacher_availability (teacher_profile_id, weekday, hour) VALUES ?", [cells.map((c) => [row.id, ...c.split("-").map(Number)])]);
  });
  return { count: cells.length };
}

/**
 * Enregistre les jours modifiés : { "2026-12-07": [18, 19] } remplace la semaine type ce jour-là,
 * [] bloque la journée, null revient à la semaine type.
 */
export async function saveDays(user: CurrentUser, changes: unknown): Promise<{ count: number } | Fail> {
  const row = await getTeacherRowByUser(user.id);
  if (!row) return NO_PROFILE;
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return { code: "unreadable", error: "Modifications illisibles, rechargez la page." };
  const at = (days: number) => new Date(nowMs() + days * DAY).toISOString().slice(0, 10);
  const min = at(-2);
  const max = at(45);
  const days = Object.entries(changes).filter(([day, hours]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= min && day <= max && (hours === null || Array.isArray(hours)));
  await transaction(async (run) => {
    for (const [day, hours] of days) {
      if (hours === null) await run("DELETE FROM availability_days WHERE teacher_profile_id = ? AND day = ?", [row.id, day]);
      else {
        const clean = [...new Set((hours as unknown[]).map(Number).filter((h) => Number.isInteger(h) && h >= 0 && h <= 23))].sort((a, b) => a - b);
        await run("INSERT INTO availability_days (teacher_profile_id, day, hours) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE hours = VALUES(hours)", [row.id, day, JSON.stringify(clean)]);
      }
    }
  });
  return { count: days.length };
}
