# HaunGo.net

HaunGo.net is the site: a quiet, accessible shell around isolated pieces, each built around the name HaunGo. The site itself is the portfolio.

Read `docs/PRD.md` first, then `docs/ARCHITECTURE.md`, `docs/CREATIVE_DIRECTION.md`, `docs/ROADMAP.md` and `docs/DECISIONS.md`. `docs/PIECES.md` is the private creative backlog; never expose it as site content.

## Vocabulary

- **site**: HaunGo.net as a whole
- **piece**: one work
- **Gallery**: the published showcase (`/gallery`)
- **Archive**: every registered piece, published and lab (`/archive`)
- **Lab**: unfinished pieces (`/lab`)
- **Local**: development-only nav for Archive, Lab and Styleguide
- **catalogue**: numbered list `000`–`008`
- **lab** / **published**
- **shell**, **stage**, **dock**
- **wordmark**: the default HAUNGO.net logo and SVG
- **template**: `_template`
- **info**: `/:slug/info`
- **preview**: collection still of the piece’s interaction
- **autoplay**: optional automatic touring

Do not use experiment, world, lockup, exhibition, laboratory, Shuffle, or control rail in living docs, UI, code, or prompts.

## Principles

- Maximum creativity, minimum unnecessary complexity. Avoid generic portfolio aesthetics.
- Shared UI is disciplined and consistent; pieces are unrestricted.
- Prefer native techniques. Use GSAP or heavier libraries only when they earn their weight, and load them only with the piece that needs them.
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
| `npm run previews` | Regenerate Gallery thumbnails                                 |

## Map

- `src/app`: router, shell layout, preferences, preloader controller, focus and announcements
- `src/components`: shared UI; `/styleguide` renders these real components
- `src/pieces`: the registry and one folder per piece (scaffold steps in `README.md`)
- `src/pages`: Gallery, Archive, Lab, about, styleguide and not found
- `src/styles`: design tokens and base styles
- `e2e`: Playwright specs and fixtures
