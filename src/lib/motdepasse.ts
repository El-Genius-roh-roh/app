// Mots de passe (D61) : hachage scrypt avec un sel aléatoire, stocké « sel:hachage » en hexadécimal.
// Le mot de passe lui-même n'est jamais gardé. Limite d'essais ratés par adresse e-mail contre les attaques par essais.
import crypto from "crypto";
import { MOT_DE_PASSE } from "@/config/constants";

const LONGUEUR = 64;

export function hacher(mdp: string): string {
  const sel = crypto.randomBytes(16);
  return `${sel.toString("hex")}:${crypto.scryptSync(mdp, sel, LONGUEUR).toString("hex")}`;
}

export function verifier(mdp: string, stocke: string | null): boolean {
  if (!stocke) return false;
  const [sel, h] = stocke.split(":");
  if (!sel || !h) return false;
  const attendu = Buffer.from(h, "hex");
  const calcule = crypto.scryptSync(mdp, Buffer.from(sel, "hex"), attendu.length);
  return attendu.length === LONGUEUR && crypto.timingSafeEqual(attendu, calcule);
}

/** Message d'erreur si le mot de passe choisi ne convient pas, sinon null. */
export function motDePasseInvalide(mdp: string): string | null {
  if (mdp.length < MOT_DE_PASSE.MIN) return `Au moins ${MOT_DE_PASSE.MIN} caractères.`;
  if (mdp.length > 200) return "Trop long.";
  return null;
}

/* essais ratés, en mémoire du serveur (remis à zéro au redémarrage) */
const g = globalThis as unknown as { __essais?: Map<string, number[]> };
const essais: Map<string, number[]> = (g.__essais ??= new Map());

export function bloque(email: string, maintenant = Date.now()): boolean {
  const l = (essais.get(email) ?? []).filter((t) => maintenant - t < MOT_DE_PASSE.ESSAIS_FENETRE_MS);
  essais.set(email, l);
  return l.length >= MOT_DE_PASSE.ESSAIS_MAX;
}
export function echec(email: string, maintenant = Date.now()) { essais.set(email, [...(essais.get(email) ?? []), maintenant]); }
export function reussite(email: string) { essais.delete(email); }
