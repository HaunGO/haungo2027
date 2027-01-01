---
name: capture-previews
description: Regenerates HaunGo.net Gallery preview stills. Use when asked to capture, recapture, or refresh piece previews, thumbnails, or preview.jpg files.
---

# Capture previews

Gallery and Archive cards use `preview.jpg` and `preview-sm.jpg` from each piece folder.

## Default stills

Run `npm run previews`. Capture poses each piece so the still shows its visual interaction, and skips any folder that contains `preview.authored`.

## Authored stills

To keep a chosen frame, replace `preview.jpg` and add an empty `preview.authored` file so later captures leave it alone. `preview-sm.jpg` is still derived from that still.

## After capture

Confirm the Gallery at `/gallery`, the Archive at `/archive` and the Lab at `/lab` show the new frames. Do not overwrite an authored still unless asked.
