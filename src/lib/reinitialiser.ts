// Relancer la saison d'une matière (D73) : réservé à l'admin du groupe, en cas de souci (mauvais cours, questions hors
// sujet…). La saison en cours repart de son 1er jour aujourd'hui. Fonction pure, testée dans reinitialiser.test.ts.

const jour = (d: string) => { const [a, m, j] = d.split("-").map(Number); return Math.floor(Date.UTC(a, m - 1, j) / 86_400_000); };
const date = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);

/**
 * Saison à relancer et nouvelle date de début de la matière, pour que cette saison commence `aujourdhui`.
 * Saison à relancer : celle d'aujourd'hui ; avant le début, la 1re ; après la fin, la dernière. Les saisons
 * précédentes gardent leurs résultats (leurs dates sont décalées d'autant).
 */
export function saisonARelancer(dateDebut: string, joursParSaison: number, nbSaisons: number, aujourdhui: string): { saison: number; dateDebut: string } {
  const ecart = jour(aujourdhui) - jour(dateDebut);
  const saison = Math.min(Math.max(1, Math.floor(ecart / joursParSaison) + 1), nbSaisons);
  return { saison, dateDebut: date(jour(aujourdhui) - (saison - 1) * joursParSaison) };
}
