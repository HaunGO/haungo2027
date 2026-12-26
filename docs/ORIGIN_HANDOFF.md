# Origin (000) — session handoff

**Branch:** `rebirth` (local; no push/deploy without explicit authorization per ADR-020)  
**Last updated:** 2026-12-16  
**Audience:** Next agent session continuing **000 Origin** SVG path + GSAP work

Read `docs/PRD.md`, `docs/ARCHITECTURE.md`, `AGENTS.md`, then this file. Platform motion policy lives in `docs/GSAP.md` (Styleguide **Addendum 01**). Record new product decisions in `docs/DECISIONS.md` (see **ADR-021**, **ADR-022**).

---

## Current state (what ships in the experiment)

Origin is **font-independent Georgia Bold SVG paths**, grouped as the word HAUNGO, the dot, and net. The HTML/CSS span lockup is parked.

| Concern | Implementation |
| --- | --- |
| Entry | `src/experiments/origin/index.tsx` renders `OriginSvgLockup` inside `origin.module.css` `.world` |
| Markup | `assets/lockup-letters.svg` — one `<path class="origin-letter">` per glyph (`H–O`, `dot`, `n`, `e`, `t`); `#origin-outline` is a hidden compound path of those same commands (for a rest-pose swap) |
| Intro | Staggered elastic **assembly** from scatter poses (skipped when `reducedMotion`) |
| Interaction | A **100px** pointer hit gathers the real letter paths into `#origin-goo` (`gsap/goo.ts`). They swell, lean in, and merge. No mask, no dragging |
| Overlap | Letters stay in their groups; **no** `paintStack` / `appendChild` |
| Clicks | **Inert** — no DOM reorder, no drag |
| Fusion | Double-click, pinch, or ctrl-wheel; mouse-driven warp. Fusion clears the goo |
| Replay | `meta.capabilities.intro: true` remounts the stage (`StageBoundary` replay key) and reruns intro |
| Settled | Host `.mark` gets `data-settled="true"` when assembly finishes (e2e waits on this) |
| Liquid | Letters inside the hit are moved into the goo filter. Outside it, and at rest, they are unfiltered vectors in their original groups |
| Keyboard | The lockup is not a tab stop (`role="img"`). Arrow keys move between experiments, not the letters |

### User-visible behavior

1. First load (motion allowed): letters fade/scatter in and settle sharp.
2. Move the pointer near the letters: the ones inside a disc about 100px wide start a little gooey and ease toward a heavy melt as the pointer gets closer. The rest stay sharp. Move away and that melt eases off over a couple of seconds, slow at the start and the end, before the letters go home.
3. Click / tap: nothing drags. A touch does not turn the lockup gooey.
4. Double-click (or pinch / ctrl-wheel): letters fuse; the pointer warps the fused mark. Goo stays off in that mode.
5. Reduced motion: letters appear at rest; no scatter intro; no goo filter; fusion warp is skipped.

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
| `src/experiments/origin/OriginSvgLockup.tsx` | Injects paths, `useGSAP` assembly → hover goo, fusion |
| `src/experiments/origin/assets/lockup-letters.svg` | Per-character paths + fused copies + `origin-warp` + `#origin-goo` + `#origin-outline-path` |
| `src/experiments/origin/gsap/assembly.ts` | Staggered intro; SVG passes `SVG_ASSEMBLY_MOTION` |
| `src/experiments/origin/gsap/drag.ts` | Parked with `TypographyLockup`. The live mark does not import it |
| `src/experiments/origin/gsap/goo.ts` | Gathers live letter paths into the goo filter while they are inside the pointer hit |
| `src/experiments/origin/gsap/fusion.ts` | Fusion mode, warp, gesture/keyboard toggle |
| `src/experiments/origin/letterLayout.ts` | Ten-glyph order, neighbor pull, pixel assembly poses |
| `src/experiments/origin/TypographyLockup.tsx` | Parked HTML/CSS lockup |
| `src/experiments/origin/OriginLockup.tsx` | Parked earlier fusion prototype |

---

## Combined outline (in progress)

`#origin-outline` / `#origin-outline-path` is a sibling of `#origin-lockup` (`opacity: 0`, no pointer events). Its `d` is the original letter commands concatenated in lockup order, `fill-rule="nonzero"`. That is the exact same geometry as the glyphs, so a filled rest-pose swap matches the letter union. Do **not** replace it with a Skia PathOps rebuild — float32 reconstruction shifts even non-overlapping edges and the silhouette no longer matches at the transition.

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
