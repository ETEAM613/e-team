// Après la page de paiement Stripe ouverte par l'application mobile : ramène dans l'application.
// Le bouton sert quand le téléphone n'accepte pas le retour automatique.

export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const kind = ["carte", "merci", "confirme"].find((k) => /^cs_[A-Za-z0-9_]+$/.test(q.get(k) ?? ""));
  const to = `eteam://retour${kind ? `?kind=${kind}&amp;id=${q.get(kind)}` : ""}`;
  return new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${to}"><title>Retour à l'application e-team</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;box-sizing:border-box;text-align:center;font:500 18px/1.5 system-ui,sans-serif;color:#0e0b26;background:#f6f4ff}a{display:inline-block;padding:15px 28px;border-radius:30px;background:#5a33f0;color:#fff;font-weight:700;text-decoration:none}</style></head>
<body><p>${kind ? "C'est terminé, merci." : "Aucun paiement n'a été fait."}</p><a href="${to}">Revenir à l'application</a></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
