# 008 NASA handoff

**Goal:** finalize 008 NASA at `/008`. Create a new branch from `main` (`c0f0bec`) and keep the work scoped to this experiment.

## Current state

- Lab piece, live at `/008` but hidden from the Gallery, Random and refresh.
- Original SVG homage to the NASA insignia: blue disc `#0166B3`, red tongue `#ED1D26`, white tapered orbit, and HAUNGO.NET in custom flared heavy caps.
- The red tongue forks at the tip and waves slowly, like a flag.
- Stars in the disc and the surrounding sky glimmer on a loop and flare under mouse, touch or keyboard focus.
- Pause stops the looping motion. Reduced motion shows the mark at rest.
- No intro and no audio.

## Files in `src/experiments/008/`

- `Nasa.tsx`: scene, layering and interaction
- `lettering.ts`: the HAUNGO.NET glyphs
- `geometry.ts`: disc, orbit and curve helpers
- `tongue.ts`: the animated red tongue
- `stars.ts`: star placement
- `experiment.module.css`, `meta.ts`, `info.md`

## Keep

- The overall composition and the slow, forked tongue.
- Glimmering, interactive stars.
- HAUNGO.NET in the mark itself, and the note that the piece is not affiliated with NASA.

## Before publishing

- Confirm the final look and any intro with Brandon.
- Set `status: 'published'` in `meta.ts` and update `src/experiments/registry.test.ts`.
- Check `e2e/keyboard.spec.ts` and `e2e/navigation.spec.ts`, which list the published worlds.
- Regenerate only 008's previews: `npm run previews -- -g "008 preview"`.
- Update `docs/PRD.md`, `docs/EXPERIMENTS.md` and `docs/DECISIONS.md` (ADR-049).

## Checks

- `npm run dev`, then open http://localhost:5173/008.
- `npx eslint src/experiments/008`, `npx tsc -b`, `npx vitest run`, `npm run build`.
- `npm run lint` already fails on 004, which is unrelated.
- No commit, push or merge without Brandon's go-ahead. Use the HaunGO GitHub account.
