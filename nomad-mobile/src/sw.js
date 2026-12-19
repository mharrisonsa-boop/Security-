// Service worker: caches the app shell for offline use and serves ZIM content at
// /zim/<file>/<namespace>/<path> straight out of OPFS.
import { precacheAndRoute } from 'workbox-precaching'
import { openZim, findByUrl, readEntry, mainEntry, entryAt } from './zim.js'

precacheAndRoute(self.__WB_MANIFEST)
self.addEventListener('install', (e) => {
  self.skipWaiting()
  // Best effort: grab Latin map fonts and icons now so labels work offline.
  const fonts = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic']
  const urls = [
    ...fonts.flatMap((f) => ['0-255', '256-511'].map((r) => `${ASSETS}fonts/${encodeURIComponent(f)}/${r}.pbf`)),
    ...['.json', '.png', '@2x.json', '@2x.png'].map((x) => `${ASSETS}sprites/v4/light${x}`),
  ]
  e.waitUntil(caches.open(ASSET_CACHE).then((c) => c.addAll(urls)).catch(() => {}))
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

// Map style sprites and fonts: cache-first, filled on the first online visit.
const ASSETS = 'https://protomaps.github.io/basemaps-assets/'
const ASSET_CACHE = 'map-assets'

const zims = new Map()
async function getZim(name) {
  if (!zims.has(name)) {
    const dir = await navigator.storage.getDirectory()
    const file = await (await dir.getFileHandle(name)).getFile()
    zims.set(name, openZim(file))
  }
  return zims.get(name)
}

self.addEventListener('message', (e) => {
  if (e.data?.type === 'forget') zims.delete(e.data.name)
})

const pathOf = (e) => e.ns + '/' + e.url.split('/').map(encodeURIComponent).join('/')

async function serveZim(url) {
  const [, name, ...rest] = url.pathname.split('/').slice(1)
  const book = decodeURIComponent(name)
  const z = await getZim(book).catch(() => null)
  if (!z) return new Response('Book not found on this phone', { status: 404 })
  const base = `/zim/${encodeURIComponent(book)}/`

  let entry
  if (rest.length === 0 || (rest.length === 1 && rest[0] === '')) entry = await mainEntry(z)
  else entry = await findByUrl(z, rest[0], decodeURIComponent(rest.slice(1).join('/')))
  if (!entry) return new Response('Page not in this book', { status: 404 })

  // Redirect so relative links resolve against the real article path.
  let target = entry
  for (let i = 0; target.redirect !== undefined && i < 10; i++) {
    target = await entryAt(z, target.redirect)
  }
  if (target !== entry || rest.length <= 1) return Response.redirect(base + pathOf(target), 302)

  const { data } = await readEntry(z, target)
  return new Response(data, { headers: { 'Content-Type': target.mime || 'application/octet-stream' } })
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (url.origin === location.origin && url.pathname.startsWith('/zim/')) {
    e.respondWith(serveZim(url))
  } else if (url.href.startsWith(ASSETS)) {
    e.respondWith(
      caches.open(ASSET_CACHE).then(async (c) => {
        const hit = await c.match(e.request)
        if (hit) return hit
        const res = await fetch(e.request)
        if (res.ok) c.put(e.request, res.clone())
        return res
      })
    )
  }
})
