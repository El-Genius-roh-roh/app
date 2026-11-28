import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { memberRole } from "@/lib/groups";
import { envoyerMessage, messagesDuGroupe } from "@/lib/chat";

export const dynamic = "force-dynamic";

/** Nouveaux messages du chat du groupe (après l'id `apres`). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!(await memberRole(id, u.id))) return NextResponse.json({ error: "Groupe introuvable" }, { status: 404 });
  const apres = Math.max(0, Number(new URL(req.url).searchParams.get("apres")) || 0);
  return NextResponse.json({ messages: await messagesDuGroupe(id, apres) });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const r = await envoyerMessage(id, u.id, b.texte);
  return NextResponse.json(r.body, { status: r.status });
}
