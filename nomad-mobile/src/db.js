// Book and map files live in IndexedDB as File objects. Phone browsers handle this
// more reliably than the OPFS file API, and the service worker can read it too.
const DB = 'nomad', STORE = 'files'

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

async function tx(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const out = fn(t.objectStore(STORE))
    t.oncomplete = () => { db.close(); resolve(out?.result) }
    t.onerror = () => { db.close(); reject(t.error) }
    t.onabort = () => { db.close(); reject(t.error || new Error('Storage write was stopped')) }
  })
}

export const putFile = (name, file) => tx('readwrite', (s) => s.put(file, name))
export const getStoredFile = async (name) => {
  const db = await open()
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE).objectStore(STORE).get(name)
    r.onsuccess = () => { db.close(); r.result ? resolve(r.result) : reject(new Error('Not found')) }
    r.onerror = () => { db.close(); reject(r.error) }
  })
}
export const deleteFile = (name) => tx('readwrite', (s) => s.delete(name))
export const allKeys = async () => {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE)
    const s = t.objectStore(STORE)
    const names = s.getAllKeys(), files = s.getAll()
    t.oncomplete = () => { db.close(); resolve(names.result.map((k, i) => ({ name: k, file: files.result[i] }))) }
    t.onerror = t.onabort = () => { db.close(); reject(t.error) }
  })
}
