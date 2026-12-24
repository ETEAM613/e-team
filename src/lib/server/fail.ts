/** Refus d'une action : un code (l'application a ses propres textes), le message du site, et la case du formulaire à corriger. */
export type Fail = { code: string; error: string; field?: string };
export const no = (code: string, error: string, field?: string): Fail => ({ code, error, field });
