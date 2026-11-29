"use client";

import { useEffect, useRef, useTransition, type FormHTMLAttributes, type Ref } from "react";

/**
 * Formulaire qui GARDE ce que la personne a tapé quand le serveur renvoie une erreur.
 * (Un <form action={…}> classique se vide automatiquement après l'envoi.)
 * `invalid` + `message` : la case à corriger passe en rouge, avec le message juste en dessous,
 * et la page défile jusqu'à elle.
 */
export default function KeepForm({
  action,
  ref,
  invalid,
  message,
  children,
  ...rest
}: Omit<FormHTMLAttributes<HTMLFormElement>, "action"> & {
  action: (formData: FormData) => void;
  ref?: Ref<HTMLFormElement>;
  invalid?: string;
  message?: string;
}) {
  const [, startTransition] = useTransition();
  const inner = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const form = inner.current;
    if (!form) return;
    form.querySelectorAll("[data-invalid]").forEach((el) => el.removeAttribute("data-invalid"));
    form.querySelectorAll("[data-invalid-msg]").forEach((el) => el.remove());
    if (!invalid) return;

    const targets = [
      ...form.querySelectorAll<HTMLElement>(`[data-field="${invalid}"]`),
      ...form.querySelectorAll<HTMLElement>(`[name="${invalid}"]:not([type=hidden]):not([type=checkbox]):not([type=radio])`),
    ];
    const first = targets[0];
    if (!first) return;
    targets.forEach((el) => el.setAttribute("data-invalid", "true"));

    if (message) {
      const p = document.createElement("p");
      p.setAttribute("data-invalid-msg", "");
      p.className = "mt-1.5 text-sm font-semibold text-rose-600";
      p.textContent = message;
      first.insertAdjacentElement("afterend", p);
    }
    first.scrollIntoView({ behavior: "smooth", block: "center" });
    if (first instanceof HTMLInputElement || first instanceof HTMLTextAreaElement || first instanceof HTMLSelectElement) first.focus({ preventScroll: true });

    // Dès que la personne corrige, le rouge disparaît
    const clear = () => {
      targets.forEach((el) => el.removeAttribute("data-invalid"));
      form.querySelectorAll("[data-invalid-msg]").forEach((el) => el.remove());
    };
    targets.forEach((el) => {
      el.addEventListener("input", clear, { once: true });
      el.addEventListener("change", clear, { once: true });
    });
  }, [invalid, message]);

  return (
    <form
      {...rest}
      // Envoi sécurisé de secours (POST vers le serveur) si on valide avant que la page ait fini de charger ;
      // une fois la page chargée, onSubmit prend le relais et garde les valeurs.
      action={action}
      ref={(el) => {
        inner.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const formData = new FormData(e.currentTarget, submitter);
        startTransition(() => action(formData));
      }}
    >
      {children}
    </form>
  );
}
