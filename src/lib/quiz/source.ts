// Page source d'une question (D70) : l'IA se trompe parfois de référence de slide (≈ 15 % des questions), et
// « Voir dans le cours » montrait alors une page sans rapport. On vérifie la page citée en comparant les mots de la
// question (énoncé, bonne réponse, explication) au texte des pages du cours. Fonctions pures, testées dans source.test.ts.

const VIDES = new Set(["quelle", "quels", "quelles", "laquelle", "lequel", "parmi", "suivantes", "suivante", "affirmation",
  "correcte", "exacte", "fausse", "propositions", "proposition", "comme", "entre", "toujours", "jamais", "aussi", "alors",
  "cette", "celui", "celle", "leurs", "notre", "votre", "selon", "avoir", "faire", "permet", "dans", "donc", "where", "which"]);

/** Mots significatifs (5 lettres ou plus, sans accents, hors mots de question courants). */
export function motsCles(s: string): Set<string> {
  const m = s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{5,}/g) ?? [];
  return new Set(m.filter((w) => !VIDES.has(w)));
}

/** Nombre de mots de la question présents dans la page. */
export function score(mots: Set<string>, page: Set<string>): number {
  let n = 0;
  for (const w of mots) if (page.has(w)) n++;
  return n;
}

export type PageTexte = { id: string; document_id: string; numero: number; mots: Set<string> };

/** Une autre page ne remplace la page citée que si elle est nettement meilleure (prudence : le texte des PDF est imparfait). */
export const RECALAGE = { SCORE_MIN: 4, RATIO: 0.5 } as const;

/**
 * Pages sources à garder : les pages citées si l'une d'elles contient assez de mots de la question ; sinon la page du
 * cours qui en contient le plus (en cas d'égalité, la plus proche de la page citée, dans le même PDF d'abord).
 */
export function recaler<P extends PageTexte>(texteQuestion: string, citees: P[], cours: P[]): P[] {
  if (!cours.length) return citees;
  const mots = motsCles(texteQuestion);
  const cite = citees.length ? Math.max(...citees.map((p) => score(mots, p.mots))) : 0;
  const ref = citees[0];
  const distance = (p: P) => (ref && p.document_id === ref.document_id ? Math.abs(p.numero - ref.numero) : 1e6);
  let best: P | null = null, bs = -1;
  for (const p of cours) {
    const s = score(mots, p.mots);
    if (s > bs || (s === bs && best && distance(p) < distance(best))) { best = p; bs = s; }
  }
  if (!best || bs < RECALAGE.SCORE_MIN || cite >= bs * RECALAGE.RATIO) return citees;
  return [best];
}
