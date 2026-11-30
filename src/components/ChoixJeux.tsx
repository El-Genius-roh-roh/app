import { DEFI } from "@/config/constants";
import { FORMATS } from "@/lib/quiz/formats";
import Icon from "./Icon";

/** Cases à cocher des mini-jeux du roulement (D63). Rien de coché = le roulement par défaut (QCM, Relier, Memory). */
export default function ChoixJeux({ coches = [...DEFI.FORMATS] }: { coches?: readonly string[] }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-texte-2">Mini-jeux du roulement</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {DEFI.JEUX_AU_CHOIX.map((f) => (
          <label key={f} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] border-2 border-ligne px-3 py-2 text-sm font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent-doux has-[:checked]:text-accent-fort">
            <input type="checkbox" name="jeux" value={f} defaultChecked={coches.includes(f)} className="sr-only" />
            <Icon name={FORMATS[f].icone} size={16} />{FORMATS[f].titre}
          </label>
        ))}
      </div>
      <p className="text-xs text-texte-3">Un jeu par jour, chacun son tour, jamais deux jours de suite le même (sauf s&apos;il n&apos;y en a qu&apos;un).</p>
    </fieldset>
  );
}
