"use client";
import { useEffect, useRef, useState } from "react";
import { url } from "@/lib/url";
import Icon from "./Icon";

type Doc = { numPages: number; getPage: (n: number) => Promise<Page> };
type Page = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown; canvas: HTMLCanvasElement }) => { promise: Promise<void>; cancel: () => void };
};

/**
 * Visionneuse de cours (D69) : affiche une page précise d'un PDF avec pdf.js, dans l'appli. Le lien « #page=N » vers
 * le PDF brut est ignoré par beaucoup de lecteurs (iPhone, appli installée…), qui restaient sur la page 1.
 */
export default function VisionneusePdf({ docId, page, citees }: { docId: string; page: number; citees: number[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [n, setN] = useState(page);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let fini = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = url("/api/pdf-worker");
        const d = await pdfjs.getDocument({ url: url(`/api/documents/${docId}/file`), withCredentials: true, isEvalSupported: false }).promise;
        if (!fini) { setDoc(d as unknown as Doc); setN((x) => Math.min(Math.max(1, x), d.numPages)); }
      } catch (e) {
        console.error("visionneuse", e);
        if (!fini) setErreur(true);
      }
    })();
    return () => { fini = true; };
  }, [docId]);

  useEffect(() => {
    if (!doc || !canvas.current || !boite.current) return;
    let tache: { cancel: () => void } | null = null;
    (async () => {
      const p = await doc.getPage(n);
      const largeur = boite.current!.clientWidth;
      const base = p.getViewport({ scale: 1 });
      const dpr = window.devicePixelRatio || 1;
      const vp = p.getViewport({ scale: (largeur / base.width) * dpr });
      const c = canvas.current!;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      c.style.width = `${largeur}px`; c.style.height = `${Math.floor(vp.height / dpr)}px`;
      const r = p.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c });
      tache = r;
      await r.promise.catch(() => {});
    })();
    return () => tache?.cancel();
  }, [doc, n]);

  const total = doc?.numPages ?? 0;
  const cite = citees.includes(n);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setN((x) => Math.max(1, x - 1))} disabled={!doc || n <= 1} className="btn-white w-auto px-3 py-1.5 text-sm" aria-label="Page précédente">
          <Icon name="arrowLeft" size={16} />
        </button>
        <p className="num text-center text-sm font-semibold" aria-live="polite">
          Page {n}{total ? ` / ${total}` : ""}
          {cite && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent-fort">citée</span>}
        </p>
        <button onClick={() => setN((x) => Math.min(total, x + 1))} disabled={!doc || n >= total} className="btn-white w-auto px-3 py-1.5 text-sm" aria-label="Page suivante">
          <Icon name="arrowRight" size={16} />
        </button>
      </div>
      {citees.length > 1 && (
        <div className="flex flex-wrap gap-1.5 text-sm">
          <span className="text-texte-3">Pages citées :</span>
          {citees.map((c) => (
            <button key={c} onClick={() => setN(c)} className={`num rounded-full px-2.5 py-0.5 font-semibold ${c === n ? "bg-accent text-white" : "bg-surface-2"}`}>{c}</button>
          ))}
        </div>
      )}
      <div ref={boite} className="overflow-hidden rounded-xl border-2 border-ligne bg-white">
        {erreur
          ? <p className="p-4 text-sm text-texte">Impossible d&apos;afficher ce PDF ici.</p>
          : <canvas ref={canvas} className={doc ? "block" : "block h-96 w-full animate-pulse bg-surface-2"} aria-label={`Page ${n} du cours`} />}
      </div>
      <a href={url(`/api/documents/${docId}/file#page=${n}`)} target="_blank" className="lien inline-flex min-h-9 items-center gap-1 text-sm">
        Ouvrir le PDF entier<Icon name="arrowRight" size={14} />
      </a>
    </div>
  );
}
