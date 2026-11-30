import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, clearSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { MOT_DE_PASSE, NOTIF } from "@/config/constants";
import { hacher, motDePasseInvalide, verifier } from "@/lib/motdepasse";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import Details from "@/components/Details";
import PhotoForm from "./PhotoForm";
import Notifications from "@/components/Notifications";
import { mesAmis } from "@/lib/amis";

async function enregistrer(fd: FormData) {
  "use server";
  const u = await getUser();
  if (!u) redirect("/login");
  const pseudo = String(fd.get("pseudo") ?? "").trim().slice(0, 30);
  if (pseudo.length < 2) redirect("/profil?err=1");
  await q("update profiles set pseudo=$1 where id=$2", [pseudo, u.id]);
  redirect("/");
}
async function preferences(fd: FormData) {
  "use server";
  const u = await getUser();
  if (!u) redirect("/login");
  await q("update profiles set notif_rappel=$2, notif_exploits=$3 where id=$1", [u.id, fd.get("rappel") === "on", fd.get("exploits") === "on"]);
  redirect("/profil?prefs=1");
}
/** Choisir ou changer son mot de passe (D61) : l'ancien est demandé s'il y en a un. */
async function changerMdp(fd: FormData) {
  "use server";
  const u = await getUser();
  if (!u) redirect("/login");
  const [p] = await q<{ mot_de_passe: string | null }>("select mot_de_passe from profiles where id=$1", [u.id]);
  if (p.mot_de_passe && !verifier(String(fd.get("ancien") ?? ""), p.mot_de_passe)) redirect("/profil?mdp=ancien#mdp");
  const nouveau = String(fd.get("nouveau") ?? "");
  if (motDePasseInvalide(nouveau)) redirect("/profil?mdp=court#mdp");
  await q("update profiles set mot_de_passe=$2 where id=$1", [u.id, hacher(nouveau)]);
  redirect("/profil?mdp=ok#mdp");
}
async function quitter() { "use server"; await clearSession(); redirect("/login"); }

export default async function Profil({ searchParams }: { searchParams: Promise<{ err?: string; prefs?: string; mdp?: string }> }) {
  const u = await getUser();
  if (!u) redirect("/login");
  const { err, prefs, mdp } = await searchParams;
  const [{ amis, recues }, [p]] = await Promise.all([
    mesAmis(u.id),
    q<{ notif_rappel: boolean; notif_exploits: boolean; a_mdp: boolean }>("select notif_rappel, notif_exploits, mot_de_passe is not null as a_mdp from profiles where id=$1", [u.id]),
  ]);
  return (
    <main className="page lg:max-w-md">
      <Link href="/" className="back"><Icon name="arrowLeft" size={16} />Accueil</Link>
      <header className="entree">
        <p className="eyebrow">Mon profil</p>
        <h1 className="title mt-1 break-words">{u.pseudo ?? "Sans pseudo"}</h1>
      </header>
      <PhotoForm aPhoto={!!u.avatar_v} avatar={<Avatar id={u.id} pseudo={u.pseudo ?? "?"} v={u.avatar_v} size={112} className="ring-4" />} />
      <form action={enregistrer} className="card space-y-3">
        <label htmlFor="pseudo" className="block text-sm font-bold">Pseudo</label>
        <input id="pseudo" name="pseudo" defaultValue={u.pseudo ?? ""} required minLength={2} maxLength={30} autoComplete="nickname"
          aria-invalid={err ? true : undefined} aria-describedby="pseudo-aide" className="input" />
        {err ? (
          <p id="pseudo-aide" className="text-sm font-semibold text-ko" role="alert">Le pseudo doit faire au moins 2 caractères.</p>
        ) : (
          <Details>Visible par les membres de tes groupes, de 2 à 30 caractères.</Details>
        )}
        <button className="btn-primary">Enregistrer le pseudo</button>
      </form>
      <Link href="/amis" className="card-lien flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-doux text-accent-fort"><Icon name="users" size={22} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Mes amis</span>
          <span className="block text-sm text-texte-2">{amis.length === 0 ? "Invite tes amis avec ton lien" : `${amis.length} ami${amis.length > 1 ? "s" : ""}`}</span>
        </span>
        {recues.length > 0 && <span className="rounded-full bg-accent px-2 py-0.5 font-num text-xs font-bold text-sur-accent">{recues.length} demande{recues.length > 1 ? "s" : ""}</span>}
        <Icon name="chevronRight" size={18} className="text-texte-3" />
      </Link>
      <section className="card space-y-4" aria-labelledby="t-notif">
        <h2 id="t-notif" className="h2 flex items-center gap-2"><Icon name="bell" size={20} />Notifications</h2>
        <Notifications />
        <form action={preferences} className="space-y-2 border-t-2 border-ligne pt-3">
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="rappel" defaultChecked={p.notif_rappel} className="h-5 w-5 accent-[var(--color-accent)]" /><span><b>Rappel du soir</b><br /><span className="text-texte-2">Un seul rappel vers {NOTIF.RAPPEL_HEURE} h s&apos;il te reste des jeux du jour.</span></span></label>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="exploits" defaultChecked={p.notif_exploits} className="h-5 w-5 accent-[var(--color-accent)]" /><span><b>Exploits</b><br /><span className="text-texte-2">Records et sans-fautes de ton groupe et de tes amis.</span></span></label>
          <button className="btn-white w-auto px-4 py-2 text-sm">Enregistrer</button>
          {prefs && <p className="text-sm font-semibold text-ok" role="status">Préférences enregistrées.</p>}
        </form>
      </section>
      <section id="mdp" className={`card space-y-3 ${!p.a_mdp ? "border-energie/50" : ""}`} aria-labelledby="t-mdp">
        <h2 id="t-mdp" className="h2 flex items-center gap-2"><Icon name="lock" size={20} />Mot de passe</h2>
        {!p.a_mdp && <p className="text-sm font-semibold text-energie">Ton compte n&apos;a pas encore de mot de passe : choisis-en un pour que personne d&apos;autre ne puisse y entrer.</p>}
        <form action={changerMdp} className="space-y-3">
          <input type="hidden" name="email" value={u.email} autoComplete="username" />
          {p.a_mdp && (
            <label className="block space-y-1.5"><span className="text-sm font-medium text-texte-2">Mot de passe actuel</span>
              <input name="ancien" type="password" required autoComplete="current-password" className="input" aria-invalid={mdp === "ancien" || undefined} /></label>
          )}
          <label className="block space-y-1.5"><span className="text-sm font-medium text-texte-2">{p.a_mdp ? "Nouveau mot de passe" : "Mot de passe"}</span>
            <input name="nouveau" type="password" required minLength={MOT_DE_PASSE.MIN} autoComplete="new-password" className="input" aria-invalid={mdp === "court" || undefined} /></label>
          {mdp === "ancien" && <p className="text-sm font-semibold text-ko" role="alert">Mot de passe actuel incorrect.</p>}
          {mdp === "court" && <p className="text-sm font-semibold text-ko" role="alert">Au moins {MOT_DE_PASSE.MIN} caractères.</p>}
          {mdp === "ok" && <p className="text-sm font-semibold text-ok" role="status">Mot de passe enregistré.</p>}
          <button className="btn-white w-auto px-4 py-2 text-sm">{p.a_mdp ? "Changer le mot de passe" : "Choisir ce mot de passe"}</button>
        </form>
      </section>
      <form action={quitter}>
        <button className="btn-white text-texte-2"><Icon name="log" size={17} />Se déconnecter</button>
      </form>
    </main>
  );
}
