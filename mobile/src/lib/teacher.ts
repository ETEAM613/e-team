import { useApi } from "./useApi";

export type TeacherPage = {
  teacher: { slug: string; name: string; verified: boolean; sos: boolean; bio: string; languages: string[]; levels: string[]; callModes: ("video" | "whatsapp" | "phone")[]; subjects: { id: string; label: string; details: string }[]; subjectLabels: string[] };
  /** Faux pour un profil de démonstration. */
  bookable: boolean;
  slots: { 30: string[]; 60: string[] };
  /** Pour qui réserver : « Moi » a un identifiant vide. */
  who: { id: string; name: string }[];
  /** Ce qui empêche de réserver pour l'instant, avec la page du site où continuer. */
  block: { message: string; path: string | null } | null;
};

export const useTeacher = (slug: string) => useApi<TeacherPage>(`enseignants/${encodeURIComponent(slug)}`, { open: true });
