### Inspiration

A single monumental typographic object: 2O27. The O is a clock of the heavens, with the Christian cross as its symbolic center. Inspired by the creation imagery in Genesis 1, historical celestial spheres, astronomical instruments, tropical zodiac symbolism, and astrotheological traditions. Christmas begins the journey with a gold pulse; the civil New Year receives fireworks. No institutional affiliation is implied.

### Technique

React hosts an SVG instrument and a Canvas particle layer. One shared UTC clock drives the Sun, Moon, classical planets, selected stars, tropical signs, and Northern Hemisphere seasons. Position estimates use a low-precision geocentric ephemeris: JPL Table 1 planetary elements, lunar perturbations, light-time correction, and approximate precession of catalogue stars. This is an Earth-centered angular diagram, not a physical model of Earth's shape or a scale drawing. Tropical zodiac sectors are not astronomical constellation boundaries. The star sample omits proper motion. The instrument is offline, approximate, and not appropriate for navigation or precision observing.

### Notes

- **Reduced motion:** honors the shell preference and OS setting; date changes are immediate, Play steps one day, Christmas uses a static gold accent, and fireworks render as a static display. Live mode updates the present-time reading without accelerated motion.
- **Keyboard / SR:** Tab to the clock, luminaries, zodiac, seasonal markers, planets, stars and controls. Clock arrows step one day (Shift: 30 days); Enter/Space plays or pauses. Moon Enter/Space advances to the next principal phase. Native range inputs and measurements offer alternate exploration. The dial groups and controls have accessible labels.
- **Pause:** Play/Pause stops accelerated time; dragging or using the slider freezes the selected date. Now returns to real time. Celebrations end automatically in under five seconds.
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
