// Content files live in the Origin Private File System (OPFS): persistent, no size cap
// besides the phone's free space, and readable from the service worker.
export const kindOf = (name) => (name.endsWith('.zim') ? 'zim' : name.endsWith('.pmtiles') ? 'pmtiles' : null)

const root = () => navigator.storage.getDirectory()

export async function listFiles() {
  const out = []
  for await (const [name, h] of (await root()).entries()) {
    if (h.kind !== 'file' || !kindOf(name)) continue
    const f = await h.getFile()
    out.push({ name, kind: kindOf(name), size: f.size, file: f })
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

export async function getFile(name) {
  return (await (await root()).getFileHandle(name)).getFile()
}

export async function removeFile(name) {
  await (await root()).removeEntry(name)
}

// Write a stream into OPFS under a temp name, rename on success so a cut-off
// download never shows up as a broken book.
export async function saveStream(name, stream, total, onProgress, signal) {
  const dir = await root()
  const tmp = name + '.part'
  const w = await (await dir.getFileHandle(tmp, { create: true })).createWritable()
  let done = 0
  const counter = new TransformStream({
    transform(chunk, ctl) {
      done += chunk.byteLength
      onProgress?.(done, total)
      ctl.enqueue(chunk)
    },
  })
  try {
    await stream.pipeThrough(counter).pipeTo(w, { signal })
  } catch (e) {
    await dir.removeEntry(tmp).catch(() => {})
    throw e
  }
  const fh = await dir.getFileHandle(tmp)
  if (fh.move) return fh.move(name)
  // No move() (older Safari): copy once, then drop the temp file.
  const final = await (await dir.getFileHandle(name, { create: true })).createWritable()
  await (await fh.getFile()).stream().pipeTo(final)
  await dir.removeEntry(tmp)
}

export async function downloadUrl(url, name, onProgress, signal) {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('Download failed: HTTP ' + res.status)
  const total = Number(res.headers.get('content-length')) || 0
  await saveStream(name, res.body, total, onProgress, signal)
}

export async function importFile(file, onProgress) {
  if (!kindOf(file.name)) throw new Error('Pick a .zim or .pmtiles file')
  await saveStream(file.name, file.stream(), file.size, onProgress)
}

export async function storageInfo() {
  const persisted = (await navigator.storage.persist?.()) ?? false
  const { usage = 0, quota = 0 } = (await navigator.storage.estimate?.()) ?? {}
  return { persisted, usage, quota }
}

export const fmtSize = (b) =>
  b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(0) + ' MB' : (b / 1e3).toFixed(0) + ' KB'
