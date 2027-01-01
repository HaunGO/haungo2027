import {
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
} from './ephemeris.mjs';
export function mountSkyClock(root, classes, { reducedMotion = false, initialState } = {}) {
  const abort = new AbortController(),
    frames = new Set(),
    timers = new Set();
  let disposed = false;
  const on = (target, event, handler) => {
    if (!target) return;
    target.addEventListener(event, handler, { signal: abort.signal });
  };
  const raf = (fn) => {
    const id = window.requestAnimationFrame((t) => {
      frames.delete(id);
      if (!disposed) fn(t);
    });
    frames.add(id);
    return id;
  };
  const caf = (id) => {
    if (frames.delete(id)) window.cancelAnimationFrame(id);
  };
  const later = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!disposed) fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const cancelLater = (id) => {
    if (timers.delete(id)) window.clearTimeout(id);
  };

  const ns = 'http://www.w3.org/2000/svg',
    data = [
      ['January', 'Capricorn'],
      ['February', 'Aquarius'],
      ['March', 'Pisces'],
      ['April', 'Aries'],
      ['May', 'Taurus'],
      ['June', 'Gemini'],
      ['July', 'Cancer'],
      ['August', 'Leo'],
      ['September', 'Virgo'],
      ['October', 'Libra'],
      ['November', 'Scorpio'],
      ['December', 'Sagittarius'],
    ];
  // Original hand-drawn vector zodiac glyphs, normalized to a 24 × 24 coordinate system.
  const zodiacPaths = [
    'M2 5 Q5 3 7 7 L10 17 V7 Q10 3 13 5 Q15 6 15 10 L15 15 C16 20 22 21 22 16 C22 12 17 12 15 16 L12 21',
    'M2 9 L6 5 L10 9 L14 5 L18 9 L22 5 M2 18 L6 14 L10 18 L14 14 L18 18 L22 14',
    'M4 2 Q17 12 4 22 M20 2 Q7 12 20 22 M4 12 H20',
    'M12 22 V10 C12 2 4 1 3 7 C2 11 6 12 8 9 M12 10 C12 2 20 1 21 7 C22 11 18 12 16 9',
    'M4 3 C4 7 8 9 12 9 C16 9 20 7 20 3 M12 9 A6 6 0 1 1 12 21 A6 6 0 1 1 12 9',
    'M4 3 Q12 6 20 3 M4 21 Q12 18 20 21 M8 5 V19 M16 5 V19',
    'M7 11 A3.2 3.2 0 1 1 7 4.6 A3.2 3.2 0 1 1 7 11 M7 4.6 Q15 1 21 7 M17 13 A3.2 3.2 0 1 1 17 19.4 A3.2 3.2 0 1 1 17 13 M17 19.4 Q9 23 3 17',
    'M7 18 A4 4 0 1 1 7 10 A4 4 0 1 1 7 18 M10 12 C6 4 12 1 16 5 C20 9 13 15 16 19 Q19 23 22 19',
    'M3 5 V19 M3 8 Q5 1 9 7 V19 M9 8 Q11 1 15 7 V17 Q15 22 20 22 M15 17 C15 10 22 10 22 15 C22 19 17 19 13 22',
    'M2 15 H7 C4 10 7 5 12 5 C17 5 20 10 17 15 H22 M2 20 H22',
    'M2 5 V19 M2 8 Q5 1 8 7 V19 M8 8 Q11 1 14 7 V16 Q14 22 20 19 L22 16 M18 16 H22 V20',
    'M3 21 L21 3 M12 3 H21 V12 M5 9 L15 19',
  ];
  const $ = (id) => (id === 'stage' ? root : root.querySelector('[data-role="' + id + '"]')),
    seasonRing = $('seasons'),
    wheel = $('wheel'),
    dial = $('dial'),
    moon = $('moon'),
    sun = $('sun'),
    stage = $('stage'),
    litMoon = $('litMoon'),
    month = $('month'),
    when = $('when'),
    cue = $('cue'),
    phaseName = $('phaseName'),
    aspectGeometry = $('aspectGeometry'),
    aspectLine = $('aspectLine'),
    aspectArc = $('aspectArc'),
    timePointer = $('timePointer'),
    timeSlider = $('timeSlider'),
    lunarToggle = $('lunarToggle'),
    playIcon = $('playIcon'),
    playLabel = $('playLabel'),
    nowButton = $('nowButton'),
    measurement = $('measurement'),
    details = $('measurements'),
    rows = $('measurementRows');
  const reduce = Boolean(
    reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const phases = [
    'New moon',
    'Waxing crescent',
    'First quarter',
    'Waxing gibbous',
    'Full moon',
    'Waning gibbous',
    'Last quarter',
    'Waning crescent',
  ];
  const radii = { Moon: 32, Mercury: 41, Venus: 50, Sun: 60, Mars: 69, Jupiter: 77, Saturn: 85 };
  const classical = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const planetGlyphs = {
    Mercury:
      'M0 -5 Q-3 -5 -3 -8 M0 -5 Q3 -5 3 -8 M0 -5 A3 3 0 1 1 0 1 A3 3 0 1 1 0 -5 M0 1 V6 M-2 4 H2',
    Venus: 'M0 -5 A3.5 3.5 0 1 1 0 2 A3.5 3.5 0 1 1 0 -5 M0 2 V7 M-2.5 5 H2.5',
    Mars: 'M-1 4 A3.5 3.5 0 1 1 -1 -3 A3.5 3.5 0 1 1 -1 4 M1 -2 L6 -7 M2 -7 H6 V-3',
    Jupiter: 'M-4 -3 C-4 -7 2 -7 0 -2 L-4 3 H5 M1 -7 V7',
    Saturn: 'M-1 -7 V3 M-4 -4 H3 M-1 1 Q4 -3 4 1 Q4 5 1 7',
  };
  const seasons = [
    { name: 'Winter', event: 'December solstice', start: 270, color: '#a7bdca' },
    { name: 'Spring', event: 'March equinox', start: 0, color: '#b7c6a4' },
    { name: 'Summer', event: 'June solstice', start: 90, color: '#d7bd75' },
    { name: 'Autumn', event: 'September equinox', start: 180, color: '#c89873' },
  ];
  const signIndex = (lon) => Math.floor(wrap(lon - 270) / 30),
    seasonIndex = (lon) => Math.floor(wrap(lon - 270) / 90);
  const angle = (lon) => wrap(lon - 270) - 90;
  function point(lon, r) {
    const a = angle(lon);
    return [120 + r * cos(a), 120 + r * sin(a)];
  }
  function svg(tag, attrs = {}) {
    const el = root.ownerDocument.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs))
      el.setAttribute(
        k,
        k === 'class'
          ? String(v)
              .split(' ')
              .map((name) => classes[name] || name)
              .join(' ')
          : String(v),
      );
    return el;
  }
  function titleFor(el, label) {
    const t = svg('title');
    t.textContent = label;
    el.append(t);
    return t;
  }
  const seasonMarks = [],
    marks = [],
    planetMarks = new Map(),
    starMarks = new Map();
  function arcPath(start, end, r) {
    const a = point(start, r),
      b = point(end, r);
    return 'M ' + a.join(' ') + ' A ' + r + ' ' + r + ' 0 0 1 ' + b.join(' ');
  }
  for (let i = 0; i < 4; i++) {
    const se = seasons[i],
      arc = svg('path', {
        class: 'season-arc',
        d: arcPath(se.start, se.start + 90, 108.5),
        stroke: se.color,
      });
    const pos = point(se.start, 110.5),
      g = svg('g', {
        class: 'season-marker',
        'data-season': i,
        role: 'button',
        tabindex: '0',
        'aria-label': 'Seek ' + se.event,
        transform: 'translate(' + pos.join(' ') + ')',
        color: se.color,
      });
    titleFor(g, se.event);
    g.append(svg('circle', { class: 'season-hit', r: 7.5 }));
    g.append(
      i % 2 === 1
        ? svg('path', { class: 'season-dot', stroke: se.color, d: 'M0 -3 L3 0 L0 3 L-3 0 Z' })
        : svg('circle', { class: 'season-dot', stroke: se.color, r: 2.8 }),
    );
    on(g, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        seekSeason(i);
      }
    });
    seasonRing.append(arc);
    seasonRing.append(g);
    seasonMarks.push({ arc, g });
  }
  for (let i = 0; i < 12; i++) {
    const tick = svg('path', {
      d: 'M120 15V20',
      class: 'mark',
      transform: 'rotate(' + i * 30 + ' 120 120)',
    });
    wheel.append(tick);
    const deg = i * 30 + 15,
      g = svg('g', { transform: 'rotate(' + deg + ' 120 120)' }),
      t = svg('g', {
        class: 'sign',
        role: 'button',
        tabindex: '0',
        'aria-label': 'Seek ' + data[i][1],
        'data-sign': i,
        transform: 'rotate(' + -deg + ' 120 23)',
      });
    on(t, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        seekZodiac(i);
      }
    });
    titleFor(t, data[i][1] + ' · tropical sign');
    t.append(
      svg('rect', { class: 'sign-hit', x: 108, y: 11, width: 24, height: 24, fill: 'transparent' }),
    );
    t.append(svg('path', { d: zodiacPaths[i], transform: 'translate(110.4 13.2) scale(.8)' }));
    g.append(t);
    wheel.append(g);
    marks.push(t);
  }
  for (const name of classical) {
    $('planetOrbits').append(
      svg('circle', { class: 'planet-orbit', cx: 120, cy: 120, r: radii[name] }),
    );
    const g = svg('g', {
      class: 'wandering-planet',
      'data-body': name,
      role: 'button',
      tabindex: '0',
      'aria-label': name,
    });
    titleFor(g, name);
    g.append(svg('circle', { class: 'planet-hit', r: 7.5 }));
    g.append(svg('circle', { class: 'planet-back', r: 5.6 }));
    g.append(
      svg('path', { class: 'planet-symbol', d: planetGlyphs[name], transform: 'scale(.65)' }),
    );
    $('planets').append(g);
    planetMarks.set(name, g);
    on(g, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        focusBody(name);
      }
    });
  }
  for (const star of stars) {
    const [name] = star,
      g = svg('g', {
        class: 'fixed-star',
        'data-body': name,
        role: 'button',
        tabindex: '0',
        'aria-label': name,
      });
    titleFor(g, name);
    g.append(svg('circle', { class: 'planet-hit', r: 5 }));
    g.append(
      svg('path', { d: 'M0 -2.7 L.75 -.75 L2.7 0 L.75 .75 L0 2.7 L-.75 .75 L-2.7 0 L-.75 -.75 Z' }),
    );
    $('starMarks').append(g);
    starMarks.set(name, g);
    on(g, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        focusBody(name);
      }
    });
  }
  const START = Date.UTC(2026, 11, 25),
    MIN = START,
    MAX = Date.UTC(2028, 0, 1) - 1,
    TIMELINE_DAYS = (MAX + 1 - START) / DAY;
  let clockMs = START,
    started = Boolean(initialState?.started),
    mode = 'paused',
    frame = 0,
    lastTime = null,
    lastDraw = 0,
    seek = null,
    drag = null,
    selected = 'Moon',
    activeSign = -1,
    activeSeason = -1,
    lastLabel = '',
    sky = ephemeris(START);
  // Midnight is local to each viewer, while the ephemeris continues using absolute UTC time.
  const NEW_YEAR = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
  let previousClockMs = null,
    wallMidnightFired = false,
    pendingMidnight = false,
    gloryTimer = 0,
    lastPulseAt = -Infinity,
    fireworkFrame = 0,
    fireworkTimer = 0,
    lastFireworkAt = -Infinity,
    fireworkLoop = false,
    signTimer = 0;
  const rays = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 15,
      start = i % 2 === 0 ? 26 : 42,
      end = i % 2 === 0 ? 112 : 93;
    rays.push(
      'M ' +
        (120 + start * cos(a)) +
        ' ' +
        (120 + start * sin(a)) +
        ' L ' +
        (120 + end * cos(a)) +
        ' ' +
        (120 + end * sin(a)),
    );
  }
  $('gloryRays').setAttribute('d', rays.join(' '));
  function gloryPulse() {
    const now = performance.now();
    if (now - lastPulseAt < 300) return;
    lastPulseAt = now;
    if (gloryTimer) cancelLater(gloryTimer);
    stage.classList.remove(classes['stage-glory']);
    void stage.offsetWidth;
    stage.classList.add(classes['stage-glory']);
    gloryTimer = later(() => {
      stage.classList.remove(classes['stage-glory']);
      gloryTimer = 0;
    }, 4200);
  }
  function startWake() {
    if (gloryTimer) cancelLater(gloryTimer);
    stage.classList.remove(classes['stage-glory'], classes['stage-wake']);
    void stage.offsetWidth;
    stage.classList.add(classes['stage-wake']);
    gloryTimer = later(() => {
      stage.classList.remove(classes['stage-wake']);
      gloryTimer = 0;
    }, 900);
  }
  // The civil New Year gets a distinct, lightweight particle celebration.
  function fireworks(force = false) {
    const now = performance.now();
    if (!force && now - lastFireworkAt < 300) return;
    lastFireworkAt = now;
    if (fireworkFrame) caf(fireworkFrame);
    if (fireworkTimer) cancelLater(fireworkTimer);
    stage.classList.add(classes['stage-fireworks']);
    const canvas = $('fireworks'),
      ctx = canvas.getContext?.('2d'),
      rect = stage.getBoundingClientRect(),
      w = rect.width,
      h = rect.height;
    if (!ctx || !w || !h) {
      fireworkTimer = later(() => stage.classList.remove(classes['stage-fireworks']), 4200);
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const size = Math.min(w, h) * 0.15,
      colors = ['#f5d991', '#fff3cd', '#b7c6d6', '#d6a18b', '#efb755'];
    const plan = [
      [0, 0.18, 0.28],
      [0.3, 0.81, 0.28],
      [0.8, 0.49, 0.18],
      [1.4, 0.28, 0.48],
      [1.85, 0.73, 0.43],
      [2.25, 0.51, 0.32],
    ];
    const bursts = plan.map(([delay, x, y], i) => ({
      delay,
      x: w * x,
      y: h * y,
      sparks: Array.from({ length: 76 }, (_, j) => {
        const a = (j / 76) * TAU + (Math.random() - 0.5) * 0.22,
          speed = size * (0.6 + Math.random() * 1.1);
        return {
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: colors[(i + Math.floor(Math.random() * 3)) % colors.length],
          width: 0.6 + Math.random() * 1.2,
          life: 1.1 + Math.random() * 1.05,
        };
      }),
    }));
    function sparkPosition(b, p, t) {
      const travel = (1 - Math.exp(-1.05 * t)) / 1.05;
      return [b.x + p.vx * travel, b.y + p.vy * travel + size * 0.32 * t * t];
    }
    function render(t, staticMode = false) {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const b of bursts) {
        const age = staticMode ? 0.75 : t - b.delay;
        if (age < 0) continue;
        for (const p of b.sparks) {
          if (age >= p.life) continue;
          const fade = (1 - age / p.life) ** 1.4,
            xy = sparkPosition(b, p, age),
            tail = sparkPosition(b, p, Math.max(0, age - 0.055));
          ctx.globalAlpha = fade * 0.8;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.width;
          ctx.beginPath();
          ctx.moveTo(tail[0], tail[1]);
          ctx.lineTo(xy[0], xy[1]);
          ctx.stroke();
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(xy[0], xy[1], p.width * 0.55, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    function finish() {
      fireworkFrame = 0;
      ctx.clearRect(0, 0, w, h);
      if (fireworkLoop && !disposed && !reduce) {
        fireworkTimer = later(() => fireworks(true), 450);
        return;
      }
      stage.classList.remove(classes['stage-fireworks']);
      const ones = $('yearOnes');
      if (ones) {
        ones.setAttribute('aria-pressed', 'false');
        ones.setAttribute('aria-label', '7, start fireworks');
      }
    }
    if (reduce) {
      render(0, true);
      fireworkTimer = later(finish, 2000);
      return;
    }
    function step(t) {
      const elapsed = (t - now) / 1000;
      if (elapsed > 4.7) {
        finish();
        return;
      }
      render(elapsed);
      fireworkFrame = raf(step);
    }
    fireworkFrame = raf(step);
  }
  function stopFireworks() {
    fireworkLoop = false;
    if (fireworkFrame) caf(fireworkFrame);
    if (fireworkTimer) cancelLater(fireworkTimer);
    fireworkFrame = 0;
    fireworkTimer = 0;
    const canvas = $('fireworks'),
      ctx = canvas.getContext?.('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
    stage.classList.remove(classes['stage-fireworks']);
    const ones = $('yearOnes');
    if (ones) {
      ones.setAttribute('aria-pressed', 'false');
      ones.setAttribute('aria-label', '7, start fireworks');
    }
  }
  function startFireworks() {
    fireworkLoop = !reduce;
    const ones = $('yearOnes');
    if (ones) {
      ones.setAttribute('aria-pressed', 'true');
      ones.setAttribute('aria-label', '7, pause fireworks');
    }
    fireworks(true);
  }
  function toggleFireworks() {
    if (fireworkLoop || stage.classList.contains(classes['stage-fireworks'])) stopFireworks();
    else startFireworks();
  }
  function checkMidnight() {
    const christmas = clockMs >= START && clockMs < START + DAY;
    const wasChristmas =
      previousClockMs !== null && previousClockMs >= START && previousClockMs < START + DAY;
    if (christmas && !wasChristmas) gloryPulse();
    const crossing = previousClockMs !== null && previousClockMs < NEW_YEAR && clockMs >= NEW_YEAR;
    const justArrived =
      previousClockMs === null && clockMs >= NEW_YEAR && clockMs - NEW_YEAR < 5000;
    if (crossing || justArrived) {
      if (mode === 'live') wallMidnightFired = true;
      if (started) startFireworks();
      else pendingMidnight = true;
    }
    previousClockMs = clockMs;
  }
  function scheduleMidnight() {
    const delay = NEW_YEAR - Date.now();
    if (delay >= 0 && delay < 2147483647)
      later(() => {
        if (!wallMidnightFired) {
          wallMidnightFired = true;
          if (started) startFireworks();
          else pendingMidnight = true;
        }
      }, delay);
    else if (delay < 0 && delay > -5000 && !wallMidnightFired) {
      wallMidnightFired = true;
      if (started) startFireworks();
      else pendingMidnight = true;
    }
  }
  on($('christian-cross'), 'click', (e) => {
    e.stopPropagation();
    if (!started) {
      startYear();
      return;
    }
    gloryPulse();
  });
  on($('christian-cross'), 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!started) {
        startYear();
        return;
      }
      gloryPulse();
    }
  });
  on($('yearOnes'), 'click', (e) => {
    e.stopPropagation();
    if (!started) {
      startYear();
      return;
    }
    toggleFireworks();
  });
  on($('yearOnes'), 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!started) {
        startYear();
        return;
      }
      toggleFireworks();
    }
  });
  function moonShape(progress, r = 8.3) {
    const a = wrap(progress, 1) * TAU,
      c = Math.cos(a),
      waxing = a < Math.PI;
    if (Math.abs(a) < 1e-8) return '';
    const rx = Math.abs(r * c),
      outer = waxing ? 1 : 0,
      term = waxing ? (c >= 0 ? 0 : 1) : c >= 0 ? 1 : 0;
    return (
      'M 0 ' +
      -r +
      ' A ' +
      r +
      ' ' +
      r +
      ' 0 0 ' +
      outer +
      ' 0 ' +
      r +
      ' ' +
      (rx < 1e-5 ? 'L 0 ' + -r : 'A ' + rx + ' ' + r + ' 0 0 ' + term + ' 0 ' + -r) +
      ' Z'
    );
  }
  function aspectGeometryFor(lonSun, lonMoon) {
    const relative = wrap(lonMoon - lonSun),
      nearest = Math.round(relative / 90) * 90,
      index = wrap(Math.round(relative / 90), 4),
      weight = Math.max(0, 1 - Math.abs(relative - nearest) / 12.6);
    const a = point(lonSun, radii.Sun),
      b = point(lonMoon, radii.Moon),
      p = point(lonSun, 25),
      q = point(lonMoon, 25),
      delta = signed(relative);
    return {
      weight,
      name: ['Conjunction', 'Quadrature', 'Opposition', 'Quadrature'][index],
      line: 'M ' + a.join(' ') + ' L120 120 L ' + b.join(' '),
      arc:
        index % 2
          ? 'M ' + p.join(' ') + ' A25 25 0 0 ' + (delta > 0 ? 1 : 0) + ' ' + q.join(' ')
          : '',
    };
  }
  function positionLabel(name, p) {
    const d = wrap(p.lon) % 30,
      sign = data[signIndex(p.lon)][1];
    return (
      name +
      ' · ' +
      d.toFixed(1) +
      '° ' +
      sign +
      ' · ' +
      (p.distance === null
        ? 'Catalogue star'
        : name === 'Moon'
          ? Math.round((p.distance * AU_KM) / 100) * 100 + ' km'
          : p.distance.toFixed(3) + ' AU')
    );
  }
  function focusBody(name) {
    selected = name;
    draw();
  }
  function draw() {
    checkMidnight();
    sky = ephemeris(clockMs);
    const se = sky.Sun,
      mo = sky.Moon,
      aspect = aspectGeometryFor(se.lon, mo.lon);
    for (const [name, p] of Object.entries(sky)) {
      const xy = point(p.lon, radii[name]),
        g = name === 'Sun' ? sun : name === 'Moon' ? moon : planetMarks.get(name);
      g.setAttribute('transform', 'translate(' + xy.join(' ') + ')');
      g.classList.toggle(classes['selected-body'], selected === name);
      if (name !== 'Moon' && name !== 'Sun') g.setAttribute('aria-label', positionLabel(name, p));
    }
    for (const star of stars) {
      const p = starPosition(star, clockMs);
      sky[star[0]] = p;
      const g = starMarks.get(star[0]);
      g.setAttribute('transform', 'translate(' + point(p.lon, 103).join(' ') + ')');
      g.classList.toggle(classes['selected-body'], selected === star[0]);
      g.setAttribute('aria-label', positionLabel(star[0], p));
    }
    litMoon.setAttribute('d', moonShape(mo.phase));
    aspectGeometry.style.opacity = String(0.85 * aspect.weight * aspect.weight);
    aspectLine.setAttribute('d', aspect.line);
    aspectArc.setAttribute('d', aspect.arc);
    const phaseAngle = mo.phase * 360,
      quarter = wrap(Math.round(phaseAngle / 90), 4),
      nearQuarter = Math.abs(signed(phaseAngle - quarter * 90)) < 3;
    const phase = nearQuarter
        ? ['New moon', 'First quarter', 'Full moon', 'Last quarter'][quarter]
        : phaseAngle < 90
          ? 'Waxing crescent'
          : phaseAngle < 180
            ? 'Waxing gibbous'
            : phaseAngle < 270
              ? 'Waning gibbous'
              : 'Waning crescent',
      phaseLabel =
        phase +
        ' · ' +
        Math.round(mo.illuminated * 100) +
        '% illuminated' +
        (aspect.weight > 0.42 ? ' · ' + aspect.name : '');
    if (phaseName) phaseName.textContent = phaseLabel;
    moon.setAttribute('aria-label', phaseLabel + '. Drag to move through the month.');
    const sign = signIndex(se.lon),
      season = seasonIndex(se.lon);
    if (sign !== activeSign) {
      activeSign = sign;
      marks.forEach((g, i) => g.classList.toggle(classes['active'], i === sign));
    }
    if (season !== activeSeason) {
      activeSeason = season;
      seasonMarks.forEach(({ arc, g }, i) => {
        arc.classList.toggle(classes['active'], i === season);
        g.classList.toggle(classes['active'], i === season);
      });
    }
    timePointer.setAttribute('transform', 'rotate(' + wrap(se.lon - 270) + ' 120 120)');
    const date = new Date(clockMs);
    const dateText = date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const label = dateText + ' · ' + data[sign][1] + ' · ' + seasons[season].name;
    if (label !== lastLabel) {
      if (when) when.textContent = dateText;
      if (month) {
        month.firstChild.nodeValue = dateText + ' ';
        month.querySelector('small').textContent = data[sign][1] + ' · ' + seasons[season].name;
      }
      lastLabel = label;
    }
    if (timeSlider) {
      timeSlider.value = String(
        clockMs >= MAX ? TIMELINE_DAYS : clamp((clockMs - START) / DAY, 0, TIMELINE_DAYS),
      );
      timeSlider.setAttribute('aria-valuetext', dateText);
    }
    const p = sky[selected] || mo;
    if (measurement) measurement.textContent = positionLabel(selected, p);
    if (details?.open) {
      const tomorrow = ephemeris(clockMs + DAY * 0.2);
      rows.innerHTML = Object.entries(sky)
        .map(([name, p]) => {
          const retro =
            classical.includes(name) && signed(tomorrow[name].lon - p.lon) < 0 ? 'R' : '—';
          return (
            '<tr><th scope="row">' +
            name +
            '</th><td>' +
            p.lon.toFixed(2) +
            '°</td><td>' +
            p.lat.toFixed(2) +
            '°</td><td>' +
            (p.distance === null
              ? '—'
              : name === 'Moon'
                ? Math.round((p.distance * AU_KM) / 100) * 100 + ' km'
                : p.distance.toFixed(3) + ' AU') +
            '</td><td>' +
            retro +
            '</td></tr>'
          );
        })
        .join('');
    }
  }
  function updateControl() {
    if (!lunarToggle || !playIcon || !playLabel || !nowButton) return;
    const fast = mode === 'play';
    playIcon.textContent = reduce ? '→' : fast ? 'Ⅱ' : '▶';
    playLabel.textContent = reduce ? 'Day' : fast ? 'Pause' : 'Play';
    lunarToggle.setAttribute(
      'aria-label',
      reduce ? 'Advance one day' : fast ? 'Pause accelerated time' : 'Play accelerated time',
    );
    nowButton.setAttribute('aria-pressed', String(mode === 'live'));
    nowButton.textContent = mode === 'live' ? 'Live' : 'Now';
    const now = Date.now();
    nowButton.disabled = now < MIN || now > MAX;
    nowButton.title = nowButton.disabled
      ? 'Live time is available from Christmas 2026 through the end of 2027 UTC'
      : 'Show the present UTC time';
  }
  function schedule() {
    if (!frame && (mode !== 'paused' || seek)) frame = raf(tick);
  }
  function tick(now) {
    frame = 0;
    let shouldDraw = true;
    if (seek) {
      const t = clamp((now - seek.start) / seek.duration, 0, 1),
        e = t * t * (3 - 2 * t);
      clockMs = seek.from + (seek.to - seek.from) * e;
      if (t === 1) {
        clockMs = seek.to;
        seek = null;
      }
    } else if (mode === 'play' && lastTime !== null) {
      clockMs += (Math.min(now - lastTime, 100) * DAY) / 550;
    } else if (mode === 'live') {
      clockMs = clamp(Date.now(), MIN, MAX);
      shouldDraw =
        now - lastDraw > 500 ||
        (previousClockMs !== null && previousClockMs < NEW_YEAR && clockMs >= NEW_YEAR);
    }
    clockMs = clamp(clockMs, MIN, MAX);
    if ((mode === 'play' || mode === 'live') && clockMs >= MAX) {
      mode = 'paused';
      updateControl();
      shouldDraw = true;
    }
    lastTime = now;
    if (shouldDraw) {
      draw();
      lastDraw = now;
    }
    schedule();
  }
  function pause() {
    mode = 'paused';
    seek = null;
    lastTime = null;
    if (frame) {
      caf(frame);
      frame = 0;
    }
    updateControl();
  }
  function seekTo(value, smooth = true) {
    pause();
    const to = clamp(value, MIN, MAX);
    if (reduce || !smooth) {
      clockMs = to;
      draw();
      return;
    }
    seek = { from: clockMs, to, start: performance.now(), duration: 500 };
    schedule();
  }
  function goLive() {
    pause();
    const now = Date.now();
    if (now < MIN || now > MAX) {
      clockMs = clamp(now, MIN, MAX);
      draw();
      updateControl();
      return;
    }
    mode = 'live';
    clockMs = now;
    draw();
    updateControl();
    schedule();
  }
  function shortViewport() {
    return window.matchMedia('(max-height: 520px)').matches;
  }
  function cueCopy(waiting) {
    if (waiting) return shortViewport() ? 'Tap to start the year.' : 'Click to start the year.';
    if (shortViewport()) return ['Sun scrubs the year.', 'Moon scrubs the month.'];
    return ['Drag the Sun through the year.', 'Drag the Moon through the month.'];
  }
  function renderCue(waiting) {
    if (!cue) return;
    cue.replaceChildren();
    const lines = cueCopy(waiting);
    if (typeof lines === 'string') {
      cue.textContent = lines;
      return;
    }
    lines.forEach((line, index) => {
      if (index) cue.append(root.ownerDocument.createElement('br'));
      cue.append(line);
    });
  }
  function setAwaiting(waiting) {
    if (waiting) stage.dataset.awaitingStart = 'true';
    else delete stage.dataset.awaitingStart;
    dial.setAttribute(
      'aria-label',
      waiting
        ? '2O27 sky clock. Click to start the year. Drag the Sun through the year, or the Moon through the month.'
        : '2O27 sky clock. Drag the Sun through the year, or the Moon through the month.',
    );
    renderCue(waiting);
    const ones = $('yearOnes');
    if (ones && waiting) {
      ones.setAttribute('aria-pressed', 'false');
      ones.setAttribute('aria-label', '7, start the year');
    }
  }
  function startYear() {
    if (started) return;
    started = true;
    setAwaiting(false);
    startWake();
    pendingMidnight = false;
    startFireworks();
    if (reduce) {
      if (Date.now() >= MIN && Date.now() <= MAX) goLive();
      else {
        draw();
        updateControl();
      }
      return;
    }
    pause();
    if (clockMs >= MAX) {
      clockMs = START;
      draw();
    }
    mode = 'play';
    lastTime = null;
    updateControl();
    schedule();
  }
  function toggleClock() {
    if (!started) {
      startYear();
      return;
    }
    if (reduce) {
      seekTo(clockMs >= MAX ? START : clockMs + DAY, false);
      return;
    }
    if (mode === 'play') {
      pause();
      return;
    }
    pause();
    if (clockMs >= MAX) {
      clockMs = START;
      draw();
    }
    mode = 'play';
    lastTime = null;
    updateControl();
    schedule();
  }
  function seekSolar(lon) {
    const delta = signed(lon - sky.Sun.lon),
      guess = clockMs + (delta / 0.9856) * DAY;
    const candidates = [guess, guess - 365.2422 * DAY, guess + 365.2422 * DAY].map((t) =>
      solveAngle(clockMs, 'Sun', lon, t),
    );
    const valid = candidates
      .filter((t) => t >= MIN && t <= MAX)
      .sort((a, b) => Math.abs(a - clockMs) - Math.abs(b - clockMs));
    // Always select the closest occurrence inside the Christmas 2026–2027 interval.
    seekTo(valid.length ? valid[0] : clamp(candidates[0], MIN, MAX));
  }
  function seekSeason(i) {
    seekSolar(seasons[i].start);
  }
  function pulseSign(i) {
    marks.forEach((g, n) => g.classList.toggle(classes['sign-lit'], n === i));
    if (signTimer) cancelLater(signTimer);
    signTimer = later(
      () => {
        marks.forEach((g) => g.classList.remove(classes['sign-lit']));
        signTimer = 0;
      },
      reduce ? 0 : 820,
    );
  }
  function seekZodiac(i) {
    pulseSign(i);
    seekSolar(wrap(270 + i * 30 + 15));
  }
  function pointerAngle(e) {
    const rect = dial.getBoundingClientRect(),
      x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    return { angle: atan(y, x), radius: Math.hypot(x, y), size: rect.width };
  }
  function coarsePointer(e) {
    return e.pointerType === 'touch' || e.pointerType === 'pen';
  }
  function nearestDialControl(e, radius) {
    let best = null,
      bestD = radius;
    for (const node of dial.querySelectorAll('[role="button"]')) {
      const box = node.getBoundingClientRect();
      if (!box.width && !box.height) continue;
      const d = Math.hypot(
        e.clientX - (box.left + box.width / 2),
        e.clientY - (box.top + box.height / 2),
      );
      if (d <= bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }
  function resolveDialHit(e) {
    const direct = e.target.closest?.('[role="button"]') ?? null;
    if (!coarsePointer(e)) return direct;
    return nearestDialControl(e, 24) ?? direct;
  }
  on(dial, 'pointerdown', (e) => {
    if (!started) return;
    const hit = resolveDialHit(e);
    const crossHandle = Boolean(hit?.closest('[data-role="christian-cross"]'));
    if (crossHandle && !coarsePointer(e)) return;
    const moonHandle = Boolean(hit?.closest('[data-role="moon"]')),
      sunHandle = Boolean(hit?.closest('[data-role="sun"]')),
      selectedNode = hit?.closest('[data-body]') ?? null;
    const pt = pointerAngle(e);
    if (!crossHandle && !moonHandle && !sunHandle && pt.radius < pt.size * 0.09) return;
    e.preventDefault();
    pause();
    if (moonHandle) selected = 'Moon';
    else if (sunHandle) selected = 'Sun';
    else if (selectedNode) selected = selectedNode.getAttribute('data-body');
    drag = {
      id: e.pointerId,
      angle: pt.angle,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      pending: 0,
      slop: coarsePointer(e) ? 14 : 3,
      body: moonHandle ? 'Moon' : 'Sun',
      moonHandle,
      crossHandle,
      object: selectedNode?.getAttribute('data-body'),
      sign: hit?.closest('[data-sign]')?.getAttribute('data-sign'),
      season: hit?.closest('[data-season]')?.getAttribute('data-season'),
    };
    stage.classList.add(classes['clock-dragging']);
    stage.classList.toggle(classes['moon-dragging'], moonHandle);
    dial.setPointerCapture(e.pointerId);
    draw();
  });
  on(dial, 'pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const pt = pointerAngle(e);
    if (pt.radius < pt.size * 0.07) return;
    drag.pending += signed(pt.angle - drag.angle);
    drag.angle = pt.angle;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > drag.slop) drag.moved = true;
    if (drag.moved) {
      const delta = drag.pending,
        body = drag.body,
        rate = body === 'Moon' ? 13.1764 : 0.9856,
        target = wrap(sky[body].lon + delta);
      clockMs = clamp(solveAngle(clockMs, body, target, clockMs + (delta / rate) * DAY), MIN, MAX);
      drag.pending = 0;
      if (pt.radius > pt.size * 0.36) {
        const lit = signIndex(wrap(pt.angle + 360));
        marks.forEach((g, i) => g.classList.toggle(classes['sign-lit'], i === lit));
      }
      draw();
    }
  });
  function endDrag() {
    drag = null;
    stage.classList.remove(classes['clock-dragging'], classes['moon-dragging']);
    marks.forEach((g, i) => g.classList.toggle(classes['sign-lit'], i === activeSign));
  }
  on(dial, 'pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const finished = drag;
    endDrag();
    if (finished.moved) return;
    if (finished.crossHandle) {
      gloryPulse();
      return;
    }
    if (finished.moonHandle) {
      selected = 'Moon';
      draw();
      return;
    }
    if (finished.object) {
      focusBody(finished.object);
      return;
    }
    if (finished.season !== null && finished.season !== undefined) {
      seekSeason(Number(finished.season));
      return;
    }
    if (finished.sign !== null && finished.sign !== undefined) {
      seekZodiac(Number(finished.sign));
      return;
    }
    seekSolar(wrap(pointerAngle(e).angle + 360));
  });
  on(dial, 'pointercancel', endDrag);
  on(dial, 'lostpointercapture', endDrag);
  on(dial, 'keydown', (e) => {
    if (e.target !== dial) return;
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      seekTo(
        clockMs +
          (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) * (e.shiftKey ? 30 : 1) * DAY,
        false,
      );
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      toggleClock();
    }
  });
  on(moon, 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      pause();
      selected = 'Moon';
      draw();
    } else if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      seekTo(clockMs + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) * DAY, false);
    }
  });
  on(sun, 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      focusBody('Sun');
    }
  });
  on(lunarToggle, 'click', toggleClock);
  on(nowButton, 'click', goLive);
  on(timeSlider, 'input', (e) => seekTo(START + Number(e.target.value) * DAY, false));
  on($('reset'), 'click', () => {
    seekTo(START, false);
    gloryPulse();
  });
  on(details, 'toggle', () => {
    if (details.open) draw();
  });
  // iOS often skips `click` on SVG hits; pointer slop still counts as a start tap.
  let startTap = null;
  const startSlop = (e) => (coarsePointer(e) ? 18 : 6);
  on(stage, 'pointerdown', (e) => {
    if (started || e.button !== 0) return;
    startTap = { id: e.pointerId, x: e.clientX, y: e.clientY, slop: startSlop(e) };
  });
  on(stage, 'pointerup', (e) => {
    if (started || !startTap || e.pointerId !== startTap.id || e.button !== 0) return;
    if (Math.hypot(e.clientX - startTap.x, e.clientY - startTap.y) <= startTap.slop) startYear();
    startTap = null;
  });
  on(stage, 'pointercancel', () => {
    startTap = null;
  });
  on(stage, 'click', () => {
    if (!started) startYear();
  });
  on(window, 'resize', () => {
    if (cue) renderCue(!started);
  });

  if (started) {
    setAwaiting(false);
    startFireworks();
    if (initialState?.mode === 'live') goLive();
    else if (initialState?.mode === 'play') {
      clockMs = clamp(initialState.time ?? START, MIN, MAX);
      mode = 'play';
      lastTime = null;
      draw();
      updateControl();
      schedule();
    } else {
      clockMs = clamp(initialState?.time ?? START, MIN, MAX);
      draw();
      updateControl();
    }
  } else {
    const now = Date.now();
    clockMs = clamp(initialState?.time ?? (now >= MIN && now <= MAX ? now : START), MIN, MAX);
    setAwaiting(true);
    draw();
    updateControl();
  }
  scheduleMidnight();

  return {
    getState: () => ({ time: clockMs, mode, started }),
    dispose() {
      if (disposed) return;
      disposed = true;
      fireworkLoop = false;
      if (signTimer) cancelLater(signTimer);
      abort.abort();
      if (drag && dial.hasPointerCapture(drag.id)) dial.releasePointerCapture(drag.id);
      frames.forEach((id) => window.cancelAnimationFrame(id));
      frames.clear();
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      for (const id of [
        'seasons',
        'wheel',
        'planetOrbits',
        'planets',
        'starMarks',
        'measurementRows',
      ])
        $(id)?.replaceChildren();
      for (const name of [
        'stage-glory',
        'stage-wake',
        'stage-fireworks',
        'clock-dragging',
        'moon-dragging',
      ])
        stage.classList.remove(classes[name]);
      $('fireworks').width = 0;
      $('fireworks').height = 0;
    },
  };
}
