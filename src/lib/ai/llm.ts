// APPEL AU MODÈLE DE LANGAGE (API compatible OpenAI, ex. service IA d'Onyxia / SSP Cloud).
// Côté serveur uniquement : la clé ne doit jamais partir vers le navigateur.
import { CONFIG } from "@/config/constants";

export const llmConfigured = () => !!process.env.OPENAI_API_KEY && !!process.env.OPENAI_BASE_URL;
const g = globalThis as unknown as { __llmModele?: string };
export const llmModel = () => g.__llmModele || process.env.LLM_MODEL || CONFIG.LLM_MODELE;

/**
 * Choisit un modèle parmi ceux proposés par le service (D74) : le premier de CONFIG.LLM_MODELES_SECOURS
 * disponible, sinon le premier modèle de discussion. Pure, testée dans llm.test.ts.
 */
export function choisirModele(disponibles: readonly string[], preferes: readonly string[]): string | null {
  for (const m of preferes) if (disponibles.includes(m)) return m;
  return disponibles.find((m) => !/embed|vl|rerank|whisper/i.test(m)) ?? null;
}

/** Le modèle demandé n'existe plus (le service IA change ses modèles) : on en prend un autre, une fois pour toutes. */
async function changerDeModele(base: string): Promise<boolean> {
  try {
    const r = await fetch(`${base}/models`, { headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}` } });
    if (!r.ok) return false;
    const ids: string[] = ((await r.json())?.data ?? []).map((m: { id: string }) => m.id);
    const m = choisirModele(ids, CONFIG.LLM_MODELES_SECOURS);
    if (!m || m === llmModel()) return false;
    console.warn(`IA : modèle ${llmModel()} introuvable, utilisation de ${m}`);
    g.__llmModele = m;
    return true;
  } catch {
    return false;
  }
}

export type LlmMessage = { role: "system" | "user" | "assistant"; content: string };

/** Envoie une conversation au modèle et renvoie le texte de sa réponse. */
export async function chatLLM(messages: LlmMessage[], opts: { maxTokens?: number; temperature?: number; timeoutS?: number; reflexion?: boolean } = {}, essai = 0): Promise<string> {
  if (!llmConfigured()) throw new Error("IA non configurée (OPENAI_API_KEY / OPENAI_BASE_URL manquants)");
  const base = process.env.OPENAI_BASE_URL!.replace(/\/+$/, "");
  const timeoutS = opts.timeoutS ?? CONFIG.LLM_TIMEOUT_S;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutS * 1000);
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: llmModel(),
        messages,
        max_tokens: opts.maxTokens ?? CONFIG.LLM_MAX_TOKENS,
        temperature: opts.temperature ?? 0.4,
        // Qwen3 : « réflexion » (raisonnement avant de répondre) seulement si demandée : plus lent, mais plus juste
        chat_template_kwargs: { enable_thinking: !!opts.reflexion },
      }),
    });
    if (!r.ok) {
      const texte = await r.text();
      if (essai === 0 && /model not found/i.test(texte) && (await changerDeModele(base))) return chatLLM(messages, opts, 1);
      throw new Error(`IA : erreur ${r.status} ${texte.slice(0, 200)}`);
    }
    const j = await r.json();
    const content = j?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("IA : réponse vide");
    return content;
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new Error(`IA : pas de réponse après ${timeoutS} s`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
