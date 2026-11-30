"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { joinGroup } from "@/lib/groups";

export async function rejoindre(fd: FormData) {
  const u = await requireUser();
  const [g] = await q<{ id: string }>("select id from groups where code_invitation=$1", [String(fd.get("code") ?? "").toUpperCase()]);
  if (!g) redirect("/rejoindre");
  const [exclu] = await q("select 1 from group_bans where group_id=$1 and user_id=$2", [g.id, u.id]);
  if (exclu) redirect(`/rejoindre/${String(fd.get("code") ?? "").toUpperCase()}?exclu=1`);
  await joinGroup(g.id, u.id);
  redirect(`/groupes/${g.id}`);
}
