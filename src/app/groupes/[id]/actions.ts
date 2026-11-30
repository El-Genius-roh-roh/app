"use server";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";
import { STORAGE } from "@/lib/ingest";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { memberRole } from "@/lib/groups";
import { jeuxValides } from "@/lib/quiz/formats";
import { DEFI } from "@/config/constants";

export async function creerMatiere(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("group") ?? "");
  // seul l'admin du groupe (son créateur) ajoute des matières (D62)
  if ((await memberRole(id, user.id)) !== "admin") redirect(`/groupes/${id}`);
  const nom = String(fd.get("nom") ?? "").trim();
  const debut = String(fd.get("date_debut") ?? "");
  const jours = Math.max(1, Math.min(120, Number(fd.get("jours")) || 30));
  const saisons = Math.max(1, Math.min(10, Number(fd.get("saisons")) || 1));
  if (!nom || !/^\d{4}-\d{2}-\d{2}$/.test(debut)) redirect(`/groupes/${id}`);
  const [s] = await q<{ id: string }>(
    "insert into subjects(group_id,nom,created_by,date_debut,jours_par_saison,nb_saisons) values ($1,$2,$3,$4,$5,$6) returning id",
    [id, nom, user.id, debut, jours, saisons]);
  await q("insert into subject_players(subject_id,user_id) select $1,user_id from group_members where group_id=$2", [s.id, id]);
  // mini-jeux choisis (D63) : roulement par défaut s'il n'y a rien de coché ou exactement les jeux par défaut
  const jeux = jeuxValides(fd.getAll("jeux").map(String));
  if (jeux.length > 0 && jeux.join() !== DEFI.FORMATS.join()) await q("insert into subject_jeux(subject_id,depuis,jeux) values ($1,$2,$3)", [s.id, debut, jeux]);
  redirect(`/matieres/${s.id}`);
}

/** Exclure un membre (D62) : réservé à l'admin. Il quitte le groupe (classements compris) et ne peut plus revenir avec le
 * code d'invitation, sauf si l'admin annule l'exclusion. Ses anciens résultats restent en base. */
export async function exclure(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("group") ?? "");
  const membre = String(fd.get("membre") ?? "");
  if ((await memberRole(id, user.id)) !== "admin" || !membre || membre === user.id) return;
  if (fd.get("annuler")) {
    await q("delete from group_bans where group_id=$1 and user_id=$2", [id, membre]);
  } else {
    if ((await memberRole(id, membre)) === "admin") return;
    await q("insert into group_bans(group_id,user_id) values ($1,$2) on conflict do nothing", [id, membre]);
    await q("delete from group_members where group_id=$1 and user_id=$2", [id, membre]);
  }
  revalidatePath(`/groupes/${id}`);
}

/**
 * Quitter le groupe (D64) : on sort du groupe et de ses classements (anciens résultats gardés en base) et on peut revenir
 * avec le code. Si l'admin part, le membre le plus ancien devient admin ; seul dans le groupe, l'admin doit le supprimer.
 */
export async function quitterGroupe(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("group") ?? "");
  const role = await memberRole(id, user.id);
  if (!role) redirect("/");
  if (role === "admin") {
    const [suivant] = await q<{ user_id: string }>(
      "select user_id from group_members where group_id=$1 and user_id<>$2 order by joined_at limit 1", [id, user.id]);
    if (!suivant) redirect(`/groupes/${id}?seul=1`);
    await q("update group_members set role='admin' where group_id=$1 and user_id=$2", [id, suivant.user_id]);
  }
  await q("delete from group_members where group_id=$1 and user_id=$2", [id, user.id]);
  redirect("/");
}

export async function renommerGroupe(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("group") ?? "");
  const nom = String(fd.get("nom") ?? "").trim().slice(0, 80);
  if ((await memberRole(id, user.id)) !== "admin" || !nom) return;
  await q("update groups set nom=$2 where id=$1", [id, nom]);
  revalidatePath(`/groupes/${id}`);
}

export async function supprimerGroupe(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("group") ?? "");
  if ((await memberRole(id, user.id)) !== "admin") return;
  const docs = await q<{ id: string; fichier_path: string }>(
    "select d.id,d.fichier_path from documents d join subjects s on s.id=d.subject_id where s.group_id=$1", [id]);
  await q("delete from groups where id=$1", [id]); // cascade : membres, matières et tout leur contenu, arène
  for (const d of docs) {
    fs.rmSync(d.fichier_path, { force: true });
    fs.rmSync(path.join(STORAGE, "pages", d.id), { recursive: true, force: true });
  }
  redirect("/");
}
