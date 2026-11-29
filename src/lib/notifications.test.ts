import { describe, expect, it } from "vitest";
import { exploit, heureParis, texteExploit, texteRappel } from "./notifications";

describe("exploits notifiés (D57)", () => {
  const p = (erreurs: number, dureeMs: number) => ({ erreurs, dureeMs });
  it("record : meilleur que toutes les parties précédentes (erreurs puis temps)", () => {
    expect(exploit("qcm", p(1, 50_000), [p(2, 30_000), p(1, 60_000)]).record).toBe(true);
    expect(exploit("qcm", p(1, 70_000), [p(1, 60_000)]).record).toBe(false);
    expect(exploit("qcm", p(1, 60_000), [p(1, 60_000)]).record).toBe(false); // égalité : pas de record
  });
  it("Memory : record au temps seul", () => {
    expect(exploit("memory", p(9, 40_000), [p(0, 50_000)]).record).toBe(true);
  });
  it("pas de record à la toute première partie", () => {
    expect(exploit("relier", p(0, 1000), []).record).toBe(false);
  });
  it("sans-faute", () => {
    expect(exploit("qcm", p(0, 90_000), [p(0, 10_000)])).toEqual({ record: false, sansFaute: true });
  });
  it("textes", () => {
    expect(texteExploit("Jul", "Maths", "qcm", p(0, 65_000), 10, { record: true, sansFaute: true })?.titre).toBe("Nouveau record en Maths");
    expect(texteExploit("Jul", "Maths", "memory", p(0, 42_000), 8, { record: false, sansFaute: true })?.texte).toBe("Jul a fait un sans-faute au Memory (en 42 s).");
    expect(texteExploit("Jul", "Maths", "qcm", p(3, 1), 10, { record: false, sansFaute: false })).toBeNull();
  });
});

describe("rappel du soir (D57)", () => {
  it("un seul message pour toutes les matières", () => {
    expect(texteRappel(["Maths"]).titre).toBe("Ton jeu du jour t'attend");
    expect(texteRappel(["Maths", "Stats"]).titre).toBe("Il te reste 2 jeux du jour");
    expect(texteRappel(["A", "B", "C", "D", "E"]).texte).toMatch(/^A, B et 3 autres/);
  });
});

describe("heure de Paris", () => {
  it("hiver (UTC+1) et été (UTC+2)", () => {
    expect(heureParis(new Date("2026-11-29T06:00:00Z"))).toBe(7);
    expect(heureParis(new Date("2026-11-29T17:00:00Z"))).toBe(18);
    expect(heureParis(new Date("2026-07-01T16:30:00Z"))).toBe(18);
    expect(heureParis(new Date("2026-11-29T23:30:00Z"))).toBe(0);
  });
});
