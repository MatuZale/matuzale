// A continuous swim viewed from above. Distances are in a tank two units wide.
const TAU = Math.PI * 2;
const LENGTH = 1.31;
const follow = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

// A cubic spline through several different banks, long crossings and dives.
// Sample it by distance so a short bend changes heading, not forward speed.
function makeCourse() {
  const knots = [
    [-1.28, 0.82, -0.14],
    [-0.62, 0.4, 0.09],
    [0.54, -0.07, 0.26],
    [1.36, -0.48, 0.16],
    [1.06, -1.32, -0.1],
    [-0.14, -1.17, -0.28],
    [-1.36, -0.72, -0.11],
    [-1.34, 0.68, 0.1],
    [-0.35, 1.29, 0.2],
    [0.99, 1.12, 0.09],
    [1.35, 0.02, -0.18],
    [0.72, -1.12, -0.34],
    [-0.35, -1.35, -0.08],
    [-1.42, -0.52, 0.12],
    [-1.28, 0.76, 0.25],
    [-0.54, 1.34, 0.02],
    [0.23, 0.36, -0.25],
    [0.94, -0.88, -0.26],
    [1.43, 0.08, 0.02],
    [0.96, 1.14, 0.16],
    [-0.35, 1.16, 0.26],
    [-1.34, 0.6, -0.08],
    [-1.35, -0.69, -0.25],
    [-0.28, -1.32, -0.09],
    [1.21, -1.02, 0.21],
    [1.34, 0.53, 0.16],
    [0.55, 1.3, -0.1],
    [-0.4, 0.22, -0.29],
    [-1.1, -0.69, -0.15],
    [-1.53, 0.05, -0.13],
  ];
  const points = [];
  let distance = 0;
  for (let i = 0; i < knots.length; i++) {
    const [a, b, c, d] = [0, 1, 2, 3].map(offset => knots[(i + offset) % knots.length]);
    for (let j = 0; j < 64; j++) {
      const t = j / 64,
        r = 1 - t;
      const [x, y, z] = a.map(
        (v, k) =>
          (v * r ** 3 + b[k] * (4 - 6 * t * t + 3 * t ** 3) + c[k] * (4 - 6 * r * r + 3 * r ** 3) + d[k] * t ** 3) / 6
      );
      const prev = points.at(-1);
      if (prev) distance += Math.hypot(x - prev.x, y - prev.y, z - prev.z);
      points.push({ x, y, z, distance });
    }
  }
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const span = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
    points[i].tx = (next.x - prev.x) / span;
    points[i].ty = (next.y - prev.y) / span;
  }
  const first = points[0],
    last = points.at(-1);
  const length = distance + Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);
  points.push({ ...first, distance: length });
  function at(s) {
    s = (s + length) % length;
    let lo = 0,
      hi = points.length - 1;
    while (hi > lo + 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].distance <= s) lo = mid;
      else hi = mid;
    }
    const a = points[lo],
      b = points[hi];
    const t = (s - a.distance) / (b.distance - a.distance);
    return {
      x: a.x + t * (b.x - a.x),
      y: a.y + t * (b.y - a.y),
      z: a.z + t * (b.z - a.z),
      tx: a.tx + t * (b.tx - a.tx),
      ty: a.ty + t * (b.ty - a.ty),
    };
  }
  return { length, at };
}

// An atlas of lit glyphs. No colour parsing or font work in the draw loop.
function makeStamps(sections, size, day) {
  const slot = Math.ceil(2.4 * size),
    sheet = document.createElement('canvas');
  const keys = new Map(),
    shades = 13;
  sheet.width = slot * 30;
  sheet.height = slot * shades;
  const c = sheet.getContext('2d');
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  function register(glyph, ink) {
    const key = glyph + ink;
    if (keys.has(key)) return keys.get(key);
    const x = slot * keys.size;
    keys.set(key, x);
    const tone = ink
      .slice(1)
      .match(/../g)
      .map(s => parseInt(s, 16));
    const shadow = day ? [165, 163, 193] : [51, 51, 98],
      sun = day ? [25, 20, 65] : [255, 252, 239];
    for (let j = 0; j < shades; j++) {
      const f = j / (shades - 1);
      const rgb = tone.map((v, k) =>
        Math.round(f <= 0.68 ? shadow[k] + ((v - shadow[k]) * f) / 0.68 : v + ((sun[k] - v) * (f - 0.68)) / 0.32)
      );
      c.fillStyle = 'rgb(' + rgb.join(',') + ')';
      c.font = (j > 9 ? 700 : 500) + ' ' + size * 1.04 + 'px Menlo, Monaco, Consolas, monospace';
      c.fillText(glyph, x + slot * 0.5, slot * (j + 0.5));
    }
    return x;
  }
  for (const s of sections)
    for (const a of s.cells) {
      a.lit = register(a.glyph, a.ink[Number(day)]);
      a.normal = Math.min(1, Math.max(-1, a.lane / s.width));
    }
  const ridge = ['/', 'x', '+'].map(g => register(g, day ? '#4b476d' : '#d0dbff'));
  const scales = [';', '+', '-', 'x', '/'].map(g => register(g, day ? '#67597f' : '#b5afdb'));
  const belly = ['=', ';', '+'].map(g => register(g, day ? '#524975' : '#c6def8'));
  const iris = register('o', day ? '#b34c16' : '#ffa764');
  return { sheet, slot, ridge, scales, belly, iris };
}

function sat(v) {
  return Math.max(0, Math.min(1, v));
}

export function startSwim(canvas, model) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const course = makeCourse();
  const sections = model
    .slice()
    .reverse()
    .map(section => ({
      ...section,
      cells: section.cells.map(cell => ({ ...cell })),
    }));
  let distance = 1.25,
    time = 0,
    phase = 1.1,
    drive = 0.46,
    speed = 0.37,
    bank = 0;
  let visible = false,
    frame = 0,
    last = 0,
    stamps,
    light;
  let pointer = null,
    snoutX = 0,
    snoutY = 0;

  function advance(dt) {
    const nose = course.at(distance),
      ahead = course.at(distance + 0.29);
    const turn = Math.atan2(nose.tx * ahead.ty - nose.ty * ahead.tx, nose.tx * ahead.tx + nose.ty * ahead.ty);
    const bend = Math.min(1, Math.abs(turn) / 0.53);
    // Alternate active beats with glides. A nearby disturbance provokes a
    // brief stronger stroke. The body picks up speed after the tail does.
    const cycle = 0.5 + 0.5 * Math.sin(time * 1.43 + 0.82 * Math.sin(time * 0.57));
    const near = pointer
      ? pointer.strength * Math.max(0, 1 - Math.hypot(pointer.x - snoutX, pointer.y - snoutY) / 0.32)
      : 0;
    if (pointer) pointer.strength *= Math.exp(-dt * 1.8);
    const effort = Math.min(1, 0.07 + 0.65 * cycle * cycle + 0.28 * bend + near);
    drive = follow(drive, effort, effort > drive ? 3.8 : 1.7, dt);
    bank = follow(bank, Math.max(-0.55, Math.min(0.55, turn * 0.76)), 3.5, dt);
    phase += dt * TAU * (0.32 + 0.67 * drive);
    speed = follow(speed, (0.24 + 0.52 * drive) * (1 - 0.24 * bend), 1.32, dt);
    distance = (distance + dt * LENGTH * speed) % course.length;
    time += dt;
  }

  function paint() {
    const { width: cols, height: rows } = canvas;
    const { sheet, slot, ridge } = stamps;
    const sx = Math.min(cols, rows * 1.54) * 0.5,
      sy = Math.min(rows * 0.5, sx);
    const tilt = Math.sqrt(Math.max(0, sx * sx - sy * sy));
    // Keep an oblique view of the fin even in the squarer desktop Contact.
    const lift = sx * (0.42 + (0.48 * tilt) / sx);
    const step = LENGTH / (sections.length - 1);
    const nose = course.at(distance),
      focus = course.at(distance - LENGTH * 0.46);
    let x = nose.x - focus.x * 0.55,
      y = nose.y - focus.y * 0.52;
    snoutX = 0.5 + (sx * x * (1 + 0.21 * nose.z)) / cols;
    snoutY = 0.5 + (sy * y * (1 + 0.21 * nose.z) - tilt * nose.z * 0.16) / rows;
    ctx.clearRect(0, 0, cols, rows);
    const fin = [],
      body = [],
      eyes = [],
      marks = [],
      farWing = [],
      nearWing = [];
    function put(stamp, level, px, py, scale) {
      const dy = Math.min(12, Math.max(0, Math.round(level * 12))) * slot;
      const d = slot * scale;
      ctx.drawImage(sheet, stamp, dy, slot, slot, px - d * 0.5, py - d * 0.5, d, d);
    }
    for (const { fromNose: u, cells, width: r } of sections) {
      const along = distance - LENGTH * Math.max(0.095, u);
      const point = course.at(along);
      const wave = phase - 5.6 * u;
      const yaw = (0.08 + 0.78 * drive) * u ** 2.45 * Math.sin(wave) + 0.018 * Math.sin(wave + 1);
      const tx = point.tx * Math.cos(yaw) - point.ty * Math.sin(yaw);
      const ty = point.ty * Math.cos(yaw) + point.tx * Math.sin(yaw);
      const n = Math.hypot(tx, ty),
        nx = tx / n,
        ny = ty / n;
      const tz = (course.at(along + 0.025).z - course.at(along - 0.025).z) / 0.05;
      const roll = bank * (1.28 - 0.65 * u) + 0.11 * drive * Math.cos(wave) + 0.051 * Math.sin(time * 1.47 - u * 3);
      const co = Math.cos(roll),
        si = Math.sin(roll);
      const depth = point.z,
        zoom = 1 + 0.253 * depth;
      const baseX = cols / 2 + sx * zoom * x,
        baseY = rows / 2 + sy * zoom * y - tilt * depth * 0.16;
      // In the moving frame, two independent axes span each elliptical section.
      const lx = -ny,
        ly = nx,
        ux = -nx * tz,
        uy = -ny * tz;
      const sideX = LENGTH * sx * zoom * (lx * co + ux * si);
      const sideY = LENGTH * (sy * zoom * (ly * co + uy * si) - lift * n * si);
      const upX = LENGTH * sx * zoom * (ux * co - lx * si);
      const upY = LENGTH * (sy * zoom * (uy * co - ly * si) - lift * n * co);
      const backX = LENGTH * sx * zoom * tx,
        backY = LENGTH * (sy * zoom * ty - lift * tz);
      // The lamp stays in place. The lit flank changes as the shark banks.
      const skySide = -0.49 * lx - 0.64 * ly,
        skyUp = -0.49 * ux - 0.64 * uy + 0.59 * n;
      const sideLight = skySide * co + skyUp * si,
        topLight = skyUp * co - skySide * si;
      const shadowSign = sideLight > 0 ? -1 : 1;
      const finShade = Math.max(0, 1 - Math.abs(u - 0.435) / 0.126);
      const tip = Math.max(0, Math.min(1, (u - 0.321) / 0.179));
      const finHeight = 0.119 * Math.pow(tip, 1.24) * (1 - Math.max(0, (tip - 0.89) / 0.11));
      const near = 0.88 + 0.16 * depth;
      // Resolve the visible half of the full ellipse in the local camera
      // frame. Sampling across the projected silhouette avoids both a hole
      // under the jaw and a doubled line of ink along the far flank.
      const half = 0.89 * r;
      const s = backX * sideY - backY * sideX,
        v = 0.89 * (backX * upY - backY * upX);
      const length = Math.hypot(s, v) || 1;
      const side = s / length,
        up = v / length;
      const count = Math.max(2, Math.round((2 * r) / 0.00945) + 1);
      const column = Math.round(u * (sections.length - 1));
      const radius = LENGTH * sx * zoom;
      // The eye sits on the skull. At a bank the far eye moves behind
      // the crown, with a small area of clear ink around the near one.
      if (column === 8) {
        for (const flank of [-1, 1]) {
          const lateral = flank * 0.817,
            altitude = 0.577;
          const face = altitude * side - lateral * up;
          if (face <= 0.108) continue;
          const f = sat((face - 0.108) / 0.43);
          const px = baseX + lateral * r * sideX + altitude * half * upX;
          const py = baseY + lateral * r * sideY + altitude * half * upY;
          eyes.push([stamps.iris, 0.67, px, py, (0.79 + 0.18 * f) * (1 + 0.18 * depth), f, radius * 0.0115]);
        }
      }
      // A thin line of reflected light moves from the belly onto the rim
      // as the fish rolls. Preserve the dorsal stripe and its cast shadow.
      const { scales, belly } = stamps;
      const nearScale = 0.982 + 0.196 * depth;
      for (let i = 0; i < count; i++) {
        const p = (i / (count - 1)) * 2 - 1;
        const toward = Math.sqrt(Math.max(0, 1 - p * p));
        const lat = p * side - toward * up,
          altitude = p * up + toward * side;
        const z = half * altitude;
        const px = baseX + lat * r * sideX + z * upX;
        const py = baseY + lat * r * sideY + z * upY;
        const normal = lat * sideLight + altitude * topLight;
        const shadow = finShade * sat(1 - Math.abs(lat - 0.31 * shadowSign) * 2.12) * sat(altitude * 2);
        const dorsal = sat(altitude);
        const sheen = 0.173 * dorsal ** 24 + 0.15 * sat(1 - 7 * Math.abs(lat - sideLight * 0.46)) * dorsal;
        const rim = Math.abs(p) ** 12;
        const underside = sat((0.14 - altitude) * 2.25);
        const reflected = (0.118 + 0.206 * underside) * rim + 0.107 * underside;
        const lit = Math.max(
          0.113 + reflected,
          0.329 + 0.5 * normal + sheen + 0.19 * depth + 0.58 * z + reflected - 0.48 * shadow
        );
        const index = Math.round((lat + 1) * 0.5 * (cells.length - 1));
        const cell = cells[index];
        let stamp = cell.accent || cell.glyph === 'o' || cell.sweep > 0.003 ? scales[1] : cell.lit;
        let tone = lit;
        if (altitude < 0.25) stamp = belly[altitude < -0.22 ? 0 : 1];
        if (altitude > 0.28 && altitude < 0.68 && lit < 0.4) stamp = scales[column % 3 ? 0 : 1];
        if (altitude > 0.925 && i > 0 && i < count - 1) stamp = ridge[column % 3 ? 0 : 2];
        if (i === 0 || i === count - 1) {
          stamp = altitude < 0.15 ? belly[2] : scales[3];
          tone = altitude < 0.15 ? Math.min(0.5, Math.max(0.36, lit)) : Math.max(0.54, lit);
        }
        // The corners of the mouth curve into the lower half of the snout.
        if (u < 0.148 && Math.abs(lat) > 0.8 && Math.abs(altitude - (-0.39 + 0.19 * Math.sin(u * 19))) < 0.125) {
          tone = 0.15;
          stamp = scales[2];
        }
        if (
          column >= 15 &&
          column <= 23 &&
          column % 2 &&
          Math.abs(lat) > 0.75 &&
          altitude > -0.15 &&
          altitude < 0.58
        ) {
          stamp = scales[4];
          tone = Math.max(0.28, lit - 0.19);
        }
        body.push([stamp, tone, px, py, nearScale + 0.52 * z, near]);
      }
      // The original five small marks live on the skin, not on the fin.
      for (const a of cells) {
        if (!a.accent) continue;
        const lat = Math.max(-0.81, Math.min(0.81, a.normal * 0.83));
        const alt = Math.sqrt(1 - lat * lat);
        if (alt * side - up * lat > 0.12) {
          marks.push([
            a.lit,
            0.68,
            baseX + sideX * lat * r + upX * alt * half,
            baseY + sideY * lat * r + upY * alt * half,
            nearScale * 1.11,
          ]);
        }
      }
      // The far pectoral fin recedes behind the torso on a turn.
      for (const a of cells) {
        if (a.sweep < 0.0005) continue;
        const wing = a.sweep / 0.061;
        const z = wing * (0.022 * Math.sin(wave + 0.87) + 0.033 * bank * Math.sign(a.lane) - 0.014) - 0.007;
        const lateral = a.lane * (1 - 0.025 * wing);
        const px = baseX + lateral * sideX + z * upX - a.sweep * backX;
        const py = baseY + lateral * sideY + z * upY - a.sweep * backY;
        const front = -up * Math.sign(lateral);
        if (front < 0 && Math.abs(lateral * side + (z * up) / 0.89) < r * 1.025) continue;
        const rim = wing > 0.89 || a.glyph === 'x';
        const value =
          0.43 + 0.19 * topLight + 0.13 * sideLight * Math.sign(a.lane) + 0.18 * front + (rim ? 0.11 : -0.09);
        (front < 0 ? farWing : nearWing).push([a.lit, value, px, py, nearScale + 0.08 * front]);
      }
      // A raked dorsal fin stands above the back. Its trailing edge sweeps
      // backwards as it rises, casting a narrow shadow on the opposite flank.
      if (finHeight > 0.005) {
        const m = Math.ceil(finHeight / 0.0125);
        for (let i = 1; i <= m; i++) {
          const h = (finHeight * i) / m;
          const z = 0.867 * r + h;
          const side = 0.065 * h * Math.sin(wave + 0.4);
          const px = baseX + sideX * side + upX * z - backX * h * 0.28;
          const py = baseY + sideY * side + upY * z - backY * h * 0.28;
          const lit = i === m ? 0.99 : 0.21 + (0.38 * i) / m + 0.25 * sideLight;
          fin.push([ridge[i === m ? 1 : i % 2 ? 0 : 2], lit, px, py, 1 + 0.17 * depth + 0.46 * h]);
        }
      }
      x -= tx * step;
      y -= ty * step;
    }
    ctx.globalAlpha = 0.72;
    for (const pt of farWing) put(...pt);
    for (const [stamp, shade, px, py, mag, alpha] of body) {
      let visibility = 1;
      for (const e of eyes) {
        const d2 = (px - e[2]) ** 2 + (py - e[3]) ** 2;
        visibility *= 1 - e[5] * sat(1.6 - d2 / (e[6] * e[6]));
      }
      ctx.globalAlpha = Math.min(0.99, alpha + 0.067) * visibility;
      if (ctx.globalAlpha > 0.032) put(stamp, shade, px, py, mag);
    }
    ctx.globalAlpha = 0.94;
    for (const pt of nearWing) put(...pt);
    for (const pt of marks) put(...pt);
    for (const [stamp, shade, px, py, mag, alpha] of eyes) {
      ctx.globalAlpha = alpha;
      put(stamp, shade, px, py, mag * 1.17);
    }
    ctx.globalAlpha = 0.97;
    for (const pt of fin) put(...pt);
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    frame = 0;
    if (last) advance(Math.min(0.06, (now - last) / 1000));
    last = now;
    paint();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const paused =
      !visible ||
      document.hidden ||
      root.classList.contains('deck-open') ||
      reduced.matches ||
      root.classList.contains('is-tape-paused');
    if (paused) {
      cancelAnimationFrame(frame);
      last = frame = 0;
    }
    if (!visible || document.hidden) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * scale),
      height = Math.round(canvas.clientHeight * scale);
    const isLight = root.dataset.theme ? root.dataset.theme === 'light' : !dark.matches;
    if (!width || !height) return;
    if (!stamps || width !== canvas.width || height !== canvas.height || light !== isLight) {
      canvas.width = width;
      canvas.height = height;
      light = isLight;
      stamps = makeStamps(sections, Math.max(4 * scale, (width * LENGTH) / 102), light);
      paint();
      canvas.classList.add('is-ready');
    }
    if (!paused && !frame) frame = requestAnimationFrame(tick);
  }
  canvas.parentElement.addEventListener(
    'pointermove',
    event => {
      if (!frame) return;
      const rect = canvas.getBoundingClientRect();
      pointer = {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
        strength: 1,
      };
    },
    { passive: true }
  );
  canvas.parentElement.addEventListener('pointerleave', () => {
    pointer = null;
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  new ResizeObserver(sync).observe(canvas);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('tape-pause-change', sync);
  reduced.addEventListener('change', sync);
  dark.addEventListener('change', sync);
}
