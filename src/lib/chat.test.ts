import { describe, expect, it } from "vitest";
import { CONFIG } from "@/config/constants";
import { formatDuree, nettoyerTexte, resumeActivite, type Activite } from "./chat-format";

const base: Activite = { subjectId: "s", matiere: "Stats", jour: 3, saison: 1, bonnes: 8, total: 10, dureeMs: 125_000, gemmes: 30, retard: 0, cloturee: false };

describe("chat de groupe", () => {
  it("formate les durées", () => {
    expect(formatDuree(48_000)).toBe("48 s");
    expect(formatDuree(125_000)).toBe("2 min 05");
  });
  it("résume un score", () => {
    expect(resumeActivite(base)).toBe("8/10 en 2 min 05 · 30 gemmes");
    expect(resumeActivite({ ...base, gemmes: null, retard: 2 })).toBe("8/10 en 2 min 05 · rattrapage (2 j de retard)");
    expect(resumeActivite({ ...base, cloturee: true, gemmes: 1 })).toBe("8/10 (temps écoulé) · 1 gemme");
    expect(resumeActivite({ ...base, format: "memory", bonnes: 5, total: 8 })).toBe("3 ratés en 2 min 05 · 30 gemmes");
    expect(resumeActivite({ ...base, format: "mort_subite" })).toBe("série de 8 en 2 min 05 · 30 gemmes");
  });
  it("nettoie les messages", () => {
    expect(nettoyerTexte("   ")).toBeNull();
    expect(nettoyerTexte(undefined)).toBeNull();
    expect(nettoyerTexte(" salut\r\n\n\n\nça va ")).toBe("salut\n\nça va");
    expect(nettoyerTexte("x".repeat(5000))!.length).toBe(CONFIG.CHAT_MAX_CARACTERES);
  });
});
