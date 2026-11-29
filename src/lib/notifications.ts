// Notifications (D57) : vraies notifications du téléphone ou de l'ordinateur (Web Push), envoyées par le serveur.
// - rappel quotidien (un seul, toutes matières confondues) à NOTIF.RAPPEL_HEURE s'il reste des jeux du jour ;
// - exploit d'un joueur (record de la matière, sans-faute) : prévient les membres du groupe et ses amis ;
// - demande d'ami reçue.
// Les clés VAPID sont créées au premier besoin et gardées en base (la clé privée ne quitte jamais le serveur).
// Chaque notification a une clé : elle n'est jamais envoyée deux fois au même joueur.
import webpush from "web-push";
import { APP_NAME, CONFIG, NOTIF } from "@/config/constants";
import { q } from "./db";
import { realToday } from "./clock";
import { idsAmis } from "./amis";
import { FORMATS, critereDe, resultatTexte, type Format } from "./quiz/formats";
import { url } from "./url";

export type Message = { titre: string; texte: string; lien: string };
export type Abonnement = { endpoint: string; keys: { p256dh: string; auth: string } };

/* ------------------------------------------------------------------ clés et abonnements */

type Vapid = { publicKey: string; privateKey: string };
const g = globalThis as unknown as { __vapid?: Vapid };

async function vapid(): Promise<Vapid> {
  if (g.__vapid) return g.__vapid;
  const [r] = await q<{ value: string }>("select value from app_settings where key='vapid'");
  let k: Vapid;
  if (r) k = JSON.parse(r.value);
  else {
    const neuves = webpush.generateVAPIDKeys();
    await q("insert into app_settings(key,value) values ('vapid',$1) on conflict (key) do nothing", [JSON.stringify(neuves)]);
    const [lu] = await q<{ value: string }>("select value from app_settings where key='vapid'");
    k = JSON.parse(lu.value);
  }
  webpush.setVapidDetails("https://github.com/El-Genius-roh-roh/app", k.publicKey, k.privateKey);
  return (g.__vapid = k);
}

/** Clé publique, donnée au navigateur pour s'abonner. */
export async function clePublique(): Promise<string> {
  return (await vapid()).publicKey;
}

export async function abonner(userId: string, a: Abonnement): Promise<void> {
  if (!a?.endpoint?.startsWith("https://") || !a.keys?.p256dh || !a.keys?.auth) throw new Error("abonnement invalide");
  await q(`insert into push_abonnements(endpoint,user_id,p256dh,auth) values ($1,$2,$3,$4)
           on conflict (endpoint) do update set user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth`,
    [a.endpoint, userId, a.keys.p256dh, a.keys.auth]);
}

export async function desabonner(userId: string, endpoint: string): Promise<void> {
  await q("delete from push_abonnements where endpoint=$1 and user_id=$2", [endpoint, userId]);
}

/* ------------------------------------------------------------------ envoi */

/**
 * Envoie un message à des joueurs, une seule fois par (joueur, clé). Les abonnements expirés sont supprimés.
 * Renvoie le nombre de joueurs prévenus. Ne lève jamais d'erreur : une notification ratée ne doit rien bloquer.
 */
export async function envoyer(userIds: string[], cle: string, m: Message): Promise<number> {
  if (userIds.length === 0) return 0;
  try {
    await vapid();
    const subs = await q<{ endpoint: string; user_id: string; p256dh: string; auth: string }>(
      "select endpoint, user_id, p256dh, auth from push_abonnements where user_id = any($1)", [userIds]);
    const destinataires = [...new Set(subs.map((s) => s.user_id))];
    let n = 0;
    for (const uid of destinataires) {
      const neuf = await q("insert into notifications_envoyees(user_id,cle) values ($1,$2) on conflict do nothing returning 1", [uid, cle]);
      if (!neuf.length) continue;
      n++;
      const payload = JSON.stringify({ titre: m.titre, texte: m.texte, lien: url(m.lien), tag: cle.split(":")[0] });
      for (const s of subs.filter((x) => x.user_id === uid)) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600 });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await q("delete from push_abonnements where endpoint=$1", [s.endpoint]);
          else console.error("notification non envoyée :", code ?? (e as Error).message);
        }
      }
    }
    return n;
  } catch (e) {
    console.error("notifications", e);
    return 0;
  }
}

/* ------------------------------------------------------------------ rappel quotidien */

/** Heure à Paris (0-23). */
export const heureParis = (d = new Date()) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: CONFIG.FUSEAU, hour: "numeric", hourCycle: "h23" }).formatToParts(d).find((p) => p.type === "hour")?.value ?? 0);

/** Texte du rappel : un seul message pour toutes les matières. */
export function texteRappel(matieres: string[]): Message {
  const n = matieres.length;
  const liste = n <= 3 ? matieres.join(", ") : `${matieres.slice(0, 2).join(", ")} et ${n - 2} autres`;
  return {
    titre: n > 1 ? `Il te reste ${n} jeux du jour` : "Ton jeu du jour t'attend",
    texte: `${liste} : joue avant minuit pour garder tes gemmes et ta série.`,
    lien: "/",
  };
}

/** À partir de NOTIF.RAPPEL_HEURE : prévient (une fois par jour) ceux à qui il reste des jeux du jour. */
export async function rappelQuotidien(maintenant = new Date()): Promise<number> {
  if (heureParis(maintenant) < NOTIF.RAPPEL_HEURE) return 0;
  const jour = realToday();
  const joueurs = await q<{ id: string }>(
    `select distinct p.id from profiles p join push_abonnements s on s.user_id=p.id
      where p.notif_rappel and not exists (select 1 from notifications_envoyees n where n.user_id=p.id and n.cle=$1)`, [`rappel:${jour}`]);
  let n = 0;
  for (const { id } of joueurs) {
    const rows = await q<{ matiere: string }>(
      `select s.nom as matiere from subjects s join group_members m on m.group_id=s.group_id and m.user_id=$1
         join game_days gd on gd.subject_id=s.id and gd.date=$2::date
        where not exists (select 1 from attempts a where a.game_day_id=gd.id and a.user_id=$1 and a.statut <> 'en_cours')
        order by s.created_at`, [id, jour]);
    if (rows.length === 0) continue;
    n += await envoyer([id], `rappel:${jour}`, texteRappel(rows.map((r) => r.matiere)));
  }
  return n;
}

/* ------------------------------------------------------------------ exploits */

export type Partie = { erreurs: number; dureeMs: number };
export type Exploit = { record: boolean; sansFaute: boolean };

/** Meilleure partie selon le critère du jeu (comme le classement du jour). */
export function meilleure(f: Format, a: Partie, b: Partie): boolean {
  if (critereDe(f) === "temps") return a.dureeMs < b.dureeMs;
  return a.erreurs < b.erreurs || (a.erreurs === b.erreurs && a.dureeMs < b.dureeMs);
}

/**
 * Exploit d'une partie terminée : record de la matière pour ce jeu (strictement meilleur que toutes les parties
 * précédentes, et il y en avait au moins une) et/ou sans-faute (Memory : aucune paire ratée).
 */
export function exploit(f: Format, partie: Partie, precedentes: Partie[]): Exploit {
  return {
    record: precedentes.length > 0 && precedentes.every((p) => meilleure(f, partie, p)),
    sansFaute: partie.erreurs === 0,
  };
}

const duree = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`; };

export function texteExploit(pseudo: string, matiere: string, f: Format, partie: Partie, total: number, e: Exploit): Message | null {
  if (!e.record && !e.sansFaute) return null;
  const jeu = FORMATS[f].titre;
  const score = `${resultatTexte(f, partie.erreurs, total)} en ${duree(partie.dureeMs)}`;
  return e.record
    ? { titre: `Nouveau record en ${matiere}`, texte: `${pseudo} a battu le record du ${jeu} : ${score}. À toi de faire mieux !`, lien: "" }
    : { titre: `Sans-faute en ${matiere}`, texte: `${pseudo} a fait un sans-faute au ${jeu} (${f === "memory" ? "" : `${resultatTexte(f, 0, total)} `}en ${duree(partie.dureeMs)}).`, lien: "" };
}

/** Après une partie du jour terminée : prévient le groupe et les amis en cas d'exploit. */
export async function notifierExploit(attemptId: string): Promise<void> {
  try {
    const [a] = await q<{ user_id: string; format: Format; erreurs: number; duree_ms: number; total: number; statut: string;
      subject_id: string; matiere: string; group_id: string; pseudo: string; game_day_id: string }>(
      `select a.user_id, a.format, a.erreurs, a.duree_ms, jsonb_array_length(a.ordre_questions) as total, a.statut,
              s.id as subject_id, s.nom as matiere, s.group_id, coalesce(p.pseudo,'Un joueur') as pseudo, a.game_day_id
         from attempts a join game_days g on g.id=a.game_day_id join subjects s on s.id=g.subject_id join profiles p on p.id=a.user_id
        where a.id=$1`, [attemptId]);
    if (!a || a.statut !== "terminee") return;
    const precedentes = await q<{ erreurs: number; dureeMs: number }>(
      `select a.erreurs, a.duree_ms as "dureeMs" from attempts a join game_days g on g.id=a.game_day_id
        where g.subject_id=$1 and a.format=$2 and a.statut='terminee' and a.id<>$3 and a.finished_at < (select finished_at from attempts where id=$3)`,
      [a.subject_id, a.format, attemptId]);
    const partie = { erreurs: a.erreurs, dureeMs: a.duree_ms };
    const m = texteExploit(a.pseudo, a.matiere, a.format, partie, a.total, exploit(a.format, partie, precedentes));
    if (!m) return;
    m.lien = `/matieres/${a.subject_id}`;
    const membres = await q<{ user_id: string }>("select user_id from group_members where group_id=$1", [a.group_id]);
    const cibles = [...new Set([...membres.map((x) => x.user_id), ...(await idsAmis(a.user_id))])].filter((u) => u !== a.user_id);
    // préférences et limite quotidienne (pas d'avalanche de notifications)
    const ok = await q<{ id: string }>(
      `select p.id from profiles p where p.id = any($1) and p.notif_exploits
          and (select count(*) from notifications_envoyees n where n.user_id=p.id and n.cle like 'exploit:%' and n.created_at > now() - interval '1 day') < $2`,
      [cibles, NOTIF.MAX_EXPLOITS_PAR_JOUR]);
    await envoyer(ok.map((x) => x.id), `exploit:${attemptId}`, m);
  } catch (e) {
    console.error("exploit non notifié", e);
  }
}

/** Demande d'ami reçue. */
export async function notifierDemandeAmi(de: { id: string; pseudo: string }, a: string): Promise<void> {
  await envoyer([a], `ami:${de.id}`, { titre: "Nouvelle demande d'ami", texte: `${de.pseudo} veut devenir ton ami sur ${APP_NAME}.`, lien: "/amis" });
}

/** Notification d'essai, depuis le profil. */
export async function notifierTest(userId: string): Promise<number> {
  return envoyer([userId], `test:${Date.now()}`, { titre: APP_NAME, texte: "Les notifications marchent ! Tu recevras ton rappel du jour et les exploits de tes amis.", lien: "/profil" });
}
