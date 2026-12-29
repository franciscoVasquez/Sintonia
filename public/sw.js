// Service worker de Sintonía: hace la app instalable y la abre sin conexión.
// - Páginas (navegación): red primero, y si no hay red, la última copia guardada.
// - Ficheros con hash de Vite (assets/*): caché primero (nunca cambian de contenido).
// - Fuentes de Google: caché con actualización en segundo plano.
// - La API (execute-api) y el login (amazoncognito.com) NUNCA se guardan: datos íntimos y tokens.
const VERSION = 'v1'
const PAGES = `sintonia-pages-${VERSION}`
const ASSETS = `sintonia-assets-${VERSION}`
const FONTS = `sintonia-fonts-${VERSION}`
const SHELL = ['./', './manifest.webmanifest', './favicon.svg', './icon-192.png', './icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  const keep = new Set([PAGES, ASSETS, FONTS])
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sintonia-') && !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(req, FONTS))
    return
  }
  if (url.origin !== self.location.origin) return // API, Cognito y cualquier otro origen: directo a la red

  if (req.mode === 'navigate') {
    event.respondWith(networkFirstPage(req))
    return
  }
  if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(req, ASSETS))
    return
  }
  event.respondWith(staleWhileRevalidate(req, PAGES))
})

async function networkFirstPage(req) {
  const cache = await caches.open(PAGES)
  try {
    const res = await fetch(req)
    // Se guarda como "./" sin ?code=...&state=... del login, para no conservar nada de la sesión.
    if (res.ok) cache.put('./', res.clone())
    return res
  } catch {
    return (await cache.match('./')) ?? Response.error()
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name)
  const hit = await cache.match(req)
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  return hit ?? fresh
}
