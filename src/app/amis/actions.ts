"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { accepterAmi, demanderAmi, retirerAmi } from "@/lib/amis";
import { notifierDemandeAmi } from "@/lib/notifications";

const id = (fd: FormData) => String(fd.get("ami") ?? "");
const rafraichir = (fd: FormData) => { revalidatePath("/amis"); const r = String(fd.get("retour") ?? ""); if (r.startsWith("/")) revalidatePath(r); };

export async function ajouter(fd: FormData) {
  const u = await requireUser();
  const r = await demanderAmi(u.id, id(fd));
  if (r.nouvelle) void notifierDemandeAmi({ id: u.id, pseudo: u.pseudo ?? "Un joueur" }, id(fd));
  rafraichir(fd);
}
export async function accepter(fd: FormData) {
  const u = await requireUser();
  await accepterAmi(u.id, id(fd));
  rafraichir(fd);
}
export async function retirer(fd: FormData) {
  const u = await requireUser();
  await retirerAmi(u.id, id(fd));
  rafraichir(fd);
}
