# HaunGo.net

HaunGo.net: one name, many pieces. Built with React, strict TypeScript and Vite, and deployed as a static site.

## Run it

Requires Node 24.

```sh
npm install
npm run dev
```

| Command            | Purpose                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`      | Dev server at http://localhost:5173, with the Local nav for Archive, Lab and Styleguide                                   |
| `npm run build`    | Type-checked production build in `dist/`                                                                                  |
| `npm run preview`  | Serve the production build                                                                                                |
| `npm run check`    | Typecheck, lint, format check, unit tests and build                                                                       |
| `npm run e2e`      | Playwright and axe on Chromium, Firefox and WebKit at desktop, tablet and phone sizes (run `npx playwright install` once) |
| `npm run previews` | Regenerate interaction thumbnails (`preview.jpg` and `preview-sm.jpg`) unless `preview.authored` is present               |

## Add a piece

1. Copy `src/pieces/_template` to `src/pieces/<slug>`. The folder already holds the Georgia wordmark, the individual letter paths, and a basic GSAP intro. The slug is lowercase and hyphenated, becomes the URL (`/<slug>`), and must not be a reserved route such as `archive`, `gallery`, `lab`, `about` or `styleguide`.
2. Fill in `meta.ts`: a new three-digit `id` (never reuse one), a `slug` matching the folder name, `title`, a one-line `summary`, `status: 'lab'`, `date`, `capabilities`, and `controls` colors with at least 4.5:1 contrast against each other.
3. Build the piece in `index.tsx`. It receives `soundOn` and `reducedMotion`. Style it with a CSS Module only: no `:root`, `html`, `body` or bare element selectors, and prefix any `@font-face` family names.
4. Release every animation loop, timer, listener, observer, media element and WebGL context in effect cleanup, and honor `reducedMotion`. Continuous motion longer than five seconds needs a way to pause.
5. Write `info.md`: inspiration, technique, notes, credits and source.
6. Run `npm run previews` for the interaction still (`preview.jpg` plus `preview-sm.jpg`). To keep a chosen still, replace `preview.jpg` and add an empty `preview.authored` file so capture will not overwrite it. Then run `npm run check` and `npm run e2e`.
7. Change `status` to `'published'` once the piece passes the quality bar in `docs/CREATIVE_DIRECTION.md`. Lab pieces stay out of the Gallery and random entry, and remain on the Archive and the Lab. Previous and Next still step through every piece in catalogue order, lab included.

## Docs

Living project docs are in `docs/`, starting with `docs/PRD.md`. Decisions are logged in `docs/DECISIONS.md`. The private backlog is `docs/PIECES.md`.
