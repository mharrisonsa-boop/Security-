// Same curated lists the NOMAD server uses, minus anything too big for a phone.
// Maps: South Africa only, by province. Built by .github/workflows/build-za-maps.yml onto the za-maps release.
import categories from '../collections/kiwix-categories.json'
import wikipedia from '../collections/wikipedia.json'

const MAX_MB = 1000 // keeps each download phone-sized; bigger books are left out
const fileName = (url) => url.split('/').pop()
// Starter books are copied onto our own release, so the phone can download them.
const BOOKS_BASE = 'https://github.com/mharrisonsa-boop/Security-/releases/download/books/'
const MIRRORED = ['zimgit-medicine_en_2024-08.zim', 'wikipedia_en_top_mini_2026-06.zim']
const item = (r) => {
  const file = fileName(r.url)
  return { ...r, file, url: MIRRORED.includes(file) ? BOOKS_BASE + file : r.url }
}

const MAPS_BASE = 'https://github.com/mharrisonsa-boop/Security-/releases/download/za-maps/'
const PROVINCES = [
  ['Eastern Cape', 80], ['Free State', 120], ['Gauteng', 31], ['KwaZulu-Natal', 92], ['Limpopo', 45],
  ['Mpumalanga', 54], ['North West', 32], ['Northern Cape', 38], ['Western Cape', 59],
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
    items: PROVINCES.map(([p, mb]) => {
      const slug = 'za-' + p.toLowerCase().replace(/ /g, '-')
      return { id: slug, title: p, description: 'Offline map of ' + p + '.', url: MAPS_BASE + slug + '.pmtiles', size_mb: mb, file: slug + '.pmtiles' }
    }),
  },
].filter((g) => g.items.length)
