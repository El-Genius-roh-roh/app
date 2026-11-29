import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { utiliserInvitation } from "@/lib/amis";
import { url } from "@/lib/url";

// Lien d'invitation personnel (D56) : /ami/<code>. Connecté → on devient amis tout de suite ; sinon le code est gardé
// le temps de se connecter (cookie), puis la connexion revient ici.
const go = (path: string) => new NextResponse(null, { status: 307, headers: { Location: url(path) } });
const COOKIE_INVITATION = "invitation_ami";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const u = await getUser();
  const jar = await cookies();
  if (!u) {
    jar.set(COOKIE_INVITATION, code.slice(0, 16), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600 });
    return go("/login");
  }
  jar.delete(COOKIE_INVITATION);
  const p = await utiliserInvitation(u.id, code);
  if (!p) return go("/amis?invitation=inconnue");
  if (p.userId === u.id) return go("/amis?invitation=moi");
  return go(`/amis?ajoute=${encodeURIComponent(p.pseudo)}`);
}
