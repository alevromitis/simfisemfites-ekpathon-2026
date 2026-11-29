/* Doko service worker.
   1. Offline launch: keeps the app shell (the page, its scripts and styles, and the icons) so Doko opens
      without a connection, for example in the metro. Live data never comes from this cache. The page keeps
      its own saved board and labels it with the time it was saved.
   2. Background alerts: shows Web Push alerts from the Doko server. The push
      service holds alerts while the phone is offline and delivers them when it reconnects.
   3. Brings Doko to the front when a notification is tapped. */
const SHELL = 'doko-shell-v1';
const STATIC = ['manifest.webmanifest', 'favicon.svg', 'favicon.ico', 'icons/icon.svg', 'icons/icon-192.png',
  'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/badge-96.png'];
const scope = new URL(self.registration.scope);
const local = path => new URL(path, scope).href;
const isPage = url => url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html';
// Servers may send `Vary: Origin`, and the page loads its build files with an Origin header, so lookups ignore Vary.
const lookup = { ignoreVary: true };

function buildAssets(html) {
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => new URL(match[1], scope));
  return assets.filter(url => url.origin === scope.origin && url.pathname.startsWith(scope.pathname + 'assets/'))
    .map(url => url.href);
}

/* Stage the hashed build files before publishing their HTML. Keep the previous build for open tabs. */
let pendingShell = Promise.resolve();
async function cacheShell(response) {
  const update = pendingShell.then(() => updateShell(response));
  pendingShell = update.catch(() => {});
  return update;
}

async function updateShell(response) {
  const cache = await caches.open(SHELL);
  const assets = [...new Set(buildAssets(await response.clone().text()))];
  if (!assets.length) return;
  const pageURL = local('./');
  const previousURL = local('__doko_previous_shell__');
  const previous = await cache.match(pageURL, lookup);
  const oldAssets = previous ? buildAssets(await previous.clone().text()) : [];
  const staged = await Promise.allSettled(assets.map(async url => {
    if (!(await cache.match(url, lookup))) await cache.add(url);
  }));
  if (staged.some(result => result.status === 'rejected')) return;

  await cache.put(pageURL, response);
  // Refreshing the same build must not evict the previous deployment's files.
  const changed = oldAssets.length !== assets.length || oldAssets.some(url => !assets.includes(url));
  if (changed && previous) await cache.put(previousURL, previous);
  const backup = await cache.match(previousURL, lookup);
  const keep = new Set([...assets, ...oldAssets, ...(backup ? buildAssets(await backup.text()) : [])]);
  for (const request of await cache.keys()) {
    if (new URL(request.url).pathname.startsWith(scope.pathname + 'assets/') && !keep.has(request.url)) await cache.delete(request);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await Promise.all(STATIC.map(path => cache.add(local(path)).catch(() => {})));
    const page = await fetch(local('./'), { cache: 'no-cache' }).catch(() => null);
    if (page && page.ok) await cacheShell(page).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('doko-') && name !== SHELL) await caches.delete(name);
    await self.clients.claim();
  })());
});

/* A weak signal can leave a request hanging for a long time. After a few seconds Doko opens from the cache,
   and the page keeps trying the live data on its own. */
const within = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function openPage(event) {
  try {
    const response = await within(fetch(event.request), 4000);
    if (response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
      event.waitUntil(cacheShell(response.clone()).catch(() => {}));
    }
    return response;
  } catch {
    const cached = await (await caches.open(SHELL)).match(local('./'), lookup);
    if (cached) return cached;
    return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
      + '<title>Doko · Offline</title><body style="font:1.125rem/1.5 Arial, sans-serif;margin:2rem auto;max-width:40rem;padding:0 1rem">'
      + '<h1>Doko is offline</h1><p>Doko has not been saved on this device yet. Open it once with a connection, and it will open offline after that.</p></body></html>',
    { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
}

async function fromCache(request) {
  const cached = await caches.match(request, lookup);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(SHELL)).put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Live data (the API and its event stream) always goes to the network.
  if (url.origin !== scope.origin || url.pathname.startsWith(scope.pathname + 'api/')) return;
  if (request.mode === 'navigate') {
    if (isPage(url)) event.respondWith(openPage(event));
  } else if (url.pathname.startsWith(scope.pathname + 'assets/') || STATIC.some(path => local(path) === url.href)) {
    event.respondWith(fromCache(request));
  }
});

/* The same tag as the page uses for the same alert, so a page notification and a push notification for one
   event replace each other instead of stacking. */
const tagFor = alert => alert.vehicle && /^vehicle\.(approaching|arrived)$/.test(alert.type)
  ? `doko-${alert.vehicle}@${alert.station}-${alert.type}` : `doko-${alert.id}`;
const notificationText = {
  en: { fallback: 'New Doko alert', station: 'Station alert', arrival: 'Arrival alert', towards: 'Towards' },
  el: { fallback: 'Νέα ειδοποίηση Doko', station: 'Ειδοποίηση σταθμού', arrival: 'Ειδοποίηση άφιξης', towards: 'Προς' },
};

self.addEventListener('push', event => {
  let alert;
  try { alert = event.data?.json() || {}; } catch { alert = { msg: event.data.text() }; }
  event.waitUntil((async () => {
    // A user-visible subscription requires a notification for every push, even with an open page.
    const lang = alert.lang === 'el' ? 'el' : 'en';
    const copy = notificationText[lang];
    const kind = (alert.type || '').startsWith('station.') ? copy.station : copy.arrival;
    await self.registration.showNotification(alert.msg || copy.fallback, {
      body: [kind, alert.destination_name && `${copy.towards} ${alert.destination_name}`].filter(Boolean).join(' · '),
      tag: tagFor(alert),
      lang,
      dir: 'ltr',
      icon: local('icons/icon-192.png'),
      badge: local('icons/badge-96.png'),
      vibrate: Array.isArray(alert.vibrate) && alert.vibrate.length ? alert.vibrate : undefined,
      requireInteraction: alert.severity === 'warn',
      renotify: false,
      timestamp: Date.now(),
      data: { url: local('./') },
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const page = pages.find(item => item.url.startsWith(scope.href));
    if (page) return page.focus();
    return self.clients.openWindow(scope.href);
  })());
});
