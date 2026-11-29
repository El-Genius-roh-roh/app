import { familleDe, niveauDe, NIVEAUX, prochainPalier, type Niveau } from "@/lib/badges";
import type { IconName } from "./Icon";
import Medaille from "./Medaille";

export type BadgeData = {
  id: string; nom: string; description: string; icone: IconName; obtenu: boolean;
  nombre?: number; progres?: { n: number; cible: number }; titre?: boolean; cumulable?: boolean;
};

/** Carte d'un badge : médaille, nom, niveau (×N), progression ou prochain palier. */
function Badge({ b }: { b: BadgeData }) {
  const niveau = niveauDe(b.id, b.obtenu, b.cumulable ? b.nombre : undefined, b.titre);
  const suivant = b.cumulable && b.obtenu ? prochainPalier(b.nombre ?? 0) : null;
  const metal = niveau > 0 ? NIVEAUX[niveau as Exclude<Niveau, 0>] : null;
  return (
    <li className="badge-carte group relative flex flex-col items-center gap-1 rounded-[18px] p-2 pt-3 text-center" tabIndex={0}
      title={b.description}>
      {b.titre && b.obtenu && <span className="absolute top-1 left-1 z-10 rounded-full bg-accent px-1.5 text-[9.5px] font-bold text-sur-accent uppercase">Titre</span>}
      <span className="relative">
        <Medaille id={b.id} icone={b.icone} famille={familleDe(b.id)} niveau={niveau} size={66} />
        {b.obtenu && (b.nombre ?? 0) > 1 && (
          <span className="absolute -top-1 -right-2 rounded-full border-2 border-surface bg-texte px-1.5 font-num text-[11px] font-bold text-surface">×{b.nombre}</span>
        )}
      </span>
      <span className={`text-[12px] leading-tight font-bold ${b.obtenu ? "text-texte" : "text-texte-3"}`}>{b.nom}</span>
      {metal && <span className="text-[10.5px] font-semibold tracking-wide text-texte-3 uppercase">{metal.nom}</span>}
      {suivant && <span className="text-[10.5px] text-texte-3">encore <span className="num">{suivant.cible - (b.nombre ?? 0)}</span> → {NIVEAUX[suivant.niveau].nom.toLowerCase()}</span>}
      {!b.obtenu && b.progres && (
        <span className="w-full max-w-20 space-y-0.5">
          <span className="block h-1.5 overflow-hidden rounded-full bg-ligne"><span className="block h-full rounded-full bg-accent" style={{ width: `${(100 * b.progres.n) / b.progres.cible}%` }} /></span>
          <span className="num block text-[10.5px] text-texte-3">{b.progres.n}/{b.progres.cible}</span>
        </span>
      )}
      {/* description visible au survol / au toucher (focus) */}
      <span className="pointer-events-none absolute inset-x-0 -bottom-1 z-20 translate-y-full rounded-xl bg-texte px-2 py-1.5 text-[11px] leading-snug text-surface opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100">
        {b.description}
      </span>
      <span className="sr-only">{b.obtenu ? "Débloqué" : "À débloquer"}</span>
    </li>
  );
}

/** Grille de badges : obtenus d'abord, du plus haut niveau au plus bas. */
export default function Badges({ titre, badges, id }: { titre: string; badges: BadgeData[]; id: string }) {
  const obtenus = badges.filter((b) => b.obtenu).length;
  const tries = [...badges].sort((a, b) =>
    niveauDe(b.id, b.obtenu, b.cumulable ? b.nombre : undefined, b.titre) - niveauDe(a.id, a.obtenu, a.cumulable ? a.nombre : undefined, a.titre));
  return (
    <section className="card space-y-3" aria-labelledby={id}>
      <div className="flex items-baseline justify-between">
        <h2 id={id} className="h2">{titre}</h2>
        <span className="num text-sm text-texte-3">{obtenus}/{badges.length}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ligne" aria-hidden>
        <div className="h-full rounded-full bg-gradient-to-r from-[#f5b915] via-[#ff6fcf] to-[#8a6bff]" style={{ width: `${(100 * obtenus) / Math.max(1, badges.length)}%` }} />
      </div>
      <ul className="grid grid-cols-3 gap-x-1 gap-y-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
        {tries.map((b) => <Badge key={b.id} b={b} />)}
      </ul>
    </section>
  );
}
