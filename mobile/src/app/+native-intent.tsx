/** Retour de la banque pendant un paiement : Stripe s'en occupe, l'application reste sur le même écran. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return path.includes("stripe-redirect") ? null : path;
}
