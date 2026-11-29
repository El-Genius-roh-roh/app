// Amis (D56) : demandes d'ami internes (recherche par pseudo, bouton sur le profil d'un joueur) ou lien d'invitation
// personnel (/ami/<code>) qui rend amis directement. Une seule ligne par paire de joueurs (table `amities`).
import crypto from "crypto";
import { AMIS } from "@/config/constants";
import { q } from "./db";

export type Ami = { userId: string; pseudo: string; avatarV: number | null };
export type Relation = "aucune" | "amis" | "envoyee" | "recue";

/** Code d'invitation personnel (créé au premier besoin) : 8 caractères faciles à recopier. */
export async function codeAmi(userId: string): Promise<string> {
  const [p] = await q<{ code_ami: string | null }>("select code_ami from profiles where id=$1", [userId]);
  if (p?.code_ami) return p.code_ami;
  for (;;) {
    const code = Array.from(crypto.randomBytes(8), (b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
    const [ok] = await q<{ code_ami: string }>(
      "update profiles set code_ami=$2 where id=$1 and code_ami is null and not exists (select 1 from profiles where code_ami=$2) returning code_ami",
      [userId, code]);
    if (ok) return ok.code_ami;
    const [deja] = await q<{ code_ami: string | null }>("select code_ami from profiles where id=$1", [userId]);
    if (deja?.code_ami) return deja.code_ami;
  }
}

/** Relation entre deux joueurs, vue par `moi`. */
export async function relation(moi: string, autre: string): Promise<Relation> {
  const [r] = await q<{ demandeur: string; statut: string }>(
    "select demandeur, statut from amities where (demandeur=$1 and destinataire=$2) or (demandeur=$2 and destinataire=$1)", [moi, autre]);
  if (!r) return "aucune";
  if (r.statut === "acceptee") return "amis";
  return r.demandeur === moi ? "envoyee" : "recue";
}

/** Mes amis, mes demandes reçues et envoyées. */
export async function mesAmis(userId: string): Promise<{ amis: Ami[]; recues: Ami[]; envoyees: Ami[] }> {
  const rows = await q<Ami & { statut: string; demandeur: string }>(
    `select p.id as "userId", coalesce(p.pseudo,'Joueur') as pseudo, p.avatar_v as "avatarV", a.statut, a.demandeur
       from amities a join profiles p on p.id = case when a.demandeur=$1 then a.destinataire else a.demandeur end
      where a.demandeur=$1 or a.destinataire=$1 order by lower(p.pseudo)`, [userId]);
  const ami = ({ userId, pseudo, avatarV }: Ami): Ami => ({ userId, pseudo, avatarV });
  return {
    amis: rows.filter((r) => r.statut === "acceptee").map(ami),
    recues: rows.filter((r) => r.statut === "en_attente" && r.demandeur !== userId).map(ami),
    envoyees: rows.filter((r) => r.statut === "en_attente" && r.demandeur === userId).map(ami),
  };
}

/** Identifiants de mes amis (acceptés). */
export async function idsAmis(userId: string): Promise<string[]> {
  const rows = await q<{ id: string }>(
    "select case when demandeur=$1 then destinataire else demandeur end as id from amities where statut='acceptee' and (demandeur=$1 or destinataire=$1)", [userId]);
  return rows.map((r) => r.id);
}

/**
 * Demande d'ami. Si l'autre m'avait déjà fait une demande, on devient amis. Renvoie la nouvelle relation, et `nouvelle`
 * vrai si une demande vient d'être créée (pour prévenir l'autre joueur).
 */
export async function demanderAmi(moi: string, autre: string): Promise<{ relation: Relation; nouvelle: boolean }> {
  if (moi === autre) return { relation: "aucune", nouvelle: false };
  const r = await relation(moi, autre);
  if (r === "recue") { await accepterAmi(moi, autre); return { relation: "amis", nouvelle: false }; }
  if (r !== "aucune") return { relation: r, nouvelle: false };
  const ins = await q("insert into amities(demandeur,destinataire) values ($1,$2) on conflict do nothing returning 1", [moi, autre]);
  return { relation: "envoyee", nouvelle: ins.length > 0 };
}

export async function accepterAmi(moi: string, demandeur: string): Promise<boolean> {
  const r = await q("update amities set statut='acceptee' where demandeur=$2 and destinataire=$1 and statut='en_attente' returning 1", [moi, demandeur]);
  return r.length > 0;
}

/** Refuser une demande, l'annuler, ou retirer un ami : la ligne de la paire disparaît. */
export async function retirerAmi(moi: string, autre: string): Promise<void> {
  await q("delete from amities where (demandeur=$1 and destinataire=$2) or (demandeur=$2 and destinataire=$1)", [moi, autre]);
}

/** Lien d'invitation : rend amis directement (le lien a été envoyé volontairement). Renvoie l'invitant, ou null. */
export async function utiliserInvitation(moi: string, code: string): Promise<Ami | null> {
  const [p] = await q<Ami>(`select id as "userId", coalesce(pseudo,'Joueur') as pseudo, avatar_v as "avatarV" from profiles where code_ami=$1`,
    [code.toUpperCase().trim()]);
  if (!p || p.userId === moi) return p ?? null;
  await q(`insert into amities(demandeur,destinataire,statut) values ($1,$2,'acceptee')
           on conflict (LEAST(demandeur, destinataire), GREATEST(demandeur, destinataire)) do update set statut='acceptee'`, [p.userId, moi]);
  return p;
}

/** Recherche par pseudo (début ou contenu, sans tenir compte de la casse), sans moi. */
export async function chercherJoueurs(moi: string, texte: string): Promise<(Ami & { relation: Relation })[]> {
  const t = texte.trim();
  if (t.length < AMIS.RECHERCHE_MIN) return [];
  const motif = `%${t.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  const rows = await q<Ami & { statut: string | null; demandeur: string | null }>(
    `select p.id as "userId", p.pseudo, p.avatar_v as "avatarV", a.statut, a.demandeur
       from profiles p
       left join amities a on (a.demandeur=$1 and a.destinataire=p.id) or (a.demandeur=p.id and a.destinataire=$1)
      where p.id<>$1 and p.pseudo is not null and p.pseudo ilike $2
      order by (lower(p.pseudo) like lower($3) || '%') desc, lower(p.pseudo) limit $4`,
    [moi, motif, t.replace(/[\\%_]/g, (c) => "\\" + c), AMIS.RECHERCHE_MAX_RESULTATS]);
  return rows.map((r) => ({
    userId: r.userId, pseudo: r.pseudo, avatarV: r.avatarV,
    relation: !r.statut ? "aucune" : r.statut === "acceptee" ? "amis" : r.demandeur === moi ? "envoyee" : "recue",
  }));
}
