---
name: publish-piece
description: Publishes a lab piece into the HaunGo.net Gallery after it meets the quality bar. Use when asked to publish a piece, ship a catalogue entry, or change status to published.
---

# Publish a piece

Publish only when asked. Use the locked vocabulary in `AGENTS.md`.

## Quality bar

Read `docs/CREATIVE_DIRECTION.md`. A piece is ready when the concept is distinctive, the typography is intentional, the interaction serves the idea, and the work is responsive, accessible and snappy.

## Steps

1. Confirm the piece is in `src/pieces/<slug>/` with complete `meta.ts` and `info.md`.
2. Capture Gallery stills with `capture-previews`. Keep a chosen still only with `preview.authored`.
3. Set `status: 'published'` in `meta.ts`.
4. Update living docs if the published catalogue changed: `docs/PRD.md`, `docs/ROADMAP.md`, and `docs/ARCHITECTURE.md` when the baseline facts change.
5. Record the decision with `record-decision` when the publish is a real project choice.
6. Run `npm run check` and `npm run e2e`. Use `verify-piece` for the interactive checks.

Lab pieces stay out of the Gallery and random entry. They remain on the Archive and the Lab. Previous and Next still walk every piece in catalogue order.
