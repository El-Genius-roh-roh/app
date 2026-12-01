import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { memberRole } from "@/lib/groups";
import { getGroupResults, getGroupTrophees } from "@/lib/ranking";
import { vitrine } from "@/lib/trophees";
import { todayGroupe } from "@/lib/clock";
import { CONFIG } from "@/config/constants";
import { LigueCard, Vitrine } from "@/components/Trophees";
import { fmtMs } from "@/components/RankTable";
import Avatar from "@/components/Avatar";
import NextButton from "@/components/NextButton";
import Icon from "@/components/Icon";
import { relation } from "@/lib/amis";
import { note, type Format } from "@/lib/quiz/formats";
import { ajouter } from "@/app/amis/actions";

/** Fiche d'un joueur dans un groupe : ouverte en touchant son nom dans un classement. */
export default async function Joueur({ params, searchParams }: { params: Promise<{ id: string; uid: string }>; searchParams: Promise<{ ordre?: string }> }) {
  const { id, uid } = await params;
  const sp = await searchParams;
  const u = await requireUser();
  if (!(await memberRole(id, u.id)) || !(await memberRole(id, uid))) notFound();
  const [p] = await q<{ pseudo: string; avatar_v: number | null }>("select coalesce(pseudo,'?') as pseudo, avatar_v from profiles where id=$1", [uid]);
  const [g] = await q<{ nom: string }>("select nom from groups where id=$1", [id]);

  const tr = await getGroupTrophees(id);
  const ligne = tr.lignes.find((l) => l.userId === uid);

  const resultats = await getGroupResults(id);
  const v = vitrine(resultats, uid, await todayGroupe(id));
  const miens = resultats.filter((r) => r.userId === uid);
  // note moyenne sur 10, sans le Memory (D66)
  const parties = await q<{ subject_id: string; format: Format; erreurs: number; total: number }>(
    `select g.subject_id, a.format, r.erreurs, jsonb_array_length(a.ordre_questions)::int as total
       from daily_results r join game_days g on g.id=r.game_day_id join subjects s on s.id=g.subject_id
       join attempts a on a.game_day_id=r.game_day_id and a.user_id=r.user_id
      where s.group_id=$1 and r.user_id=$2`, [id, uid]);
  const notes = parties.map((x) => ({ s: x.subject_id, n: note(x.format, x.erreurs, x.total, CONFIG.QUESTIONS_PAR_JOUR) }))
    .filter((x): x is { s: string; n: number } => x.n !== null);
  const moyenneDe = (l: { n: number }[]) => (l.length ? l.reduce((a, x) => a + x.n, 0) / l.length : null);
  const moyenne = moyenneDe(notes);
  const tempsMoyen = miens.length ? miens.reduce((a, r) => a + r.dureeMs, 0) / miens.length : null;
  const victoires = miens.filter((r) => r.rang === 1 && resultats.filter((x) => x.dayId === r.dayId).length >= 2).length;

  const matieres = (await q<{ id: string; nom: string; joues: number }>(
    `select s.id, s.nom, count(r.game_day_id)::int as joues
       from subjects s left join game_days g on g.subject_id=s.id
       left join daily_results r on r.game_day_id=g.id and r.user_id=$2
      where s.group_id=$1 group by s.id, s.nom, s.created_at order by s.created_at`, [id, uid]))
    .map((m) => ({ ...m, moyenne: moyenneDe(notes.filter((x) => x.s === m.id)) }));

  // Joueur suivant (D66) : dans l'ordre du classement d'où l'on vient (gemmes, trophées, saison…), transmis par le
  // lien ; à défaut, le classement des trophées du groupe. Seuls les membres du groupe sont gardés.
  const membres = new Map(tr.lignes.map((l) => [l.userId, l.pseudo]));
  const recu = (sp.ordre ?? "").split(",").filter((x) => membres.has(x));
  const ordre = recu.includes(uid) ? [...new Set(recu)] : [...tr.lignes].sort((a, b) => a.rang - b.rang).map((l) => l.userId);
  const i = ordre.indexOf(uid);
  const suivantId = ordre.length > 1 && i >= 0 ? ordre[(i + 1) % ordre.length] : null;
  const suivant = suivantId ? { userId: suivantId, pseudo: membres.get(suivantId) ?? "?" } : null;
  const garderOrdre = recu.includes(uid) ? `?ordre=${ordre.join(",")}` : "";
  const moi = uid === u.id;
  const rel = moi ? null : await relation(u.id, uid);

  const Stat = ({ v, l, icon }: { v: string; l: string; icon: "play" | "target" | "trophy" | "clock" }) => (
    <div className="card p-3.5">
      <Icon name={icon} size={17} className="text-texte-3" />
      <p className="num mt-2 text-2xl leading-none font-semibold">{v}</p>
      <p className="mt-1 text-xs font-semibold text-texte-3">{l}</p>
    </div>
  );

  return (
    <main className="page lg:max-w-4xl">
      <Link href={`/groupes/${id}`} className="back"><Icon name="arrowLeft" size={16} />{g.nom}</Link>
      <header className="hero entree flex items-center gap-4">
        <Avatar id={uid} pseudo={p.pseudo} v={p.avatar_v} size={84} className="ring-4" />
        <div className="min-w-0">
          <h1 className="truncate font-titre text-3xl font-extrabold">{p.pseudo}</h1>
          {ligne && <p className="mt-1 text-sm opacity-90"><span className="num font-semibold">{ligne.rang === 1 ? "1er" : `${ligne.rang}e`}</span> du groupe sur <span className="num">{tr.lignes.length}</span></p>}
          {moi && (
            <Link href="/profil" className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-bold text-accent-fort">
              <Icon name="pencil" size={14} />Modifier mon profil
            </Link>
          )}
          {rel && (rel === "aucune" || rel === "recue"
            ? <form action={ajouter} className="mt-3">
                <input type="hidden" name="ami" value={uid} /><input type="hidden" name="retour" value={`/groupes/${id}/joueurs/${uid}`} />
                <button className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-bold text-accent-fort">
                  <Icon name="userPlus" size={15} />{rel === "recue" ? "Accepter sa demande d'ami" : "Ajouter en ami"}
                </button>
              </form>
            : <p className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface/80 px-3 text-sm font-bold text-texte-2">
                <Icon name={rel === "amis" ? "users" : "clock"} size={15} />{rel === "amis" ? "Vous êtes amis" : "Demande d'ami envoyée"}
              </p>)}
        </div>
      </header>

      <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
        <div className="space-y-6">
          <LigueCard trophees={ligne?.total ?? 0} serie={v.serieActuelle} lien={moi} />
          <div className="grid grid-cols-2 gap-3">
            <Stat icon="play" v={String(v.quizJoues)} l="quiz joués" />
            <Stat icon="target" v={moyenne === null ? "–" : `${moyenne.toFixed(1).replace(".", ",")}/${CONFIG.QUESTIONS_PAR_JOUR}`} l="note moyenne (hors Memory)" />
            <Stat icon="trophy" v={String(victoires)} l={victoires > 1 ? "victoires" : "victoire"} />
            <Stat icon="clock" v={tempsMoyen === null ? "–" : fmtMs(tempsMoyen)} l="temps moyen" />
          </div>
        </div>
        <div className="space-y-6">
          <Vitrine data={v} titre={moi ? "Mes badges" : `Badges de ${p.pseudo}`} />
          {matieres.length > 0 && (
            <section className="space-y-3" aria-labelledby="t-matieres">
              <h2 id="t-matieres" className="h2">Par matière</h2>
              <ul className="liste">
                {matieres.map((m) => (
                  <li key={m.id}>
                    <Link href={`/matieres/${m.id}`} className="ligne group transition-colors hover:bg-surface-2">
                      <Icon name="book" size={18} className="shrink-0 text-texte-3" />
                      <span className="min-w-0 flex-1 truncate font-semibold">{m.nom}</span>
                      <span className="num text-xs text-texte-3">
                        {m.joues ? `${m.joues} quiz${m.moyenne === null ? "" : ` · ${m.moyenne.toFixed(1).replace(".", ",")}/${CONFIG.QUESTIONS_PAR_JOUR}`}` : "pas encore joué"}
                      </span>
                      <Icon name="chevronRight" size={18} className="text-texte-3 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {suivant && suivant.userId !== uid
        ? <NextButton href={`/groupes/${id}/joueurs/${suivant.userId}${garderOrdre}`} sub="Joueur suivant du classement">{suivant.pseudo}</NextButton>
        : <NextButton href={`/groupes/${id}`}>Retour au groupe</NextButton>}
    </main>
  );
}
