import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { abonner, clePublique, desabonner, notifierTest, type Abonnement } from "@/lib/notifications";

// Notifications (D57) : GET → clé publique ; POST {abonnement} → s'abonner ; POST {test:true} → notification d'essai ;
// DELETE {endpoint} → se désabonner (ce navigateur).
export async function GET() {
  return NextResponse.json({ cle: await clePublique() });
}

export async function POST(req: Request) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (body.test) return NextResponse.json({ envoyees: await notifierTest(u.id) });
  try {
    await abonner(u.id, body.abonnement as Abonnement);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Abonnement invalide." }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.endpoint === "string") await desabonner(u.id, body.endpoint);
  return NextResponse.json({ ok: true });
}
