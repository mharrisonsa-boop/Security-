import { useEffect, useRef, useState } from 'react'
import { openZim, searchTitles, contentNs } from './zim.js'

const zimUrl = (book, path = '') => `/zim/${encodeURIComponent(book)}/${path}`
const entryPath = (e) => e.ns + '/' + e.url.split('/').map(encodeURIComponent).join('/')

export default function Reader({ files, book, setBook }) {
  const books = files.filter((f) => f.kind === 'zim')
  const current = books.find((b) => b.name === book) || books[0]
  const [zim, setZim] = useState(null)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  const [src, setSrc] = useState('')
  const frame = useRef()

  useEffect(() => {
    setZim(null); setHits([]); setQ('')
    if (!current) return
    setSrc(zimUrl(current.name))
    openZim(current.file).then(setZim).catch(() => setZim(null))
  }, [current?.name])

  useEffect(() => {
    if (!zim || q.trim().length < 2) return setHits([])
    let stale = false
    const t = q.trim()
    const variants = [...new Set([t, t[0].toUpperCase() + t.slice(1)])]
    Promise.all(variants.map((v) => searchTitles(zim, contentNs(zim), v))).then((r) => {
      if (stale) return
      const seen = new Set()
      setHits(r.flat().filter((e) => !seen.has(e.idx) && seen.add(e.idx)))
    })
    return () => { stale = true }
  }, [q, zim])

  if (!navigator.serviceWorker) return <div className="page"><p>This browser can't show offline books.</p></div>
  if (!current) return <div className="page"><h2>No books yet</h2><p className="muted">Get Wikipedia or a medical library from the Library tab.</p></div>

  return (
    <div className="reader">
      <div className="bar">
        {books.length > 1 && (
          <select value={current.name} onChange={(e) => setBook(e.target.value)} aria-label="Book">
            {books.map((b) => <option key={b.name}>{b.name}</option>)}
          </select>
        )}
        <button className="ghost" onClick={() => frame.current?.contentWindow?.history.back()} aria-label="Back">‹</button>
        <button className="ghost" onClick={() => setSrc(zimUrl(current.name) + '?' + Date.now())} aria-label="Home">⌂</button>
        <input type="search" placeholder="Search titles…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {hits.length > 0 && (
        <ul className="hits">
          {hits.map((e) => (
            <li key={e.idx}><button onClick={() => { setSrc(zimUrl(current.name, entryPath(e))); setQ('') }}>{e.title}</button></li>
          ))}
        </ul>
      )}
      <iframe ref={frame} title="Book" src={src} />
    </div>
  )
}
