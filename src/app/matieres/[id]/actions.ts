"use server";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { getSubjectFor, jeuxEnVigueur, roulementDe } from "@/lib/subjects";
import { jeuxValides } from "@/lib/quiz/formats";
import { DEFI } from "@/config/constants";
import { processDocument, STORAGE } from "@/lib/ingest";
import { rebuildSchedule } from "@/lib/schedule";
import { freezePastDays, generateUpcoming } from "@/lib/quiz/service";
import { addDays, setDemoToday, todayParis } from "@/lib/clock";
import { importChatAnswer, type ImportResult } from "@/lib/quiz/chat";
import { lancerGenerationIA, llmConfigured, relancerPreparation } from "@/lib/quiz/ai";
import { saisonARelancer } from "@/lib/reinitialiser";

async function manager(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("subject") ?? "");
  const c = await getSubjectFor(id, user.id);
  return c?.canManage ? id : null;
}

/** Tout membre du groupe peut ajouter des cours et des annales (D43) ; le reste de la gestion reste aux gestionnaires. */
async function membre(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("subject") ?? "");
  return (await getSubjectFor(id, user.id)) ? id : null;
}

export async function importer(fd: FormData) {
  const id = await membre(fd);
  if (!id) return;
  const categorie = fd.get("categorie") === "annale" ? "annale" : "cours";
  const files = fd.getAll("fichier").filter((f): f is File => f instanceof File && f.size > 0);
  fs.mkdirSync(path.join(STORAGE, "documents"), { recursive: true });
  const ignores: string[] = [];
  for (const f of files) {
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") continue;
    // même PDF déjà importé dans cette rubrique (même nom) : ignoré, pour éviter les doublons des doubles clics (D68)
    const [deja] = await q("select 1 from documents where subject_id=$1 and categorie=$2 and nom=$3", [id, categorie, f.name]);
    if (deja) { ignores.push(f.name); continue; }
    const docId = randomUUID();
    const file = path.join(STORAGE, "documents", `${docId}.pdf`);
    fs.writeFileSync(file, Buffer.from(await f.arrayBuffer()));
    const [{ n }] = await q<{ n: number }>("select coalesce(max(ordre),0)+1 as n from documents where subject_id=$1 and categorie=$2", [id, categorie]);
    await q("insert into documents(id,subject_id,categorie,nom,ordre,fichier_path) values ($1,$2,$3,$4,$5,$6)", [docId, id, categorie, f.name, n, file]);
    void processDocument(docId); // tâche de fond : le statut est visible dans l'interface
  }
  revalidatePath(`/matieres/${id}`);
  if (ignores.length) redirect(`/matieres/${id}?deja=${encodeURIComponent(ignores.join(", "))}`);
}

export async function supprimer(fd: FormData) {
  const id = await manager(fd);
  if (!id) return;
  const gone = await q<{ id: string; fichier_path: string }>(
    "delete from documents where id=$1 and subject_id=$2 returning id, fichier_path", [String(fd.get("doc")), id]);
  for (const d of gone) { // le PDF et les images des pages ne restent pas sur le disque
    fs.rmSync(d.fichier_path, { force: true });
    fs.rmSync(path.join(STORAGE, "pages", d.id), { recursive: true, force: true });
  }
  await rebuildSchedule(id);
  revalidatePath(`/matieres/${id}`);
}

export async function monter(fd: FormData) {
  const id = await manager(fd);
  if (!id) return;
  const docId = String(fd.get("doc"));
  const [d] = await q<{ ordre: number }>("select ordre from documents where id=$1 and subject_id=$2 and categorie='cours'", [docId, id]);
  if (!d) return;
  const [prev] = await q<{ id: string; ordre: number }>(
    "select id,ordre from documents where subject_id=$1 and categorie='cours' and ordre<$2 order by ordre desc limit 1", [id, d.ordre]);
  if (prev) {
    await q("update documents set ordre=$2 where id=$1", [docId, prev.ordre]);
    await q("update documents set ordre=$2 where id=$1", [prev.id, d.ordre]);
    await rebuildSchedule(id);
  }
  revalidatePath(`/matieres/${id}`);
}

/* ---- outils de démo (DEMO_MODE=1) : équivalents manuels des jobs planifiés ---- */
export async function genererQuiz(fd: FormData) {
  const id = await manager(fd);
  if (!id) return;
  await generateUpcoming(id);
  revalidatePath(`/matieres/${id}`);
}

export async function jourSuivant(fd: FormData) {
  const id = await manager(fd);
  if (!id || process.env.DEMO_MODE !== "1") return;
  await setDemoToday(addDays(await todayParis(id), 1), id); // seule CETTE matière avance d'un jour
  await freezePastDays(); // clôture les tentatives de la veille et fige ses résultats
  await generateUpcoming(id); // quiz du jour de cette matière
  revalidatePath(`/matieres/${id}`);
}

/* ---- génération automatique par l'IA ---- */

/** Explique précisément pourquoi il n'y a aucun quiz à générer. */
async function pourquoiRienAGenerer(id: string, regenerer: boolean): Promise<string> {
  const today = await todayParis(id);
  const [d] = await q<{ cours: number; prets: number; jours: number; fin: string | null; avenir: number; avenir_libres: number }>(
    `select (select count(*) from documents where subject_id=$1 and categorie='cours')::int as cours,
            (select count(*) from documents where subject_id=$1 and categorie='cours' and statut='pret')::int as prets,
            (select count(*) from game_days where subject_id=$1)::int as jours,
            (select to_char(max(date),'DD/MM/YYYY') from game_days where subject_id=$1) as fin,
            (select count(*) from game_days where subject_id=$1 and date >= $2::date)::int as avenir,
            (select count(*) from game_days g where subject_id=$1 and date >= $2::date
               and not exists (select 1 from attempts a where a.game_day_id=g.id))::int as avenir_libres`, [id, today]);
  if (!d.cours) return "Aucun cours importé : ajoutez un PDF dans « Cours ».";
  if (!d.prets) return "Le cours est encore en cours d'analyse (ou son import a échoué) : patientez puis réessayez.";
  if (!d.jours || !d.avenir) return `La saison de cette matière est terminée (dernier quiz le ${d.fin ?? "?"}). Créez une nouvelle matière ou ajoutez une saison.`;
  if (!regenerer) return "Tous les quiz à venir ont déjà leurs questions. Cochez « Refaire aussi les quiz déjà prêts » pour les réécrire avec l'IA.";
  if (!d.avenir_libres) return "Tous les quiz à venir ont déjà été commencés par des joueurs : ils ne peuvent plus être modifiés.";
  return "Rien à générer pour le moment.";
}

export type IaState = { erreur?: string; lance?: boolean } | null;

/**
 * Lance l'écriture (ou la réécriture, si personne n'a commencé) des quiz des prochains jours par l'IA.
 * Rend la main tout de suite : la page affiche l'avancement et se met à jour toute seule.
 */
export async function genererIA(_prev: IaState, fd: FormData): Promise<IaState> {
  const id = await manager(fd);
  if (!id) return { erreur: "Action réservée aux gestionnaires de la matière." };
  if (!llmConfigured()) return { erreur: "IA non configurée sur ce serveur (variables OPENAI_API_KEY et OPENAI_BASE_URL)." };
  const regenerer = fd.get("regenerer") === "1";
  lancerGenerationIA(id, { regenerer, limit: 3 }, () => pourquoiRienAGenerer(id, regenerer));
  revalidatePath(`/matieres/${id}`);
  return { lance: true };
}

/* ---- génération par le chat (copier-coller) ---- */
export type ChatState = { resultats?: ImportResult; erreur?: string } | null;

export async function importerChat(_prev: ChatState, fd: FormData): Promise<ChatState> {
  const id = await manager(fd);
  if (!id) return { erreur: "Action réservée aux gestionnaires de la matière." };
  const texte = String(fd.get("reponse") ?? "");
  if (!texte.trim()) return { erreur: "Colle la réponse du chat." };
  try {
    const resultats = await importChatAnswer(id, texte);
    revalidatePath(`/matieres/${id}`);
    return { resultats };
  } catch (e) {
    return { erreur: (e as Error).message };
  }
}

/* ---- gestion de la matière ---- */
export async function renommerMatiere(fd: FormData) {
  const id = await manager(fd);
  const nom = String(fd.get("nom") ?? "").trim().slice(0, 80);
  if (!id || !nom) return;
  await q("update subjects set nom=$2 where id=$1", [id, nom]);
  revalidatePath(`/matieres/${id}`);
}

export async function supprimerMatiere(fd: FormData) {
  const id = await manager(fd);
  if (!id) return;
  const [s] = await q<{ group_id: string }>("select group_id from subjects where id=$1", [id]);
  const docs = await q<{ id: string; fichier_path: string }>("select id,fichier_path from documents where subject_id=$1", [id]);
  await q("delete from subjects where id=$1", [id]); // cascade : documents, jours, questions, tentatives, résultats
  for (const d of docs) {
    fs.rmSync(d.fichier_path, { force: true });
    fs.rmSync(path.join(STORAGE, "pages", d.id), { recursive: true, force: true });
  }
  redirect(`/groupes/${s.group_id}`);
}

/**
 * Changer les mini-jeux du roulement (D63), réservé à l'admin du groupe. Le changement vaut dès aujourd'hui si personne
 * n'a encore commencé le jeu du jour, sinon dès demain (le jeu du jour reste le même pour tout le monde).
 */
export async function changerJeux(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("subject") ?? "");
  const c = await getSubjectFor(id, user.id);
  if (c?.role !== "admin") return;
  const choisis = jeuxValides(fd.getAll("jeux").map(String));
  const jeux = choisis.length ? choisis : [...DEFI.FORMATS];
  const today = await todayParis(id);
  const [joue] = await q("select 1 from attempts a join game_days g on g.id=a.game_day_id where g.subject_id=$1 and g.date=$2::date limit 1", [id, today]);
  const depuis = joue ? addDays(today, 1) : today;
  const actuels = jeuxEnVigueur(await roulementDe(id), addDays(depuis, -1)).jeux;
  await q("delete from subject_jeux where subject_id=$1 and depuis >= $2::date", [id, depuis]);
  if (jeuxValides(actuels).join() !== jeux.join()) await q("insert into subject_jeux(subject_id,depuis,jeux) values ($1,$2,$3)", [id, depuis, jeux]);
  revalidatePath(`/matieres/${id}`);
  redirect(`/matieres/${id}?jeux=${joue ? "demain" : "aujourdhui"}`);
}

/**
 * Relancer la saison (D73, admin du groupe) : la saison en cours repart de son 1er jour aujourd'hui. Ses jeux du jour,
 * questions, parties, gemmes et classements sont effacés ; le cours est redécoupé et les quiz sont refaits.
 * Les saisons précédentes et les cours importés ne changent pas.
 */
export async function relancerSaison(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("subject") ?? "");
  const c = await getSubjectFor(id, user.id);
  if (c?.role !== "admin") return;
  const [s] = await q<{ date_debut: string; jours_par_saison: number; nb_saisons: number }>(
    "select to_char(date_debut,'YYYY-MM-DD') as date_debut, jours_par_saison, nb_saisons from subjects where id=$1", [id]);
  const r = saisonARelancer(s.date_debut, s.jours_par_saison, s.nb_saisons, await todayParis(id));
  await q("delete from game_days where subject_id=$1 and saison >= $2", [id, r.saison]); // parties, résultats, questions : en cascade
  await q("update subjects set date_debut=$2::date where id=$1", [id, r.dateDebut]);
  await rebuildSchedule(id);
  relancerPreparation(id);
  revalidatePath(`/matieres/${id}`);
  redirect(`/matieres/${id}?relance=${r.saison}`);
}
