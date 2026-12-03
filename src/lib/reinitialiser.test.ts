import { describe, expect, it } from "vitest";
import { saisonARelancer } from "./reinitialiser";

describe("relancer la saison (D73)", () => {
  it("saison en cours : elle recommence aujourd'hui", () => {
    expect(saisonARelancer("2026-12-03", 5, 1, "2026-12-05")).toEqual({ saison: 1, dateDebut: "2026-12-05" });
    expect(saisonARelancer("2026-11-01", 10, 3, "2026-11-15")).toEqual({ saison: 2, dateDebut: "2026-11-05" });
  });
  it("avant le début : la 1re saison ; après la fin : la dernière", () => {
    expect(saisonARelancer("2026-12-10", 5, 2, "2026-12-03")).toEqual({ saison: 1, dateDebut: "2026-12-03" });
    expect(saisonARelancer("2026-11-01", 5, 2, "2026-12-31")).toEqual({ saison: 2, dateDebut: "2026-12-26" });
  });
  it("passe les changements de mois et d'année", () => {
    expect(saisonARelancer("2026-12-30", 7, 2, "2027-01-08")).toEqual({ saison: 2, dateDebut: "2027-01-01" });
  });
});
