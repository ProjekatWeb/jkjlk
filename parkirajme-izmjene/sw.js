const KES = 'parkiraj-v4';

const FAJLOVI = [
    './',
    'index.html',
    'style.css',
    'app.js',
    'lokalni-server.js',
    'vlasnik.html',
    'vlasnik.js',
    'manifest.json',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/favicon.svg',
];

self.addEventListener('install', (dogadjaj) => {
    dogadjaj.waitUntil(caches.open(KES).then((kes) => kes.addAll(FAJLOVI)));
    self.skipWaiting();
});

self.addEventListener('activate', (dogadjaj) => {
    dogadjaj.waitUntil(
        caches.keys().then((imena) =>
            Promise.all(imena.filter((ime) => ime !== KES).map((ime) => caches.delete(ime))))
    );
    self.clients.claim();
});

self.addEventListener('fetch', (dogadjaj) => {
    const zahtjev = dogadjaj.request;
    const adresa = new URL(zahtjev.url);

    if (zahtjev.method !== 'GET' || adresa.origin !== location.origin || adresa.pathname.endsWith('.php')) {
        return;
    }

    dogadjaj.respondWith(
        fetch(zahtjev)
            .then((odgovor) => {
                if (odgovor.ok) {
                    const kopija = odgovor.clone();
                    caches.open(KES).then((kes) => kes.put(zahtjev, kopija));
                }
                return odgovor;
            })
            .catch(() => caches.match(zahtjev).then((sacuvano) => sacuvano || caches.match('index.html')))
    );
});
