import { describe, expect, it } from "vitest";
import { choisirModele } from "./llm";

describe("choisirModele (D74)", () => {
  const dispo = ["qwen3-8-27b", "gemma4-26b-moe", "qwen3-vl", "qwen3-embedding-8b", "qwen4-35b-moe"];
  it("prend le premier préféré disponible", () => {
    expect(choisirModele(dispo, ["qwen9", "qwen4-35b-moe", "qwen3-8-27b"])).toBe("qwen4-35b-moe");
  });
  it("sinon le premier modèle de discussion (pas d'embedding ni de vision)", () => {
    expect(choisirModele(["qwen3-embedding-8b", "qwen3-vl", "mistral-x"], ["absent"])).toBe("mistral-x");
  });
  it("aucun modèle : null", () => {
    expect(choisirModele(["qwen3-embedding-8b"], [])).toBeNull();
  });
});
