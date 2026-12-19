import { putFile, deleteFile, allKeys } from './db.js'

export const kindOf = (name) => (name.endsWith('.zim') ? 'zim' : name.endsWith('.pmtiles') ? 'pmtiles' : null)

export async function listFiles() {
  const rows = await allKeys()
  return rows
    .filter((r) => kindOf(r.name) && r.file)
    .map((r) => ({ name: r.name, kind: kindOf(r.name), size: r.file.size, file: r.file }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const removeFile = (name) => deleteFile(name)

// Read a response body into a File. Progress is reported as bytes arrive.
async function streamToFile(name, stream, total, onProgress) {
  let done = 0
  const counter = new TransformStream({
    transform(chunk, ctl) { done += chunk.byteLength; onProgress?.(done, total); ctl.enqueue(chunk) },
  })
  const blob = await new Response(stream.pipeThrough(counter)).blob()
  await putFile(name, new File([blob], name, { type: 'application/octet-stream' }))
}

export async function downloadUrl(url, name, onProgress, signal) {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('Download failed: HTTP ' + res.status)
  const total = Number(res.headers.get('content-length')) || 0
  await streamToFile(name, res.body, total, onProgress)
}

export async function importFile(file, onProgress) {
  if (!kindOf(file.name)) throw new Error('Pick a .zim or .pmtiles file')
  // The phone already holds the file, so keep a reference instead of copying it.
  onProgress?.(file.size, file.size)
  await putFile(file.name, new File([file], file.name, { type: 'application/octet-stream' }))
}

export async function storageInfo() {
  const persisted = (await navigator.storage?.persist?.().catch(() => false)) ?? false
  const { usage = 0, quota = 0 } = (await navigator.storage?.estimate?.().catch(() => ({}))) ?? {}
  return { persisted, usage, quota }
}

export const fmtSize = (b) =>
  b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(0) + ' MB' : (b / 1e3).toFixed(0) + ' KB'
