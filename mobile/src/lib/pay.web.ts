import type { Pay } from "./pay";

// Dans un navigateur (essais sur ordinateur), le formulaire natif n'existe pas : on passe par la page Stripe.
export type { Pay };
export const canPayHere = () => false;
export const paySheet = async () => false;
