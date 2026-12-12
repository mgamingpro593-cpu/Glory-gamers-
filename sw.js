// Service worker : affiche les notifications sur téléphone et ouvre la bonne page au clic
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

// Notification reçue du serveur (même application fermée) : on lit la dernière notification et on l'affiche
self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let n = null;
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      const list = await r.json();
      if (Array.isArray(list) && list.length) n = list.sort((a, b) => b.createdAt - a.createdAt)[0];
    } catch (e) {}
    const title = (n && n.title) || "Glory Gamers";
    await self.registration.showNotification(title, {
      body: (n && n.body) || "Du nouveau sur Glory Gamers !",
      icon: "/icon-v2-192.png",
      badge: "/icon-v2-192.png",
      tag: n ? n.id : "glory-new",
      data: { url: (n && n.url) || "index.html" }
    });
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "index.html";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ("focus" in client && "navigate" in client) {
          return client.focus().then(c => c.navigate(url));
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

// Requis pour que le navigateur propose d'installer le site comme application
self.addEventListener("fetch", () => {});
