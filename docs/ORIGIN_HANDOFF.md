# Origin (000) — session handoff

**Branch:** `rebirth` (local; no push/deploy without explicit authorization per ADR-020)  
**Last updated:** 2026-12-13  
**Audience:** Next agent session continuing **000 Origin** typography + GSAP work

Read `docs/PRD.md`, `docs/ARCHITECTURE.md`, `AGENTS.md`, then this file. Platform motion policy lives in `docs/GSAP.md` (Styleguide **Addendum 01**). Record new product decisions in `docs/DECISIONS.md` (see **ADR-021**).

---

## Current state (what ships in the experiment)

Origin is the **Georgia HTML/CSS** HAUNGO.net lockup—not the SVG lockup.

| Concern | Implementation |
| --- | --- |
| Entry | `src/experiments/origin/index.tsx` renders `TypographyLockup` inside `origin.module.css` `.world` |
| Markup | Split spans: capitals `H`–`O`, then `.tld` with `dot` and `net` (`data-letter` on each draggable piece) |
| Intro | Staggered elastic **assembly** from scatter poses (skipped when `reducedMotion`) |
| Interaction | **Draggable** letters; neighbor **pull** via `quickTo`; elastic **snap-back** after a real drag |
| Clicks | **Inert** — no DOM reorder, no global elastic wiggle on tap |
| Replay | `meta.capabilities.intro: true` remounts the stage (`StageBoundary` replay key) and reruns intro |
| Settled | Lockup root gets `data-settled="true"` when assembly finishes and drag is enabled (e2e waits on this) |

### User-visible behavior

1. First load (motion allowed): letters fade/scatter in, settle, then become draggable.  
2. Drag a letter ≥ ~4px: neighbors follow lightly; release triggers elastic return for touched glyphs.  
3. Click / tap without meaningful movement: nothing animates; layout stays stable.  
4. Reduced motion: letters appear at rest; drag still works; no scatter intro.

---

## GSAP Styleguide Addendum 01 alignment

Addendum 01 (summarized in `docs/GSAP.md`) treats GSAP as a **first-class** creative tool with:

- **Per-experiment plugin loading** — Origin registers only `Draggable` via `registerOriginGsap()`; no global GSAP plugin dump at app bootstrap.
- **`@gsap/react` `useGSAP`** — scoping and cleanup tied to React refs (`TypographyLockup`, Motion Lab).
- **Living Motion Lab** on `/styleguide` — specimens teach the same APIs as production worlds.
- **Named timing/easing** — `src/experiments/origin/gsap/constants.ts` (`ORIGIN_DURATION`, `ORIGIN_EASE`).

**ADR-021** supersedes the older “static Origin” note in ADR-019: Origin is interactive GSAP typography, not CSS-only.

---

## Typography vs SVG (decision)

| Path | Status |
| --- | --- |
| **Georgia text + CSS** | **Active** — faithful tracking, `.net` tuck, phone nudge (`origin.module.css`) |
| **Hybrid SVG lockup** | **Parked** — files remain for a future slice; do not wire back into `index.tsx` without an explicit request |

**Why we stayed on text:** The live mark must match the original haungo.net Georgia lockup. SVG was explored for paint-order / z-index control during drag; the team **set SVG aside again** after parity and interaction issues. The SVG scaffold is intentionally preserved, not deleted.

**Do not** use `paintStack` / `appendChild` on the typography lockup — it rips letters out of `.capitals` / `.tld` and scrambles the word on press (see bug fixes below).

---

## Bug fixes (2026-12-13) — read before touching drag

### 1. `paintStack` DOM reordering on click

- **Symptom:** Clicking a letter made characters appear to swap or “change” — word order broke visually.  
- **Cause:** `createLetterDraggers` `onPress` called `paintStack.appendChild(node)` with `paintStack: lockup`. That moved inline letter spans to the end of the lockup root, outside their original groups.  
- **Fix:** Removed `paintStack` from `TypographyLockup`. Option remains in `drag.ts` **for SVG only** (`OriginSvgLockup`).

### 2. Elastic snap on every click

- **Symptom:** Light click triggered elastic motion on all letters.  
- **Cause:** `onRelease` always ran `gsap.to([node, ...allPeers], …)` with neighbor pull even for zero movement.  
- **Fix:** `DRAG_COMMIT_PX` (4px) in `drag.ts` — neighbor pull only after real drag; snap-back only for glyphs that moved; clicks reset quietly if needed.

### 3. Other hardening

- `markSettled` uses explicit `x/y/rotation: 0` instead of `clearProps: 'transform'`.  
- `user-select: none` on `.lockup` / `.letter` to avoid text selection on press.

---

## Key file map

### Production typography path (active)

| File | Role |
| --- | --- |
| `src/experiments/origin/index.tsx` | Experiment shell; mounts `TypographyLockup` |
| `src/experiments/origin/TypographyLockup.tsx` | Markup, `useGSAP` lifecycle, assembly → drag handoff |
| `src/experiments/origin/origin.module.css` | World stage, Georgia lockup, letter/drag cursors, responsive rules |
| `src/experiments/origin/typographyMotion.ts` | `TYPO_LETTER_ORDER`, `TYPO_ASSEMBLY_START`, typography `neighborPull` (8 pieces: dot + net) |
| `src/experiments/origin/meta.ts` | Registry meta, `capabilities.intro`, control colors |
| `src/experiments/origin/info.md` | Public-facing technique copy (HTML/CSS + GSAP) |

### GSAP modules (`src/experiments/origin/gsap/`)

| File | Role |
| --- | --- |
| `register.ts` | One-time `Draggable` registration for Origin chunk |
| `constants.ts` | Shared durations and eases |
| `assembly.ts` | `createAssemblyTimeline` — accepts optional `AssemblyMotion` profile (typography vs SVG orders) |
| `drag.ts` | `createLetterDraggers` — `Draggable`, `quickTo` neighbors, elastic snap, optional `paintStack` (SVG) |

### Parked / reference (do not wire to `index.tsx` without intent)

| File | Role |
| --- | --- |
| `src/experiments/origin/OriginSvgLockup.tsx` | Injected `lockup-mark.svg`, SVG assembly + drag with `paintStack: #origin-letters` |
| `src/experiments/origin/OriginLockup.tsx` | Older fusion/warp prototype (opacity + `origin-warp` filter) |
| `src/experiments/origin/letterLayout.ts` | SVG viewBox clip metadata, `LETTER_ORDER` (10 glyphs: dot, n, e, t split), assembly poses |
| `src/experiments/origin/assets/lockup-mark.svg` | Silhouette + per-letter clip groups (`#origin-capitals`, `#origin-tld`, `#origin-fusion`) |
| `src/experiments/origin/assets/lockup.svg` | Earlier asset |

### Styleguide Motion Lab

| File | Role |
| --- | --- |
| `src/styleguide/GsapMotionLab.tsx` | Lazy chunk: draggable tile, elastic overshoot slider, snippet panel |
| `src/pages/StyleguidePage.tsx` | Imports lab under **GSAP motion lab** (`/styleguide`) |

### Docs

| File | Role |
| --- | --- |
| `docs/GSAP.md` | Addendum 01 platform notes + Origin summary |
| `docs/DECISIONS.md` | ADR-019 (first experiment), ADR-021 (GSAP platform) |

---

## Motion architecture (typography)

```
TypographyLockup (useGSAP)
  ├─ letterNodes() → 8 HTMLElements via data-letter
  ├─ createAssemblyTimeline(letters, enableDrag, TYPO_ASSEMBLY_MOTION)
  │     └─ gsap/assembly.ts — staggered fromTo per TYPO_ASSEMBLY_START
  └─ enableDrag → createLetterDraggers(letters, { order, neighborPull })
        └─ gsap/drag.ts — Draggable + quickTo neighbors + conditional snap
```

**Dual motion profiles:** `assembly.ts` / `drag.ts` default to `letterLayout` (SVG ten-glyph order). Typography passes `TYPO_*` constants explicitly so both worlds can coexist in one bundle without forking core GSAP helpers.

---

## Testing & verification

| Command | Purpose |
| --- | --- |
| `npm run dev` | Manual pass at `/origin` — intro, drag, click inertness, Replay |
| `npm run check` | Typecheck, lint, format, unit tests, production build |
| `npm run e2e` | Playwright + axe (six projects) |

**E2e notes:**

- `e2e/layout.spec.ts` — rail vs lockup overlap (uses `getByRole('img', { name: 'HaunGo.net' })`).
- Full-page **pixel parity** vs `e2e/fixtures/legacy-origin.html` is **`test.skip`** — full shell vs isolated legacy body drifts; re-enable with lockup-region crop if needed.
- Lockup `data-settled="true"` is on the **typography** `.lockup` div (not the SVG root).

---

## Parked backlog (explicitly not this slice)

1. **SVG lockup as primary render** — hybrid silhouette + clip paths; swap via `index.tsx` only when requested.  
2. **True per-character SVG paths** — replace clip + `<use>` with independent paths for fusion, warp, and reliable z-index without DOM reorder tricks.  
3. **Fusion mode** — `OriginLockup.tsx` / `#origin-fusion` + `origin-warp` displacement; mouse-driven warp was deferred.  
4. **Typography z-index on overlap** — HTML text has weak stacking; SVG paths or careful layering strategies needed if hover/drag overlap polish returns.  
5. **Pixel e2e** — restore comparison after cropping to lockup or matching shell chrome.  
6. **Optional cleanup** — `TypographyLockup` vs unused CSS classes at bottom of `origin.module.css` (`.mark` rules kept for SVG specimen).

---

## Dependencies

- `gsap` + `@gsap/react` in `package.json` (Origin experiment chunk pulls `Draggable` subpath).  
- Do not add GSAP plugins globally in `src/app` without justification.

---

## Commands reminder

```bash
npm run dev      # http://localhost:5173/origin
npm run check
npm run e2e
```

**Guardrails:** No git push/merge/deploy without user authorization. Work on `rebirth`. Do not expose `docs/EXPERIMENTS.md` as site content.

---

## Suggested next steps (when user picks up Origin again)

1. Manually verify drag overlap aesthetics on tight Georgia overlaps (no SVG yet).  
2. If z-index returns as a requirement, plan **per-glyph SVG paths** + `paintStack` on `#origin-letters` (not on typography DOM).  
3. Expand Motion Lab with Origin-adjacent specimens (e.g. stagger builder, neighbor falloff) if teaching parity matters.  
4. Update `ARCHITECTURE.md` bundle table if Origin chunk size shifts materially (GSAP + Draggable ~105 kB gzip chunk shared with lab lazy load pattern).