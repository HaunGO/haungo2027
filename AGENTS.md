# HaunGo.net

HaunGo.net is an evolving exhibition of identity and the portfolio piece itself: a quiet, accessible shell around isolated visual worlds, each built around the name HaunGo.

Read `docs/PRD.md` first, then `docs/ARCHITECTURE.md`, `docs/CREATIVE_DIRECTION.md`, `docs/ROADMAP.md` and `docs/DECISIONS.md`. `docs/EXPERIMENTS.md` is the private creative backlog; never expose it as site content.

## Principles

- Maximum creativity, minimum unnecessary complexity. Avoid generic portfolio aesthetics.
- Shared UI is disciplined and consistent; experiments are unrestricted visual worlds.
- Prefer native techniques. Use GSAP or heavier libraries only when they earn their weight, and load them only with the experiment that needs them.
- Responsive, accessible (WCAG 2.2 AA) and efficient by design. Verify behavior; do not merely claim it.
- Work in small, approved slices. Record real decisions in `docs/DECISIONS.md` and keep the PRD and backlog current.
- Avoid new dependencies, services and abstractions unless justified.

## Guardrails

- No pushes, merges, previews, award submissions, public repository changes or paid services without explicit authorization.
- Always use the HaunGO GitHub account for every commit, push, merge and deploy here. Never use any other signed-in account, even if it is the active one in `gh`. For `gh` commands, set `GH_TOKEN="$(gh auth token --user HaunGO)"` on that command rather than switching the active account.
- `main` is the single source of truth and deploys to haungo.net through Vercel. Start new work from `main`.

## Commands

| Command            | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| `npm run dev`      | Dev server at http://localhost:5173                           |
| `npm run check`    | Typecheck, lint, format check, unit tests and build           |
| `npm run e2e`      | Playwright and axe across Chromium, Firefox, WebKit and sizes |
| `npm run previews` | Regenerate archive thumbnails                                 |

## Map

- `src/app`: router, shell layout, preferences, preloader controller, focus and announcements
- `src/components`: shared UI; `/styleguide` renders these real components
- `src/experiments`: the registry and one folder per experiment (scaffold steps in `README.md`)
- `src/pages`: archive, about, styleguide and not found
- `src/styles`: design tokens and base styles
- `e2e`: Playwright specs and fixtures
