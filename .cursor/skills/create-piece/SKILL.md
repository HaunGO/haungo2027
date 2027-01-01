---
name: create-piece
description: Creates a new lab piece from the HaunGo.net template. Use when asked to add, scaffold, or start a new piece, catalogue entry, or lab work.
---

# Create a piece

Follow the scaffold in `README.md`. Use the locked vocabulary in `AGENTS.md`.

## Steps

1. Copy `src/pieces/_template` to `src/pieces/<slug>`. The slug is lowercase and hyphenated, becomes the URL (`/<slug>`), and must not be a reserved route such as `archive`, `gallery`, `lab`, `about` or `styleguide`.
2. Choose the next unused three-digit catalogue number. Never reuse a number.
3. Fill in `meta.ts`: `id`, `slug` matching the folder, `title`, one-line `summary`, `status: 'lab'`, `date`, `capabilities`, and `controls` colors with at least 4.5:1 contrast.
4. Keep the wordmark in the piece unless the brief says otherwise. Build the scene in `index.tsx`. The module receives `soundOn` and `reducedMotion`.
5. Style with a CSS Module only: no `:root`, `html`, `body` or bare element selectors. Prefix any `@font-face` family names. The scene root class is `.scene`.
6. Write `info.md`: inspiration, technique, notes, credits and source.
7. Leave the piece in the lab. Do not publish unless asked.

## After scaffolding

Run `npm run check`. Use `verify-piece` before calling the work done.
