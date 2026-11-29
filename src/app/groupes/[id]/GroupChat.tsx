"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Avatar from "@/components/Avatar";
import { CONFIG } from "@/config/constants";
import { resumeActivite, type ChatMessage } from "@/lib/chat-format";
import { FORMATS, resultatTexte } from "@/lib/quiz/formats";
import { url } from "@/lib/url";

const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: CONFIG.FUSEAU });
const jourLong = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: CONFIG.FUSEAU });

/** Chat du groupe : messages des joueurs et scores publiés automatiquement après chaque quiz (D53). */
export default function GroupChat({ groupId, meId, initial }: { groupId: string; meId: string; initial: ChatMessage[] }) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const liste = useRef<HTMLDivElement>(null);
  const enBas = useRef(true);
  const dernier = useRef(initial.at(-1)?.id ?? 0);

  const charger = useCallback(async () => {
    try {
      const r = await fetch(url(`/api/groupes/${groupId}/chat?apres=${dernier.current}`), { cache: "no-store" });
      if (!r.ok) return;
      const { messages: nouveaux } = (await r.json()) as { messages: ChatMessage[] };
      const frais = nouveaux.filter((m) => m.id > dernier.current);
      if (frais.length === 0) return;
      dernier.current = frais.at(-1)!.id;
      setMessages((prev) => [...prev, ...frais].slice(-CONFIG.CHAT_HISTORIQUE * 3));
    } catch { /* réseau coupé : on réessaiera */ }
  }, [groupId]);

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) charger(); }, CONFIG.CHAT_ACTUALISATION_MS);
    const retour = () => { if (!document.hidden) charger(); };
    document.addEventListener("visibilitychange", retour);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", retour); };
  }, [charger]);

  // Reste collé en bas si on y était (on ne fait pas sauter la lecture d'anciens messages).
  useEffect(() => {
    const el = liste.current;
    if (el && enBas.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    const t = texte.trim();
    if (!t || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await fetch(url(`/api/groupes/${groupId}/chat`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texte: t }) });
      if (!r.ok) { setErreur((await r.json().catch(() => ({}))).error ?? "Message non envoyé."); return; }
      setTexte("");
      enBas.current = true;
      await charger();
    } catch {
      setErreur("Message non envoyé : vérifie ta connexion.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section className="card flex flex-col gap-3 p-0 lg:p-0">
      <div
        ref={liste}
        onScroll={(e) => { const el = e.currentTarget; enBas.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}
        className="h-[60vh] min-h-72 space-y-2 overflow-y-auto px-3 pt-4 lg:px-5"
        aria-live="polite"
      >
        {messages.length === 0 && <p className="muted py-10 text-center">Aucun message pour l&apos;instant. Les scores des quiz s&apos;afficheront ici.</p>}
        {messages.map((m, i) => {
          const prec = messages[i - 1];
          const nouveauJour = !prec || jourLong(prec.createdAt) !== jourLong(m.createdAt);
          const memeAuteur = !nouveauJour && prec && prec.type === "texte" && m.type === "texte" && prec.userId === m.userId;
          return (
            <div key={m.id}>
              {nouveauJour && <p className="py-2 text-center text-xs font-medium text-texte-3 first-letter:uppercase">{jourLong(m.createdAt)}</p>}
              {m.type === "activite" && m.activite ? <Activite m={m} moi={m.userId === meId} /> : <Bulle m={m} moi={m.userId === meId} groupe={!!memeAuteur} />}
            </div>
          );
        })}
      </div>

      <form onSubmit={envoyer} className="flex items-end gap-2 border-t-2 border-ligne px-3 pb-3 pt-3 lg:px-5 lg:pb-4">
        <textarea
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          maxLength={CONFIG.CHAT_MAX_CARACTERES}
          rows={1}
          placeholder="Écrire au groupe…"
          aria-label="Message"
          className="input max-h-32 resize-none"
        />
        <button className="btn btn-primary w-auto shrink-0 px-5" disabled={envoi || !texte.trim()}>Envoyer</button>
      </form>
      {erreur && <p className="-mt-2 px-4 pb-3 text-sm text-ko">{erreur}</p>}
    </section>
  );
}

function Bulle({ m, moi, groupe }: { m: ChatMessage; moi: boolean; groupe: boolean }) {
  return (
    <div className={`flex items-end gap-2 ${moi ? "flex-row-reverse" : ""} ${groupe ? "-mt-1" : ""}`}>
      {!moi && (groupe ? <span className="w-8 shrink-0" /> : <Avatar id={m.userId ?? "?"} pseudo={m.pseudo} v={m.avatarV} size={32} />)}
      <div className={`max-w-[78%] ${moi ? "text-right" : ""}`}>
        {!moi && !groupe && <p className="mb-0.5 ml-3 text-xs font-medium text-texte-3">{m.pseudo}</p>}
        <p title={heure(m.createdAt)} className={`inline-block whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-left ${moi ? "bg-accent text-sur-accent" : "bg-surface-2 text-texte"}`}>
          {m.texte}
        </p>
      </div>
    </div>
  );
}

function Activite({ m, moi }: { m: ChatMessage; moi: boolean }) {
  const a = m.activite!;
  const parfait = a.bonnes === a.total;
  return (
    <Link href={`/matieres/${a.subjectId}`} className="mx-auto my-1 flex max-w-md items-center gap-3 rounded-2xl border-2 border-ligne bg-accent-doux px-3 py-2 text-texte transition-colors hover:border-accent">
      <Avatar id={m.userId ?? "?"} pseudo={m.pseudo} v={m.avatarV} size={32} />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block truncate">
          <span className="font-semibold">{moi ? "Tu as" : `${m.pseudo} a`}</span> joué <span className="font-semibold">{a.matiere}</span>{a.format && <span className="text-texte-3"> · {FORMATS[a.format].titre}</span>}
          <span className="text-texte-3"> · jour {a.jour}{a.saison > 1 ? `, saison ${a.saison}` : ""}</span>
        </span>
        <span className="block truncate text-texte-2">{resumeActivite(a)}</span>
      </span>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold tabular-nums ${parfait ? "bg-ok-doux text-ok" : "bg-surface text-texte-2"}`}>
        {resultatTexte(a.format ?? "qcm", a.total - a.bonnes, a.total)}
      </span>
      <span className="sr-only">à {heure(m.createdAt)}</span>
    </Link>
  );
}
