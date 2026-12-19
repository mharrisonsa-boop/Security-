import { useEffect, useState, useCallback } from 'react'
import Library from './Library.jsx'
import Reader from './Reader.jsx'
import MapView from './MapView.jsx'
import { listFiles } from './storage.js'

const TABS = ['Library', 'Read', 'Map']

export default function App() {
  const [tab, setTab] = useState(() => localStorage.getItem('nomad:tab') || 'Library')
  const [files, setFiles] = useState([])
  const [book, setBook] = useState(null)
  const refresh = useCallback(() => listFiles().then(setFiles).catch(() => setFiles([])), [])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => localStorage.setItem('nomad:tab', tab), [tab])

  const open = (name) => { setBook(name); setTab('Read') }

  return (
    <div className="app">
      <main>
        {tab === 'Library' && <Library files={files} refresh={refresh} onOpen={open} />}
        {tab === 'Read' && <Reader files={files} book={book} setBook={setBook} />}
        {tab === 'Map' && <MapView files={files} />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
    </div>
  )
}
