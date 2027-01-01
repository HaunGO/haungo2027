# Architecture — HaunGo.net
**v1.3 · Confirmed stack, boundaries as built and the step 3 baseline; implementation decisions recorded in DECISIONS.md (ADR-010 to ADR-020, ADR-056)**

## Stack
React, strict TypeScript, Vite; Tailwind CSS, CSS/SCSS, CSS Modules, custom properties. Use GSAP when useful; native CSS/SVG/Canvas and piece-specific libraries (e.g. Three.js) as justified. Prefer GitHub + Vercel static deployment and automatic previews. No backend, database or CMS unless warranted.

## Application boundaries
```text
src/
  app/           # router and routes, shell layout, stage, preferences, preloader, chunk recovery
  components/    # real shared UI: dock, icon buttons, info dialog, page frame, error state
  pieces/        # typed registry, selection, _template wordmark kit and one directory per piece
  pages/         # Gallery, Archive, Lab, about/contact, styleguide, not found
  styles/        # minimal shared tokens, base and component styles
  utils/         # small shared utilities only
  test/          # Vitest setup and fixtures
e2e/             # Playwright and axe specs, the legacy fixture, preview capture
```
The Archive at `/archive` lists every registered piece, including lab work. The Gallery at `/gallery` lists published pieces only. The Lab at `/lab` lists unfinished pieces and carries `noindex`. The live header is the wordmark at top-left and Wut? at top-right, on pieces and pages. Gallery is reached from the dock. Local development adds a Local nav with Archive, Lab and Styleguide; production builds omit it. Lab pieces carry `noindex` and stay out of the Gallery and random entry. Previous and Next still step through every registered piece in catalogue order. Keep Tailwind primarily for shared UI; pieces may use any of the approved styling methods. This is a suggested convention, not a restriction. Avoid global style leakage, excessive shared state and speculative abstractions.

## Piece contract (agreed: ADR-014, ADR-015)
A typed registry exposes lightweight metadata: stable ID/slug, title, summary, preview, publication status, optional variant and capability flags, documentation, and a lazy module loader. Keep heavy imports out of registry metadata. Each module owns its art, assets, styles and lifecycle, and exposes introductory replay and optional audio controls through a small typed interface when needed. Document how to scaffold a new piece. Validate duplicate IDs and missing metadata in tests/build checks.

The shell owns navigation, routing, sound preference (off by default), autoplay and shared loading/error states. Published entries only are eligible for Random and the Gallery. `/` opens the published entry piece when one is marked, otherwise a random published piece. The Archive lists every registered piece. The Lab lists unfinished pieces. Previous and Next walk every registered piece by catalogue number. A direct URL takes precedence over the home entry. Refreshing a piece returns to the entry piece while one is marked, and otherwise opens a different published piece. Browser back/forward should work; configure static-host routing fallback as needed.

## Lifecycle and loading
Load the selected module and only required assets. One lightweight signature preloader, available without GSAP or WebGL, appears only on meaningful waits. Real progress if measurable; otherwise indeterminate. No forced delay. Ignore stale loads on fast navigation; provide retry and a route to another piece. Use interruptible transitions, custom hooks where warranted and crossfade fallback. Dispose animation timelines, listeners, timers, RAF loops, media, WebGL resources and observers on exit. Avoid running inactive pieces in the background. Respect reduced motion and stop/pause effects where needed.

## Responsive and accessible
Every piece must work across desktop/tablet/mobile, using responsive composition, touch/pointer/keyboard alternatives and feature detection. Device motion is optional and permission-gated. Support current Chrome, Safari, Firefox and Edge. Target WCAG 2.2 AA, including keyboard access, visible focus, semantic controls, appropriate contrast, applicable motion safeguards and meaningful alternatives for canvas/WebGL. Unsupported APIs must degrade safely.

## Verification and maintainability
ESLint, Prettier, strict types and essential automated tests. Proposed tests: registry validation, published-only selection, deep links, control states, preference behavior, loading errors and navigation cleanup. Use Lighthouse per piece and monitor CWV when field data is available. Manually check responsive, accessibility and visual behavior; automated scores alone do not establish compliance. Establish size/performance budgets from early measurements rather than inventing arbitrary ceilings. Keep a concise decision log and document scaffolding; do not introduce Storybook or a large UI framework without a reason.

## Baseline (step 3, December 2026)
Measured on the production build of the Origin slice, on a Mac with macOS 27. These are lab numbers, not field Core Web Vitals.

**Bundle** (`npm run build`):

| Chunk | Raw | Gzip | Loads |
| --- | --- | --- | --- |
| Shell entry JS | 338.5 kB | 107.7 kB | every first visit |
| Shared CSS | 16.9 kB | 4.5 kB | every first visit |
| `index.html` | 2.5 kB | 1.1 kB | every first visit |
| Origin JS and CSS | 1.0 kB | 0.7 kB | with the Origin piece (step 3 baseline; see GSAP note below) |
| Origin info | 1.7 kB | 0.9 kB | when its info view opens |
| Gallery, About, Styleguide | 1.7, 2.4, 13.0 kB | 0.8, 0.9, 4.4 kB | on their pages |
| Origin preview image | 25.1 kB | — | in the Gallery |

React DOM is 61% of the shell entry and React Router 29%; the app's own code is about 18 kB raw.

**Origin GSAP/SVG slice (2026-12-13):** Origin JS is 35.1 kB / 8.0 kB gzip (path data lives in the piece chunk). `Draggable` is a separate 105.5 kB / 40.2 kB chunk, loaded only with Origin and the styleguide Motion Lab. Shell entry is unchanged.

**Lighthouse 13.8**, median of three runs per row against `npm run preview` (which gzips):

| Page | Mode | Perf, A11y, BP, SEO | FCP | LCP | TBT | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/origin` | mobile | 100, 100, 100, 100 | 0.8 s | 0.8 s | 0 ms | 0 | 113 KiB |
| `/origin` | desktop | 100, 100, 100, 100 | 0.2 s | 0.2 s | 0 ms | 0 | 113 KiB |
| `/archive` | mobile | 100, 100, 100, 100 | 0.8 s | 1.8 s | 0 ms | 0 | 137 KiB |
| `/archive` | desktop | 100, 100, 100, 100 | 0.2 s | 0.4 s | 0 ms | 0 | 137 KiB |

Served with Brotli, as Vercel does, the same pages transfer 97 KiB and 121 KiB with identical scores. A cold start slower than the preloader's 400 ms delay paints the preloader first and moves LCP to the piece's later paint: one cold `/origin` mobile run measured 1.8 s. The Gallery's LCP is the first preview image, which is not in the initial HTML.

**Tests:** 89 Vitest unit and fixture tests. 180 Playwright tests, 30 in each of desktop Chromium, Firefox and WebKit, iPad Pro 11 (WebKit), iPhone 17 (WebKit) and Pixel 9 (Chromium). axe reports no WCAG 2.2 AA violations on six routes in every project. With the dock hidden, Origin matches the pre-rebirth page with 0% differing pixels in all six.

**Manual:** Safari 27: rendering, keyboard focus, and info view open and close with focus return. The accessibility tree was reviewed for `/origin`, its info view and `/archive`. Chrome and Firefox were exercised through Playwright's Chromium and Firefox rather than by hand, and Edge only through Chromium. A VoiceOver pass and a real phone (`npm run dev -- --host`) are still to do.

## Budgets
Set from the baseline with room for ordinary growth. Check them at the end of each step with `npm run build` and three Lighthouse runs against `npm run preview` (`npx lighthouse@13.8.0 <url>`, adding `--preset=desktop` for desktop), and automate the check once CI arrives with the preview deployment. Going over a budget needs a reason in DECISIONS.md, not just a higher number.

| Budget | Limit | Baseline |
| --- | --- | --- |
| Shell entry JS | ≤ 115 kB gzip | 107.7 kB |
| Shared CSS | ≤ 6 kB gzip | 4.5 kB |
| Each site page chunk | ≤ 6 kB gzip | 4.4 kB (styleguide) |
| Lighthouse scores, mobile median | Performance ≥ 95; Accessibility, Best Practices and SEO 100 | 100 |
| LCP, mobile median | ≤ 2.5 s | 0.8 s (`/origin`), 1.8 s (`/archive`) |
| TBT and CLS, mobile median | ≤ 200 ms and ≤ 0.1 | 0 ms and 0 |

Each piece gets its own weight budget, set from its first measurement and recorded in its backlog entry, because a typographic piece and a WebGL one cannot share a ceiling.

**Follow-ups from the baseline:**
- Gallery previews now ship a 640-wide `preview-sm.jpg` for `srcset`. Phones no longer need the 1200 px file.
- Render-blocking CSS costs about 150 ms of mobile FCP; inline critical CSS only if the shell grows.
- About 48–50 KiB of shell JavaScript is unused on first load, mostly React DOM and React Router features a page doesn't touch; revisit if the shell budget gets tight.
