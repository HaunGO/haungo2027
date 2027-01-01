### Inspiration

A single monumental typographic object: 2O27. The O is a clock of the heavens, with the Christian cross as its symbolic center. Inspired by the creation imagery in Genesis 1, historical celestial spheres, astronomical instruments, tropical zodiac symbolism, and astrotheological traditions. Christmas begins the journey with a gold pulse; the civil New Year receives fireworks. No institutional affiliation is implied.

### Technique

React hosts an SVG instrument and a Canvas particle layer. One shared UTC clock drives the Sun, Moon, classical planets, selected stars, tropical signs, and Northern Hemisphere seasons. Position estimates use a low-precision geocentric ephemeris: JPL Table 1 planetary elements, lunar perturbations, light-time correction, and approximate precession of catalogue stars. This is an Earth-centered angular diagram, not a physical model of Earth's shape or a scale drawing. Tropical zodiac sectors are not astronomical constellation boundaries. The star sample omits proper motion. The instrument is offline, approximate, and not appropriate for navigation or precision observing.

### Notes

- **Reduced motion:** honors the shell preference and OS setting; date changes are immediate, play steps one day, Christmas uses a static gold accent, and fireworks render as a static display. Live mode updates the present-time reading without accelerated motion.
- **Start:** the year opens still. Tap or click the piece, or press Enter/Space on the clock, to start the timeline. The O gives a brief gold wake, quieter than the Christmas glory. Fireworks then repeat. Replay returns to that waiting state.
- **Time:** the date under the wordmark is the place on the 2027 timeline. Drag the Sun to walk the year. Drag the Moon to walk the month, faster. The two bodies keep their different speeds.
- **Touch:** phone and tablet taps start the year from the cue, the year, or the wordmark. Pause or restart fireworks on the 7, pulse Christmas on the cross, and seek signs, seasons, planets and stars. A finger near a mark selects that mark. Drag the Sun or Moon with a larger touch target, or drag the outer Zodiac ring to move through time. A chosen sign lights in place.
- **Zodiac:** the twelve tropical signs sit on a larger gold ring in the O. Hover, focus, tap, or drag the ring to light the sign under the pointer. The glyphs stay put.
- **Keyboard / SR:** Tab to the clock, the 7, luminaries, zodiac, seasonal markers, planets and stars. Clock arrows step one day (Shift: 30 days); Enter/Space starts or pauses. The 7 starts the year, then pauses or restarts the fireworks. Moon arrows also step one day. The dial, 7 and bodies have accessible labels.
- **Pause:** Enter/Space on the clock stops accelerated time; dragging the Moon, Sun or dial freezes the selected date. Tap or click the 7, or press Enter/Space on it, to pause or restart the repeating fireworks. Christmas glory still ends automatically in under five seconds.
- **Date range:** December 25, 2026 00:00 UTC through December 31, 2027 23:59:59.999 UTC. Fireworks follow the viewer's local civil midnight; ordinary clock coordinates remain UTC.
- No eclipse effect or audio. Christmas is the primary symbolic celebration.

### Credits

Concept and art direction: Brandon Haun / HaunGo.net. Original implementation developed collaboratively with ChatGPT. Canonical wordmark supplied by the HaunGo.net repository at import.

### Source

- [NASA/JPL approximate planetary positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html)
- [Paul Schlyter — Computing planetary positions](https://www.stjarnhimlen.se/comp/ppcomp.html)
- [SIMBAD astronomical database](https://simbad.cds.unistra.fr/simbad/)
- [USNO Moon phases](https://aa.usno.navy.mil/data/MoonPhases)
- [USNO seasons](https://aa.usno.navy.mil/data/Earth_Seasons)
- Genesis 1:1–18 (symbolic inspiration).
