// Apparence des badges (D58) : une famille (couleur du cœur de la médaille) et un niveau (métal du contour).
// Fonctions pures, testées dans badges.test.ts.

export type Famille = "regularite" | "competition" | "vitesse" | "maitrise" | "revision" | "arene" | "groupe";
export type Niveau = 0 | 1 | 2 | 3 | 4; // 0 à débloquer, 1 bronze, 2 argent, 3 or, 4 légendaire

export const FAMILLES: Record<Famille, { clair: string; fonce: string; nom: string }> = {
  regularite: { clair: "#ffa057", fonce: "#d9381e", nom: "Régularité" },
  competition: { clair: "#6f97ff", fonce: "#2537b0", nom: "Compétition" },
  vitesse: { clair: "#4fe0ff", fonce: "#0a6fd0", nom: "Vitesse" },
  maitrise: { clair: "#4be3a5", fonce: "#04704f", nom: "Maîtrise" },
  revision: { clair: "#ff86c2", fonce: "#b01f66", nom: "Révision" },
  arene: { clair: "#ff7a7a", fonce: "#9c1028", nom: "Arène" },
  groupe: { clair: "#b9a2ff", fonce: "#5b2bc9", nom: "Groupe" },
};

export const NIVEAUX: Record<Exclude<Niveau, 0>, { nom: string; stops: string[] }> = {
  1: { nom: "Bronze", stops: ["#ffd3a8", "#c9813f", "#7a3f17"] },
  2: { nom: "Argent", stops: ["#ffffff", "#c3ccd9", "#6b7689"] },
  3: { nom: "Or", stops: ["#fff3b0", "#f5b915", "#9a5b00"] },
  4: { nom: "Légendaire", stops: ["#b9f3ff", "#8a6bff", "#ff6fcf"] },
};

/** Famille d'un badge, d'après son identifiant. */
export function familleDe(id: string): Famille {
  if (id.startsWith("fidele") || id.startsWith("serie")) return "regularite";
  if (id === "premier" || id === "champion") return "competition";
  if (id === "rapide" || id === "eclair") return "vitesse";
  if (id === "sans-faute" || id.startsWith("quiz")) return "maitrise";
  if (id === "flashcards" || id === "memory") return "revision";
  if (id === "gladiateur") return "arene";
  return "groupe";
}

/**
 * Niveau d'un badge obtenu. Cumulables (×N) : bronze dès 1, argent dès 5, or dès 10, légendaire dès 25.
 * Paliers : selon la difficulté (série de 3 jours bronze, 7 argent, 30 or…). Titres et champion de saison : légendaire.
 */
export function niveauDe(id: string, obtenu: boolean, nombre?: number, titre?: boolean): Niveau {
  if (!obtenu) return 0;
  if (titre || id === "champion") return 4;
  if (nombre !== undefined && ["premier", "sans-faute", "rapide"].includes(id)) {
    return nombre >= 25 ? 4 : nombre >= 10 ? 3 : nombre >= 5 ? 2 : 1;
  }
  const n = Number(id.split("-")[1]);
  if (id.startsWith("serie")) return n >= 30 ? 3 : n >= 7 ? 2 : 1;
  if (id.startsWith("fidele")) return n >= 30 ? 3 : 2;
  if (id.startsWith("quiz")) return n >= 50 ? 3 : 2;
  return 2;
}

/** Prochain palier d'un badge cumulable (pour « encore N avant l'argent »), null au niveau légendaire. */
export function prochainPalier(nombre: number): { cible: number; niveau: Exclude<Niveau, 0> } | null {
  for (const [cible, niveau] of [[1, 1], [5, 2], [10, 3], [25, 4]] as const) if (nombre < cible) return { cible, niveau };
  return null;
}
