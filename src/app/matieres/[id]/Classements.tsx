import Link from "next/link";
import RankTable, { fmtMs, RankBadge } from "@/components/RankTable";
import { defaultSeason, getDayRanking, getSaisonTrophees, getSeasonHistory, getSeasons, pickDay } from "@/lib/ranking";
import ScoreChart from "@/components/ScoreChart";
import { exploitsDuJour, placesGagnantes, tropheesParJour } from "@/lib/trophees";
import { Exploits, GainGemmes, GainTrophees, GemmesCompteur } from "@/components/Trophees";
import { FORMATS, formatDuJour, resultatTexte } from "@/lib/quiz/formats";
import { CONFIG } from "@/config/constants";
import { roulementDe } from "@/lib/subjects";
import Details from "@/components/Details";

export default async function Classements({ subjectId, nom, groupId, userId, today, saisonParam }: { subjectId: string; nom: string; groupId: string; userId: string; today: string; saisonParam?: string }) {
  const seasons = await getSeasons(subjectId);
  const roulement = await roulementDe(subjectId);
  if (seasons.length === 0) return null;
  const wanted = Number(saisonParam);
  const saison = seasons.some((s) => s.saison === wanted) ? wanted : defaultSeason(seasons, today);
  const info = seasons.find((s) => s.saison === saison)!;
  // classement de la saison aux gemmes, et trophées de fin de saison (acquis ou en jeu : D30)
  const st = await getSaisonTrophees(subjectId, nom, info);
  const dayId = await pickDay(subjectId, saison, today);
  const day = dayId ? await getDayRanking(dayId) : null;
  const history = await getSeasonHistory(subjectId, saison);
  const finies = seasons.filter((s) => s.termine && s.saison !== saison);
  const podiums = await Promise.all(finies.map((s) => getSaisonTrophees(subjectId, nom, s)));
  const jj = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

  return (
    <>
      {seasons.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Saisons">
          {seasons.map((s) => (
            <Link key={s.saison} href={`?saison=${s.saison}`} scroll={false} aria-current={s.saison === saison ? "page" : undefined}
              className={`chip min-h-9 px-3 ${s.saison === saison ? "border-accent bg-accent text-sur-accent" : "hover:border-texte-3"}`}>Saison {s.saison}</Link>
          ))}
        </nav>
      )}

      {day && (
        <section className="space-y-3">
          <h2 className="eyebrow">Classement du jour · {FORMATS[formatDuJour(day.date, subjectId, roulement)].titre} {day.date !== today && <span className="normal-case tracking-normal">(jour {day.jour})</span>}</h2>
          <RankTable meId={userId} groupId={groupId} empty="Personne n'a encore joué."
            lines={day.lines.map((l) => ({ userId: l.userId, pseudo: l.pseudo, rang: l.rang, detail: `${resultatTexte(formatDuJour(day.date, subjectId, roulement), l.erreurs, CONFIG.QUESTIONS_PAR_JOUR)} · ${fmtMs(l.dureeMs)}`,
              badge: <><Exploits {...exploitsDuJour(day.lines.map((x) => ({ ...x, dayId: day.dayId, date: day.date })), l.userId)} /><GainGemmes n={l.points} retard={l.retard} encouragement={l.encouragement} /></> }))} />
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="eyebrow">Classement de la saison{seasons.length > 1 ? ` ${saison}` : ""}</h2>
          <p className="num text-xs text-texte-3">{info.termine ? "Saison terminée" : `Fin le ${jj(info.fin)}`}</p>
        </div>
        <RankTable podium meId={userId} groupId={groupId} empty="Personne n'a encore joué cette saison."
          lines={st.classement.map((l) => ({ userId: l.userId, pseudo: l.pseudo, rang: l.rang,
            badge: <><GemmesCompteur n={l.points} className="text-sm text-accent-fort" />{l.trophees > 0 && <GainTrophees n={l.trophees} provisoire={!info.termine} />}</> }))} />
        <Details>{info.termine ? "Trophées gagnés à la fin de la saison" : "Trophées en jeu : gagnés si le classement tient jusqu'à la fin de la saison"} : la moitié haute du classement gagne, de plus en plus vers la 1re place ({st.nbJours} jours × {Array.from({ length: placesGagnantes(st.classement.length) }, (_, i) => tropheesParJour(i + 1, st.classement.length)).join(", ") || "rien"} selon la place).</Details>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Évolution des gemmes</h2>
        <ScoreChart data={history} meId={userId} />
      </section>

      {podiums.length > 0 && (
        <section className="card space-y-2">
          <h2 className="h2">Saisons terminées</h2>
          {podiums.map((p) => (
            <div key={p.saison} className="rounded-xl border border-or/30 bg-or-doux p-3">
              <p className="eyebrow text-or">Saison {p.saison}</p>
              {p.classement.length === 0 ? <p className="muted">Personne n&apos;a joué.</p> : p.classement.slice(0, 3).map((l) => (
                <p key={l.userId} className="flex min-h-9 items-center gap-2 font-medium"><RankBadge rang={l.rang} /> {l.pseudo} <GemmesCompteur n={l.points} className="text-sm text-accent-fort" />{l.trophees > 0 && <GainTrophees n={l.trophees} />}</p>
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
