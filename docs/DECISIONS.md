# Architectural Decision Log
**v1.0 · Initial confirmed decisions**

| ID | Decision | Rationale |
|---|---|---|
| ADR-001 | React + strict TypeScript + Vite | Lean shared shell and maintainable isolated modules |
| ADR-002 | Tailwind, CSS/SCSS, CSS Modules, custom properties; minimal tokens | Consistent shell with unrestricted experiment art direction |
| ADR-003 | GSAP preferred, optional; native and third-party techniques as justified | Creative flexibility without mandatory dependency overhead |
| ADR-004 | File registry + Markdown; static hosting; no backend unless justified | Simple content workflow and portable deployment |
| ADR-005 | Independently lazy-load only required experiments/assets | Keep the entry and navigation snappy |
| ADR-006 | Signature preloader only for meaningful loading | Necessary waits become polished without artificial delays |
| ADR-007 | GitHub + Vercel preferred; automatic preview deployments | Align with existing personal project workflow |
| ADR-008 | Responsive support for every experiment; WCAG 2.2 AA target; modern browsers | Creative work remains usable and professionally credible |
| ADR-009 | Public styleguide of real shared components | Living reference and design-system portfolio demonstration |

Record future decisions with date, context, choice, alternatives and consequences in a few lines. Mark changed decisions superseded instead of silently rewriting history. Suggested implementation details in ARCHITECTURE.md remain proposals until agreed.

## Foundation decisions · 2026-12-12

Approved with the "foundation and the Origin slice" plan.

**ADR-010 · TypeScript 6.0 pinned.** *Context:* TypeScript 7 is current, but typescript-eslint supports only TypeScript below 6.1, and the PRD requires ESLint. *Choice:* `typescript ~6.0.3` in strict mode; ESLint 10 with type-checked typescript-eslint, react-hooks and `eslint-plugin-jsx-a11y-x` (the original jsx-a11y stops at ESLint 9, which no longer gets patches). *Alternatives:* TypeScript 7 with oxlint (the new Vite default, which drops ESLint). *Consequences:* revisit when typescript-eslint supports TypeScript 7.

**ADR-011 · npm, Node 24 and a declared Vercel build.** *Choice:* npm (matches other personal projects); Node 24 LTS via `engines`; `vercel.json` declares the Vite build, the `dist` output, an SPA fallback that excludes `/assets/`, and immutable caching for hashed assets. *Alternatives:* pnpm; relying on dashboard settings, which today serve a static repo root. *Consequences:* previews build the same way on every branch once a push is authorized.

**ADR-012 · URL scheme.** *Context:* the PRD left URL conventions open. *Choice:* experiments live at root slugs (`/origin`); `/:slug/info` opens the information view; pages are `/archive`, `/about` and `/styleguide`. `/` redirects to a random published experiment, skipping the last one seen; the first page load uses a replace redirect so Back never loops, and in-app links push. A test rejects reserved slugs. *Alternatives:* an `/e/:slug` prefix (safer, less shareable); keeping `/` in the address bar (breaks refresh and Back). *Consequences:* refresh keeps the current experiment, visiting `/` again re-rolls, and Shuffle is the in-app re-roll.

**ADR-013 · React Router 8 data mode with React view transitions.** *Choice:* `createBrowserRouter` loaders resolve metadata and lazy-import the experiment before the view changes, newer navigations cancel stale ones, and route error elements handle failures. Crossfades come from React 19.3's `<ViewTransition>`, because React Router 8 deprecates its own `viewTransition` prop. Each page's content has its own boundary with `update="none"` (keyed by slug on the stage), so only page swaps animate: router pending states, Replay, the info dialog and re-renders inside a world never start one. The app first renders after the router's initial load, so the first paint is not a transition either. *Alternatives:* declarative routing with Suspense; a custom history router; one boundary around the outlet, which animated every router update and queued real navigations behind those animations. *Consequences:* the control rail stays outside the boundaries, so its focus survives a swap; browsers without the API swap instantly.

**ADR-014 · File-based experiment registry.** *Choice:* each experiment is a folder `src/experiments/<slug>/` with `meta.ts` (typed, eager, no heavy imports), `index.tsx` (lazy chunk), CSS Modules, `info.md` (compiled to HTML at build time by a local Vite plugin using `marked`) and `preview.jpg`. Folders starting with `_` are ignored. Validation runs in unit tests and at dev startup. *Alternatives:* a hand-maintained array; Markdown frontmatter; MDX. *Consequences:* adding a folder registers an experiment, and no Markdown parser ships to the browser.

**ADR-015 · Experiment lifecycle contract.** *Choice:* experiments receive `{ soundOn, reducedMotion }`. Replay remounts the module through its React `key`, only when `capabilities.intro` is true. Experiments release every loop, timer, listener, observer, media element and WebGL context in effect cleanup. An error boundary around the stage keeps the controls usable, and one guarded reload on `vite:preloadError` recovers from stale deploys. Continuous motion longer than five seconds needs a pause mechanism (WCAG 2.2.2). *Alternatives:* imperative replay handles, to be added only if a heavy experiment needs one. *Consequences:* an `onReady`/progress callback arrives with the first experiment that loads async assets.

**ADR-016 · Signature preloader.** *Choice:* plain HTML/CSS inlined in `index.html`, outside the React root, so it also covers the first JavaScript download. The letters H·A·U·N·G·O light in sequence. It appears only after 400 ms of real waiting (a CSS delay at boot, a timer in the app), has no minimum display time, and fades out over ready content. The app releases it in a layout effect at commit, because React defers passive effects until a view transition finishes. *Alternatives:* a React-only component, which cannot cover the initial download; a generic spinner. *Consequences:* the six letters can later become six real progress steps.

**ADR-017 · Style isolation.** *Choice:* Tailwind, which lives in cascade layers, styles the shell, with tokens in `src/styles/tokens.css`. Experiments use unlayered CSS Modules only: no `:root`, `html`, `body` or bare element selectors, and namespaced `@font-face` families. The stage uses `isolation: isolate` and `contain: layout paint`. *Consequences:* experiment styles beat shell base styles without specificity fights, and an experiment's z-index can never cover the controls. Vite never unloads chunk CSS, so scoping is the guarantee.

**ADR-018 · Shell controls.** *Choice:* an always-visible bottom rail with a caption (number and title, opens Info), then Previous, Next, Shuffle, Replay, Sound, Fullscreen and Archive. Inapplicable controls are hidden. Experiments restyle the rail only through `controls` colors, which are validated to at least 4.5:1. ← and → navigate when focus is outside the stage; there are no single-character shortcuts. Sound is off by default and remembered for the session only. The shell uses system font stacks only. *Consequences:* control names and order never change between worlds.

**ADR-019 · First experiment: 000 Origin.** *Choice:* the typographic HAUNGO.net lockup that was live at haungo.net when the rebirth began, ported faithfully as a static published experiment. *Alternatives considered:* 001 The Upside Down, 002 Type in Motion, 005 Go Play, and a new piece, Overgrowth. *Consequences:* Previous, Next, Shuffle, Replay and Sound stay hidden for now; cross-experiment navigation is tested with fixtures until a second experiment exists.

**ADR-020 · Local-only workflow.** *Choice:* commit on the `rebirth` branch locally. No pushes, previews or merges without explicit authorization; `main` deploys to haungo.net. *Consequences:* the private backlog (`EXPERIMENTS.md`) is committed locally, so decide before the first push whether it may become public.

**ADR-021 · GSAP as creative platform.** *Context:* styleguide addendum 01 treats GSAP as a first-class motion tool, with a living motion lab and experiment-specific plugin loading. *Choice:* document the platform in `docs/GSAP.md`; Origin uses `@gsap/react` `useGSAP`, timelines, `Draggable` and `quickTo`; the styleguide lazy-loads a small GSAP specimen chunk. Load plugins per world, not globally. *Alternatives:* CSS-only Origin; importing every GSAP plugin at bootstrap. *Consequences:* ADR-019’s “static Origin” note is superseded by interactive GSAP typography; more motion lab specimens can grow under `/styleguide#motion` without touching experiments.
