// DALENZIA FEST 2K26 - OFFICIAL SERVICE WORKER
const CACHE_NAME = 'dalenzia-fest-v2k26-v105';

const PRECACHE_ASSETS = [
  '/manifest.json',
  '/favicon-2d-v4.png',
  '/icons/dalenzia-flat-2d-192.png',
  '/icons/dalenzia-flat-2d-512.png',
  '/apple-touch-icon-2d-v4.png',
  '/assets/dalenzia_fest_logo.png',
  '/assets/nueva_era_logo.png',
  '/assets/brand/dalenzia_3d_official_logo.png'
];

// Install: precache critical shell assets and activate immediately so mobile PWA icons refresh cleanly
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[ServiceWorker] Precache partial error:', err);
      });
    })
  );
});

// Activate: clean up older caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            console.log('[ServiceWorker] Clearing old cache:', name);
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Listen for message from app (e.g. user clicked Update button)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Helper to determine if request is sensitive Firebase or API
function isBypassedRequest(url) {
  const href = url.href.toLowerCase();
  return (
    href.includes('googleapis.com') ||
    href.includes('firebaseio.com') ||
    href.includes('firestore') ||
    href.includes('identitytoolkit') ||
    href.includes('securetoken') ||
    href.includes('chrome-extension') ||
    href.includes('/api/') ||
    url.protocol === 'chrome-extension:'
  );
}

// Fetch: Appropriate caching strategies
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. NEVER cache Firebase Authentication, Firestore, analytics, range requests, PDFs/videos, or the service worker script itself
  if (
    isBypassedRequest(url) ||
    url.pathname === '/sw.js' ||
    request.headers.get('range') ||
    url.pathname.endsWith('.pdf') ||
    url.pathname.endsWith('.mp4') ||
    url.pathname.endsWith('.mjs')
  ) {
    return;
  }

  // 2. Navigation requests, index.html, and manifest: Always Network-First (no stale HTML/routes)
  if (
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' }))
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then(cached => cached || caches.match('/index.html') || caches.match('/'));
        })
    );
    return;
  }

  // 3. Versioned Vite build assets (/assets/index-*.js, .css): Network-first when uncached or Cache-first with background refresh; never freeze stale code
  if (url.origin === self.location.origin) {
    const isHashedBundle = url.pathname.startsWith('/assets/') && /-[A-Za-z0-9_-]{6,}\.(js|css)$/.test(url.pathname);
    if (!isHashedBundle && (url.pathname.endsWith('.js') || url.pathname.endsWith('.css'))) {
      event.respondWith(
        fetch(new Request(request, { cache: 'no-cache' }))
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => caches.match(request))
      );
      return;
    }

    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => {});

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // 4. Other external GET requests (e.g., Google Fonts): Network-first
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
