"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { input } from "@/components/ui";

/** Case « mot de passe » avec un bouton pour voir ce qu'on a tapé. */
export default function PasswordInput(props: Omit<ComponentProps<"input">, "type" | "className">) {
  const [seen, setSeen] = useState(false);
  const Icon = seen ? EyeOff : Eye;
  return (
    <span className="relative block">
      <input {...props} type={seen ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${input} !pr-12`} />
      <button
        type="button"
        onClick={() => setSeen(!seen)}
        aria-label={seen ? "Cacher le mot de passe" : "Voir le mot de passe"}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-full text-muted hover:text-ink"
      >
        <Icon className="size-5" aria-hidden />
      </button>
    </span>
  );
}
