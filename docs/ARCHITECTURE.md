# Architecture — HaunGo.net
**v1.1 · Confirmed stack; implementation decisions recorded in DECISIONS.md (ADR-010 to ADR-020)**

## Stack
React, strict TypeScript, Vite; Tailwind CSS, CSS/SCSS, CSS Modules, custom properties. Use GSAP when useful; native CSS/SVG/Canvas and experiment-specific libraries (e.g. Three.js) as justified. Prefer GitHub + Vercel static deployment and automatic previews. No backend, database or CMS unless warranted.

## Proposed application boundaries
```text
src/
  app/           # shell, routing, navigation, preferences
  components/    # real shared UI, preloader, error state
  experiments/   # registry + isolated experiment directories
  pages/         # archive, about/contact, styleguide, laboratory
  styles/        # minimal shared tokens and base styles
  utils/         # small shared utilities only
```
Keep Tailwind primarily for shared UI; experiments may use any of the approved styling methods. This is a suggested convention, not a restriction. Avoid global style leakage, excessive shared state and speculative abstractions.

## Experiment contract (agreed: ADR-014, ADR-015)
A typed registry exposes lightweight metadata: stable ID/slug, title, summary, preview, publication status, optional variant and capability flags, documentation, and a lazy module loader. Keep heavy imports out of registry metadata. Each module owns its art, assets, styles and lifecycle, and exposes introductory replay and optional audio controls through a small typed interface when needed. Document how to scaffold a new experiment. Validate duplicate IDs and missing metadata in tests/build checks.

The shell owns navigation, routing, fullscreen (feature-detected), sound preference (off by default), exhibition mode and shared loading/error states. Published entries only are eligible for random entry and standard navigation. A direct URL takes precedence over random selection. Browser back/forward and refresh should work; configure static-host routing fallback as needed.

## Lifecycle and loading
Load the selected module and only required assets. One lightweight signature preloader, available without GSAP or WebGL, appears only on meaningful waits. Real progress if measurable; otherwise indeterminate. No forced delay. Ignore stale loads on fast navigation; provide retry and a route to another experiment. Use interruptible transitions, custom hooks where warranted and crossfade fallback. Dispose animation timelines, listeners, timers, RAF loops, media, WebGL resources and observers on exit. Avoid running inactive experiments in the background. Respect reduced motion and stop/pause effects where needed.

## Responsive and accessible
Every experiment must work across desktop/tablet/mobile, using responsive composition, touch/pointer/keyboard alternatives and feature detection. Device motion is optional and permission-gated. Support current Chrome, Safari, Firefox and Edge. Target WCAG 2.2 AA, including keyboard access, visible focus, semantic controls, appropriate contrast, applicable motion safeguards and meaningful alternatives for canvas/WebGL. Fullscreen and unsupported APIs must degrade safely.

## Verification and maintainability
ESLint, Prettier, strict types and essential automated tests. Proposed tests: registry validation, published-only selection, deep links, control states, preference behavior, loading errors and navigation cleanup. Use Lighthouse per experiment and monitor CWV when field data is available. Manually check responsive, accessibility and visual behavior; automated scores alone do not establish compliance. Establish size/performance budgets from early measurements rather than inventing arbitrary ceilings. Keep a concise decision log and document scaffolding; do not introduce Storybook or a large UI framework without a reason.
