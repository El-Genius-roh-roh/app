// Discussion du groupe (D60) : messages texte, partage de ses résultats du jour, réactions en emoji.
// Seuls les membres du groupe lisent et écrivent ; l'auteur ou l'admin peut supprimer un message.
import { CONFIG, DISCUSSION } from "@/config/constants";
import { q } from "./db";
import { sqlToday } from "./clock";
import { FORMATS, resultatTexte, type Format } from "./quiz/formats";

export type LigneScore = { matiere: string; jeu: string; score: string; temps: string; rang: number | null; joueurs: number };
export type Message = {
  id: number; userId: string; pseudo: string; avatarV: number | null; type: "texte" | "score"; texte: string;
  lignes: LigneScore[] | null; createdAt: string; reactions: { emoji: string; n: number; moi: boolean }[];
};

/** Texte d'un message : espaces superflus retirés, longueur limitée. Vide si rien à envoyer. */
export const nettoyer = (t: string) => t.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, DISCUSSION.MAX_CARACTERES);

export const estReaction = (e: string): boolean => (DISCUSSION.REACTIONS as readonly string[]).includes(e);

const temps = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`; };

export async function messages(groupId: string, userId: string): Promise<Message[]> {
  const rows = await q<{ id: string; user_id: string; pseudo: string; avatar_v: number | null; type: "texte" | "score"; texte: string; donnees: { lignes: LigneScore[] } | null; created_at: Date }>(
    `select * from (select m.id, m.user_id, coalesce(p.pseudo,'?') as pseudo, p.avatar_v, m.type, m.texte, m.donnees, m.created_at
       from discussion_messages m join profiles p on p.id=m.user_id where m.group_id=$1 order by m.id desc limit $2) x order by id`,
    [groupId, DISCUSSION.MESSAGES_AFFICHES]);
  const ids = rows.map((r) => r.id);
  const reac = ids.length ? await q<{ message_id: string; emoji: string; n: number; moi: boolean }>(
    `select message_id, emoji, count(*)::int as n, bool_or(user_id=$2) as moi from discussion_reactions where message_id = any($1::bigint[])
      group by message_id, emoji`, [ids, userId]) : [];
  return rows.map((r) => ({
    id: Number(r.id), userId: r.user_id, pseudo: r.pseudo, avatarV: r.avatar_v, type: r.type, texte: r.texte,
    lignes: r.donnees?.lignes ?? null, createdAt: r.created_at.toISOString(),
    reactions: DISCUSSION.REACTIONS.flatMap((e) => reac.filter((x) => x.message_id === r.id && x.emoji === e).map((x) => ({ emoji: e, n: x.n, moi: x.moi }))),
  }));
}

async function tropDeMessages(groupId: string, userId: string) {
  const [r] = await q<{ n: number }>("select count(*)::int as n from discussion_messages where group_id=$1 and user_id=$2 and created_at > now() - interval '1 minute'", [groupId, userId]);
  return r.n >= DISCUSSION.MAX_PAR_MINUTE;
}

export async function ecrire(groupId: string, userId: string, texte: string): Promise<"ok" | "vide" | "spam"> {
  const t = nettoyer(texte);
  if (!t) return "vide";
  if (await tropDeMessages(groupId, userId)) return "spam";
  await q("insert into discussion_messages(group_id,user_id,type,texte) values ($1,$2,'texte',$3)", [groupId, userId, t]);
  return "ok";
}

/** Mes résultats du jour dans les matières du groupe (jeux terminés). */
export async function mesResultatsDuJour(groupId: string, userId: string): Promise<LigneScore[]> {
  const rows = await q<{ matiere: string; format: Format; erreurs: number; total: number; duree_ms: number; rang: number | null; joueurs: number }>(
    `select s.nom as matiere, a.format, a.erreurs, jsonb_array_length(a.ordre_questions) as total, a.duree_ms, r.rang,
            (select count(*)::int from attempts x where x.game_day_id=gd.id and x.statut <> 'en_cours') as joueurs
       from subjects s join game_days gd on gd.subject_id=s.id and gd.date = ${sqlToday("s.id")}
       join attempts a on a.game_day_id=gd.id and a.user_id=$2 and a.statut <> 'en_cours'
       left join daily_results r on r.game_day_id=gd.id and r.user_id=$2
      where s.group_id=$1 order by s.created_at`, [groupId, userId]);
  return rows.map((r) => ({
    matiere: r.matiere, jeu: FORMATS[r.format]?.titre ?? r.format,
    score: resultatTexte(r.format, r.erreurs, r.total || CONFIG.QUESTIONS_PAR_JOUR), temps: temps(r.duree_ms), rang: r.rang, joueurs: r.joueurs,
  }));
}

export async function partagerScore(groupId: string, userId: string, texte: string): Promise<"ok" | "rien" | "spam"> {
  const lignes = await mesResultatsDuJour(groupId, userId);
  if (lignes.length === 0) return "rien";
  if (await tropDeMessages(groupId, userId)) return "spam";
  await q("insert into discussion_messages(group_id,user_id,type,texte,donnees) values ($1,$2,'score',$3,$4)", [groupId, userId, nettoyer(texte), JSON.stringify({ lignes })]);
  return "ok";
}

/** Ajoute ou retire ma réaction (message du groupe uniquement). */
export async function reagir(groupId: string, userId: string, messageId: number, emoji: string): Promise<void> {
  if (!estReaction(emoji)) return;
  const [m] = await q("select 1 from discussion_messages where id=$1 and group_id=$2", [messageId, groupId]);
  if (!m) return;
  const del = await q("delete from discussion_reactions where message_id=$1 and user_id=$2 and emoji=$3 returning 1", [messageId, userId, emoji]);
  if (!del.length) await q("insert into discussion_reactions(message_id,user_id,emoji) values ($1,$2,$3) on conflict do nothing", [messageId, userId, emoji]);
}

/** Supprime un message : son auteur, ou l'admin du groupe. */
export async function supprimerMessage(groupId: string, userId: string, admin: boolean, messageId: number): Promise<void> {
  await q("delete from discussion_messages where id=$1 and group_id=$2 and (user_id=$3 or $4)", [messageId, groupId, userId, admin]);
}
