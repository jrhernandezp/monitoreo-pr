/* Observador del Noreste — Service Worker
 * Estrategia:
 *  - Navegación y noticias.json: red primero (contenido siempre fresco), caché como respaldo offline.
 *  - Assets estáticos: caché primero con revalidación en segundo plano.
 * El nombre de caché se versiona; al desplegar una versión nueva se purgan las anteriores.
 */
const CACHE = 'observador-noreste-v1';
const PRECACHE = [
    'manifest.webmanifest',
    'icon.png',
    'icon-192.png',
    'icon-512.png',
    'logo-observador.jpg',
    'privacidad.html'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(PRECACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    let url;
    try { url = new URL(request.url); } catch (error) { return; }
    if (url.origin !== self.location.origin) return;

    // Página y feed de datos: red primero para nunca servir monitoreo desactualizado.
    if (request.mode === 'navigate' || url.pathname.endsWith('/noticias.json')) {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy));
                    return response;
                })
                .catch(() => caches.match(request).then((cached) => cached || caches.match('index.html')))
        );
        return;
    }

    // Assets estáticos: caché primero, con actualización desde la red.
    event.respondWith(
        caches.match(request).then((cached) => cached || fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
        }))
    );
});