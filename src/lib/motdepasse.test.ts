import { describe, expect, it } from "vitest";
import { MOT_DE_PASSE } from "@/config/constants";
import { bloque, echec, hacher, motDePasseInvalide, reussite, verifier } from "./motdepasse";

describe("mots de passe (D61)", () => {
  it("le bon mot de passe passe, un autre non", () => {
    const h = hacher("révisions2026");
    expect(verifier("révisions2026", h)).toBe(true);
    expect(verifier("revisions2026", h)).toBe(false);
    expect(verifier("révisions2026", null)).toBe(false);
    expect(verifier("x", "nimportequoi")).toBe(false);
  });
  it("jamais stocké en clair, sel différent à chaque fois", () => {
    const a = hacher("secret12"), b = hacher("secret12");
    expect(a).not.toContain("secret12");
    expect(a).not.toBe(b);
  });
  it("longueur minimale", () => {
    expect(motDePasseInvalide("a".repeat(MOT_DE_PASSE.MIN - 1))).not.toBeNull();
    expect(motDePasseInvalide("a".repeat(MOT_DE_PASSE.MIN))).toBeNull();
  });
  it("bloqué après trop d'essais ratés, débloqué après la fenêtre ou une réussite", () => {
    const e = "test@example.invalid";
    for (let i = 0; i < MOT_DE_PASSE.ESSAIS_MAX; i++) echec(e, 1000);
    expect(bloque(e, 1000)).toBe(true);
    expect(bloque(e, 1000 + MOT_DE_PASSE.ESSAIS_FENETRE_MS)).toBe(false);
    for (let i = 0; i < MOT_DE_PASSE.ESSAIS_MAX; i++) echec(e, 5000);
    reussite(e);
    expect(bloque(e, 5000)).toBe(false);
  });
});
