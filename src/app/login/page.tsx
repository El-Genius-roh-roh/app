import crypto from "crypto";
import { headers } from "next/headers";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createMagicLink, setSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { bloque, echec, hacher, motDePasseInvalide, reussite, verifier } from "@/lib/motdepasse";
import { MOT_DE_PASSE } from "@/config/constants";
import { mailConfigured, sendLoginMail } from "@/lib/mail";
import { APP_NAME } from "@/config/constants";
import { url } from "@/lib/url";
import Icon from "@/components/Icon";
import { Logo } from "@/components/TopBar";

/**
 * Connexion par e-mail + mot de passe (D61). Le lien de connexion ne sert plus qu'en cas d'oubli :
 * - « mail »    : envoyé par un vrai e-mail (RESEND_API_KEY + MAIL_FROM configurés) ;
 * - « ecran »   : mode démo (DEMO_MODE=1) sans e-mail : pas de lien (il permettrait d'entrer dans n'importe quel compte) ;
 * - « console » : sinon, écrit dans la console du serveur (développement).
 * CODE_ACCES (facultatif) : code à saisir en plus, pour réserver l'app à ceux qui le connaissent.
 */
const mode = (): "mail" | "ecran" | "console" =>
  mailConfigured() ? "mail" : process.env.DEMO_MODE === "1" ? "ecran" : "console";

const codeOk = (saisi: string) => {
  const attendu = process.env.CODE_ACCES;
  if (!attendu) return true;
  const a = Buffer.from(saisi.trim()), b = Buffer.from(attendu);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * Connexion par e-mail + mot de passe (D61). Adresse inconnue : le compte est créé avec ce mot de passe. Compte sans mot de
 * passe (créé avant D61) : le mot de passe saisi devient le sien.
 */
async function connecter(fd: FormData) {
  "use server";
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const mdp = String(fd.get("mdp") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect("/login?err=email");
  if (!codeOk(String(fd.get("code") ?? ""))) redirect("/login?err=code");
  if (bloque(email)) redirect("/login?err=bloque");
  const [p] = await q<{ id: string; mot_de_passe: string | null }>("select id, mot_de_passe from profiles where email=$1", [email]);
  let id: string;
  if (p?.mot_de_passe) {
    if (!verifier(mdp, p.mot_de_passe)) { echec(email); redirect("/login?err=mdp"); }
    id = p.id;
  } else {
    if (motDePasseInvalide(mdp)) redirect("/login?err=court");
    const [n] = await q<{ id: string }>(
      `insert into profiles(email, mot_de_passe) values ($1,$2)
       on conflict (email) do update set mot_de_passe = coalesce(profiles.mot_de_passe, excluded.mot_de_passe) returning id`, [email, hacher(mdp)]);
    id = n.id;
  }
  reussite(email);
  await setSession(id);
  // lien d'invitation d'un ami ouvert avant de se connecter (D56) : on y revient
  const invitation = (await cookies()).get("invitation_ami")?.value;
  if (invitation && /^[A-Za-z0-9]+$/.test(invitation)) redirect(`/ami/${invitation}`);
  redirect("/");
}

/** Mot de passe oublié : lien de connexion par e-mail (ou dans la console en développement), jamais affiché à l'écran. */
async function demander(fd: FormData) {
  "use server";
  const email = String(fd.get("email") ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect("/login?err=email");
  if (!codeOk(String(fd.get("code") ?? ""))) redirect("/login?err=code");
  const m = mode();
  if (m === "ecran") redirect("/login?err=oubli");
  const token = await createMagicLink(email);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const link = `${proto}://${host}${url(`/auth/verify?token=${token}`)}`;
  if (m === "mail") {
    let ok = true;
    try { await sendLoginMail(email, link); } catch (e) { ok = false; console.error("login", (e as Error).message); }
    if (!ok) redirect("/login?err=mail");
  } else {
    console.log(`[connexion] lien pour ${email} : ${link}`);
  }
  redirect(`/login?envoye=${m}`);
}

const ERREURS: Record<string, string> = {
  email: "E-mail invalide.",
  code: "Code d'accès incorrect.",
  mail: "L'e-mail n'a pas pu être envoyé, réessaie dans un instant.",
  mdp: "Mot de passe incorrect.",
  court: `Choisis un mot de passe d'au moins ${MOT_DE_PASSE.MIN} caractères.`,
  bloque: "Trop d'essais ratés : réessaie dans 15 minutes.",
  oubli: "Mot de passe oublié : demande à l'organisateur de le réinitialiser.",
  "1": "Lien invalide ou expiré : demande-en un nouveau.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ err?: string; envoye?: string; oubli?: string }> }) {
  const { err, envoye, oubli } = await searchParams;
  const m = mode();
  const code = process.env.CODE_ACCES && (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-texte-2">Code d&apos;accès</span>
      <input name="code" required autoComplete="off" className="input code tracking-[0.2em] uppercase" aria-invalid={err === "code" || undefined} />
    </label>
  );
  const email = (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-texte-2">Adresse e-mail</span>
      <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="prenom.nom@ecole.fr" className="input"
        aria-invalid={err === "email" || undefined} />
    </label>
  );
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-5 py-10">
      <div className="entree space-y-4">
        <Logo size={44} />
        <h1 className="font-titre text-4xl leading-tight">{APP_NAME}</h1>
        <p className="text-lg text-texte-2">10 questions par jour sur tes cours. Le plus juste et le plus rapide prend la tête du classement.</p>
      </div>
      <div className="card space-y-4">
        {envoye ? (
          <p className="text-sm text-texte-2" role="status">
            {envoye === "mail"
              ? "C'est envoyé ! Ouvre l'e-mail et clique sur le lien (valable 15 minutes). Tu pourras ensuite changer ton mot de passe dans ton profil."
              : "Aucun service d'e-mail n'est configuré : le lien de connexion a été écrit dans la console du serveur."}
          </p>
        ) : oubli && m !== "ecran" ? (
          <form action={demander} className="space-y-4">
            <p className="text-sm text-texte-2">Reçois un lien de connexion, puis choisis un nouveau mot de passe dans ton profil.</p>
            {email}{code}
            {err && <p className="text-sm font-medium text-ko" role="alert">{ERREURS[err] ?? "Erreur."}</p>}
            <button className="btn-primary">Recevoir un lien de connexion</button>
            <a href={url("/login")} className="block text-center text-sm font-semibold text-accent-fort">Retour</a>
          </form>
        ) : (
          <form action={connecter} className="space-y-4">
            {email}
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-texte-2">Mot de passe</span>
              <input name="mdp" type="password" required minLength={MOT_DE_PASSE.MIN} autoComplete="current-password" className="input"
                aria-invalid={err === "mdp" || err === "court" || undefined} />
            </label>
            {code}
            {err && <p className="text-sm font-medium text-ko" role="alert">{ERREURS[err] ?? "Erreur."}</p>}
            <button className="btn-primary">Se connecter<Icon name="arrowRight" size={18} /></button>
            <p className="text-xs text-texte-3">Première fois ? Ton compte est créé avec ce mot de passe ({MOT_DE_PASSE.MIN} caractères minimum). Garde-le : personne d&apos;autre ne pourra entrer dans ton compte.</p>
            {m !== "ecran"
              ? <a href={url("/login?oubli=1")} className="block text-center text-sm font-semibold text-accent-fort">Mot de passe oublié ?</a>
              : <p className="text-center text-xs text-texte-3">Mot de passe oublié ? Demande à l&apos;organisateur de le réinitialiser.</p>}
          </form>
        )}
      </div>
    </main>
  );
}
