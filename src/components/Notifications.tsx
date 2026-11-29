"use client";
import { useCallback, useEffect, useState } from "react";
import { url } from "@/lib/url";
import Icon from "./Icon";

type Etat = "chargement" | "impossible" | "iphone" | "refusees" | "inactives" | "actives";

const b64 = (s: string) => {
  const p = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
};

async function enregistrement() {
  return (await navigator.serviceWorker.getRegistration(url("/"))) ?? navigator.serviceWorker.register(url("/sw.js"), { scope: url("/") });
}

/**
 * Activer les notifications de ce téléphone / navigateur (D57). Sur iPhone, il faut d'abord installer l'appli sur
 * l'écran d'accueil (Safari ne permet les notifications qu'aux applis installées).
 * `compact` : bandeau d'invitation sur l'accueil, masqué si c'est déjà fait, refusé ou impossible.
 */
export default function Notifications({ compact = false }: { compact?: boolean }) {
  const [etat, setEtat] = useState<Etat>("chargement");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [cache, setCache] = useState(false);

  const lire = useCallback(async () => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const installee = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setEtat(ios && !installee ? "iphone" : "impossible"); return;
    }
    if (Notification.permission === "denied") { setEtat("refusees"); return; }
    const reg = await navigator.serviceWorker.getRegistration(url("/"));
    const sub = reg && (await reg.pushManager.getSubscription());
    setEtat(sub && Notification.permission === "granted" ? "actives" : "inactives");
  }, []);

  useEffect(() => {
    setCache(compact && localStorage.getItem("notif-bandeau") === "non");
    lire().catch(() => setEtat("impossible"));
  }, [lire, compact]);

  async function activer() {
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setEtat(perm === "denied" ? "refusees" : "inactives"); return; }
      const reg = await enregistrement();
      await navigator.serviceWorker.ready;
      const { cle } = await (await fetch(url("/api/notifications"))).json();
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cle) }));
      const r = await fetch(url("/api/notifications"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ abonnement: sub.toJSON() }) });
      if (!r.ok) throw new Error();
      setEtat("actives");
      if (!compact) setMsg("C'est activé ! Tu peux envoyer une notification d'essai.");
    } catch {
      setMsg("Impossible d'activer les notifications sur ce navigateur.");
    } finally { setBusy(false); }
  }

  async function desactiver() {
    setBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration(url("/"));
      const sub = reg && (await reg.pushManager.getSubscription());
      if (sub) {
        await fetch(url("/api/notifications"), { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setEtat("inactives");
    } finally { setBusy(false); }
  }

  async function essai() {
    setBusy(true); setMsg(null);
    const r = await fetch(url("/api/notifications"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ test: true }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(j.envoyees ? "Notification envoyée : elle arrive dans quelques secondes." : "Rien n'a été envoyé : réactive les notifications.");
  }

  if (compact) {
    if (etat !== "inactives" || cache) return null;
    return (
      <div className="card flex items-center gap-3 border-accent/40 bg-accent-doux">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sur-accent"><Icon name="bell" size={20} /></span>
        <p className="min-w-0 flex-1 text-sm"><b>Ne rate plus tes jeux du jour</b><br /><span className="text-texte-2">Un rappel le soir, et les records de tes amis.</span></p>
        <button onClick={activer} disabled={busy} className="btn-primary w-auto shrink-0 px-4 py-2 text-sm">Activer</button>
        <button onClick={() => { localStorage.setItem("notif-bandeau", "non"); setCache(true); }} aria-label="Masquer" className="shrink-0 rounded-full p-1 text-texte-3 hover:text-texte"><Icon name="x" size={16} /></button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {etat === "chargement" && <p className="muted text-sm">Vérification…</p>}
      {etat === "iphone" && <p className="text-sm text-texte-2">Sur iPhone, installe d&apos;abord l&apos;appli : bouton <b>Partager</b> de Safari, puis <b>« Sur l&apos;écran d&apos;accueil »</b>. Ouvre-la depuis son icône et reviens ici pour activer les notifications.</p>}
      {etat === "impossible" && <p className="text-sm text-texte-2">Ce navigateur ne gère pas les notifications. Essaie avec Chrome, Edge, Firefox ou, sur iPhone, l&apos;appli installée sur l&apos;écran d&apos;accueil.</p>}
      {etat === "refusees" && <p className="text-sm text-texte-2">Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur (icône à gauche de l&apos;adresse), puis recharge la page.</p>}
      {etat === "inactives" && <button onClick={activer} disabled={busy} className="btn-primary"><Icon name="bell" size={18} />{busy ? "Activation…" : "Activer les notifications"}</button>}
      {etat === "actives" && (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ok"><Icon name="check" size={16} />Activées sur cet appareil</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={essai} disabled={busy} className="btn-white w-auto px-4 py-2 text-sm">Envoyer un essai</button>
            <button onClick={desactiver} disabled={busy} className="btn-white w-auto px-4 py-2 text-sm text-texte-2">Désactiver</button>
          </div>
        </div>
      )}
      {msg && <p className="text-sm text-texte-2" role="status">{msg}</p>}
    </div>
  );
}
