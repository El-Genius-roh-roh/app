// Service worker de Révis'Arena : affiche les notifications envoyées par le serveur (D57) et ouvre la bonne page au clic.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { texte: e.data && e.data.text() }; }
  const base = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.titre || "Révis'Arena", {
    body: d.texte || "",
    icon: base + "icon-192.png",
    badge: base + "icon-192.png",
    tag: d.tag || undefined,
    data: { lien: d.lien || base },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const lien = new URL((e.notification.data && e.notification.data.lien) || "/", self.registration.scope).href;
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const f of fenetres) {
      if (f.url.startsWith(self.registration.scope) && "focus" in f) { await f.focus(); if ("navigate" in f) await f.navigate(lien); return; }
    }
    await self.clients.openWindow(lien);
  })());
});
