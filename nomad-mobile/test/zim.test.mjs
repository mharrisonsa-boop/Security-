import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { openZim, findByUrl, readEntry, searchTitles, mainEntry } from './zim.mjs'

const buf = await readFile(process.argv[2])
const z = await openZim(new Blob([buf]))
assert.equal(z.entryCount >= 2, true)
const a = await findByUrl(z, 'C', 'Aspirin')
assert.ok(a, 'Aspirin found')
const { data } = await readEntry(z, a)
assert.match(new TextDecoder().decode(data), /Pain relief/)
assert.equal(await findByUrl(z, 'C', 'Nope'), null)
const hits = await searchTitles(z, 'C', 'Bu')
assert.deepEqual(hits.map((h) => h.title), ['Burn'])
const m = await mainEntry(z)
const mr = await readEntry(z, m)
assert.match(new TextDecoder().decode(mr.data), /Pain relief/)
console.log('zim reader self-test: OK')
