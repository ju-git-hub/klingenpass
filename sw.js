// Service Worker: Das Spiel startet auch ohne Internet.
// Nach jeder Änderung an einer Datei VERSION erhöhen, sonst zeigen installierte Apps die alte Fassung.
const NAME = 'klingenpass-', VERSION = `${NAME}v5`;
const DATEIEN = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'dorf.js', 'effekte.js', 'einfuehrung.js', 'gefecht.js', 'haeuser.js', 'kampf.js', 'karte.js', 'krieger.js', 'levelkarte.js', 'logik.js', 'modelle.js',
  'oberflaeche.js', 'speicher.js', 'spiel.js', 'steuerung.js', 'ton.js', 'umgebungen.js', 'wege.js', 'welt.js', 'werte.js',
  'three.core.js', 'three.module.min.js',
];

// Alle Dateien einer Version gehören zusammen. Eine neue Version gilt, sobald das Spiel einmal ganz geschlossen war.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))));
});

// Nur eigene alte Versionen löschen: Unter derselben Adresse liegen noch andere Apps
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((namen) => Promise.all(namen.filter((n) => n.startsWith(NAME) && n !== VERSION).map((n) => caches.delete(n)))));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((da) => da || fetch(e.request)));
});