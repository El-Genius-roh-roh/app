import { describe, expect, it } from "vitest";
import { familleDe, niveauDe, prochainPalier } from "./badges";

describe("badges (D58)", () => {
  it("à débloquer : niveau 0", () => expect(niveauDe("premier", false, 0)).toBe(0));
  it("cumulables : bronze, argent, or, légendaire", () => {
    expect([1, 4, 5, 9, 10, 24, 25].map((n) => niveauDe("premier", true, n))).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
  it("paliers selon la difficulté", () => {
    expect([niveauDe("serie-3", true), niveauDe("serie-7", true), niveauDe("serie-30", true)]).toEqual([1, 2, 3]);
    expect([niveauDe("quiz-10", true), niveauDe("quiz-50", true)]).toEqual([2, 3]);
  });
  it("titres et champion de saison : légendaire", () => {
    expect(niveauDe("eclair", true, undefined, true)).toBe(4);
    expect(niveauDe("champion", true, 1)).toBe(4);
  });
  it("prochain palier", () => {
    expect(prochainPalier(3)).toEqual({ cible: 5, niveau: 2 });
    expect(prochainPalier(30)).toBeNull();
  });
  it("familles", () => {
    expect(["fidele-7", "serie-3", "premier", "rapide", "sans-faute", "memory", "gladiateur", "pilier"].map(familleDe))
      .toEqual(["regularite", "regularite", "competition", "vitesse", "maitrise", "revision", "arene", "groupe"]);
  });
});
