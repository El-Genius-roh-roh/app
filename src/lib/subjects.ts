import { q } from "./db";
import type { Roulement } from "./quiz/formats";
import { DEFI } from "@/config/constants";
import { memberRole } from "./groups";

export type Subject = { id: string; nom: string; group_id: string; created_by: string; jours_par_saison: number; nb_saisons: number; date_debut: string; profil_examen: any };

export async function getSubjectFor(subjectId: string, userId: string) {
  const [s] = await q<Subject>(
    "select id,nom,group_id,created_by,jours_par_saison,nb_saisons,to_char(date_debut,'YYYY-MM-DD') as date_debut,profil_examen from subjects where id=$1", [subjectId]);
  if (!s) return null;
  const role = await memberRole(s.group_id, userId);
  if (!role) return null;
  return { subject: s, role, canManage: role === "admin" || s.created_by === userId };
}

/** « 4-7, 9 » à partir de numéros de pages. */
export function ranges(nums: number[]): string {
  const n = [...nums].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < n.length; ) {
    let j = i;
    while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
    out.push(i === j ? `${n[i]}` : `${n[i]}-${n[j]}`);
    i = j + 1;
  }
  return out.join(", ");
}

/** Historique des mini-jeux choisis (D63) de plusieurs matières : à passer à formatDuJour. */
export async function roulements(subjectIds: string[]): Promise<Map<string, Roulement>> {
  const m = new Map<string, Roulement>(subjectIds.map((id) => [id, []]));
  if (subjectIds.length === 0) return m;
  const rows = await q<{ subject_id: string; depuis: string; jeux: string[] }>(
    "select subject_id, to_char(depuis,'YYYY-MM-DD') as depuis, jeux from subject_jeux where subject_id = any($1::uuid[]) order by depuis", [subjectIds]);
  for (const r of rows) m.get(r.subject_id)?.push({ depuis: r.depuis, jeux: r.jeux });
  return m;
}
/** Jeux en vigueur à une date, et changement déjà programmé pour plus tard (D63). */
export function jeuxEnVigueur(r: Roulement, date: string): { jeux: string[]; prochain: { depuis: string; jeux: string[] } | null } {
  const avant = r.filter((x) => x.depuis <= date).at(-1);
  const apres = r.filter((x) => x.depuis > date).at(-1) ?? null;
  return { jeux: avant ? avant.jeux : [...DEFI.FORMATS], prochain: apres };
}
export const roulementDe = async (subjectId: string) => (await roulements([subjectId])).get(subjectId) ?? [];
