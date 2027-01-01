---
name: verify-piece
description: Verifies a HaunGo.net piece for responsive layout, reduced motion, cleanup, keyboard use, and project checks. Use when asked to verify, QA, or finish a piece, or after creating or publishing one.
---

# Verify a piece

Check behavior. Do not claim a pass without running it.

## Interactive checks

1. Open the piece at `/<slug>` on desktop and a narrow phone width.
2. Confirm the wordmark, scene and dock remain usable, and the page does not scroll sideways.
3. Turn on reduced motion and confirm motion settles or simplifies.
4. Leave the piece and return. Loops, timers, listeners, observers, media and WebGL must clean up.
5. Use the keyboard: skip link, dock, info, Gallery, and any in-piece controls.
6. Open `/<slug>/info` and close it back to the piece.

## Commands

- `npm run check`
- `npm run e2e`

Lab pieces stay reachable by direct URL, Previous/Next, the Archive and the Lab. They stay out of the Gallery and random entry until published.
