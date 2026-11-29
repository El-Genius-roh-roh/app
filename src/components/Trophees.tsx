import { LIGUES } from "@/config/constants";
import Link from "next/link";
import { ligueDe, type Ligue, type Vitrine as VitrineData } from "@/lib/trophees";
import Icon, { type IconName } from "./Icon";
import Badges from "./Badges";
import TiltCard from "./TiltCard";

const fmt = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
const indexDe = (l: Ligue) => Math.max(0, LIGUES.findIndex((x) => x.nom === l.nom));

/* ------------------------------------------------------------------ icône trophée */

/** Coupe dorée (SVG), utilisée pour compter les trophées. */
export function TropheeIcone({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={`inline-block shrink-0 ${className}`}>
      <defs>
        <linearGradient id="tr-or" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1a8" /><stop offset=".45" stopColor="#ffc93c" /><stop offset="1" stopColor="#c27c00" />
        </linearGradient>
      </defs>
      <path d="M14 10h-8v6c0 8 6 14 14 15M50 10h8v6c0 8-6 14-14 15" fill="none" stroke="#c27c00" strokeWidth="4" strokeLinecap="round" />
      <path d="M14 6h36v12c0 12-8 20-18 20S14 30 14 18z" fill="url(#tr-or)" stroke="#9a6200" strokeWidth="2" />
      <path d="M27 37h10l2 9H25z" fill="url(#tr-or)" stroke="#9a6200" strokeWidth="2" />
      <rect x="18" y="46" width="28" height="10" rx="3" fill="url(#tr-or)" stroke="#9a6200" strokeWidth="2" />
      <path d="M20 10h6v10c0 5 2 8 4 10-6-1-10-6-10-12z" fill="#fff" opacity=".45" />
    </svg>
  );
}

/** « 🏆 1 240 » avec la coupe dessinée. */
export function TropheesCompteur({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-num font-bold tabular-nums ${className}`}>
      <TropheeIcone />{fmt(n)}
    </span>
  );
}

/** Gemme bleue taillée (SVG), monnaie gagnée à chaque quiz du jour. */
export function GemmeIcone({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={`inline-block shrink-0 ${className}`}>
      <defs>
        <linearGradient id="gm-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a0c1fe" /><stop offset="1" stopColor="#2463df" />
        </linearGradient>
      </defs>
      <path d="M14 22l10-12h16l10 12-18 32z" fill="url(#gm-a)" stroke="#0a4ac5" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 22h36M24 10l8 12 8-12M32 22v32" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 10h8l-8 12h-10z" fill="#fff" opacity=".35" />
    </svg>
  );
}

/** Nombre de gemmes avec la gemme. */
export function GemmesCompteur({ n, className = "", plus = false }: { n: number; className?: string; plus?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 font-num font-bold tabular-nums ${className}`}>
      {plus && "+"}{fmt(n)}<GemmeIcone size={14} />
    </span>
  );
}

/** Pastille « +45 » gemmes gagnées à un quiz, avec la mention « rattrapé » s'il a été joué en retard. */
export function GainGemmes({ n, retard = 0, encouragement = false }: { n: number; retard?: number; encouragement?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent-doux px-2 py-0.5 font-num text-xs font-bold text-accent-fort tabular-nums"
      title={encouragement ? "Bonus d'encouragement : dernier quart du classement de la saison" : undefined}>
      +{fmt(n)}<GemmeIcone size={13} />{retard > 0 && <span className="font-sans font-medium text-texte-3">· rattrapé</span>}{encouragement && <span className="font-sans font-medium text-ok">· bonus</span>}
    </span>
  );
}

/** Pastille « +20 » trophées de fin de saison ; grisée tant que la saison n'est pas finie (trophées en jeu). */
export function GainTrophees({ n, provisoire = false }: { n: number; provisoire?: boolean }) {
  const couleur = provisoire ? "bg-surface-2 text-texte-3" : n < 0 ? "bg-ko-doux text-ko" : "bg-or-doux text-or";
  return (
    <span title={provisoire ? "En jeu : gagnés si le classement tient jusqu'à la fin de la saison" : "Trophées gagnés"}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-num text-xs font-bold tabular-nums ${couleur}`}>
      {n < 0 ? "−" : "+"}{fmt(Math.abs(n))}<TropheeIcone size={13} />
    </span>
  );
}

/* ------------------------------------------------------------------ trophées de ligue */

/** Hexagone/losange utilitaire : points d'une étoile à 4 branches (étincelle) centrée en (x, y). */
const etincelle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28}Z`;

/** Aile (côté gauche, miroir pour la droite) : plumes en lames, de plus en plus grandes selon la ligue. */
const AILE = "M40 40 L6 22 L18 38 L0 42 L16 52 L2 62 L22 64 L12 76 L36 70 Z";

/**
 * Emblème d'une ligue (SVG original, D59), dans l'esprit des rangs de jeux compétitifs : un blason à facettes dans le
 * métal de la ligue, une gemme lumineuse au centre, et des ornements qui s'ajoutent à chaque ligue : lames (Argent),
 * ailes et étincelles (Or), couronne de pointes (Platine), grandes ailes et lame basse (Diamant), halo de feu et
 * couronne (Maître). Lueur qui pulse, éclat qui passe et étincelles animées (sauf verrouillé ou mouvement réduit).
 */
export function LigueBlason({ ligue, size = 48, verrouille = false, tilt = false }: { ligue: Ligue; size?: number; verrouille?: boolean; tilt?: boolean }) {
  const i = indexDe(ligue);
  const g = `lg${i}`;
  const anime = !verrouille && size >= 28;
  const ailes = i >= 2 ? [0, 0, 0.62, 0.8, 1, 1.08][i] : 0;
  const { clair, fonce } = ligue;
  const svg = (
    <svg width={size * 1.2} height={size * 1.2} viewBox="0 0 140 140" aria-label={`Ligue ${ligue.nom}`} role="img"
      className={`ligue-embleme inline-block shrink-0 overflow-visible ${verrouille ? "opacity-35 grayscale" : ""} ${anime ? "ligue-anime" : ""}`}>
      <defs>
        <radialGradient id={`${g}-lueur`}><stop offset="0" stopColor={clair} stopOpacity=".75" /><stop offset=".55" stopColor={clair} stopOpacity=".18" /><stop offset="1" stopColor={clair} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${g}-metal`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor={clair} /><stop offset=".7" stopColor={fonce} /><stop offset="1" stopColor="#14161c" /></linearGradient>
        <linearGradient id={`${g}-coeur`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={fonce} /><stop offset="1" stopColor="#0d0f14" /></linearGradient>
        <linearGradient id={`${g}-gemme`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor={clair} /><stop offset="1" stopColor={fonce} /></linearGradient>
        <linearGradient id={`${g}-feu`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff3d2e" /><stop offset=".6" stopColor="#ff9a3d" /><stop offset="1" stopColor="#ffe08a" /></linearGradient>
        <filter id={`${g}-flou`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" /></filter>
        <clipPath id={`${g}-blason`}><path d="M70 20 L102 32 L106 68 L70 118 L34 68 L38 32 Z" /></clipPath>
      </defs>

      {/* lueur de fond */}
      {!verrouille && <circle className="ligue-lueur" cx="70" cy="66" r={46 + i * 4} fill={`url(#${g}-lueur)`} />}
      {/* Maître : halo de flammes */}
      {i >= 5 && (
        <g className="ligue-halo" style={{ transformOrigin: "70px 66px" }}>
          {Array.from({ length: 12 }, (_, k) => (
            <path key={k} d="M70 4 C76 14 74 20 70 24 C66 20 64 14 70 4Z" fill={`url(#${g}-feu)`} transform={`rotate(${k * 30} 70 66)`} opacity=".9" />
          ))}
        </g>
      )}
      {/* ailes */}
      {ailes > 0 && (
        <g fill={`url(#${g}-metal)`} stroke={fonce} strokeWidth="2" strokeLinejoin="round">
          <path d={AILE} transform={`translate(40 0) scale(${ailes}) translate(-40 0)`} />
          <path d={AILE} transform={`translate(100 0) scale(-${ailes} ${ailes}) translate(-40 0)`} />
        </g>
      )}
      {/* lames latérales (dès l'Argent) */}
      {i >= 1 && (
        <g fill={`url(#${g}-metal)`} stroke={fonce} strokeWidth="2" strokeLinejoin="round">
          <path d="M40 34 L24 24 L36 46 Z" /><path d="M100 34 L116 24 L104 46 Z" />
        </g>
      )}
      {/* couronne de pointes (dès le Platine) */}
      {i >= 3 && (
        <g fill={i >= 5 ? `url(#${g}-feu)` : `url(#${g}-metal)`} stroke={i >= 5 ? "#8a1d10" : fonce} strokeWidth="2" strokeLinejoin="round">
          <path d="M56 28 L58 8 L66 24 Z" /><path d="M84 28 L82 8 L74 24 Z" /><path d="M64 24 L70 0 L76 24 Z" />
        </g>
      )}
      {/* lame basse (dès le Diamant) */}
      {i >= 4 && <path d="M62 108 L70 136 L78 108 Z" fill={`url(#${g}-metal)`} stroke={fonce} strokeWidth="2" strokeLinejoin="round" />}

      {/* blason à facettes */}
      <path d="M70 20 L102 32 L106 68 L70 118 L34 68 L38 32 Z" fill={`url(#${g}-metal)`} stroke={fonce} strokeWidth="3" strokeLinejoin="round" />
      <path d="M70 20 L102 32 L106 68 L70 118 Z" fill="#000" opacity=".16" />
      <path d="M70 31 L93 40 L96 66 L70 104 L44 66 L47 40 Z" fill={`url(#${g}-coeur)`} stroke={clair} strokeOpacity=".7" strokeWidth="1.5" strokeLinejoin="round" />
      {/* gemme centrale lumineuse */}
      {!verrouille && <path d="M70 42 L86 60 L70 86 L54 60 Z" fill={clair} filter={`url(#${g}-flou)`} opacity=".9" />}
      <path d="M70 42 L86 60 L70 86 L54 60 Z" fill={`url(#${g}-gemme)`} stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M70 42 L78 60 L70 86 L62 60 Z" fill="#fff" opacity=".22" />
      <path d="M54 60 H86" stroke="#fff" strokeOpacity=".45" strokeWidth="1" />
      <path d="M70 42 L62 60 L54 60 Z" fill="#fff" opacity=".55" />
      {/* rangs : un trait par ligue franchie (Bronze 1 … Maître 6) */}
      <g fill={clair}>
        {Array.from({ length: i + 1 }, (_, k) => <rect key={k} x={70 - (i + 1) * 3.5 + k * 7 + 0.75} y="92" width="5.5" height="3" rx="1.2" />)}
      </g>
      {/* éclat qui passe */}
      {anime && (
        <g clipPath={`url(#${g}-blason)`}>
          <rect className="ligue-reflet" x="-10" y="0" width="14" height="140" fill="#fff" opacity=".5" transform="rotate(25 70 70)" />
        </g>
      )}
      {/* étincelles (dès l'Or) */}
      {anime && i >= 2 && (
        <g fill="#fff">
          <path className="ligue-eclat" d={etincelle(28, 18, 6)} />
          <path className="ligue-eclat ligue-eclat-2" d={etincelle(116, 82, 5)} />
          <path className="ligue-eclat ligue-eclat-3" d={etincelle(112, 14, 4)} />
          {i >= 4 && <path className="ligue-eclat ligue-eclat-2" d={etincelle(22, 96, 5)} />}
        </g>
      )}
    </svg>
  );
  return tilt ? <TiltCard className="inline-block rounded-2xl">{svg}</TiltCard> : svg;
}

/** Pastille de ligue pour les classements : petit trophée + nom. */
export function LigueBadge({ ligue }: { ligue: Ligue }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: `light-dark(${ligue.fonce}, ${ligue.clair})` }}>
      <LigueBlason ligue={ligue} size={18} />{ligue.nom}
    </span>
  );
}

/**
 * Grande carte « Ma ligue » (D47) : la ligue unique du joueur, fixée par le total de ses trophées (toutes matières,
 * tous groupes), la progression vers la suivante, et les trophées en jeu dans les saisons en cours. Un clic ouvre la
 * liste des ligues (/ligues). Tilt 3D au survol.
 */
export function LigueCard({ trophees, enJeu = 0, serie = 0, lien = true }: { trophees: number; enJeu?: number; serie?: number; lien?: boolean }) {
  const { ligue, index, suivante, progression, manque } = ligueDe(trophees);
  const carte = (
    <section className="card relative overflow-hidden" style={{ borderColor: `${ligue.clair}55` }}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-25" style={{ background: `radial-gradient(60% 100% at 20% 0%, ${ligue.clair}, transparent)` }} />
      <div className="relative flex items-center gap-4">
        <div className="shrink-0" style={{ transform: "translateZ(20px)" }}>
          <LigueBlason ligue={ligue} size={72} />
        </div>
        <div className="min-w-0">
          <p className="eyebrow">Ma ligue</p>
          <p className="font-titre text-3xl" style={{ color: `light-dark(${ligue.fonce}, ${ligue.clair})` }}>{ligue.nom}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1.5 font-num text-xl font-bold tabular-nums text-or"><TropheeIcone size={20} />{fmt(trophees)}</span>
            {enJeu > 0 && <span className="text-xs text-texte-3">+<span className="num">{fmt(enJeu)}</span> en jeu dans les saisons en cours</span>}
          </p>
        </div>
        {serie > 0 && (
          <span className="ml-auto inline-flex items-center gap-1 self-start rounded-full bg-energie-doux px-2.5 py-1 font-num text-sm font-bold text-energie" title="Jours joués d'affilée">
            <Icon name="flame" size={15} />{serie}
          </span>
        )}
      </div>
      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progression * 100)} aria-label="Progression vers la ligue suivante">
        <div className="h-2 rounded-full transition-[width] duration-500" style={{ width: `${Math.round(progression * 100)}%`, background: ligue.clair }} />
      </div>
      <p className="relative mt-2 flex flex-wrap items-center gap-1 text-sm text-texte-2">
        {suivante ? <>Encore <b className="num text-texte">{fmt(manque)}</b> <TropheeIcone size={14} /> pour la ligue <b className="text-texte">{suivante.nom}</b></> : "Ligue maximale atteinte !"}
      </p>
      <div className="relative mt-3 flex items-end gap-1.5" aria-label={`Ligue ${index + 1} sur ${LIGUES.length}`}>
        {LIGUES.map((l, i) => (
          <span key={l.nom} title={`${l.nom} · ${fmt(l.min)} trophées`}><LigueBlason ligue={l} size={i === index ? 30 : 22} verrouille={i > index} /></span>
        ))}
        {lien && <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-accent-fort">Toutes les ligues<Icon name="chevronRight" size={16} /></span>}
      </div>
    </section>
  );
  return <TiltCard>{lien ? <Link href="/ligues" className="block rounded-[20px]" aria-label={`Ligue ${ligue.nom} : voir toutes les ligues`}>{carte}</Link> : carte}</TiltCard>;
}

/* ------------------------------------------------------------------ badges */

/** Icône de chaque badge (trait). */
const BADGE_ICONE = (id: string): IconName =>
  id === "premier" ? "trophy" : id === "sans-faute" ? "target" : id === "rapide" ? "clock" : id.startsWith("serie") ? "flame" : "book";

/** Badges des quiz du jour d'un joueur dans un groupe (médailles, D58). */
export function Vitrine({ data, titre = "Mes badges" }: { data: VitrineData; titre?: string }) {
  return <Badges id="t-vitrine" titre={titre} badges={data.trophees.map((t) => ({
    id: t.id, nom: t.nom, description: t.description, icone: BADGE_ICONE(t.id), obtenu: t.nombre > 0,
    nombre: t.cumulable ? t.nombre : undefined, cumulable: t.cumulable,
  }))} />;
}

/** Pastilles des exploits d'un jour (classement du jour). */
export function Exploits({ premier, sansFaute, plusRapide }: { premier: boolean; sansFaute: boolean; plusRapide: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 text-or">
      {premier && <span title="1er du jour"><Icon name="trophy" size={15} label="1er du jour" /></span>}
      {sansFaute && <span title="Sans faute"><Icon name="target" size={15} label="Sans faute" /></span>}
      {plusRapide && <span title="Le plus rapide"><Icon name="clock" size={15} label="Le plus rapide" /></span>}
    </span>
  );
}
