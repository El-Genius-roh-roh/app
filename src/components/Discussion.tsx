"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DISCUSSION } from "@/config/constants";
import type { Message } from "@/lib/discussion";
import { url } from "@/lib/url";
import Avatar from "./Avatar";
import Icon from "./Icon";

const heure = (iso: string) => {
  const d = new Date(iso);
  const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d);
  const auj = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(new Date());
  const h = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(d);
  return jour === auj ? h : `${jour} ${h}`;
};

/** Discussion du groupe (D60) : messages, partage de ses résultats du jour, réactions. Actualisée toute seule. */
export default function Discussion({ groupId, meId, admin }: { groupId: string; meId: string; admin: boolean }) {
  const api = url(`/api/groupes/${groupId}/discussion`);
  const [msgs, setMsgs] = useState<Message[] | null>(null);
  const [texte, setTexte] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const dernier = useRef<number>(0);

  const lire = useCallback(async () => {
    const r = await fetch(api, { cache: "no-store" });
    if (!r.ok) return;
    const { messages } = (await r.json()) as { messages: Message[] };
    setMsgs(messages);
  }, [api]);

  useEffect(() => {
    lire();
    const t = setInterval(() => { if (!document.hidden) lire(); }, DISCUSSION.ACTUALISATION_MS);
    const retour = () => { if (!document.hidden) lire(); };
    document.addEventListener("visibilitychange", retour);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", retour); };
  }, [lire]);

  // descend en bas à l'arrivée d'un nouveau message
  useEffect(() => {
    const id = msgs?.at(-1)?.id ?? 0;
    if (id !== dernier.current) { fin.current?.scrollIntoView({ block: "nearest", behavior: dernier.current ? "smooth" : "auto" }); dernier.current = id; }
  }, [msgs]);

  async function envoyer(body: object, ok?: () => void) {
    setBusy(true); setErr(null);
    try {
      const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error ?? "Message non envoyé.");
      else { ok?.(); await lire(); }
    } catch { setErr("Pas de connexion : réessaie."); } finally { setBusy(false); }
  }

  async function supprimer(id: number) {
    if (!confirm("Supprimer ce message ?")) return;
    await fetch(api, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: id }) });
    await lire();
  }

  const reagir = (m: Message, emoji: string) => {
    // affichage immédiat, puis confirmation du serveur
    setMsgs((l) => l?.map((x) => {
      if (x.id !== m.id) return x;
      const r = x.reactions.find((y) => y.emoji === emoji);
      const reactions = r
        ? x.reactions.map((y) => (y.emoji === emoji ? { ...y, n: y.n + (y.moi ? -1 : 1), moi: !y.moi } : y)).filter((y) => y.n > 0)
        : [...x.reactions, { emoji, n: 1, moi: true }];
      return { ...x, reactions };
    }) ?? null);
    fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reaction: emoji, message: m.id }) }).then(lire);
  };

  const soumettre = (e: React.FormEvent) => { e.preventDefault(); if (texte.trim()) envoyer({ texte }, () => setTexte("")); };

  return (
    <section className="card flex flex-col gap-3 p-0" aria-label="Discussion du groupe">
      <div className="max-h-[60dvh] min-h-64 space-y-4 overflow-y-auto px-4 pt-4" aria-live="polite">
        {msgs === null && <p className="muted text-sm">Chargement…</p>}
        {msgs?.length === 0 && (
          <div className="py-8 text-center">
            <Icon name="message" size={32} className="mx-auto text-texte-3" />
            <p className="mt-2 font-semibold">Pas encore de message</p>
            <p className="muted text-sm">Lance la discussion, ou partage tes résultats du jour pour défier le groupe.</p>
          </div>
        )}
        {msgs?.map((m) => {
          const moi = m.userId === meId;
          return (
            <article key={m.id} className={`group/m flex gap-2 ${moi ? "flex-row-reverse" : ""}`}>
              <Avatar id={m.userId} pseudo={m.pseudo} v={m.avatarV} size={32} className="mt-5" />
              <div className={`min-w-0 max-w-[80%] space-y-1 ${moi ? "items-end text-right" : ""} flex flex-col`}>
                <p className="text-xs text-texte-3"><b className="text-texte-2">{moi ? "Toi" : m.pseudo}</b> · {heure(m.createdAt)}</p>
                <div className={`rounded-[16px] px-3 py-2 text-left ${moi ? "rounded-tr-[4px] bg-accent text-sur-accent" : "rounded-tl-[4px] bg-surface-2"}`}>
                  {m.type === "score" && m.lignes && (
                    <div className="mb-1 space-y-1">
                      <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase opacity-80"><Icon name="trophy" size={13} />Mes résultats du jour</p>
                      <ul className={`divide-y rounded-[12px] ${moi ? "divide-white/20 bg-white/15" : "divide-ligne bg-surface"}`}>
                        {m.lignes.map((l, i) => (
                          <li key={i} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                            <span className="min-w-0 flex-1"><b className="block truncate">{l.matiere}</b><span className="text-xs opacity-80">{l.jeu} · {l.temps}</span></span>
                            <span className="num font-bold">{l.score}</span>
                            {l.rang && <span className="num shrink-0 text-xs font-bold opacity-90">{l.rang === 1 ? "🥇" : l.rang === 2 ? "🥈" : l.rang === 3 ? "🥉" : `${l.rang}e`}{l.joueurs > 1 ? `/${l.joueurs}` : ""}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {m.texte && <p className="text-[15px] break-words whitespace-pre-wrap">{m.texte}</p>}
                </div>
                <div className={`flex flex-wrap items-center gap-1 ${moi ? "justify-end" : ""}`}>
                  {m.reactions.map((r) => (
                    <button key={r.emoji} onClick={() => reagir(m, r.emoji)} aria-pressed={r.moi}
                      className={`rounded-full border-2 px-2 py-0.5 text-xs font-bold ${r.moi ? "border-accent bg-accent-doux text-accent-fort" : "border-ligne bg-surface text-texte-2"}`}>
                      {r.emoji} <span className="num">{r.n}</span>
                    </button>
                  ))}
                  <details className="relative">
                    <summary className="cursor-pointer list-none rounded-full px-1.5 py-0.5 text-sm text-texte-3 opacity-70 hover:bg-surface-2 hover:opacity-100" aria-label="Réagir">☺︎+</summary>
                    <div className={`absolute z-10 mt-1 flex gap-1 rounded-full border-2 border-ligne bg-surface p-1 shadow-lg ${moi ? "right-0" : "left-0"}`}>
                      {DISCUSSION.REACTIONS.map((e) => (
                        <button key={e} onClick={(ev) => { reagir(m, e); (ev.currentTarget.closest("details") as HTMLDetailsElement).open = false; }}
                          className="rounded-full px-1.5 py-1 text-lg transition-transform hover:scale-125" aria-label={`Réagir ${e}`}>{e}</button>
                      ))}
                    </div>
                  </details>
                  {(moi || admin) && (
                    <button onClick={() => supprimer(m.id)} className="rounded-full p-1 text-texte-3 opacity-60 hover:text-ko hover:opacity-100" aria-label="Supprimer le message">
                      <Icon name="trash" size={13} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        <div ref={fin} />
      </div>

      <div className="space-y-2 border-t-2 border-ligne p-3">
        {err && <p className="text-sm font-medium text-ko" role="alert">{err}</p>}
        <form onSubmit={soumettre} className="flex items-end gap-2">
          <label htmlFor="msg" className="sr-only">Message</label>
          <textarea id="msg" value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={DISCUSSION.MAX_CARACTERES} rows={1}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) soumettre(e); }}
            placeholder="Écris au groupe…" className="input max-h-32 min-h-11 resize-none" />
          <button disabled={busy || !texte.trim()} className="btn-primary w-auto shrink-0 px-4" aria-label="Envoyer"><Icon name="arrowUp" size={18} /></button>
        </form>
        <button onClick={() => envoyer({ score: true, texte }, () => setTexte(""))} disabled={busy} className="btn-white w-full py-2 text-sm">
          <Icon name="trophy" size={16} />Partager mes résultats du jour{texte.trim() ? " avec ce message" : ""}
        </button>
      </div>
    </section>
  );
}
