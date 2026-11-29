import { FAMILLES, NIVEAUX, type Famille, type Niveau } from "@/lib/badges";
import Icon, { type IconName } from "./Icon";

/** Hexagone (pointe en haut) centré en (cx, cy), de rayon r. */
const hexa = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

const GRIS = { clair: "#e4e8ee", fonce: "#9aa3b1" };
const GRIS_METAL = ["#d5dae1", "#b0b8c4", "#8f98a6"];

/**
 * Médaille d'un badge (D58) : contour en métal selon le niveau (bronze, argent, or, légendaire), cœur hexagonal à la
 * couleur de la famille, rubans, reflet qui passe au survol. À débloquer : grisée, avec un cadenas.
 */
export default function Medaille({ id, icone, famille, niveau, size = 72 }: { id: string; icone: IconName; famille: Famille; niveau: Niveau; size?: number }) {
  const ok = niveau > 0;
  const f = ok ? FAMILLES[famille] : GRIS;
  const metal = ok ? NIVEAUX[niveau as Exclude<Niveau, 0>].stops : GRIS_METAL;
  const k = `${id}-${niveau}`.replace(/[^a-z0-9-]/gi, "");
  const h = (size * 112) / 100;
  return (
    <span className={`medaille relative inline-block shrink-0 ${ok ? "medaille-ok" : "medaille-verrou"} ${niveau === 4 ? "medaille-legende" : ""}`} style={{ width: size, height: h }}>
      <svg viewBox="0 0 100 112" width={size} height={h} aria-hidden className="overflow-visible">
        <defs>
          <linearGradient id={`m-${k}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={metal[0]} /><stop offset=".5" stopColor={metal[1]} /><stop offset="1" stopColor={metal[2]} />
          </linearGradient>
          <radialGradient id={`c-${k}`} cx=".35" cy=".3" r=".85">
            <stop offset="0" stopColor={f.clair} /><stop offset="1" stopColor={f.fonce} />
          </radialGradient>
          <clipPath id={`x-${k}`}><polygon points={hexa(50, 46, 30)} /></clipPath>
        </defs>
        {/* rubans */}
        <path d="M33 62 L22 106 L31 100 L38 108 L46 70 Z" fill={f.fonce} />
        <path d="M67 62 L78 106 L69 100 L62 108 L54 70 Z" fill={f.fonce} />
        <path d="M33 62 L24 99 L31 95 L42 68 Z" fill={f.clair} opacity=".55" />
        {/* contour en métal (coins arrondis par le trait) */}
        <polygon points={hexa(50, 46, 38)} fill={`url(#m-${k})`} stroke={`url(#m-${k})`} strokeWidth="9" strokeLinejoin="round" />
        <polygon points={hexa(50, 46, 38)} fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="1.5" strokeLinejoin="round" transform="translate(0 1.5)" />
        {/* cœur */}
        <polygon points={hexa(50, 46, 30)} fill={`url(#c-${k})`} stroke={f.fonce} strokeWidth="3" strokeLinejoin="round" />
        <g clipPath={`url(#x-${k})`}>
          <ellipse cx="38" cy="24" rx="30" ry="16" fill="#fff" opacity=".28" />
          {ok && <rect className="medaille-reflet" x="-40" y="0" width="16" height="100" fill="#fff" opacity=".45" transform="rotate(20 50 46)" />}
        </g>
        <polygon points={hexa(50, 46, 30)} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" strokeLinejoin="round" />
        {niveau === 4 && (
          <g fill="#fff">
            <path d="M88 10 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
            <path d="M10 30 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4z" />
          </g>
        )}
      </svg>
      <span className="pointer-events-none absolute inset-x-0 flex justify-center text-white drop-shadow-[0_1.5px_0_rgba(0,0,0,.35)]" style={{ top: (size * 46) / 100 - size * 0.16 }}>
        <Icon name={icone} size={Math.round(size * 0.32)} />
      </span>
      {!ok && (
        <span className="absolute flex items-center justify-center rounded-full border-2 border-surface bg-texte-3 text-surface" style={{ width: size * 0.3, height: size * 0.3, right: size * 0.06, top: size * 0.62 }}>
          <Icon name="lock" size={Math.round(size * 0.17)} />
        </span>
      )}
    </span>
  );
}
