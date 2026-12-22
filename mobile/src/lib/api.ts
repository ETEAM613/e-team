/** Adresse du site. En développement, on peut viser l'ordinateur local avec EXPO_PUBLIC_SITE_URL. */
export const SITE = (__DEV__ && process.env.EXPO_PUBLIC_SITE_URL) || "https://e-team.fr";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Case du formulaire à corriger. */
    readonly field?: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 20_000;

/** Appelle le site. Lance une ApiError avec un message prêt à afficher. */
export async function api<T>(path: string, opts: { token?: string | null; body?: unknown } = {}): Promise<T> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let res: Response;
  let data: Record<string, unknown> | null = null;
  try {
    res = await fetch(`${SITE}/api/app/${path}`, {
      method: opts.body === undefined ? "GET" : "POST",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: stop.signal,
      credentials: "omit",
    });
    data = await res.json().catch(() => null);
  } catch {
    throw new ApiError("Pas de connexion. Vérifie Internet, puis réessaie.", 0);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok || !data) {
    throw new ApiError(typeof data?.error === "string" ? data.error : "Un problème est survenu. Réessaie dans un instant.", res.status, typeof data?.field === "string" ? data.field : undefined);
  }
  return data as T;
}
