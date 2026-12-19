// Minimal read-only ZIM reader that works on a Blob/File (random access via slice).
// Format: https://wiki.openzim.org/wiki/ZIM_file_format
import { decompress as zstd } from 'fzstd'
import { XzReadableStream } from 'xz-decompress'

const dec = new TextDecoder()

async function bytes(blob, start, len) {
  return new Uint8Array(await blob.slice(start, start + len).arrayBuffer())
}
const u64 = (dv, o) => Number(dv.getBigUint64(o, true))

export async function openZim(blob) {
  const h = new DataView((await bytes(blob, 0, 80)).buffer)
  if (h.getUint32(0, true) !== 0x44d495a) throw new Error('Not a ZIM file')
  const z = {
    blob,
    minor: h.getUint16(6, true),
    entryCount: h.getUint32(24, true),
    clusterCount: h.getUint32(28, true),
    urlPtrPos: u64(h, 32),
    titlePtrPos: u64(h, 40),
    clusterPtrPos: u64(h, 48),
    mimeListPos: u64(h, 56),
    mainPage: h.getUint32(64, true),
    checksumPos: u64(h, 72),
    clusterCache: new Map(),
  }
  // MIME list: null-terminated strings, ends with an empty one.
  const raw = await bytes(blob, z.mimeListPos, Math.min(4096, z.urlPtrPos - z.mimeListPos))
  z.mimes = []
  for (let s = 0, i = 0; i < raw.length; i++) {
    if (raw[i] !== 0) continue
    if (i === s) break
    z.mimes.push(dec.decode(raw.subarray(s, i)))
    s = i + 1
  }
  return z
}

// Directory entry by URL-pointer index.
export async function entryAt(z, idx) {
  const pos = u64(new DataView((await bytes(z.blob, z.urlPtrPos + idx * 8, 8)).buffer), 0)
  const b = await bytes(z.blob, pos, 1024)
  const dv = new DataView(b.buffer)
  const mime = dv.getUint16(0, true)
  const ns = String.fromCharCode(b[3])
  const redirect = mime === 0xffff
  let o = redirect ? 12 : 16
  const end1 = b.indexOf(0, o)
  const url = dec.decode(b.subarray(o, end1))
  const end2 = b.indexOf(0, end1 + 1)
  const title = dec.decode(b.subarray(end1 + 1, end2)) || url
  return redirect
    ? { idx, ns, url, title, redirect: dv.getUint32(8, true) }
    : { idx, ns, url, title, mime: z.mimes[mime], cluster: dv.getUint32(8, true), blob: dv.getUint32(12, true) }
}

async function titleIdx(z, i) {
  return new DataView((await bytes(z.blob, z.titlePtrPos + i * 4, 4)).buffer).getUint32(0, true)
}

// Binary search over the URL list (sorted by namespace + url).
export async function findByUrl(z, ns, url) {
  const key = ns + '/' + url
  let lo = 0, hi = z.entryCount - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const e = await entryAt(z, mid)
    const k = e.ns + '/' + e.url
    if (k === key) return e
    k < key ? (lo = mid + 1) : (hi = mid - 1)
  }
  return null
}

// Prefix search. Uses the title index when the file has one, else the URL index
// (both are sorted by namespace + key).
export async function searchTitles(z, ns, prefix, limit = 25) {
  const useTitles = z.titlePtrPos < z.clusterPtrPos
  const key = ns + '/' + prefix
  const at = useTitles ? async (i) => entryAt(z, await titleIdx(z, i)) : (i) => entryAt(z, i)
  const k = (e) => e.ns + '/' + (useTitles ? e.title : e.url)
  let lo = 0, hi = z.entryCount
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    k(await at(mid)) < key ? (lo = mid + 1) : (hi = mid)
  }
  const out = []
  for (let i = lo; i < z.entryCount && out.length < limit; i++) {
    const e = await at(i)
    if (!k(e).startsWith(key)) break
    if (e.redirect !== undefined || /html/.test(e.mime)) out.push(e)
  }
  return out
}

async function readCluster(z, n) {
  if (z.clusterCache.has(n)) return z.clusterCache.get(n)
  const p = new DataView((await bytes(z.blob, z.clusterPtrPos + n * 8, 16)).buffer)
  const start = u64(p, 0)
  const end = n + 1 < z.clusterCount ? u64(p, 8) : z.checksumPos
  const raw = await bytes(z.blob, start, end - start)
  const info = raw[0]
  const comp = info & 0x0f
  let data = raw.subarray(1)
  if (comp === 5) data = zstd(data)
  else if (comp === 4) data = new Uint8Array(await new Response(new XzReadableStream(new Blob([data]).stream())).arrayBuffer())
  else if (comp > 1) throw new Error('Unsupported ZIM compression ' + comp)
  const c = { data, ext: (info & 0x10) !== 0 }
  if (z.clusterCache.size > 8) z.clusterCache.delete(z.clusterCache.keys().next().value)
  z.clusterCache.set(n, c)
  return c
}

// Follow redirects, return { entry, data }.
export async function readEntry(z, e) {
  for (let hops = 0; e && e.redirect !== undefined && hops < 10; hops++) e = await entryAt(z, e.redirect)
  if (!e) return null
  const { data, ext } = await readCluster(z, e.cluster)
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const w = ext ? 8 : 4
  const off = (i) => (ext ? u64(dv, i * w) : dv.getUint32(i * w, true))
  return { entry: e, data: data.slice(off(e.blob), off(e.blob + 1)) }
}

// Main page entry (new ZIMs: W/mainPage redirect; old: header mainPage index).
export async function mainEntry(z) {
  if (z.mainPage !== 0xffffffff) return entryAt(z, z.mainPage)
  return findByUrl(z, 'W', 'mainPage')
}

// New-style ZIMs (minor >= 1) keep all content in namespace C.
export const contentNs = (z) => (z.minor >= 1 ? 'C' : 'A')
