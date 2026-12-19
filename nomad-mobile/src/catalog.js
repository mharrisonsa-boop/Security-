// Same curated lists the NOMAD server uses, minus anything too big for a phone.
import categories from '../collections/kiwix-categories.json'
import wikipedia from '../collections/wikipedia.json'
import maps from '../collections/maps.json'

const MAX_MB = 4000
const fileName = (url) => url.split('/').pop()
const item = (r) => ({ ...r, file: fileName(r.url) })

export const catalog = [
  {
    name: 'Wikipedia',
    items: wikipedia.options.filter((o) => o.url && o.size_mb <= MAX_MB).map((o) => item({ ...o, title: o.name })),
  },
  ...categories.categories.map((c) => ({
    name: c.name,
    items: c.tiers.flatMap((t) => t.resources).filter((r) => r.size_mb <= MAX_MB).map(item),
  })),
  ...maps.collections.map((c) => ({
    name: 'Maps: ' + c.name,
    items: c.resources.filter((r) => r.size_mb <= MAX_MB).map(item),
  })),
].filter((g) => g.items.length)
