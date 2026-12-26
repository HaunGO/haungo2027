### Inspiration

006 Gilded Wordmark starts from an approved ornamental HAUNGO.net sculpture: antique gold, interlocking classical letters, and a small circular period, sitting on black.

### Technique

The gold is treated as one connected body of metal. A small script measures how long molten gold would take to travel through it from the foot of the H, running faster along the middle of each stroke than along its edges. That gives every pixel an arrival time, stored in a small map.

A WebGL shader reads the map and GSAP moves time forward. A thin line of light traces the centre of the whole wordmark, from the H through to the O and down its tail into `.net`, and the letters swell outward from that line. Raised leaves fill before the recesses behind them, the front cools from bright to antique gold, and one glint retraces the path. The dot is the only separate piece, so it lands last.

Once the gold has settled, a mouse, pen or finger carries a light across it. The shader reads the strokes as rounded and the artwork's own brightness as carved depth, so highlights slide over the leaves and edges while the metal farther away falls into shade. Fine grains in the gold glitter as it passes. Now and then a carved peak catches it and flares into a small star whose rays split into color; each peak has its own catching point and needs time to recover, so flares stay rare. Three of them also mark the end of the pour. When the pointer leaves, the light goes out and the approved still returns.

### Notes

- With reduced motion, the finished gold wordmark appears immediately and the pointer light and sparkles are off.
- If WebGL or the arrival map is unavailable, the finished still appears instead.
- Screen readers hear "HAUNGO.net, ornate gold wordmark."
- DialKit is not in this project, so no extra control stack was added. Replay remounts the world through the existing rail.
- Implementation: `src/experiments/006/`. The approved PNG is kept untouched. `tools/build-maps.py` derives the transparent master and the arrival map from it. The gold keeps its exact approved pixels; the near-black background around it becomes transparent.

### Credits

Artwork and direction by Brandon Haun.
