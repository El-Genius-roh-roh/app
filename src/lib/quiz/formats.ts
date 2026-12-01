// Jeu du jour (D46) : chaque matière a un jeu du jour qui change chaque jour par roulement (QCM, Memory, Mort subite,
// Relier), toujours sur les questions du jour. Fonctions pures, testées dans formats.test.ts. Le format est choisi au
// début de la tentative et gardé dans `attempts.format` : la correction reste juste même si la rotation change.
import { DEFI } from "@/config/constants";
import type { IconName } from "@/components/Icon";
import type { Critere } from "../scoring";

/** « mort_subite » et « vf » ne font plus partie du roulement mais restent lisibles pour les anciennes tentatives. */
export type Format = (typeof DEFI.FORMATS)[number] | "mort_subite" | "vf";

/** Roulement avant le 30/11/2026 (D46, D50) : gardé pour afficher le bon jeu des jours déjà joués. */
const ANCIEN_ROULEMENT = ["qcm", "memory", "mort_subite", "relier"] as const;

export const FORMATS: Record<Format, { titre: string; consigne: string; classement: string; icone: IconName }> = {
  qcm: { titre: "QCM", consigne: "Une question, plusieurs réponses : choisis la bonne.", classement: "Classement : d'abord les erreurs, puis le temps.", icone: "target" },
  memory: { titre: "Memory", consigne: "Les questions du jour et leurs réponses sont cachées : retrouve chaque paire en retournant deux cartes.", classement: "Classement : au temps. Chaque erreur te fait perdre du temps.", icone: "cards" },
  mort_subite: { titre: "Mort subite", consigne: "Des QCM à la suite : à la première erreur, c'est fini.", classement: "Classement : la plus longue série, puis le temps.", icone: "flame" },
  relier: { titre: "Relier", consigne: "Relie chaque question à sa réponse, piochée dans la liste. Une réponse utilisée ne revient pas.", classement: "Classement : d'abord les erreurs, puis le temps.", icone: "share" },
  vf: { titre: "Vrai ou faux", consigne: "Une question et une réponse proposée : est-ce la bonne ?", classement: "Classement : d'abord les erreurs, puis le temps.", icone: "check" },
};

/** Critère du classement du jour : le Memory se joue au temps (toutes les paires sont trouvées), les autres aux erreurs puis au temps. */
export const critereDe = (f: Format): Critere => (f === "memory" ? "temps" : "erreurs");

/**
 * Score affiché d'une partie terminée : bonnes réponses (QCM, Relier), longueur de la série (Mort subite, où
 * `erreurs` = questions non réussies), ou coups ratés (Memory).
 */
export function resultatTexte(f: Format, erreurs: number, total: number): string {
  if (f === "memory") return erreurs === 0 ? "sans faute" : `${erreurs} raté${erreurs > 1 ? "s" : ""}`;
  if (f === "mort_subite") return `série de ${total - erreurs}`;
  return `${total - erreurs}/${total}`;
}

/**
 * Note d'une partie ramenée sur `sur` (D66), pour la « note moyenne » : bonnes réponses / questions, jamais
 * négative. Le Memory n'a pas de note (il compte les coups ratés, sans limite) : null, il est exclu de la moyenne.
 */
export function note(f: Format, erreurs: number, total: number, sur: number): number | null {
  if (f === "memory" || total <= 0) return null;
  return (Math.min(Math.max(total - erreurs, 0), total) / total) * sur;
}

/** Numéro du jour (jours depuis le 1er janvier 1970) d'une date « AAAA-MM-JJ ». */
export function numeroDuJour(date: string): number {
  const [a, m, j] = date.split("-").map(Number);
  return Math.floor(Date.UTC(a, m - 1, j) / 86_400_000);
}

/** Décalage du roulement propre à une matière (hachage stable de son identifiant). */
function decalage(subjectId: string): number {
  let h = 2166136261;
  for (let i = 0; i < subjectId.length; i++) { h ^= subjectId.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Ancien roulement (jours avant DEFI.ROULEMENT_DEPUIS). Le 28/11 était un Memory partout : le 29/11, une matière qui
 * retombait sur le Memory a un Relier à la place (D54), pour ne pas avoir deux Memory de suite.
 */
function ancienFormat(date: string, subjectId: string): Format {
  const decale = date >= DEFI.DECALAGE_DEPUIS;
  const f = ANCIEN_ROULEMENT[mod(numeroDuJour(date) + (decale ? decalage(subjectId) % ANCIEN_ROULEMENT.length : 0), ANCIEN_ROULEMENT.length)];
  return decale && f === "memory" ? "relier" : f;
}

/**
 * Jeu du jour d'une matière à une date de jeu (D54) : QCM → Relier → Memory → QCM…, un cran par jour, donc jamais deux
 * jours de suite le même jeu. Le point de départ dépend de la matière (le même jour, les matières n'ont pas toutes le
 * même jeu) ; le premier jour du nouveau roulement est un QCM ou un Relier, jamais le jeu de la veille.
 * Avant DEFI.ROULEMENT_DEPUIS : l'ancien roulement, pour les jours déjà joués.
 */
function roulementParDefaut(date: string, subjectId: string): Format {
  const n = numeroDuJour(date);
  if (date < DEFI.ROULEMENT_DEPUIS) return ancienFormat(date, subjectId);
  // premier jour : QCM ou Relier, jamais le jeu de la veille (ancien roulement)
  const n0 = numeroDuJour(DEFI.ROULEMENT_DEPUIS);
  const veille = ancienFormat(DEFI.DECALAGE_DEPUIS, subjectId);
  const depart = veille === "qcm" ? 1 : veille === "relier" ? 0 : decalage(subjectId) % 2;
  const r = DEFI.FORMATS;
  return r[mod(n - n0 + depart, r.length)];
}

/** Mini-jeux choisis pour une matière à partir d'une date de jeu (D63). */
export type Roulement = { depuis: string; jeux: string[] }[];
export type JeuChoisi = (typeof DEFI.JEUX_AU_CHOIX)[number];

/** Liste propre de mini-jeux (connus, sans doublon, dans l'ordre du roulement) ; vide si aucun. */
export const jeuxValides = (jeux: string[]): JeuChoisi[] => DEFI.JEUX_AU_CHOIX.filter((f) => jeux.includes(f));

/**
 * Jeu du jour d'une matière à une date de jeu.
 * Sans choix de mini-jeux (`roulement` vide) : QCM → Relier → Memory (D54).
 * Avec un choix (D63) : roulement sur les seuls jeux choisis, dans le même ordre. À chaque changement, le premier jour
 * reprend au jeu qui suit celui de la veille : jamais deux jours de suite le même jeu (sauf s'il n'y en a qu'un).
 */
export function formatDuJour(date: string, subjectId: string, roulement: Roulement = []): Format {
  const tries = [...roulement].sort((a, b) => a.depuis.localeCompare(b.depuis));
  const i = tries.findLastIndex((r) => r.depuis <= date);
  if (i < 0) return roulementParDefaut(date, subjectId);
  const { depuis } = tries[i];
  const jeux = jeuxValides(tries[i].jeux);
  if (jeux.length === 0) return roulementParDefaut(date, subjectId);
  if (jeux.length === 1) return jeux[0];
  const veille = formatDuJour(addDaysIso(depuis, -1), subjectId, tries.slice(0, i));
  const k = jeux.indexOf(veille as JeuChoisi);
  const depart = k < 0 ? 0 : k + 1;
  return jeux[mod(numeroDuJour(date) - numeroDuJour(depuis) + depart, jeux.length)];
}

const addDaysIso = (date: string, n: number) => new Date((numeroDuJour(date) + n) * 86_400_000).toISOString().slice(0, 10);

/** Relier a besoin d'au moins deux QCM, le Memory de DEFI.MEMORY_MIN_PAIRES paires : sinon on retombe sur le QCM. */
export const formatJouable = (f: Format, nbQcm: number, nbPaires = nbQcm): Format =>
  (f === "relier" && nbQcm < 2) || (f === "memory" && nbPaires < DEFI.MEMORY_MIN_PAIRES) ? "qcm" : f;

/** Vrai ou faux : la réponse proposée, la bonne une fois sur deux, sinon un des autres choix au hasard. */
export function propositionVF(nbChoix: number, correct: number, rand: () => number): number {
  if (nbChoix < 2 || rand() < 0.5) return correct;
  const autres = Array.from({ length: nbChoix }, (_, i) => i).filter((i) => i !== correct);
  return autres[Math.floor(rand() * autres.length)];
}

/** Vrai ou faux : la réponse du joueur (0 = vrai, 1 = faux) est-elle juste ? */
export const vfJuste = (choix: number, proposition: number, correct: number) => (choix === 0) === (proposition === correct);

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

/** Relier : réponses encore disponibles, dans l'ordre tiré au début (celles des questions déjà jouées sont retirées). */
export const reserveRelier = (pool: string[], jouees: Set<string>) => pool.filter((id) => !jouees.has(id));

/** Relier : la réponse choisie est juste si son texte est celui de la bonne réponse (deux questions peuvent avoir la même). */
export const relierJuste = (choisie: string, bonne: string) => norm(choisie) === norm(bonne);

/* ------------------------------------------------------------------ Memory du jour */

/** Carte du Memory du jour, gardée dans `attempts.reserve` : « <id question>:q » (énoncé) ou « <id question>:r » (réponse). */
export type CleCarte = `${string}:${"q" | "r"}`;

/** Paquet mélangé : deux cartes par question (son énoncé et sa bonne réponse). */
export function paquetMemory(ids: string[], rand: () => number): CleCarte[] {
  const a: CleCarte[] = ids.flatMap((id) => [`${id}:q`, `${id}:r`] as CleCarte[]);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const carteDe = (cle: string) => { const i = cle.lastIndexOf(":"); return { id: cle.slice(0, i), face: cle.slice(i + 1) as "q" | "r" }; };

/** Deux cartes du paquet forment une paire : même question, une face énoncé et une face réponse. */
export function memePaire(paquet: string[], a: number, b: number): string | null {
  if (a === b || !paquet[a] || !paquet[b]) return null;
  const x = carteDe(paquet[a]), y = carteDe(paquet[b]);
  return x.id === y.id && x.face !== y.face ? x.id : null;
}
