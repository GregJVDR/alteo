// Service worker Altéo : le site reste consultable hors connexion.
// Les chemins sont relatifs à ce fichier, le site fonctionne donc aussi sous /alteo/.
// Changer VERSION à chaque mise en ligne qui modifie un fichier de la liste.
const VERSION = "alteo-v2";
const FICHIERS = [
  "./",
  "index.html",
  "mentions-legales.html",
  "style.css",
  "script.js",
  "entete.js",
  "manifest.webmanifest",
  "polices/Montserrat.woff2",
  "polices/Inter.woff2",
  "images/favicon.png",
  "images/icone-192.png",
  "images/icone-512.png",
  "images/icone-maskable-512.png",
  "images/logo.webp",
  "images/strate.webp",
  "images/coffret.webp",
  "images/graphite.webp",
  "images/bleu-abyssal.webp",
  "images/vert-foret.webp",
  "images/sable-mineral.webp",
  "images/blanc-glacier.webp",
  "images/cuivre-brule.webp",
  "images/relief.svg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

// Supprime les caches des versions précédentes
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  // Pages : le réseau d'abord, pour toujours voir la dernière version ; le cache si hors connexion
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((rep) => {
          const copie = rep.clone();
          caches.open(VERSION).then((c) => c.put(req, copie));
          return rep;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
    );
    return;
  }

  // CSS, JS, images, polices : réponse immédiate depuis le cache, mise à jour en arrière-plan
  e.respondWith(
    caches.match(req).then((enCache) => {
      const reseau = fetch(req)
        .then((rep) => {
          if (rep.ok) { const copie = rep.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); }
          return rep;
        })
        .catch(() => enCache);
      return enCache || reseau;
    })
  );
});
