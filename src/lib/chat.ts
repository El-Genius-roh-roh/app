import { CONFIG } from "@/config/constants";
import { q } from "./db";
import { memberRole } from "./groups";
import type { Format } from "./quiz/formats";
import { nettoyerTexte, type Activite, type ChatMessage } from "./chat-format";

export * from "./chat-format";

const SELECT = `select m.id::int as id, m.type, m.texte, m.data as activite, m.created_at as "createdAt",
    m.user_id as "userId", coalesce(p.pseudo,'Joueur parti') as pseudo, p.avatar_v as "avatarV"
  from group_messages m left join profiles p on p.id=m.user_id`;

/** Derniers messages du groupe (ordre chronologique), ou seulement ceux après `apres`. */
export async function messagesDuGroupe(groupId: string, apres = 0): Promise<ChatMessage[]> {
  const rows = await q<ChatMessage>(
    `select * from (${SELECT} where m.group_id=$1 and m.id>$2 order by m.id desc limit $3) t order by id`,
    [groupId, apres, CONFIG.CHAT_HISTORIQUE]);
  return rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() }));
}

export async function envoyerMessage(groupId: string, userId: string, brut: unknown): Promise<{ status: number; body: unknown }> {
  if (!(await memberRole(groupId, userId))) return { status: 403, body: { error: "Tu ne fais pas partie de ce groupe." } };
  const texte = nettoyerTexte(brut);
  if (!texte) return { status: 400, body: { error: "Message vide." } };
  const [m] = await q<{ id: number }>("insert into group_messages(group_id,user_id,type,texte) values ($1,$2,'texte',$3) returning id::int as id", [groupId, userId, texte]);
  return { status: 200, body: { id: m.id } };
}

/** Publie le score d'une tentative terminée dans le chat du groupe de la matière. Ne fait jamais échouer le quiz. */
export async function publierActivite(attemptId: string): Promise<void> {
  try {
    const [r] = await q<{ group_id: string; user_id: string; subject_id: string; matiere: string; jour: number; saison: number;
      total: number; erreurs: number; duree_ms: number; retard: number; statut: string; gemmes: string | null; format: Format }>(
      `select s.group_id, a.user_id, s.id as subject_id, s.nom as matiere, g.jour_dans_saison as jour, g.saison,
          jsonb_array_length(a.ordre_questions) as total, a.erreurs, a.duree_ms, a.retard_jours as retard, a.statut, a.format,
          (select dr.points from daily_results dr where dr.game_day_id=a.game_day_id and dr.user_id=a.user_id) as gemmes
        from attempts a join game_days g on g.id=a.game_day_id join subjects s on s.id=g.subject_id
       where a.id=$1 and a.statut in ('terminee','cloturee')`, [attemptId]);
    if (!r) return;
    const activite: Activite = {
      subjectId: r.subject_id, matiere: r.matiere, jour: r.jour, saison: r.saison,
      bonnes: r.total - r.erreurs, total: r.total, dureeMs: r.duree_ms, retard: r.retard ?? 0,
      gemmes: r.gemmes == null ? null : Math.round(Number(r.gemmes)), cloturee: r.statut === "cloturee", format: r.format,
    };
    await q("insert into group_messages(group_id,user_id,type,data) values ($1,$2,'activite',$3)", [r.group_id, r.user_id, JSON.stringify(activite)]);
  } catch (e) {
    console.error("chat : activité non publiée", e);
  }
}
