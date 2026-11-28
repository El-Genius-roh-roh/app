import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { memberRole } from "@/lib/groups";
import { creerMatiere, renommerGroupe, supprimerGroupe } from "./actions";
import ConfirmButton from "@/components/ConfirmButton";
import { getGroupRanking, getGroupResults, getGroupTrophees } from "@/lib/ranking";
import { ligueDe, lundiDe, plusJours, vitrine } from "@/lib/trophees";
import { todayParis } from "@/lib/clock";
import { GainTrophees, GemmesCompteur, LigueBadge, LigueCard, TropheesCompteur, Vitrine } from "@/components/Trophees";
import RankTable from "@/components/RankTable";
import { quizDisponibles } from "@/app/matieres/[id]/QuizCard";
import AutoRefresh from "@/components/AutoRefresh";
import { CONFIG, SOLO, TROPHEES } from "@/config/constants";
import Icon from "@/components/Icon";
import CopyButton from "@/components/CopyButton";
import Details from "@/components/Details";
import { messagesDuGroupe } from "@/lib/chat";
import GroupChat from "./GroupChat";

type Onglet = "defi" | "competitif" | "chat";

export default async function Groupe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> }) {
  const { id } = await params;
  const o = (await searchParams).onglet;
  const onglet: Onglet = o === "competitif" || o === "chat" ? o : "defi";
  const u = await requireUser();
  const role = await memberRole(id, u.id);
  if (!role) notFound();
  const [g] = await q<{ nom: string; code_invitation: string }>("select nom,code_invitation from groups where id=$1", [id]);
  const matieres = await q<{ id: string; nom: string }>("select id,nom from subjects where group_id=$1 order by created_at", [id]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <main className="page">
      {onglet !== "chat" && <AutoRefresh every={15000} />}
      <Link href="/" className="back"><Icon name="arrowLeft" size={16} />Accueil</Link>
      <header className="entree flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Groupe</p>
          <h1 className="title break-words">{g.nom}</h1>
        </div>
        <div className="chip px-3 py-1.5 text-sm" title="À donner à tes amis pour qu'ils rejoignent le groupe">
          <Icon name="share" size={15} />Code <span className="code tracking-[0.18em] text-texte">{g.code_invitation}</span>
          <CopyButton text={g.code_invitation} label="Copier le code d'invitation" />
        </div>
      </header>

      {/* trois onglets : le défi quotidien (gemmes), le compétitif (trophées, ligues, badges) et le chat du groupe (D46) */}
      <nav className="grid max-w-lg grid-cols-3 gap-1 rounded-[14px] bg-surface-2 p-1" aria-label="Onglets du groupe">
        {([["defi", "Défi du jour", "target"], ["competitif", "Compétitif", "trophy"], ["chat", "Chat", "message"]] as const).map(([k, titre, ic]) => (
          <Link key={k} href={`?onglet=${k}`} scroll={false} aria-current={onglet === k ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[11px] text-sm font-bold transition-colors ${onglet === k ? "bg-surface text-accent-fort shadow-[0_2px_0_var(--color-ligne)]" : "text-texte-2 hover:text-texte"}`}>
            <Icon name={ic} size={16} />{titre}
          </Link>
        ))}
      </nav>

      {onglet === "defi" && <Defi groupId={id} userId={u.id} matieres={matieres} />}
      {onglet === "competitif" && <Competitif groupId={id} userId={u.id} />}
      {onglet === "chat" && <GroupChat groupId={id} meId={u.id} initial={await messagesDuGroupe(id)} />}

      {onglet === "defi" && (
        <details className="card group/d">
          <summary className="flex min-h-11 items-center gap-2 font-medium text-texte">
            <Icon name="plus" size={18} className="text-accent" />Nouvelle matière
            <Icon name="chevronRight" size={16} className="ml-auto text-texte-3 transition-transform group-open/d:rotate-90" />
          </summary>
          <form action={creerMatiere} className="mt-3 space-y-3">
            <input type="hidden" name="group" value={id} />
            <label className="block space-y-1.5"><span className="text-sm font-medium text-texte-2">Nom</span>
              <input name="nom" required placeholder="ex. Statistique inférentielle" className="input" /></label>
            <label className="block space-y-1.5"><span className="text-sm font-medium text-texte-2">Date de début</span>
              <input type="date" name="date_debut" defaultValue={today} required className="input" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5"><span className="text-sm font-medium text-texte-2">Jours par saison</span>
                <input type="number" name="jours" defaultValue={30} min={1} inputMode="numeric" className="input num" /></label>
              <label className="block space-y-1.5"><span className="text-sm font-medium text-texte-2">Saisons</span>
                <input type="number" name="saisons" defaultValue={1} min={1} inputMode="numeric" className="input num" /></label>
            </div>
            <button className="btn-primary">Créer la matière</button>
          </form>
        </details>
      )}

      {onglet === "defi" && role === "admin" && (
        <details className="card group/r">
          <summary className="flex min-h-11 items-center gap-2 font-medium text-texte-2">
            <Icon name="settings" size={18} />Gérer le groupe
            <Icon name="chevronRight" size={16} className="ml-auto text-texte-3 transition-transform group-open/r:rotate-90" />
          </summary>
          <div className="mt-3 space-y-3">
            <form action={renommerGroupe} className="flex gap-2">
              <input type="hidden" name="group" value={id} />
              <input name="nom" required defaultValue={g.nom} aria-label="Nom du groupe" className="input" />
              <button className="btn-white w-auto shrink-0">Renommer</button>
            </form>
            <form action={supprimerGroupe}>
              <input type="hidden" name="group" value={id} />
              <ConfirmButton message={`Supprimer le groupe « ${g.nom} » ? Toutes ses matières, quiz et classements seront définitivement effacés pour tous les membres.`}
                className="btn-danger"><Icon name="trash" size={17} />Supprimer le groupe</ConfirmButton>
            </form>
          </div>
        </details>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ onglet « Défi du jour » : quiz du jour, rattrapages, gemmes */

async function Defi({ groupId, userId, matieres }: { groupId: string; userId: string; matieres: { id: string; nom: string }[] }) {
  const etats = await Promise.all(matieres.map(async (m) => ({ m, ...(await quizDisponibles(m.id, userId, await todayParis(m.id))) })));
  const general = await getGroupRanking(groupId);
  return (
    <div className="space-y-6 lg:grid lg:grid-cols-[1fr_1.2fr] lg:items-start lg:gap-8 lg:space-y-0">
      <section className="space-y-3" aria-labelledby="t-mat">
        <h2 id="t-mat" className="eyebrow">Matières</h2>
        {matieres.length === 0 && <p className="card muted">Aucune matière pour l&apos;instant.</p>}
        <ul className="grid gap-2">
          {etats.map(({ m, jour, rattrapages }) => {
            const fait = jour?.statut && jour.statut !== "en_cours";
            return (
              <li key={m.id}>
                <Link href={`/matieres/${m.id}`} className="tuile group flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-texte-2"><Icon name="book" size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{m.nom}</span>
                    <span className="block text-xs text-texte-3">
                      {!jour ? "Pas de quiz aujourd'hui" : fait ? <>Fait · <span className="num">{CONFIG.QUESTIONS_PAR_JOUR - (jour.erreurs ?? 0)}/{CONFIG.QUESTIONS_PAR_JOUR}</span></> : <>Quiz du jour <span className="num">{jour.jour}</span></>}
                      {rattrapages.length > 0 && <span className="font-semibold text-energie"> · {rattrapages.length} à rattraper</span>}
                    </span>
                  </span>
                  {jour && (fait
                    ? <span className="chip border-ok/30 bg-ok-doux text-ok"><Icon name="check" size={13} />Fait</span>
                    : <span className="chip border-accent/30 bg-accent-doux text-accent-fort"><Icon name="play" size={12} />À jouer</span>)}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="t-gen">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="t-gen" className="eyebrow">Classement général</h2>
          <Details>Gemmes cumulées sur toutes les matières.</Details>
        </div>
        <RankTable podium meId={userId} groupId={groupId} lines={general.map((l) => ({ userId: l.userId, pseudo: l.pseudo, rang: l.rang,
          detail: `${l.jours} quiz joué${l.jours > 1 ? "s" : ""}`, badge: <GemmesCompteur n={l.points} className="text-base text-accent-fort" /> }))} />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ onglet « Compétitif » : trophées de la semaine, ligue du mois, badges (D36, D37) */

async function Competitif({ groupId, userId }: { groupId: string; userId: string }) {
  const tr = await getGroupTrophees(groupId);
  const maVitrine = vitrine(await getGroupResults(groupId), userId, tr.today);
  const moi = tr.lignes.find((l) => l.userId === userId);
  const pseudo = new Map(tr.lignes.map((l) => [l.userId, l.pseudo]));
  const jj = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  const lundi = lundiDe(tr.today);
  const semaine = tr.semaines.find((s) => s.lundi === lundi);
  const lignesSemaine = tr.lignes.map((l) => semaine?.joueurs.find((j) => j.userId === l.userId)
    ?? { userId: l.userId, gemmes: 0, solo: 0, score: 0, manques: 0, rang: null, gain: 0, perte: 0, total: l.trophees });
  const classes = lignesSemaine.filter((j) => j.rang !== null).length;
  const passees = tr.semaines.filter((s) => s.lundi !== lundi).reverse().slice(0, 8);
  return (
    <div className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-6">
        <LigueCard etat={moi ?? { fige: 0, courant: 0, projection: 0 }} today={tr.today} serie={maVitrine.serieActuelle} />

        <section className="space-y-3" aria-labelledby="t-sem">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="t-sem" className="eyebrow">Cette semaine · du <span className="num">{jj(lundi)}</span> au <span className="num">{jj(plusJours(lundi, 6))}</span></h2>
            <span className="text-xs text-texte-3">réglée le <span className="num">{jj(plusJours(lundi, 7 + CONFIG.RATTRAPAGE_JOURS))}</span></span>
          </div>
          <RankTable meId={userId} groupId={groupId} lines={lignesSemaine.map((j) => ({
            userId: j.userId, pseudo: pseudo.get(j.userId) ?? "?", rang: j.rang ?? classes + 1,
            detail: `${j.gemmes} quiz + ${j.solo} solo${j.manques ? ` · ${j.manques} quiz manqué${j.manques > 1 ? "s" : ""}` : ""}`,
            badge: <><GemmesCompteur n={j.score} className="text-sm text-accent-fort" />{j.gain - j.perte !== 0 && <GainTrophees n={j.gain - j.perte} provisoire />}</> }))} />
          <Details>
            Le 1er de la semaine (gemmes des quiz du jour + gemmes solo) gagne <span className="num">+{TROPHEES.SEMAINE_GAINS[0]}</span> trophées.
            Chaque quiz du jour manqué et non rattrapé en coûte <span className="num">{TROPHEES.PENALITE_QUIZ_MANQUE}</span>.
            Flashcards, Memory et Arène contre des bots : <span className="num">+{SOLO.GEMMES_PAR_SESSION}</span> gemmes par session, <span className="num">{SOLO.MAX_PAR_JOUR}</span> max. par jour.
          </Details>
        </section>

        <section className="space-y-3" aria-labelledby="t-tr">
          <h2 id="t-tr" className="eyebrow">Classement des trophées</h2>
          <RankTable podium meId={userId} groupId={groupId} lines={tr.lignes.map((l) => ({ userId: l.userId, pseudo: l.pseudo, rang: l.rang,
            badge: <><LigueBadge ligue={ligueDe(l.fige).ligue} /><TropheesCompteur n={l.trophees} className="text-sm text-or" /></> }))} />
          <Details>La ligue est recalculée à la fin de chaque mois d&apos;après les trophées : on peut monter comme descendre.</Details>
        </section>
      </div>
      <div className="space-y-6">
        <Vitrine data={maVitrine} />
        {passees.length > 0 && (
          <section className="card space-y-2" aria-labelledby="t-hist">
            <h2 id="t-hist" className="h2">Semaines précédentes</h2>
            <ul className="divide-y divide-ligne">
              {passees.map((s) => {
                const j = s.joueurs.find((x) => x.userId === userId);
                const premiers = s.joueurs.filter((x) => x.rang === 1).map((x) => pseudo.get(x.userId)).join(", ");
                const delta = j ? j.gain - j.perte : 0;
                return (
                  <li key={s.lundi} className="flex min-h-12 items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">Du <span className="num">{jj(s.lundi)}</span> au <span className="num">{jj(s.dimanche)}</span></span>
                      <span className="block truncate text-xs text-texte-3">{premiers ? <>1er : {premiers}</> : "Personne n'a marqué"}{j?.manques ? ` · ${j.manques} quiz manqué${j.manques > 1 ? "s" : ""}` : ""}</span>
                    </span>
                    {delta !== 0 ? <GainTrophees n={delta} provisoire={!s.reglee} /> : <span className="text-xs text-texte-3">±0</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
