// A continuous swim viewed from above. Distances are in a tank two units wide.
const TAU = Math.PI * 2;
const LENGTH = 1.31;
const follow = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

// A cubic spline through several different banks, long crossings and dives.
// Sample it by distance so a short bend changes heading, not forward speed.
function makeCourse() {
  const knots = [
    [-1.28, .82, -.14], [-.62, .40, .09], [.54, -.07, .26], [1.36, -.48, .16],
    [1.06, -1.32, -.10], [-.14, -1.17, -.28], [-1.36, -.72, -.11], [-1.34, .68, .10],
    [-.35, 1.29, .20], [.99, 1.12, .09], [1.35, .02, -.18], [.72, -1.12, -.34],
    [-.35, -1.35, -.08], [-1.42, -.52, .12], [-1.28, .76, .25], [-.54, 1.34, .02],
    [.23, .36, -.25], [.94, -.88, -.26], [1.43, .08, .02], [.96, 1.14, .16],
    [-.35, 1.16, .26], [-1.34, .60, -.08], [-1.35, -.69, -.25], [-.28, -1.32, -.09],
    [1.21, -1.02, .21], [1.34, .53, .16], [.55, 1.30, -.10], [-.40, .22, -.29],
    [-1.10, -.69, -.15], [-1.53, .05, -.13],
  ];
  const points = [];
  let distance = 0;
  for (let i = 0; i < knots.length; i++) {
    const [a, b, c, d] = [0, 1, 2, 3].map(offset => knots[(i + offset) % knots.length]);
    for (let j = 0; j < 64; j++) {
      const t = j / 64, r = 1 - t;
      const [x, y, z] = a.map((v, k) => (v * r ** 3 + b[k] * (4 - 6*t*t + 3*t**3)
        + c[k] * (4 - 6*r*r + 3*r**3) + d[k] * t ** 3) / 6);
      const prev = points.at(-1);
      if (prev) distance += Math.hypot(x - prev.x, y - prev.y, z - prev.z);
      points.push({x, y, z, distance});
    }
  }
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const span = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
    points[i].tx = (next.x - prev.x) / span;
    points[i].ty = (next.y - prev.y) / span;
  }
  const first = points[0], last = points.at(-1);
  const length = distance + Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);
  points.push({...first, distance: length});
  function at(s) {
    s = (s + length) % length;
    let lo = 0, hi = points.length - 1;
    while (hi > lo + 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].distance <= s) lo = mid;
      else hi = mid;
    }
    const a = points[lo], b = points[hi];
    const t = (s - a.distance) / (b.distance - a.distance);
    return {
      x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: a.z + t * (b.z - a.z),
      tx: a.tx + t * (b.tx - a.tx), ty: a.ty + t * (b.ty - a.ty),
    };
  }
  return {length, at};
}

// Cache the letterforms once, at display resolution. The glyphs stay upright
// even on the way back. Only their positions in the moving body change.
function makeStamps(sections, size, light) {
  const slot = Math.ceil(2.2 * size);
  const sheet = document.createElement('canvas');
  const stamps = new Map();
  sheet.width = slot * 16;
  sheet.height = slot;
  const pen = sheet.getContext('2d');
  pen.textBaseline = 'middle';
  pen.textAlign = 'center';
  for (const section of sections) {
    for (const cell of section.cells) {
      const ink = cell.ink[Number(light)], key = cell.glyph + ink;
      if (!stamps.has(key)) {
        const x = slot * stamps.size;
        const eye = cell.glyph === '@';
        pen.font = `${eye ? 'bold' : '500'} ${eye ? size * 1.64 : size}px Menlo, Monaco, Consolas, monospace`;
        pen.fillStyle = ink;
        pen.fillText(cell.glyph, x + slot / 2, slot / 2);
        stamps.set(key, x);
      }
      cell.stamp = stamps.get(key);
    }
  }
  return {sheet, slot};
}

export function startSwim(canvas, model) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const course = makeCourse();
  const sections = model.slice().reverse().map(section => ({
    ...section, cells: section.cells.map(cell => ({
      ...cell, height: .85 * Math.sqrt(Math.max(0, section.width ** 2 - cell.lane ** 2)),
    })),
  }));
  let distance = 1.25, time = 0, phase = 1.1, drive = .46, speed = .37, bank = 0;
  let visible = false, frame = 0, last = 0, stamps, light;
  let pointer = null, snoutX = 0, snoutY = 0;

  function advance(dt) {
    const nose = course.at(distance), ahead = course.at(distance + .29);
    const turn = Math.atan2(nose.tx * ahead.ty - nose.ty * ahead.tx, nose.tx * ahead.tx + nose.ty * ahead.ty);
    const bend = Math.min(1, Math.abs(turn) / .53);
    // Alternate active beats with glides. A nearby disturbance provokes a
    // brief stronger stroke. The body picks up speed after the tail does.
    const cycle = .5 + .5 * Math.sin(time * 1.43 + .82 * Math.sin(time * .57));
    const near = pointer ? pointer.strength * Math.max(0, 1 - Math.hypot(pointer.x - snoutX, pointer.y - snoutY) / .32) : 0;
    if (pointer) pointer.strength *= Math.exp(-dt * 1.8);
    const effort = Math.min(1, .07 + .65 * cycle * cycle + .28 * bend + near);
    drive = follow(drive, effort, effort > drive ? 3.8 : 1.7, dt);
    bank = follow(bank, Math.max(-.55, Math.min(.55, turn * .76)), 3.5, dt);
    phase += dt * TAU * (.32 + .67 * drive);
    speed = follow(speed, (.24 + .52 * drive) * (1 - .24 * bend), 1.32, dt);
    distance = (distance + dt * LENGTH * speed) % course.length;
    time += dt;
  }

  function paint() {
    const {width, height} = canvas;
    const {sheet, slot} = stamps;
    const sx = Math.min(width, height * 1.54) / 2, sy = Math.min(height / 2, sx);
    const tilt = Math.sqrt(sx * sx - sy * sy);
    const step = LENGTH / (sections.length - 1);
    const nose = course.at(distance);
    // Track part of the displacement of the torso to leave room for both fins.
    const focus = course.at(distance - LENGTH * .46);
    let x = nose.x - focus.x * .55, y = nose.y - focus.y * .52;
    snoutX = .5 + sx * x * (1 + .21 * nose.z) / width;
    snoutY = .5 + (sy * y * (1 + .21 * nose.z) - tilt * nose.z * .16) / height;
    ctx.clearRect(0, 0, width, height);
    // Integrate a chain of fixed-length links backwards from the snout.
    // The spine follows the earlier heading while a second, faster wave
    // travels along it, strongest at the caudal fin.
    for (const {fromNose: u, cells} of sections) {
      // The skull has one heading. Bending starts behind it.
      const point = course.at(distance - LENGTH * Math.max(.095, u));
      const wave = phase - 5.6 * u;
      const yaw = (.08 + .78 * drive) * u ** 2.45 * Math.sin(wave) + .018 * Math.sin(wave + 1);
      const tx = point.tx * Math.cos(yaw) - point.ty * Math.sin(yaw);
      const ty = point.ty * Math.cos(yaw) + point.tx * Math.sin(yaw);
      const roll = bank * (1 - .6 * u) + .06 * drive * Math.cos(wave);
      const cos = Math.cos(roll), sin = Math.sin(roll);
      const zoom = 1 + .21 * point.z;
      ctx.globalAlpha = .90 + .30 * point.z;
      for (const cell of cells) {
        const across = cell.lane * cos - cell.height * sin;
        const up = cell.lane * sin + cell.height * cos;
        const px = x - LENGTH * (ty * across + tx * cell.sweep);
        const py = y + LENGTH * (tx * across - ty * cell.sweep);
        const dx = width / 2 + zoom * sx * px;
        const dy = height / 2 + zoom * sy * py - tilt * (LENGTH * up + point.z * .16);
        ctx.drawImage(sheet, cell.stamp, 0, slot, slot, dx - slot / 2, dy - slot / 2, slot, slot);
      }
      x -= tx * step;
      y -= ty * step;
    }
  }

  function tick(now) {
    frame = 0;
    if (last) advance(Math.min(.06, (now - last) / 1000));
    last = now;
    paint();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const paused = !visible || document.hidden || reduced.matches || root.classList.contains('is-tape-paused');
    if (paused) {
      cancelAnimationFrame(frame);
      last = frame = 0;
    }
    if (!visible || document.hidden) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * scale), height = Math.round(canvas.clientHeight * scale);
    const isLight = root.dataset.theme ? root.dataset.theme === 'light' : !dark.matches;
    if (!width || !height) return;
    if (width !== canvas.width || height !== canvas.height || light !== isLight) {
      canvas.width = width;
      canvas.height = height;
      light = isLight;
      stamps = makeStamps(sections, Math.max(4 * scale, width * LENGTH / 102), light);
      paint();
      canvas.classList.add('is-ready');
    }
    if (!paused && !frame) frame = requestAnimationFrame(tick);
  }
  canvas.parentElement.addEventListener('pointermove', event => {
    if (!frame) return;
    const rect = canvas.getBoundingClientRect();
    pointer = {x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height, strength: 1};
  }, {passive: true});
  canvas.parentElement.addEventListener('pointerleave', () => { pointer = null; });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  new ResizeObserver(sync).observe(canvas);
  new MutationObserver(sync).observe(root, {attributes: true, attributeFilter: ['data-theme']});
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('tape-pause-change', sync);
  reduced.addEventListener('change', sync);
  dark.addEventListener('change', sync);
}
