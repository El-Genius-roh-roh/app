import { describe, expect, it } from "vitest";
import { motsCles, recaler, type PageTexte } from "./source";

const page = (numero: number, texte: string, doc = "d1"): PageTexte => ({ id: `${doc}-${numero}`, document_id: doc, numero, mots: motsCles(texte) });
const cours = [
  page(1, "Introduction à la microéconomie : le consommateur et le producteur"),
  page(2, "Le budget et le choix optimal. Avec un revenu et des prix, le consommateur égalise le taux marginal de substitution au rapport des prix"),
  page(3, "Le paradoxe de Saint-Pétersbourg : un jeu d'espérance infinie que personne ne paierait cher ; Bernoulli propose l'utilité espérée"),
  page(4, "Investissements : espérance de rendement et écart-type, dominance moyenne-variance"),
];

describe("recalage de la page source (D70)", () => {
  it("garde la page citée quand elle contient la réponse", () => {
    const r = recaler("Quelle est la condition d'optimum du consommateur ? Taux marginal de substitution égal au rapport des prix", [cours[1]], cours);
    expect(r.map((p) => p.numero)).toEqual([2]);
  });
  it("corrige une page citée sans rapport", () => {
    const r = recaler("Le paradoxe de Saint-Pétersbourg montre que : l'espérance infinie ne suffit pas, d'où l'utilité espérée de Bernoulli", [cours[3]], cours);
    expect(r.map((p) => p.numero)).toEqual([3]);
  });
  it("ne change rien si aucune page n'est nettement meilleure (texte trop pauvre)", () => {
    expect(recaler("Vrai ou faux : x = 2", [cours[0]], cours)).toEqual([cours[0]]);
  });
  it("à égalité, préfère la page la plus proche de celle citée", () => {
    const c = [page(1, "alpha bravo charlie delta echos"), page(5, "texte sans rapport"), page(9, "alpha bravo charlie delta echos")];
    expect(recaler("alpha bravo charlie delta echos", [c[1]], c)[0].numero).toBe(1);
    const d = [page(2, "texte sans rapport"), page(3, "alpha bravo charlie delta echos"), page(9, "alpha bravo charlie delta echos")];
    expect(recaler("alpha bravo charlie delta echos", [d[0]], d)[0].numero).toBe(3);
  });
  it("ignore accents, majuscules et mots de question", () => {
    expect([...motsCles("Quelle affirmation est CORRECTE à propos de l'Élasticité ?")]).toEqual(["propos", "elasticite"]);
  });
});
