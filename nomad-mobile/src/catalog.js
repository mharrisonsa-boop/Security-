// Same curated lists the NOMAD server uses, minus anything too big for a phone.
// Maps: South Africa only, by province. Built by .github/workflows/build-za-maps.yml, then copied to R2 by hand.
import categories from '../collections/kiwix-categories.json'
import wikipedia from '../collections/wikipedia.json'

const MAX_MB = 1000 // keeps each download phone-sized; bigger books are left out
const fileName = (url) => url.split('/').pop()
// Every book and map is a copy in our Cloudflare R2 bucket: the original hosts block in-app downloads.
const FILES = 'https://pub-9d74e5cfa3ec43e7a65d4eef220b0010.r2.dev/'
const item = (r) => {
  const file = fileName(r.url)
  return { ...r, file, url: FILES + file }
}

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
      return { id: slug, title: p, description: 'Offline map of ' + p + '.', url: FILES + slug + '.pmtiles', size_mb: mb, file: slug + '.pmtiles' }
    }),
  },
].filter((g) => g.items.length)
