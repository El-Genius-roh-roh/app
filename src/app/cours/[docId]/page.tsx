import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { memberRole } from "@/lib/groups";
import VisionneusePdf from "@/components/VisionneusePdf";

export const dynamic = "force-dynamic";

/** Page d'un cours, ouverte depuis la correction (« Voir la page N ») : la page citée s'affiche directement (D69). */
export default async function Cours({ params, searchParams }: { params: Promise<{ docId: string }>; searchParams: Promise<{ page?: string; pages?: string }> }) {
  const { docId } = await params;
  const sp = await searchParams;
  const u = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(docId)) notFound();
  const [d] = await q<{ nom: string; group_id: string; matiere: string }>(
    "select d.nom, s.group_id, s.nom as matiere from documents d join subjects s on s.id=d.subject_id where d.id=$1", [docId]);
  if (!d || !(await memberRole(d.group_id, u.id))) notFound();
  const citees = (sp.pages ?? "").split(",").map(Number).filter((x) => Number.isInteger(x) && x > 0);
  const page = Number(sp.page) > 0 ? Math.floor(Number(sp.page)) : citees[0] ?? 1;
  return (
    <main className="page lg:max-w-3xl">
      <header className="space-y-1">
        <p className="eyebrow">{d.matiere}</p>
        <h1 className="truncate font-titre text-xl font-extrabold">{d.nom}</h1>
      </header>
      <VisionneusePdf docId={docId} page={page} citees={citees.length ? citees : [page]} />
    </main>
  );
}
