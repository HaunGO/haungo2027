// Low-precision, offline ephemeris for artistic sky-clock measurements.
// Planetary elements: NASA/JPL SSD, Approximate Positions of the Planets, Table 1 (1800–2050).
// Lunar orbit and perturbations: Paul Schlyter, Computing planetary positions, sections 4, 6–9.
// Standard reference: mean ecliptic/equinox of date; geocentric positions, not topocentric.
const DAY = 86400000,
  RAD = Math.PI / 180,
  TAU = Math.PI * 2,
  AU_KM = 149597870.7;
const wrap = (a, n = 360) => ((a % n) + n) % n,
  signed = (a) => wrap(a + 180) - 180;
const sin = (a) => Math.sin(a * RAD),
  cos = (a) => Math.cos(a * RAD),
  atan = (y, x) => Math.atan2(y, x) / RAD;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const julian = (ms) => ms / DAY + 2440587.5;
const precession = (ms) => (0.01396968 * (julian(ms) - 2451545)) / 365.25;
const elements = {
  Mercury: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  ],
  Venus: [
    [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  ],
  Earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  Mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  Jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  Saturn: [
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
};
function eccentric(M, e) {
  const m = signed(M) * RAD;
  let E = m;
  for (let k = 0; k < 10; k++) {
    const step = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  return E;
}
function keplerVector(a, e, i, N, w, M) {
  const E = eccentric(M, e),
    x = a * (Math.cos(E) - e),
    y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const r = Math.hypot(x, y),
    v = atan(y, x),
    u = v + w;
  return [
    r * (cos(N) * cos(u) - sin(N) * sin(u) * cos(i)),
    r * (sin(N) * cos(u) + cos(N) * sin(u) * cos(i)),
    r * sin(u) * sin(i),
  ];
}
function helio(body, ms) {
  const T = (julian(ms + 69184) - 2451545) / 36525,
    [base, rate] = elements[body];
  const [a, e, i, L, p, N] = base.map((x, k) => x + rate[k] * T);
  return keplerVector(a, e, i, N, p - N, L - p);
}
function spherical(v) {
  const [x, y, z] = v;
  return { lon: wrap(atan(y, x)), lat: atan(z, Math.hypot(x, y)), distance: Math.hypot(x, y, z) };
}
function moonPosition(ms) {
  const d = (ms - Date.UTC(1999, 11, 31)) / DAY;
  const N = 125.1228 - 0.0529538083 * d,
    i = 5.1454,
    w = 318.0634 + 0.1643573223 * d,
    a = 60.2666,
    e = 0.0549,
    M = 115.3654 + 13.0649929509 * d;
  const Ms = 356.047 + 0.9856002585 * d,
    ws = 282.9404 + 4.70935e-5 * d,
    Ls = Ms + ws,
    Lm = M + w + N,
    D = Lm - Ls,
    F = Lm - N;
  const p = spherical(keplerVector(a, e, i, N, w, M));
  p.lon = wrap(
    p.lon -
      1.274 * sin(M - 2 * D) +
      0.658 * sin(2 * D) -
      0.186 * sin(Ms) -
      0.059 * sin(2 * M - 2 * D) -
      0.057 * sin(M - 2 * D + Ms) +
      0.053 * sin(M + 2 * D) +
      0.046 * sin(2 * D - Ms) +
      0.041 * sin(M - Ms) -
      0.035 * sin(D) -
      0.031 * sin(M + Ms) -
      0.015 * sin(2 * F - 2 * D) +
      0.011 * sin(M - 4 * D),
  );
  p.lat +=
    -0.173 * sin(F - 2 * D) -
    0.055 * sin(M - F - 2 * D) -
    0.046 * sin(M + F - 2 * D) +
    0.033 * sin(F + 2 * D) +
    0.017 * sin(2 * M + F);
  p.distance = ((p.distance - 0.58 * cos(M - 2 * D) - 0.46 * cos(2 * D)) * 6378.137) / AU_KM;
  return p;
}
function ephemeris(ms) {
  const moon = moonPosition(ms),
    earth = helio('Earth', ms),
    pre = precession(ms);
  // Table 1 uses Earth-Moon barycentre. Approximate the Earth's centre using the calculated lunar vector.
  const mlon = moon.lon - pre,
    mr = moon.distance / 82.30056;
  const displacement = [
    mr * cos(mlon) * cos(moon.lat),
    mr * sin(mlon) * cos(moon.lat),
    mr * sin(moon.lat),
  ];
  const geoEarth = earth.map((x, i) => x - displacement[i]);
  const sun = spherical(geoEarth.map((x) => -x));
  sun.lon = wrap(sun.lon + pre);
  const result = { Sun: sun, Moon: moon };
  for (const name of ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']) {
    // One light-time iteration, using Earth at observation time.
    const initial = helio(name, ms).map((x, i) => x - geoEarth[i]);
    const delay = Math.hypot(...initial) * 499.0048 * 1000;
    const p = spherical(helio(name, ms - delay).map((x, i) => x - geoEarth[i]));
    p.lon = wrap(p.lon + pre);
    result[name] = p;
  }
  const elong = wrap(moon.lon - sun.lon);
  moon.phase = elong / 360;
  moon.illuminated = clamp((1 - cos(elong) * cos(moon.lat)) / 2, 0, 1);
  return result;
}
// Selected J2000 equatorial coordinates, rounded to the display precision.
// Catalog references in the in-piece measurement notes.
const stars = [
  ['Aldebaran', 4 + 35 / 60 + 55.239 / 3600, 16 + 30 / 60 + 33.489 / 3600],
  ['Pollux', 7 + 45 / 60 + 18.95 / 3600, 28 + 1 / 60 + 34.316 / 3600],
  ['Regulus', 10 + 8 / 60 + 22.311 / 3600, 11 + 58 / 60 + 1.95 / 3600],
  ['Spica', 13 + 25 / 60 + 11.579 / 3600, -(11 + 9 / 60 + 40.75 / 3600)],
  ['Antares', 16 + 29 / 60 + 24.46 / 3600, -(26 + 25 / 60 + 55.209 / 3600)],
  ['Fomalhaut', 22 + 57 / 60 + 39.046 / 3600, -(29 + 37 / 60 + 20.053 / 3600)],
];
function starPosition(star, ms) {
  const ra = star[1] * 15,
    dec = star[2],
    eps = 23.4392911;
  const x = cos(dec) * cos(ra),
    y = cos(dec) * sin(ra),
    z = sin(dec);
  const p = spherical([x, y * cos(eps) + z * sin(eps), -y * sin(eps) + z * cos(eps)]);
  return { lon: wrap(p.lon + precession(ms)), lat: p.lat, distance: null };
}
function angleAt(ms, object) {
  const e = ephemeris(ms);
  return object === 'Phase' ? wrap(e.Moon.lon - e.Sun.lon) : e[object].lon;
}
// Find a nearby time having the requested longitude. Newton iterations use real angular rates.
function solveAngle(ms, object, target, guess = ms) {
  let t = guess;
  for (let k = 0; k < 12; k++) {
    const delta = signed(target - angleAt(t, object));
    if (Math.abs(delta) < 0.00005) break;
    const rate = signed(angleAt(t + DAY * 0.02, object) - angleAt(t - DAY * 0.02, object)) / 0.04;
    if (!Number.isFinite(rate) || Math.abs(rate) < 0.0001) break;
    t += clamp(delta / rate, -120, 120) * DAY;
  }
  return t;
}

export {
  DAY,
  RAD,
  TAU,
  AU_KM,
  wrap,
  signed,
  sin,
  cos,
  atan,
  clamp,
  ephemeris,
  angleAt,
  solveAngle,
  starPosition,
  stars,
};
