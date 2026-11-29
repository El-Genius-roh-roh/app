"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";

/** Bouton « Partager » (menu de partage du téléphone) ; masqué si le navigateur ne sait pas partager. */
export default function Partager({ titre, texte, lien }: { titre: string; texte: string; lien: string }) {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(typeof navigator !== "undefined" && "share" in navigator), []);
  if (!ok) return null;
  return (
    <button type="button" onClick={() => navigator.share({ title: titre, text: texte, url: lien }).catch(() => undefined)} className="btn-primary w-auto px-4 py-2 text-sm">
      <Icon name="share" size={16} />Partager
    </button>
  );
}
