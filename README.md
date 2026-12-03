# Stacked

A private reading tracker that runs on your own computer. No account, no server, no tracking: your library is stored in your browser on your machine and never leaves it.


<p align="center">
  <img src="docs/screenshots/shelf-spines.jpg" width="49%" alt="A bookshelf of spines with bookmark ribbons">
  <img src="docs/screenshots/shelf-covers.jpg" width="49%" alt="The same shelf with face-out covers">
</p>
<p align="center">
  <img src="docs/screenshots/stats.jpg" width="32%" alt="Reading stats, streaks and yearly goal">
  <img src="docs/screenshots/discover.jpg" width="32%" alt="Swipe-to-discover recommendations">
  <img src="docs/screenshots/phone-shelf.jpg" width="16%" alt="The shelf on a phone">
</p>

<sub>Screenshots use sample data. Cover images come from Open Library.</sub>

- Realistic bookshelves with spines, face-out covers, props and bookmark ribbons; drag to arrange, bulk-move, lay books on their side
- Reading streaks, hours read per day, yearly goal, stats and a quote jar
- Films and TV shelved as VHS / DVD cases
- Discover tab to swipe through recommendations
- Import from Goodreads, StoryGraph or Letterboxd (CSV), plus optional Goodreads sync
- Themes and accent colors; save and restore your whole library as one file

## Download

Get the installer for your computer from [Releases](https://github.com/colinrobertson536-oss/stacked/releases):

- **Mac:** `Stacked-…-mac-arm64.dmg` (Apple silicon) or `…-mac-x64.dmg` (Intel). Open it and drag Stacked to Applications.
- **Windows:** `Stacked-…-win-x64.exe`, then follow the installer.

The installers aren't code-signed yet, so the first launch shows a warning:

- **Mac:** if it says the app can't be opened because Apple can't verify it, go to System Settings → Privacy & Security and click **Open Anyway**. If it says the app is "damaged" (the v0.1.0 download), open Terminal and run `xattr -cr /Applications/Stacked.app`, or download the latest release.
- **Windows:** on the blue SmartScreen box, click **More info → Run anyway**.

The desktop app keeps your library in its own storage on your computer. Use **Profile → Save backup** to move it between the app and the browser version, or to another computer.

## Run from source

Requires [Bun](https://bun.sh) (or Node 20+ with npm).

```bash
bun install
bun run dev          # development, http://localhost:8080
```

To run a production build:

```bash
bun run build
PORT=3000 bun start  # http://localhost:3000
```

Your library is saved in the browser **and address** you open it from (for example `localhost:3000`). Use **Profile → Save backup** regularly; **Restore backup** moves it to another computer or browser.

## Goodreads

- **CSV import:** Goodreads → My Books → Import and export → Export, then import the file under Profile → Import.
- **Sync:** link a Goodreads profile under Import. This reads the profile's public RSS feeds, so the profile and its shelves must be public. Goodreads no longer has an official API, so this may stop working if they change their feeds.

## Data sources

Book search and covers come from [Open Library](https://openlibrary.org). Film and TV lookups use [TVMaze](https://www.tvmaze.com) (CC BY-SA) and Wikipedia (CC BY-SA). Fonts (Cinzel, Cormorant Garamond, Inter, Oswald) load from Google Fonts. Goodreads, StoryGraph and Letterboxd are trademarks of their owners; this project is not affiliated with them.

## Development

`bun run test` · `bun run lint` · `bun run build` · `bun run desktop:dev` (desktop window) · `bun run desktop:build` (installer for this computer, in `release/`)

Stack: TanStack Start + React 19, Tailwind v4, shadcn/ui, Vite. The desktop app is Electron (`electron/main.cjs`) running the same local server on `127.0.0.1:47821`. Pushing a `v*` tag builds Mac and Windows installers and attaches them to a GitHub release (`.github/workflows/desktop.yml`). The data layer is in `src/lib/db/` (a small IndexedDB-backed store); screens read and write through it.

## License

[MIT](LICENSE)
