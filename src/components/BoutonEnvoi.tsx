"use client";
import { useFormStatus } from "react-dom";
import Icon, { type IconName } from "./Icon";

/** Bouton d'envoi d'un formulaire : désactivé avec « en cours » pendant l'envoi (évite les doubles clics, D68). */
export default function BoutonEnvoi({ children, enCours, icone, className = "btn-white" }: { children: React.ReactNode; enCours: string; icone?: IconName; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending
        ? <><span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />{enCours}</>
        : <>{icone && <Icon name={icone} size={17} />}{children}</>}
    </button>
  );
}
