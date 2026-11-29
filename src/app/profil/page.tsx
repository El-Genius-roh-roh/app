import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, clearSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { NOTIF } from "@/config/constants";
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
async function quitter() { "use server"; await clearSession(); redirect("/login"); }

export default async function Profil({ searchParams }: { searchParams: Promise<{ err?: string; prefs?: string }> }) {
  const u = await getUser();
  if (!u) redirect("/login");
  const { err, prefs } = await searchParams;
  const [{ amis, recues }, [p]] = await Promise.all([
    mesAmis(u.id),
    q<{ notif_rappel: boolean; notif_exploits: boolean }>("select notif_rappel, notif_exploits from profiles where id=$1", [u.id]),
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
      <form action={quitter}>
        <button className="btn-white text-texte-2"><Icon name="log" size={17} />Se déconnecter</button>
      </form>
    </main>
  );
}
