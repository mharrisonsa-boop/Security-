# NOMAD Mobile (no AI)

A phone version of Project NOMAD's offline library, medical references and maps.
It is a PWA: open the URL in Chrome or Safari, then "Add to Home Screen".
No app store, no AI chat.

## What it does
- **Library**: download Wikipedia, medical, first aid, survival, gardening and other
  kiwix books from the same curated lists the NOMAD server uses (files over 4 GB are skipped).
  Or add a `.zim` file you already have.
- **Read**: offline reader for `.zim` books, with title search.
- **Map**: offline vector maps from `.pmtiles` regions, with GPS (works without signal).

## Why a PWA
The NOMAD server is Docker/Linux-based. A PWA runs in any phone browser, needs no
store review, and reuses the existing map and book formats. React Native would mean
rewriting the readers and shipping two native apps.

## Run it
```bash
cd nomad-mobile
npm install
npm run dev        # or: npx vite build && npx vite preview
```
Open on a phone over the same Wi-Fi, or deploy `dist/` to any static host (HTTPS needed for GPS and offline).

## Known limits (shortcuts)
- `src/zim.js` reads only the first 1024 bytes of each directory entry. Longer titles would fail: shortcut: long-title entries, upgrade by reading the full entry.
- Only uncompressed, zstd and xz ZIM clusters are read. xz needs the browser build (not tested under Node).
- The map style fonts and icons load from `protomaps.github.io` and are cached on first online visit.
- Books are stored in the browser's private file storage. Some phones may clear it when storage is low; the app asks for persistent storage.
- Tested: ZIM reader self-test on a generated file (`test/make-zim.py`). Not yet tested on real Wikipedia/medical ZIMs or real `.pmtiles` maps, nor on a phone.
