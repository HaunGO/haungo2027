# HaunGo.net — One name, many pieces
**Living PRD · v1.2 · December 2026**  
**Status:** Foundation built; the live catalogue is 000 Start through 009 2O27 — The Sky Clock (ADR-073). `/` opens 009, and a piece refresh returns there until further notice (ADR-074). Origin stays in the tree and off the registry (ADR-030, ADR-034, ADR-046). New pieces start from the `_template` wordmark kit (ADR-047). Start’s intro speaks the name in words, gathers the letters into the wordmark, then lets the pointer spread and close them by its distance from the center (ADR-048, ADR-051). Vocabulary is locked in ADR-056, ADR-058 and ADR-059. See DECISIONS.md.

## 1. Vision
HaunGo.net is a site of personal identity through typography, art, interaction, parody and creative coding. The site itself is the portfolio.

Present Brandon Haun as a creative developer, technologist, frontend engineer and independent digital artist. Build toward the quality of Awwwards, The FWA and CSS Design Awards, while keeping the experience original, efficient and technically restrained. Recognition is an ambition, not a launch dependency.

**Make the simple extraordinary. One identity. Infinite interpretations. Complexity must be earned.**

## 2. Experience
- Open the home page on 009 2O27 — The Sky Clock. A piece refresh returns there until further notice. Random still opens another published piece. Direct piece links open their intended work.
- Every piece is its own composition. HaunGo must appear somewhere, including abstract interpretations, capitalization variants and optional `.net`. No fixed palette, typography or required animation technique.
- Persistent, minimal, accessible navigation: a centre hub with the catalogue title then the dock (Previous, Replay, Random, Next, Gallery). Replay and Random share one filled capsule, plus info and sound toggle where applicable. Design for touch first. Pieces may restyle the controls without changing their semantics or discoverability.
- Manual navigation by default; optional autoplay. Custom entrance/exit transitions with a simple crossfade fallback.
- Replay restarts the introductory animation, where one exists. Static work is equally valid; hide or disable inapplicable controls.
- Silent by default; optional piece-specific sound effects or audio experiences.
- Compact thumbnail Gallery (`/gallery`) of published pieces, an Archive (`/archive`) of every registered piece, and a Lab (`/lab`) of unfinished pieces. The live header is the wordmark at top-left and Wut? at top-right (the About page), on pieces and pages. Gallery is reached from the dock. Local development adds a Local nav with Archive, Lab and Styleguide. Each card is an interaction still with its catalogue number and title; dates and descriptions live in the info view. Each piece has a stable shareable URL and an info view covering inspiration, technologies, development insights and GitHub source links where appropriate.
- Dedicated About and Contact section; discreet link to https://brandonhaun.com/.
- Separate Lab for unfinished work; keep it outside the primary random selection and published Gallery, and list it on the Archive and the Lab. Maintain a private creative backlog.

## 3. Shared design system
Provide a public `/styleguide` page: a refined, portfolio-quality living specimen of the actual shared UI. Demonstrate minimal tokens, typography, color, spacing, buttons, icons, navigation, focus/hover/active/disabled states, loading and default transitions, and responsive/accessibility behavior. Use real components, not duplicate mockups. Keep the system lean; pieces can freely depart from its visual language.

## 4. Technical foundation
React + strict TypeScript + Vite; CSS/SCSS, custom properties, CSS Modules and Tailwind CSS. GSAP is the preferred animation library, never mandatory. Independently load pieces and heavy dependencies only when necessary. File-based registry and Markdown documentation; static hosting with automatic previews, preferably GitHub + Vercel. No backend or database without a justified need. ESLint, Prettier, essential tests and a documented piece scaffold. See ARCHITECTURE.md.

## 5. Loading, performance and access
- One signature, lightweight HaunGo preloader, only when meaningful loading occurs; never add artificial waiting. Load only what is immediately necessary. Recover cleanly from loading or feature failures.
- Every piece supports desktop, tablet and mobile; compositions and effects may vary by device. Mouse/pointer, touch/gesture and keyboard; device motion/orientation when creatively appropriate and permissioned.
- Target WCAG 2.2 AA across the site; shared navigation must always be accessible. Provide applicable motion controls, reduced-motion alternatives, focus handling and equivalents for essential visual interactions.
- Support modern Chrome, Safari, Firefox and Edge through feature detection. No legacy browser requirement.
- Evaluate performance per piece using Lighthouse and Core Web Vitals. Aim for good CWV: LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at the 75th percentile when field data is available. Lab testing is not proof of field INP or conformance.

## 6. Launch gate
Target five exceptional pieces, but publish when sufficiently polished rather than meeting a quota. Launch requires original art direction, polished navigation and loading, complete responsive support, and performance/accessibility verification. Confirm direct links, replay, sound controls, transition interruption and piece cleanup; check real browser behavior and essential keyboard/touch flows. Unfinished work stays in the lab.

## 7. Ongoing direction
Maintain this PRD, PIECES.md (creative backlog), and DECISIONS.md (concise architectural decision log). Build in short, focused sessions. Support variants, topical/seasonal releases and new work whenever inspiration strikes.

## 8. Open decisions
Remaining launch pieces beyond 000 Origin, the final shell visual identity (provisional per ADR-018), detailed autoplay timing, deployment/repository setup (local-only per ADR-020) and public promotion/submission strategy are not locked. URL conventions (ADR-012) and the preloader design (ADR-016) were decided on 2026-12-12. Public source repository and formal case study are not required. See CREATIVE_DIRECTION.md for benchmarks; ROADMAP.md for sequencing; HANDOFF.md for agent instructions.
