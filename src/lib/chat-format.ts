import { CONFIG } from "@/config/constants";
import { resultatTexte, type Format } from "./quiz/formats";

// Types et fonctions pures du chat de groupe (D53), utilisables côté client.

/** Score affiché dans le chat quand un joueur termine un quiz d'une matière (D53). */
export type Activite = {
  subjectId: string;
  matiere: string;
  jour: number;
  saison: number;
  bonnes: number;
  total: number;
  dureeMs: number;
  gemmes: number | null; // provisoires au moment du message
  retard: number; // jours de retard (rattrapage)
  cloturee: boolean; // tentative abandonnée puis clôturée automatiquement
  format?: Format; // jeu du jour (absent sur les anciens messages : QCM)
};

export type ChatMessage = {
  id: number;
  type: "texte" | "activite";
  texte: string;
  activite: Activite | null;
  createdAt: string;
  userId: string | null;
  pseudo: string;
  avatarV: number | null;
};

/** « 2 min 05 », « 48 s ». */
export function formatDuree(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
}

/** Résumé texte d'une activité, ex. « 8/10 en 2 min 05 · 30 gemmes · rattrapage (1 j de retard) ». */
export function resumeActivite(a: Activite): string {
  const parts = [`${resultatTexte(a.format ?? "qcm", a.total - a.bonnes, a.total)}${a.cloturee ? " (temps écoulé)" : ` en ${formatDuree(a.dureeMs)}`}`];
  if (a.gemmes != null) parts.push(`${a.gemmes} gemme${a.gemmes > 1 ? "s" : ""}`);
  if (a.retard > 0) parts.push(`rattrapage (${a.retard} j de retard)`);
  return parts.join(" · ");
}

/** Nettoie un message saisi : espaces superflus retirés, longueur limitée. Vide → null. */
export function nettoyerTexte(brut: unknown): string | null {
  const t = String(brut ?? "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, CONFIG.CHAT_MAX_CARACTERES);
  return t ? t : null;
}
