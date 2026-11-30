import { describe, expect, it } from "vitest";
import { DISCUSSION } from "@/config/constants";
import { estReaction, nettoyer } from "./discussion";

describe("discussion (D60)", () => {
  it("nettoie le texte : espaces autour, lignes vides en trop, longueur max", () => {
    expect(nettoyer("  salut \r\n\r\n\r\n\r\nça va ?  ")).toBe("salut\n\nça va ?");
    expect(nettoyer("   ")).toBe("");
    expect(nettoyer("a".repeat(DISCUSSION.MAX_CARACTERES + 50))).toHaveLength(DISCUSSION.MAX_CARACTERES);
  });
  it("seulement les réactions prévues", () => {
    expect(estReaction("🔥")).toBe(true);
    expect(estReaction("<script>")).toBe(false);
  });
});
