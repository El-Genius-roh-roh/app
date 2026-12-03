// Pages de sommaire (D72) : seule la 1re page commence par « Sommaire » ; les suivantes (suite de la table des matières)
// étaient prises pour du contenu. Or elles citent tous les chapitres : l'IA écrivait alors, dès le 1er jour, des
// questions sur la fin du cours. Une page dont la plupart des lignes sont des entrées de table des matières (points de
// conduite « . . . . » ou « ……… » suivis d'un numéro de page) est un sommaire. Fonction pure, testée dans sommaire.test.ts.

const ENTREE = /(?:(?:\.\s?){4,}|…{2,}|_{4,})\s*\d{1,4}\s*$/;
const TITRE_NUMERO = /^\d+(?:\.\d+)*\.?\s+\S.*\s\d{1,4}$/; // « 12 Théorie des jeux non coopératifs 39 »

export function estSommaire(lignes: string[]): boolean {
  const L = lignes.map((l) => l.trim()).filter(Boolean);
  if (L.length < 4) return false;
  const entrees = L.filter((l) => ENTREE.test(l)).length;
  const titres = L.filter((l) => !ENTREE.test(l) && TITRE_NUMERO.test(l)).length;
  return entrees >= 3 && entrees + titres >= L.length * 0.5;
}
