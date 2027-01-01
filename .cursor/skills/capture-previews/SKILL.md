---
name: capture-previews
description: Regenerates HaunGo.net Gallery preview stills. Use when asked to capture, recapture, or refresh piece previews, thumbnails, or preview.jpg files.
---

# Capture previews

Gallery cards use `preview.jpg` and `preview-sm.jpg` from each piece folder.

## Default stills

Run `npm run previews`. Capture writes the default rest-frame stills and skips any folder that contains `preview.authored`.

## Authored stills

To keep a chosen frame, replace `preview.jpg` and add an empty `preview.authored` file so later captures leave it alone. `preview-sm.jpg` is still derived from that still.

## After capture

Confirm the Gallery at `/archive` shows the new frames. Do not overwrite an authored still unless asked.
