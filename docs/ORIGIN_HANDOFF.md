# Origin (000) — session handoff

**Branch:** `rebirth` (local; no push/deploy without explicit authorization per ADR-020)  
**Last updated:** 2026-12-13  
**Audience:** Next agent session continuing **000 Origin** SVG path + GSAP work

Read `docs/PRD.md`, `docs/ARCHITECTURE.md`, `AGENTS.md`, then this file. Platform motion policy lives in `docs/GSAP.md` (Styleguide **Addendum 01**). Record new product decisions in `docs/DECISIONS.md` (see **ADR-021**, **ADR-022**).

---

## Current state (what ships in the experiment)

Origin is **font-independent Georgia Bold SVG paths**, grouped as the word HAUNGO, the dot, and net. The HTML/CSS span lockup is parked.

| Concern | Implementation |
| --- | --- |
| Entry | `src/experiments/origin/index.tsx` renders `OriginSvgLockup` inside `origin.module.css` `.world` |
| Markup | `assets/lockup-letters.svg` — one `<path class="origin-letter">` per glyph (`H–O`, `dot`, `n`, `e`, `t`) |
| Intro | Staggered elastic **assembly** from scatter poses (skipped when `reducedMotion`) |
| Interaction | **Draggable** paths; neighbor **pull** via `quickTo`; elastic **snap-back** after a real drag |
| Overlap | CSS `z-index` on `[data-dragging]`; **no** `paintStack` / `appendChild` |
| Clicks | **Inert** — no DOM reorder, no global elastic wiggle on tap |
| Fusion | Double-click, pinch, or ctrl-wheel; Shift+Enter from the focused lockup; Escape resets; mouse-driven warp |
| Replay | `meta.capabilities.intro: true` remounts the stage (`StageBoundary` replay key) and reruns intro |
| Settled | Host `.mark` gets `data-settled="true"` when assembly finishes and drag is enabled (e2e waits on this) |

### User-visible behavior

1. First load (motion allowed): letters fade/scatter in, settle, then become draggable.
2. Drag a letter ≥ ~4px: neighbors follow lightly; release triggers elastic return for touched glyphs.
3. Click / tap without meaningful movement: nothing animates; layout stays stable.
4. Double-click (or pinch / ctrl-wheel): letters fuse; drag on the fused mark warps it.
5. Reduced motion: letters appear at rest; drag still works; no scatter intro; fusion warp is skipped.

---

## Typography vs SVG (decision)

| Path | Status |
| --- | --- |
| **Georgia Bold SVG paths** | **Active** — font-independent, grouped HAUNGO / dot / net (`lockup-letters.svg`) |
| Georgia HTML/CSS spans | Parked — `TypographyLockup.tsx` remains as a visual reference |
| Hybrid clip silhouette | Parked — `lockup-mark.svg` / `OriginSvgLockup` no longer injects it |

**ADR-022:** the live mark matches the Georgia lockup using TrueType outlines, not live system text. Do **not** use `paintStack` / `appendChild` to raise glyphs.

---

## Key file map

| File | Role |
| --- | --- |
| `src/experiments/origin/index.tsx` | Experiment shell; mounts `OriginSvgLockup` |
| `src/experiments/origin/OriginSvgLockup.tsx` | Injects paths, `useGSAP` assembly → drag, fusion |
| `src/experiments/origin/assets/lockup-letters.svg` | Per-character paths + fused copies + `origin-warp` |
| `src/experiments/origin/gsap/assembly.ts` | Staggered intro; SVG passes `SVG_ASSEMBLY_MOTION` |
| `src/experiments/origin/gsap/drag.ts` | `Draggable`, `quickTo`, elastic snap (no `paintStack`) |
| `src/experiments/origin/gsap/fusion.ts` | Fusion mode, warp, gesture/keyboard toggle |
| `src/experiments/origin/letterLayout.ts` | Ten-glyph order, neighbor pull, pixel assembly poses |
| `src/experiments/origin/TypographyLockup.tsx` | Parked HTML/CSS lockup |
| `src/experiments/origin/OriginLockup.tsx` | Parked earlier fusion prototype |

---

## Testing & verification

```bash
npm run dev      # http://localhost:5173/origin
npm run check
npm run e2e
```

**E2e notes:**

- `e2e/layout.spec.ts` — rail vs lockup overlap; lockup-crop pixel compare vs `e2e/fixtures/legacy-origin.html` (Georgia HTML). Rasterization of paths vs text is not 0%; the test bounds that delta.
- Lockup `data-settled="true"` is on the **host** `.mark` div (`role="img"`).

**Guardrails:** No git push/merge/deploy without user authorization. Work on `rebirth`. Do not expose `docs/EXPERIMENTS.md` as site content.
