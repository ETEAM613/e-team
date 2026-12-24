"use client";

import { useEffect, useRef, useState } from "react";
import { btn } from "@/components/ui";

type Checkout = { mount: (el: HTMLElement) => void; destroy: () => void };
type StripeJs = { initEmbeddedCheckout: (o: { clientSecret: string }) => Promise<Checkout> };
type StripeWindow = Window & { Stripe?: (key: string) => StripeJs };

const SRC = "https://js.stripe.com/v3/";
let loading: Promise<void> | null = null;

/** Stripe demande de charger sa bibliothèque depuis chez lui ; on ne la charge que sur cette page. */
function loadStripe() {
  if ((window as StripeWindow).Stripe) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("Stripe injoignable"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

// Stripe n'accepte qu'un formulaire à la fois : le suivant attend que le précédent soit retiré.
let previous: Promise<void> = Promise.resolve();

export default function CheckoutForm({ publicKey, secret }: { publicKey: string; secret: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let gone = false;
    let checkout: Checkout | null = null;
    const run = previous.then(async () => {
      if (gone) return;
      try {
        await loadStripe();
        if (gone) return;
        checkout = await (window as StripeWindow).Stripe!(publicKey).initEmbeddedCheckout({ clientSecret: secret });
        if (gone || !box.current) return;
        checkout.mount(box.current);
        setState("ready");
      } catch (err) {
        console.error("[e-team] formulaire de paiement :", err);
        if (!gone) setState("error");
      }
    });
    previous = run;
    return () => {
      gone = true;
      previous = run.then(() => checkout?.destroy());
    };
  }, [publicKey, secret]);

  return (
    <div className="mt-6 overflow-hidden rounded-[2rem] border border-line bg-white p-2 sm:p-4">
      {state === "loading" && <p className="py-16 text-center text-muted" role="status">Le formulaire s&apos;ouvre…</p>}
      {state === "error" && (
        <div className="py-12 text-center" role="alert">
          <p className="font-semibold">Le formulaire n&apos;a pas pu s&apos;ouvrir. Rien n&apos;a été débité.</p>
          <button type="button" onClick={() => location.reload()} className={`${btn.primary} mt-4`}>Réessayer</button>
        </div>
      )}
      <div ref={box} />
    </div>
  );
}
