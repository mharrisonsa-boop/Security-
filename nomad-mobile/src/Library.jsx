import { useEffect, useRef, useState } from 'react'
import { catalog } from './catalog.js'
import { downloadUrl, importFile, removeFile, storageInfo, fmtSize } from './storage.js'

export default function Library({ files, refresh, onOpen }) {
  const [busy, setBusy] = useState({}) // file name -> { pct, abort }
  const [error, setError] = useState('')
  const [errorLink, setErrorLink] = useState(null)
  const [info, setInfo] = useState(null)
  const picker = useRef()
  const have = new Set(files.map((f) => f.name))
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

  useEffect(() => { storageInfo().then(setInfo).catch(() => {}) }, [files])

  const track = (name, pct, abort) => setBusy((b) => ({ ...b, [name]: { pct, abort } }))
  const untrack = (name) => setBusy(({ [name]: _, ...b }) => b)

  async function download(item) {
    setError('')
    setErrorLink(null)
    const ctl = new AbortController()
    track(item.file, 0, ctl)
    try {
      await downloadUrl(item.url, item.file, (d, t) => track(item.file, t ? Math.round((d / t) * 100) : null, ctl), ctl.signal)
      refresh()
    } catch (e) {
      if (e.name !== 'AbortError') {
        setError(`Could not download "${item.title}" inside the app (${e.message}). Tap the link to download the file, then use "Add file from phone".`)
        setErrorLink({ url: item.url, file: item.file })
      }
    } finally {
      untrack(item.file)
    }
  }

  async function onPick(e) {
    setError('')
    for (const f of e.target.files) {
      track(f.name, 0)
      try {
        await importFile(f, (d, t) => track(f.name, Math.round((d / t) * 100)))
      } catch (err) {
        setError(err.message)
      }
      untrack(f.name)
    }
    e.target.value = ''
    refresh()
  }

  async function remove(name) {
    if (!confirm(`Delete ${name} from this phone?`)) return
    navigator.serviceWorker?.controller?.postMessage({ type: 'forget', name })
    await removeFile(name)
    refresh()
  }

  return (
    <div className="page">
      <header className="brand">
        <img src="/nomad-primary.svg" alt="" />
        <div>
          <h1>NOMAD Mobile</h1>
          <p>Offline knowledge and maps</p>
        </div>
      </header>

      {!standalone && (
        <section className="start">
          <h2>Start here</h2>
          <ol>
            <li><b>Install:</b> Chrome: tap ⋮ (top right), then "Add to Home screen". Safari: tap Share, then "Add to Home Screen". Open NOMAD from that icon from now on.</li>
            <li><b>Get a book:</b> tap Get next to Medical Library. Wi-Fi recommended.</li>
            <li><b>If it fails:</b> tap the green Download button, then "Add file from phone" and pick the file from Downloads.</li>
            <li><b>Test offline:</b> turn on airplane mode, open the Read tab.</li>
          </ol>
        </section>
      )}

      <section>
        <h2>On this phone</h2>
        {info && (
          <p className="muted">
            {fmtSize(info.usage)} used of {fmtSize(info.quota)} available
            {!info.persisted && ' · storage may be cleared by the browser if the phone runs low'}
          </p>
        )}
        {files.length === 0 && <p className="muted">Nothing yet. Download something below while you have signal.</p>}
        <ul className="list">
          {files.map((f) => (
            <li key={f.name}>
              <div className="grow">
                <b>{f.name}</b>
                <span className="muted">{f.kind === 'zim' ? 'Book' : 'Map'} · {fmtSize(f.size)}</span>
              </div>
              {f.kind === 'zim' && <button onClick={() => onOpen(f.name)}>Open</button>}
              <button className="ghost" onClick={() => remove(f.name)} aria-label={`Delete ${f.name}`}>✕</button>
            </li>
          ))}
          {Object.entries(busy).filter(([n]) => !catalog.some((g) => g.items.some((i) => i.file === n))).map(([n, b]) => (
            <li key={n}><div className="grow"><b>{n}</b><span className="muted">Adding… {b.pct ?? ''}%</span></div></li>
          ))}
        </ul>
        <button className="wide" onClick={() => picker.current.click()}>Add file from phone (.zim or .pmtiles)</button>
        <input ref={picker} type="file" accept=".zim,.pmtiles" multiple hidden onChange={onPick} />
        {error && <p className="error" role="alert">{error}</p>}
        {errorLink && <p><a className="dl" href={errorLink.url} download={errorLink.file}>Download {errorLink.file}</a></p>}
      </section>

      <section>
        <h2>Get content</h2>
        <p className="muted">Needs internet. Large files: use Wi-Fi.</p>
        {catalog.map((g) => (
          <details key={g.name}>
            <summary>{g.name}</summary>
            <ul className="list">
              {g.items.map((i) => {
                const b = busy[i.file]
                return (
                  <li key={i.file}>
                    <div className="grow">
                      <b>{i.title}</b>
                      <span className="muted">{i.description}{i.size_mb ? ` · ${i.size_mb} MB` : ''}</span>
                      {b && <progress value={b.pct ?? undefined} max="100" />}
                    </div>
                    {have.has(i.file) ? (
                      <span className="ok">Saved</span>
                    ) : !i.url ? (
                      <span className="muted">Coming soon</span>
                    ) : b ? (
                      <button className="ghost" onClick={() => b.abort?.abort()}>Stop</button>
                    ) : (
                      <button onClick={() => download(i)}>Get</button>
                    )}
                  </li>
                )
              })}
            </ul>
          </details>
        ))}
      </section>
    </div>
  )
}
