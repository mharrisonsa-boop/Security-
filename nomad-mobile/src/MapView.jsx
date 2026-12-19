import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Protocol, PMTiles, FileSource } from 'pmtiles'
import { layers, namedFlavor } from '@protomaps/basemaps'

const ASSETS = 'https://protomaps.github.io/basemaps-assets/'
const protocol = new Protocol()
maplibregl.addProtocol('pmtiles', protocol.tile)

function styleFor(maps) {
  const sources = {}
  const all = []
  maps.forEach((m, i) => {
    protocol.add(new PMTiles(new FileSource(m.file)))
    const id = 'r' + i
    sources[id] = { type: 'vector', url: 'pmtiles://' + m.file.name, attribution: '© OpenStreetMap' }
    // Prefix ids so several regions can share one style.
    all.push(...layers(id, namedFlavor('light'), { lang: 'en' }).map((l) => ({ ...l, id: id + ':' + l.id })))
  })
  // Background once, then each region's fills/lines, then all labels on top.
  const bg = all.filter((l) => l.type === 'background').slice(0, 1)
  const rest = all.filter((l) => l.type !== 'background')
  return {
    version: 8,
    glyphs: ASSETS + 'fonts/{fontstack}/{range}.pbf',
    sprite: ASSETS + 'sprites/v4/light',
    sources,
    layers: [...bg, ...rest.filter((l) => l.type !== 'symbol'), ...rest.filter((l) => l.type === 'symbol')],
  }
}

export default function MapView({ files }) {
  const el = useRef()
  const maps = files.filter((f) => f.kind === 'pmtiles')
  const [pos, setPos] = useState(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (!maps.length) return
    const saved = JSON.parse(localStorage.getItem('nomad:map-view') || 'null')
    const map = new maplibregl.Map({
      container: el.current,
      style: styleFor(maps),
      center: saved?.center || [-98, 39],
      zoom: saved?.zoom ?? 3,
      attributionControl: { compact: true },
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl(), 'bottom-left')
    // GPS works with no signal; this only asks the phone's location service.
    map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: true, positionOptions: { enableHighAccuracy: true } }), 'top-right')
    map.on('geolocate', (e) => setPos(e.coords))
    map.on('moveend', () =>
      localStorage.setItem('nomad:map-view', JSON.stringify({ center: map.getCenter().toArray(), zoom: map.getZoom() }))
    )
    // Jump to the first region the first time.
    if (!saved) new PMTiles(new FileSource(maps[0].file)).getHeader()
      .then((h) => map.fitBounds([[h.minLon, h.minLat], [h.maxLon, h.maxLat]], { duration: 0 }))
      .catch(() => setProblem(`Could not open ${maps[0].name}. The file may be damaged. Delete it and add it again.`))
    return () => map.remove()
  }, [maps.map((m) => m.name).join('|')])

  if (!maps.length)
    return <div className="page"><h2>No maps yet</h2><p className="muted">Get a map region from the Library tab.</p></div>

  return (
    <div className="mapwrap">
      <div ref={el} className="map" />
      {problem && <p className="error coords" role="alert">{problem}</p>}
      {pos && (
        <div className="coords">
          {pos.latitude.toFixed(5)}, {pos.longitude.toFixed(5)} · ±{Math.round(pos.accuracy)} m
        </div>
      )}
    </div>
  )
}
