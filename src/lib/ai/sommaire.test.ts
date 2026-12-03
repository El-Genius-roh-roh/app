import { describe, expect, it } from "vitest";
import { estSommaire } from "./sommaire";
import { mockAnalyzePages } from "./mock";

const suite = `5 Mesurer l'aversion au risque 23
5.1 Pourquoi on ne peut pas utiliser simplement U . . . . . . . . . . . . . . . . 23
5.2 Les deux mesures d'Arrow-Pratt . . . . . . . . . . . . . . . . . . . 23
5.3 Calculs pour les utilités classiques . . . . . . . . . . . . . . . . 24
5.4 Ce que veulent dire DARA, CARA et IARA . . . . . . . . . . . . . . 25
6 Choix de portefeuille 26
6.1 Un actif sûr et un actif risqué . . . . . . . . . . . . . . . . . . 26`;

describe("pages de sommaire (D72)", () => {
  it("reconnaît la suite d'une table des matières, sans le mot « Sommaire »", () => {
    expect(estSommaire(suite.split("\n"))).toBe(true);
    expect(estSommaire(["Table", "Chapitre 1 ……… 3", "Chapitre 2 ……… 9", "Chapitre 3 ……… 14", "Annexe ……… 20"])).toBe(true);
  });
  it("ne confond pas une page de cours", () => {
    expect(estSommaire([
      "12.3 Le dilemme du prisonnier",
      "Deux suspects peuvent se taire (s) ou dénoncer l'autre (f).",
      "Les gains sont donnés dans la matrice ci-dessous.",
      "Chacun a intérêt à dénoncer, quoi que fasse l'autre.",
      "L'équilibre de Nash (f, f) n'est pas Pareto-optimal.",
    ])).toBe(false);
    expect(estSommaire(["Points de suspension . . . dans une phrase de cours", "x = 2", "y = 3", "z = 4"])).toBe(false);
  });
  it("l'analyse des pages met densité 0 au sommaire (pas de questions dessus)", () => {
    const [a] = mockAnalyzePages([suite]);
    expect(a).toMatchObject({ type: "sommaire", densite: 0 });
  });
});
