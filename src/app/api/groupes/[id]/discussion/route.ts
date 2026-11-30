import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { memberRole } from "@/lib/groups";
import { ecrire, messages, partagerScore, reagir, supprimerMessage } from "@/lib/discussion";

// Discussion du groupe (D60), membres uniquement.
// GET → derniers messages ; POST {texte} → écrire ; POST {score:true, texte?} → partager ses résultats du jour ;
// POST {reaction, message} → ajouter / retirer une réaction ; DELETE {message} → supprimer (auteur ou admin).
async function acces(params: Promise<{ id: string }>) {
  const { id } = await params;
  const u = await getUser();
  if (!u) return null;
  const role = await memberRole(id, u.id);
  return role ? { groupId: id, u, admin: role === "admin" } : null;
}
const interdit = () => NextResponse.json({ error: "Tu ne fais pas partie de ce groupe." }, { status: 403 });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces(params);
  if (!a) return interdit();
  return NextResponse.json({ messages: await messages(a.groupId, a.u.id) });
}

const ERREURS: Record<string, string> = {
  vide: "Message vide.",
  spam: "Doucement : trop de messages en une minute.",
  rien: "Tu n'as encore terminé aucun jeu du jour dans ce groupe aujourd'hui.",
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces(params);
  if (!a) return interdit();
  const body = await req.json().catch(() => ({}));
  if (typeof body.reaction === "string" && Number.isInteger(body.message)) {
    await reagir(a.groupId, a.u.id, body.message, body.reaction);
    return NextResponse.json({ ok: true });
  }
  const r = body.score
    ? await partagerScore(a.groupId, a.u.id, String(body.texte ?? ""))
    : await ecrire(a.groupId, a.u.id, String(body.texte ?? ""));
  if (r !== "ok") return NextResponse.json({ error: ERREURS[r] }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces(params);
  if (!a) return interdit();
  const body = await req.json().catch(() => ({}));
  if (Number.isInteger(body.message)) await supprimerMessage(a.groupId, a.u.id, a.admin, body.message);
  return NextResponse.json({ ok: true });
}
