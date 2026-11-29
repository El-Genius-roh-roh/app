import Link from "next/link";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { chercherJoueurs, codeAmi, mesAmis, type Ami, type Relation } from "@/lib/amis";
import { tropheesTotaux } from "@/lib/ranking";
import { ligueDe } from "@/lib/trophees";
import { url } from "@/lib/url";
import { AMIS, APP_NAME } from "@/config/constants";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import CopyButton from "@/components/CopyButton";
import Partager from "@/components/Partager";
import { LigueBadge } from "@/components/Trophees";
import { accepter, ajouter, retirer } from "./actions";

export const dynamic = "force-dynamic";

function Joueur({ a, children, sous }: { a: Ami; children?: React.ReactNode; sous?: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <Avatar id={a.userId} pseudo={a.pseudo} v={a.avatarV} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{a.pseudo}</span>
        {sous && <span className="block text-sm">{sous}</span>}
      </span>
      {children}
    </li>
  );
}

function Bouton({ action, ami, children, style = "btn-white" }: { action: (fd: FormData) => Promise<void>; ami: string; children: React.ReactNode; style?: string }) {
  return (
    <form action={action}>
      <input type="hidden" name="ami" value={ami} />
      <button className={`${style} w-auto px-3 py-1.5 text-sm`}>{children}</button>
    </form>
  );
}

const ACTION: Record<Relation, { libelle: string; action: typeof ajouter | null; style: string }> = {
  aucune: { libelle: "Ajouter", action: ajouter, style: "btn-primary" },
  recue: { libelle: "Accepter", action: ajouter, style: "btn-primary" },
  envoyee: { libelle: "Demande envoyée", action: null, style: "" },
  amis: { libelle: "Ami", action: null, style: "" },
};

/** Amis (D56) : lien d'invitation, demandes reçues, liste d'amis, recherche par pseudo. */
export default async function Amis({ searchParams }: { searchParams: Promise<{ q?: string; ajoute?: string; invitation?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const [code, { amis, recues, envoyees }] = await Promise.all([codeAmi(u.id), mesAmis(u.id)]);
  const resultats = sp.q ? await chercherJoueurs(u.id, sp.q) : [];
  const trophees = await tropheesTotaux(amis.map((a) => a.userId));
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const lien = `${proto}://${host}${url(`/ami/${code}`)}`;

  return (
    <main className="page lg:max-w-2xl">
      <Link href="/profil" className="back"><Icon name="arrowLeft" size={16} />Profil</Link>
      <header className="entree space-y-1">
        <p className="eyebrow">Amis</p>
        <h1 className="title">{amis.length === 0 ? "Invite tes amis" : `${amis.length} ami${amis.length > 1 ? "s" : ""}`}</h1>
      </header>

      {sp.ajoute && <p className="card border-ok/40 bg-ok-doux font-semibold text-ok" role="status"><Icon name="check" size={16} className="mr-1 inline" />Toi et {sp.ajoute} êtes maintenant amis !</p>}
      {sp.invitation === "inconnue" && <p className="card text-sm" role="alert">Ce lien d&apos;invitation n&apos;existe pas (ou plus).</p>}
      {sp.invitation === "moi" && <p className="card text-sm">C&apos;est ton propre lien : envoie-le à tes amis !</p>}

      <section className="hero entree space-y-3">
        <p className="eyebrow">Ton lien d&apos;invitation</p>
        <p className="text-sm opacity-90">Celui qui l&apos;ouvre devient ton ami directement (il se connecte d&apos;abord s&apos;il n&apos;a pas de compte).</p>
        <div className="flex items-center gap-2 rounded-[14px] bg-surface p-2 pl-3 text-texte">
          <span className="min-w-0 flex-1 truncate font-num text-sm">{lien}</span>
          <CopyButton text={lien} label="Copier le lien" />
        </div>
        <Partager titre={APP_NAME} texte={`Rejoins-moi sur ${APP_NAME} pour réviser en t'amusant !`} lien={lien} />
      </section>

      {recues.length > 0 && (
        <section className="card space-y-1" aria-labelledby="t-recues">
          <h2 id="t-recues" className="h2">Demandes reçues <span className="num text-texte-3">{recues.length}</span></h2>
          <ul className="divide-y-2 divide-ligne">
            {recues.map((a) => (
              <Joueur key={a.userId} a={a} sous={<span className="text-texte-3">veut devenir ton ami</span>}>
                <Bouton action={accepter} ami={a.userId} style="btn-primary">Accepter</Bouton>
                <Bouton action={retirer} ami={a.userId}><Icon name="x" size={15} /><span className="sr-only">Refuser</span></Bouton>
              </Joueur>
            ))}
          </ul>
        </section>
      )}

      <section className="card space-y-3" aria-labelledby="t-chercher">
        <h2 id="t-chercher" className="h2">Ajouter un ami</h2>
        <form className="flex gap-2" role="search">
          <label htmlFor="q" className="sr-only">Pseudo</label>
          <input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="Chercher un pseudo" minLength={AMIS.RECHERCHE_MIN} maxLength={30} className="input" autoComplete="off" />
          <button className="btn-primary w-auto px-4" aria-label="Chercher"><Icon name="search" size={18} /></button>
        </form>
        {sp.q && (resultats.length === 0
          ? <p className="muted text-sm">Aucun joueur trouvé pour « {sp.q} ».</p>
          : <ul className="divide-y-2 divide-ligne">
              {resultats.map((r) => {
                const a = ACTION[r.relation];
                return (
                  <Joueur key={r.userId} a={r}>
                    {a.action
                      ? <Bouton action={a.action} ami={r.userId} style={a.style}><Icon name="userPlus" size={15} />{a.libelle}</Bouton>
                      : <span className="chip">{a.libelle}</span>}
                  </Joueur>
                );
              })}
            </ul>)}
      </section>

      <section className="card space-y-1" aria-labelledby="t-amis">
        <h2 id="t-amis" className="h2">Mes amis</h2>
        {amis.length === 0
          ? <p className="muted text-sm">Pas encore d&apos;amis : envoie ton lien ou cherche un pseudo. Tes amis sont prévenus de tes records, et toi des leurs.</p>
          : <ul className="divide-y-2 divide-ligne">
              {amis.map((a) => (
                <Joueur key={a.userId} a={a} sous={<LigueBadge ligue={ligueDe(trophees.get(a.userId) ?? 0).ligue} />}>
                  <details className="relative">
                    <summary className="cursor-pointer list-none rounded-full p-2 text-texte-3 hover:bg-surface-2 hover:text-texte" aria-label={`Options pour ${a.pseudo}`}>⋯</summary>
                    <div className="absolute right-0 z-10 mt-1 w-44 rounded-xl border-2 border-ligne bg-surface p-2 shadow-lg">
                      <Bouton action={retirer} ami={a.userId}>Retirer des amis</Bouton>
                    </div>
                  </details>
                </Joueur>
              ))}
            </ul>}
      </section>

      {envoyees.length > 0 && (
        <section className="card space-y-1" aria-labelledby="t-envoyees">
          <h2 id="t-envoyees" className="h2 text-texte-2">En attente de réponse</h2>
          <ul className="divide-y-2 divide-ligne">
            {envoyees.map((a) => (
              <Joueur key={a.userId} a={a}>
                <Bouton action={retirer} ami={a.userId}>Annuler</Bouton>
              </Joueur>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
