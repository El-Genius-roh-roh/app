import { describe, it, expect } from "vitest";
import { ligueDe, series, vitrine, exploitsDuJour, tropheesFinSaison, tropheesParJour, placesGagnantes, type Resultat } from "./trophees";

describe("ligues", () => {
  it("Bronze au départ, avec la progression vers Argent", () => {
    expect(ligueDe(0)).toMatchObject({ index: 0, manque: 100, progression: 0 });
    expect(ligueDe(0).ligue.nom).toBe("Bronze");
    expect(ligueDe(50).progression).toBeCloseTo(0.5);
  });
  it("change de ligue pile au seuil", () => {
    expect(ligueDe(99).ligue.nom).toBe("Bronze");
    expect(ligueDe(100).ligue.nom).toBe("Argent");
    expect(ligueDe(800).ligue.nom).toBe("Diamant");
  });
  it("ligue maximale : plus de suivante", () => {
    expect(ligueDe(99999)).toMatchObject({ suivante: null, progression: 1, manque: 0 });
  });
});

describe("séries de jours", () => {
  it("plus longue série et série en cours", () => {
    const d = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"];
    expect(series(d, "2026-11-06")).toEqual({ max: 3, actuelle: 2 });
    expect(series(d, "2026-11-07")).toEqual({ max: 3, actuelle: 2 }); // hier compte encore
    expect(series(d, "2026-11-08")).toEqual({ max: 3, actuelle: 0 }); // série cassée
  });
  it("plusieurs matières le même jour comptent pour un seul jour, à cheval sur deux mois", () => {
    expect(series(["2026-10-31", "2026-10-31", "2026-11-01"], "2026-11-01")).toEqual({ max: 2, actuelle: 2 });
  });
});

const r = (dayId: string, userId: string, rang: number, erreurs: number, dureeMs: number, date = "2026-11-01"): Resultat =>
  ({ dayId, date, userId, rang, erreurs, dureeMs });

describe("exploits du jour", () => {
  it("seul ce jour-là : ni 1er ni plus rapide, mais sans faute possible", () => {
    expect(exploitsDuJour([r("j", "A", 1, 0, 5000)], "A")).toEqual({ premier: false, sansFaute: true, plusRapide: false });
  });
  it("le 1er n'est pas forcément le plus rapide (les erreurs passent avant le temps)", () => {
    const jour = [r("j", "A", 1, 0, 50000), r("j", "B", 2, 2, 20000)];
    expect(exploitsDuJour(jour, "A")).toMatchObject({ premier: true, plusRapide: false });
    expect(exploitsDuJour(jour, "B")).toMatchObject({ premier: false, plusRapide: true });
  });
});

describe("vitrine", () => {
  it("compte les trophées cumulables et débloque les séries", () => {
    const res = [
      r("j1", "A", 1, 0, 1000, "2026-11-01"), r("j1", "B", 2, 1, 900, "2026-11-01"),
      r("j2", "A", 1, 0, 800, "2026-11-02"), r("j2", "B", 2, 0, 900, "2026-11-02"),
      r("j3", "A", 2, 1, 800, "2026-11-03"), r("j3", "B", 1, 0, 700, "2026-11-03"),
    ];
    const v = vitrine(res, "A", "2026-11-03");
    const n = (id: string) => v.trophees.find((t) => t.id === id)!.nombre;
    expect(n("premier")).toBe(2);
    expect(n("sans-faute")).toBe(2);
    expect(n("rapide")).toBe(1);
    expect(n("serie-3")).toBe(1);
    expect(n("serie-7")).toBe(0);
    expect(v).toMatchObject({ serieActuelle: 3, serieMax: 3, quizJoues: 3 });
  });
});

describe("trophées de fin de saison (D30, D47, docs/04 §8)", () => {
  it("seule la moitié haute gagne (arrondie au-dessus) : 7 → 4, 8 → 4 (D67)", () => {
    expect([1, 2, 3, 4, 5, 7, 8, 9].map(placesGagnantes)).toEqual([0, 1, 2, 2, 3, 4, 4, 5]);
    const c = (n: number) => Array.from({ length: n }, (_, i) => ({ userId: String.fromCharCode(65 + i), rang: i + 1 }));
    expect([...tropheesFinSaison(c(7), 10).values()]).toEqual([70, 40, 20, 10, 0, 0, 0]);
    expect([...tropheesFinSaison(c(8), 10).values()]).toEqual([70, 40, 20, 10, 0, 0, 0, 0]);
    expect([...tropheesFinSaison(c(4), 30).values()]).toEqual([60, 30, 0, 0]);
  });
  it("l'écart entre deux places grandit vers le haut (barème type F1)", () => {
    const v = Array.from({ length: 6 }, (_, i) => tropheesParJour(i + 1, 12));
    expect(v).toEqual([16, 11, 7, 4, 2, 1]);
    const ecarts = v.slice(0, -1).map((x, i) => x - v[i + 1]);
    for (let i = 1; i < ecarts.length; i++) expect(ecarts[i - 1]).toBeGreaterThan(ecarts[i]);
  });
  it("ex æquo : même gain, et seuls ceux strictement derrière comptent", () => {
    const t = tropheesFinSaison([{ userId: "A", rang: 1 }, { userId: "B", rang: 1 }, { userId: "C", rang: 3 }], 10);
    expect(t.get("A")).toBe(20);
    expect(t.get("B")).toBe(20);
    expect(t.get("C")).toBe(0);
  });
  it("tous ex æquo : personne derrière, aucun trophée", () => {
    expect([...tropheesFinSaison([{ userId: "A", rang: 1 }, { userId: "B", rang: 1 }], 10).values()]).toEqual([0, 0]);
  });
  it("joueur seul : aucun trophée", () => {
    expect(tropheesFinSaison([{ userId: "A", rang: 1 }], 30).get("A")).toBe(0);
  });
  it("une saison plus longue rapporte plus", () => {
    const c = [{ userId: "A", rang: 1 }, { userId: "B", rang: 2 }];
    expect(tropheesFinSaison(c, 60).get("A")).toBe(2 * tropheesFinSaison(c, 30).get("A")!);
  });
});
