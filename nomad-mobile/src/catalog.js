// Same curated lists the NOMAD server uses, minus anything too big for a phone.
// Maps: South Africa only, by province. Province files are not built yet (url: null).
import categories from '../collections/kiwix-categories.json'
import wikipedia from '../collections/wikipedia.json'

const MAX_MB = 4000
const fileName = (url) => url.split('/').pop()
const item = (r) => ({ ...r, file: fileName(r.url) })

const PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
  'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
]

export const catalog = [
  {
    name: 'Wikipedia',
    items: wikipedia.options.filter((o) => o.url && o.size_mb <= MAX_MB).map((o) => item({ ...o, title: o.name })),
  },
  ...categories.categories.map((c) => ({
    name: c.name,
    items: c.tiers.flatMap((t) => t.resources).filter((r) => r.size_mb <= MAX_MB).map(item),
  })),
  {
    name: 'Maps: South Africa (by province)',
    items: PROVINCES.map((p) => ({
      id: 'za-' + p.toLowerCase().replace(/ /g, '-'),
      title: p,
      description: 'Topographic and street maps for ' + p + '.',
      url: null,
      size_mb: null,
      file: 'za-' + p.toLowerCase().replace(/ /g, '-') + '.pmtiles',
    })),
  },
].filter((g) => g.items.length)
