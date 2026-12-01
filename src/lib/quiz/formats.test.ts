import { describe, expect, it } from "vitest";
import { DEFI } from "@/config/constants";
import { addDays } from "../clock";
import { rng } from "../rng";
import { critereDe, formatDuJour, note, formatJouable, jeuxValides, memePaire, numeroDuJour, paquetMemory, propositionVF, relierJuste, reserveRelier, resultatTexte, vfJuste } from "./formats";

describe("format du défi du jour", () => {
  it("le même toute la journée, un autre le lendemain, et tous y passent", () => {
    const n = DEFI.FORMATS.length;
    const jours = Array.from({ length: n }, (_, i) => formatDuJour(addDays("2026-11-30", i), "matiere-a"));
    expect(new Set(jours).size).toBe(n);
    expect(formatDuJour("2026-11-30", "matiere-a")).toBe(formatDuJour("2026-11-30", "matiere-a"));
    expect(formatDuJour(addDays("2026-11-30", n), "matiere-a")).toBe(jours[0]);
  });
  it("numéro du jour continu au changement d'année", () => {
    expect(numeroDuJour("2027-01-01") - numeroDuJour("2026-12-31")).toBe(1);
  });
  it("Relier sans au moins deux QCM retombe sur le QCM", () => {
    expect([formatJouable("relier", 1), formatJouable("relier", 2), formatJouable("vf", 0)]).toEqual(["qcm", "relier", "vf"]);
  });
});

describe("Vrai ou faux", () => {
  it("propose la bonne réponse environ une fois sur deux, sinon un autre choix", () => {
    const r = rng(7);
    const props = Array.from({ length: 400 }, () => propositionVF(4, 2, r));
    const bonnes = props.filter((p) => p === 2).length;
    expect(bonnes).toBeGreaterThan(150);
    expect(bonnes).toBeLessThan(250);
    expect(props.every((p) => p >= 0 && p < 4)).toBe(true);
  });
  it("juste : « vrai » sur la bonne réponse, « faux » sur une autre", () => {
    expect([vfJuste(0, 2, 2), vfJuste(1, 2, 2), vfJuste(1, 0, 2), vfJuste(0, 0, 2)]).toEqual([true, false, true, false]);
  });
});

describe("Relier", () => {
  it("la réserve perd les réponses des questions déjà jouées, dans l'ordre tiré", () => {
    expect(reserveRelier(["c", "a", "b"], new Set(["a"]))).toEqual(["c", "b"]);
  });
  it("juste si le texte est le même (casse et espaces ignorés)", () => {
    expect([relierJuste("NP ", "np"), relierJuste("np(1-p)", "np")]).toEqual([true, false]);
  });
});

describe("jeu du jour (D46)", () => {
  it("roulement QCM, Relier, Memory (D54)", () => {
    expect([...DEFI.FORMATS]).toEqual(["qcm", "relier", "memory"]);
    const vus = new Set(Array.from({ length: 3 }, (_, i) => formatDuJour(addDays("2026-11-30", i), "matiere-a")));
    expect(vus.size).toBe(3);
  });
  it("jamais deux jours de suite le même jeu, ni Memory le premier jour (D54)", () => {
    for (let m = 0; m < 30; m++) {
      const jours = Array.from({ length: 40 }, (_, i) => formatDuJour(addDays("2026-11-30", i), `matiere-${m}`));
      expect(jours[0]).not.toBe("memory");
      expect(jours[0]).not.toBe(formatDuJour("2026-11-29", `matiere-${m}`));
      jours.slice(1).forEach((f, i) => expect(f).not.toBe(jours[i]));
    }
  });
  it("le 29/11 : jamais Memory (le 28/11 en était un partout)", () => {
    for (let m = 0; m < 30; m++) expect(formatDuJour("2026-11-29", `matiere-${m}`)).not.toBe("memory");
  });
  it("le 29/11 garde l'ancien roulement (jours déjà joués)", () => {
    const jeux = new Set(Array.from({ length: 12 }, (_, i) => formatDuJour("2026-11-29", `matiere-${i}`)));
    expect(jeux.size).toBeGreaterThan(1);
  });
  it("Memory sans assez de paires retombe sur le QCM", () => {
    expect(formatJouable("memory", 8, DEFI.MEMORY_MIN_PAIRES)).toBe("memory");
    expect(formatJouable("memory", 8, DEFI.MEMORY_MIN_PAIRES - 1)).toBe("qcm");
    expect(formatJouable("mort_subite", 0)).toBe("mort_subite");
  });
  it("Memory classé au temps, les autres aux erreurs puis au temps", () => {
    expect(critereDe("memory")).toBe("temps");
    expect(critereDe("qcm")).toBe("erreurs");
    expect(critereDe("mort_subite")).toBe("erreurs");
    expect(critereDe("relier")).toBe("erreurs");
  });
  it("score affiché selon le jeu", () => {
    expect(resultatTexte("qcm", 2, 10)).toBe("8/10");
    expect(resultatTexte("mort_subite", 4, 10)).toBe("série de 6");
    expect(resultatTexte("memory", 3, 8)).toBe("3 ratés");
    expect(resultatTexte("memory", 0, 8)).toBe("sans faute");
  });
});

describe("Memory du jour", () => {
  it("deux cartes par question, mélangées", () => {
    const p = paquetMemory(["a", "b", "c"], rng(1));
    expect(p).toHaveLength(6);
    expect([...p].sort()).toEqual(["a:q", "a:r", "b:q", "b:r", "c:q", "c:r"]);
  });
  it("une paire = même question, une face énoncé et une face réponse", () => {
    const p = ["a:q", "b:r", "a:r", "b:q"];
    expect(memePaire(p, 0, 2)).toBe("a");
    expect(memePaire(p, 1, 3)).toBe("b");
    expect(memePaire(p, 0, 1)).toBeNull();
    expect(memePaire(p, 0, 0)).toBeNull();
    expect(memePaire(p, 0, 9)).toBeNull();
  });
});

describe("roulement décalé par matière (D50)", () => {
  it("le même jour, les matières n'ont pas toutes le même jeu", () => {
    const jeux = new Set(Array.from({ length: 12 }, (_, i) => formatDuJour("2026-12-01", `matiere-${i}`)));
    expect(jeux.size).toBeGreaterThan(1);
  });
  it("avant la date de décalage, roulement commun (les jeux déjà joués ne changent pas)", () => {
    expect(formatDuJour("2026-11-28", "x")).toBe("memory");
    expect(formatDuJour("2026-11-28", "y")).toBe("memory");
  });
});

describe("choix des mini-jeux (D63)", () => {
  const jours = (r: { depuis: string; jeux: string[] }[], debut: string, n: number, m = "matiere-a") =>
    Array.from({ length: n }, (_, i) => formatDuJour(addDays(debut, i), m, r));
  it("sans choix : roulement par défaut inchangé", () => {
    expect(jours([], "2026-12-01", 6)).toEqual(Array.from({ length: 6 }, (_, i) => formatDuJour(addDays("2026-12-01", i), "matiere-a")));
  });
  it("un seul jeu : tous les jours", () => {
    expect(new Set(jours([{ depuis: "2026-12-01", jeux: ["qcm"] }], "2026-12-01", 10))).toEqual(new Set(["qcm"]));
  });
  it("QCM + Memory : alternance, jamais deux fois de suite, y compris au changement", () => {
    for (let m = 0; m < 20; m++) {
      const r = [{ depuis: "2026-12-05", jeux: ["memory", "qcm"] }];
      const j = jours(r, "2026-12-01", 15, `matiere-${m}`);
      expect(new Set(j.slice(4))).toEqual(new Set(["qcm", "memory"]));
      j.slice(1).forEach((f, i) => expect(f).not.toBe(j[i]));
    }
  });
  it("avant le changement, les jours gardent leur jeu", () => {
    const r = [{ depuis: "2026-12-05", jeux: ["qcm"] }];
    expect(jours(r, "2026-12-01", 4)).toEqual(jours([], "2026-12-01", 4));
  });
  it("plusieurs changements de suite", () => {
    const r = [{ depuis: "2026-12-03", jeux: ["relier", "memory"] }, { depuis: "2026-12-08", jeux: ["qcm", "relier", "memory"] }, { depuis: "2026-12-12", jeux: ["qcm", "memory"] }];
    for (let m = 0; m < 20; m++) {
      const j = jours(r, "2026-12-01", 20, `matiere-${m}`);
      j.slice(1).forEach((f, i) => expect(f).not.toBe(j[i]));
      expect(j.slice(2, 7).every((f) => f !== "qcm")).toBe(true);
    }
  });
  it("jeux inconnus ignorés", () => {
    expect(jeuxValides(["memory", "truc", "qcm", "qcm"])).toEqual(["qcm", "memory"]);
  });
});

describe("Mort subite au choix (D63)", () => {
  it("cochable, dans le roulement, jamais deux jours de suite", () => {
    expect(jeuxValides(["mort_subite", "qcm"])).toEqual(["qcm", "mort_subite"]);
    const r = [{ depuis: "2026-12-01", jeux: ["qcm", "mort_subite"] }];
    const j = Array.from({ length: 8 }, (_, i) => formatDuJour(addDays("2026-12-01", i), "matiere-a", r));
    expect(new Set(j)).toEqual(new Set(["qcm", "mort_subite"]));
    j.slice(1).forEach((f, i) => expect(f).not.toBe(j[i]));
  });
  it("pas dans le roulement par défaut", () => {
    const j = Array.from({ length: 9 }, (_, i) => formatDuJour(addDays("2026-12-01", i), "matiere-a"));
    expect(j).not.toContain("mort_subite");
  });
});

describe("note sur 10 (D66)", () => {
  it("bonnes réponses ramenées sur 10, Memory exclu, jamais négative", () => {
    expect(note("qcm", 2, 10, 10)).toBe(8);
    expect(note("relier", 9, 10, 10)).toBe(1);
    expect(note("mort_subite", 4, 10, 10)).toBe(6);
    expect(note("qcm", 1, 8, 10)).toBeCloseTo(8.75);
    expect(note("memory", 48, 8, 10)).toBeNull();
    expect(note("qcm", 15, 10, 10)).toBe(0);
    expect(note("qcm", 0, 0, 10)).toBeNull();
  });
});
