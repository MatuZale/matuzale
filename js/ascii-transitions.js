// One clock for the two Bentos edges and the woven ribbon at Contact.
window.createAsciiTransitions = function createAsciiTransitions() {
  const sin = Math.sin,
    cos = Math.cos,
    pow = Math.pow;
  const unit = x => Math.max(0, Math.min(1, x));
  const ease = (a, b, x) => {
    const k = unit((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const bell = x => Math.exp(-x * x);
  const rand = x => {
    const r = sin(x * 157.21 + 3.1) * 30419.73;
    return r - Math.floor(r);
  };
  const mix = (a, b, r) => a + (b - a) * r;
  const glyphs = ' .:-=+*#%@';
  function type(c, n) {
    c.font = '500 ' + n + 'px Menlo, Monaco, Consolas, monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
  }
  function mark(c, char, x, y, color, alpha) {
    if (alpha < 0.035 || char === ' ') return;
    c.fillStyle = color;
    c.globalAlpha = unit(alpha);
    c.fillText(char, x, y);
  }
  function curve(a, b, d, e, r) {
    const k = 1 - r;
    return k * k * k * a + 3 * r * k * k * b + 3 * r * r * k * d + r * r * r * e;
  }
  function weave(c, w, h, t, dark, p) {
    const step = Math.max(4.75, Math.min(8.7, w / 144)),
      n = Math.ceil(w / step);
    const px = Math.max(7, Math.min(11.5, step * 1.51));
    type(c, px);
    const inks = dark ? ['#c0a1ff', '#ffbf62'] : ['#702bd0', '#a85205'];
    // Look along two offset helices. A stack of columns lets the nearer
    // thread occlude the farther thread without a full-frame depth buffer.
    const tracks = [[], []];
    const l = 5;
    for (let i = 0; i <= n; i++) {
      const u = (i + 0.5) / n;
      const x = u * w;
      const amp = (0.124 + 0.066 * pow(sin(Math.PI * u), 2)) * h;
      const touch = p ? p.a * bell((u - p.x) / 0.13) : 0;
      const angle = u * 10.48 - t * 0.625 + 0.41 * sin(4.3 * u + t * 0.7) + touch * 0.66;
      const pulse = bell((((((u - 0.166 * t + 200) % 1) + 1.55) % 1) - 0.5) / 0.058);
      const yc =
        h * (0.5 + 0.051 * cos(8 * u - 0.58 * t) + 0.03 * sin(14 * u + 0.76 * t) + touch * (p ? p.y - 0.5 : 0) * 0.39);
      for (let k = 0; k < 2; k++) {
        const theta = angle + k * Math.PI;
        const z = cos(theta),
          y = yc + amp * sin(theta);
        const twist = theta * 0.84 - t * 0.226 + 0.41 * cos(u * 5.2) + k * 0.82;
        tracks[k][i] = { x, z, y, theta, twist, pulse, touch };
      }
    }
    for (let i = 0; i < n; i++) {
      const order = tracks[0][i].z < 0 ? [0, 1] : [1, 0];
      for (const k of order) {
        const { x, z, y, theta, twist, pulse, touch } = tracks[k][i];
        const nz = (z + 1) / 2;
        const separation = Math.abs(tracks[1][i].y - tracks[0][i].y);
        const front = order[1] === k;
        const alpha = front ? 1 : 0.9 - 0.76 * bell(separation / (px * 3.28));
        const span = px * (0.91 + 1.66 * Math.abs(sin(twist)) + 0.79 * nz);
        const pitch = 0.25 + 0.75 * Math.abs(sin(twist));
        for (let j = -l; j <= l; j++) {
          const r = j / l;
          const edge = Math.abs(r);
          if ((j % 2 && pitch < 0.64) || (pitch < 0.41 && j % 3)) continue;
          const depth = nz + 0.124 * r * cos(twist);
          const travel = sin(3.3 * theta + 2.24 * r + sin(0.62 * t + theta));
          const rim = bell((r - 0.61 * cos(twist)) / 0.36);
          const fill = unit(0.16 + depth * 0.34 + travel * 0.105 + rim * 0.27 + 0.15 * pulse + 0.12 * touch);
          const char = edge === 1 ? (front ? '+' : '-') : glyphs[Math.max(1, Math.round(9 * fill))];
          const yy = y + span * r + sin(2 * theta + 0.6 * t + r) * 1.8;
          const xx = x + r * px * 0.82 * cos(twist);
          mark(
            c,
            char,
            xx,
            yy,
            (pulse > 0.62 && rim > 0.24) || (rim > 0.75 && depth > 0.83) ? (dark ? '#fff5df' : '#52205e') : inks[k],
            (0.23 + 0.59 * depth + 0.18 * rim + 0.17 * pulse) * alpha * (0.93 - 0.29 * edge)
          );
        }
        for (const sign of [-1, 1]) {
          const yy = y + sign * (span + px * (0.94 + 0.4 * cos(theta * 1.63))) + sin(2 * theta + 0.6 * t + sign) * 1.8;
          mark(c, i % 2 ? '.' : ':', x, yy, inks[k], (0.14 + 0.24 * nz) * alpha);
        }
      }
    }
    c.globalAlpha = 1;
  }

  // A single, oriented waterline. The same samples drive the colours,
  // the type, the small visiting shark, and the moment of impact.
  // WebKit can defer sampling an offscreen canvas until a frame is
  // presented. Keep a buffer per palette when comparing on one frame.
  const surfaces = [];
  function tint(c, w, h, points, dark) {
    // At most a few pixels per sample. We integrate coverage along each
    // column so a folded crest can have water, then air, then water again.
    const spacing = Math.max(2, w / 590);
    const nx = Math.ceil(w / spacing),
      ny = Math.ceil(h / spacing);
    let raster = surfaces[Number(dark)];
    if (!raster || raster.nx !== nx || raster.ny !== ny) {
      const layer = document.createElement('canvas');
      layer.width = nx;
      layer.height = ny;
      const pen = layer.getContext('2d', { alpha: false });
      raster = surfaces[Number(dark)] = {
        nx,
        ny,
        layer,
        pen,
        img: pen.createImageData(nx, ny),
        raw: new Float32Array(nx * ny),
        wide: new Float32Array(nx * ny),
        tmp: new Float32Array(nx * ny),
        height: new Float32Array(nx),
      };
    }
    const { raw, wide, tmp, height, pen, img, layer } = raster;
    const sx = nx / w,
      sy = ny / h;
    raw.fill(0);
    height.fill(h);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const x0 = a.x * sx - 0.5,
        x1 = b.x * sx - 0.5;
      const dir = x1 > x0 ? 1 : -1;
      const start = Math.max(0, Math.ceil(Math.min(x0, x1))),
        end = Math.min(nx, Math.ceil(Math.max(x0, x1)));
      for (let j = start; j < end; j++) {
        const y = mix(a.y, b.y, (j - x0) / (x1 - x0));
        height[j] = Math.min(height[j], y);
        const row = Math.min(ny - 2, Math.max(0, y * sy)),
          k = Math.floor(row),
          p = k * nx + j;
        raw[p] += (1 - row + k) * dir;
        raw[p + nx] += (row - k) * dir;
      }
    }
    for (let i = nx; i < raw.length; i++) raw[i] += raw[i - nx];
    function blur(a, b, count, size, step, stride, r) {
      const f = 1 / (2 * r + 1),
        limit = size - 1;
      for (let line = 0; line < count; line++) {
        const start = line * stride;
        let s = a[start] * r;
        for (let i = 0; i <= r; i++) s += a[start + i * step];
        for (let i = 0; i < size; i++) {
          b[start + i * step] = s * f;
          s += a[start + Math.min(limit, i + 1 + r) * step] - a[start + Math.max(0, i - r) * step];
        }
      }
    }
    const r = Math.max(2, Math.round((h / spacing) * 0.044));
    blur(raw, tmp, ny, nx, 1, nx, r);
    blur(tmp, wide, nx, ny, nx, 1, r);
    blur(wide, tmp, ny, nx, 1, nx, r);
    blur(tmp, wide, nx, ny, nx, 1, r);
    const rgb = img.data;
    const paper = dark ? [11, 10, 26] : [251, 250, 255],
      deep = [0, 9, 61];
    // Match the exact flat colours of the adjoining sections. Only the
    // moving strip of partially filled cells shifts through blue-violet.
    const edge = dark ? [6, 20, 47] : [-57, -50, -15];
    for (let k = 0; k < wide.length; k++) {
      const y = (Math.floor(k / nx) + 0.5) / ny;
      const a = unit(wide[k]) * ease(0.015, 0.102, y);
      const f = mix(a, 1, ease(0.82, 0.975, y)),
        v = 4 * f * (1 - f);
      rgb[4 * k] = mix(paper[0], deep[0], f) + edge[0] * v;
      rgb[4 * k + 1] = mix(paper[1], deep[1], f) + edge[1] * v;
      rgb[4 * k + 2] = mix(paper[2], deep[2], f) + edge[2] * v;
      rgb[4 * k + 3] = 255;
    }
    pen.putImageData(img, 0, 0);
    c.globalAlpha = 1;
    c.drawImage(layer, 0, 0, w, h);
    return {
      surface: u => height[Math.max(0, Math.min(nx - 1, Math.floor(u * nx)))] / h,
      wet: (x, y) =>
        wide[
          Math.max(0, Math.min(ny - 1, Math.floor(y * sy))) * nx + Math.max(0, Math.min(nx - 1, Math.floor(x * sx)))
        ],
    };
  }
  function water(c, w, h, t, dark, pointer, visitor) {
    const stamp = Math.min(11.6, Math.max(8, h * 0.049, w / 228));
    const dx = Math.max(4.6, stamp * 0.626, w / 282),
      dy = 0.84 * stamp;
    const spacing = Math.max(1.82 * h, Math.min(2.94 * h, w * 0.422));
    const speed = 0.395 * h,
      lead = w * 0.465 - speed * 1.52;
    const topInk = dark ? '#e7fcff' : '#362774',
      light = dark ? '#b8a0ff' : '#673bc4';
    const foam = '#f2fdff',
      ice = '#9ae6ff',
      lime = '#beff48',
      blue = '#719dff';
    const waves = [],
      all = [],
      impacts = [];
    function drift(x, time) {
      const u = x / h;
      const wind =
        0.043 * sin(3.21 * u - 1.42 * time) +
        0.021 * sin(5.5 * u + 0.93 * time) +
        0.009 * cos(11.4 * u - 2.7 * time) +
        0.004 * sin(21 * u - 4.3 * time);
      const wake = pointer?.a
        ? 0.064 * pointer.a * bell((x - w * pointer.x) / (0.43 * h)) * cos(7 * u - 4.3 * time)
        : 0;
      return 0.613 + wind + wake;
    }
    const first = Math.floor((lead + speed * t) / spacing);
    // The pressure wave crosses the join between neighbouring swells.
    // Evaluate it in world coordinates, even after its parent crest leaves.
    for (let j = first + 3; j >= first - Math.ceil(w / spacing) - 3; j--) {
      const seed = 47 + j * 23.6,
        size = h * (j === 0 ? 1 : 0.7 + 0.29 * rand(seed));
      const target = j === 0 ? w * 0.465 : w * (0.28 + 0.3 * rand(seed + 1));
      const age = t + (lead - j * spacing - target) / speed;
      if (age > 0 && age < 2.7)
        impacts.push({
          age,
          size,
          x: target + 0.416 * size,
          strength: ease(0, 0.15, age) * (1 - ease(0.33, 2.7, age)),
        });
    }
    for (let j = first + 2; j >= first - Math.ceil(w / spacing) - 2; j--) {
      const origin = lead + speed * t - j * spacing;
      if (origin - 0.63 * spacing > w + h * 0.25 || origin + 0.37 * spacing < -h * 0.25) continue;
      const seed = 47 + j * 23.6;
      const scale = j === 0 ? 1 : 0.7 + 0.29 * rand(seed);
      const target = j === 0 ? w * 0.465 : w * (0.28 + 0.3 * rand(seed + 1));
      const age = (origin - target) / speed;
      const pitch = ease(-1.88, -0.43, age);
      const fall = unit(1 + age / 0.81) ** 2;
      const heal = ease(0.03, 1.14, age);
      const curl = pitch * (1 - heal);
      const size = h * scale;
      const high = (0.357 + 0.06 * rand(seed + 2)) * size;
      const growth = 0.34 + 0.66 * ease(-3.16, -0.76, age);
      const amp = high * growth * (1 - 0.66 * ease(-0.02, 1.31, age));
      const cx = target + 0.416 * size;
      const crashY = drift(cx, t - age) * h;
      const splash = ease(-0.04, 0.16, age) * (1 - ease(0.33, 2.7, age));
      const points = [];
      let arc = 0;
      function emit(x, y, cap) {
        const px = origin + x * size;
        let pulse = 0,
          boil = 0;
        for (const impact of impacts) {
          const { size: s, x: center, strength, age: a } = impact;
          const ring = (px - center) / s,
            run = ring - 0.73 * a;
          pulse +=
            strength *
            s *
            (0.095 * bell((run + 0.01) / 0.228) +
              0.035 * sin(18 * run - 0.52) * bell(run / 0.51) +
              0.039 * bell((ring + 0.61 * a) / 0.21));
          boil += strength * bell((run + 0.112 * a) / (0.26 + 0.41 * a));
        }
        const py = Math.max(0.098 * h, h * drift(px, t) - amp * y - pulse);
        const prev = points.at(-1);
        if (prev) arc += Math.hypot(px - prev.x, py - prev.y);
        const charge = unit(cap * curl + boil);
        const p = { x: px, y: py, arc, charge };
        points.push(p);
        all.push(p);
      }
      let last = [(-0.63 * spacing) / size, 0, 0];
      emit(...last);
      function segment(a, b, end, steps) {
        const [px, py, heat] = last;
        for (let n = 1; n <= steps; n++) {
          const q = n / steps;
          emit(curve(px, a[0], b[0], end[0], q), curve(py, a[1], b[1], end[1], q), mix(heat, end[2], q));
        }
        last = end;
      }
      // From the long windward face through the lip to the trough.
      // All coordinates are material coordinates. No second crest is drawn.
      const back = (0.63 * spacing) / size;
      const trough = (0.37 * spacing) / size;
      segment([-0.61 * back, 0], [-0.38 - 0.098 * curl, 1], [0, 1, 0.65], 78);
      const peak = arc;
      let innerStart, innerEnd;
      if (age < 0) {
        const lip = mix(0.161, 0.303 + 0.113 * fall, pitch);
        const drop = mix(0.86, 0.814 * (1 - fall), pitch);
        segment([0.07 + 0.15 * pitch, 1], [lip + 0.043 * pitch * fall, drop + 0.08 + 0.18 * fall], [lip, drop, 1], 29);
        innerStart = points.length;
        segment(
          [lip + 0.052 * (1 - pitch) - (0.041 + 0.058 * fall) * pitch, drop - 0.095 * (1 - fall) + 0.263 * fall],
          [mix(0.251, 0.247, pitch), 0.694],
          [mix(0.29, 0.168, pitch), mix(0.54, 0.691, pitch), 0.56],
          20
        );
        segment(
          [mix(0.34, 0.021, pitch), mix(0.352, 0.691, pitch)],
          [mix(0.365, -0.025, pitch), mix(0.13, 0, pitch)],
          [mix(0.5, 0.416, pitch), 0, 0],
          38
        );
        innerEnd = points.length;
      } else {
        // After contact only the outside face remains. The water fills
        // the barrel as momentum lifts the first outward-moving ripple.
        const tip = mix(0.416, 0.5, heal);
        segment([mix(0.22, 0.165, heal), 1], [mix(0.459, 0.329, heal), mix(0.26, 0, heal)], [tip, 0, 1], 29);
        // Keep the trapped air in the coverage integral until it vanishes.
        // Its boundary contracts in place, avoiding a single-frame colour cut.
        const air = 1 - ease(0, 0.34, age);
        if (air > 0) {
          innerStart = points.length;
          const at = (x, y) => [mix(tip, x, air), y * air];
          segment(at(0.317, 0.263), at(0.247, 0.694), [...at(0.168, 0.691), 0.56], 20);
          segment(at(0.021, 0.691), at(-0.025, 0), [tip, 0, 0], 38);
          innerEnd = points.length;
        }
      }
      segment([0.57, 0], [0.64 * trough, -0.057], [trough, 0, 0], 33);
      waves.push({ points, peak, innerStart, innerEnd, arc, cx, crashY, age, size, scale, seed, splash, curl });
    }
    const { surface, wet } = tint(c, w, h, all, dark);
    type(c, stamp);
    // Keep the visiting swimmer legible against the crest.
    function quiet(x, y) {
      if (!visitor) return 1;
      const { centre, length, opacity } = visitor;
      const dx = x - centre.x,
        dy = y - centre.y;
      const along = (dx * centre.tx + dy * centre.ty) / (length * 0.7);
      const across = (dy * centre.tx - dx * centre.ty) / (length * 0.29);
      return 1 - 0.78 * opacity * Math.max(0, 1 - along * along - across * across);
    }
    // Lay type along the moving arc at uniform intervals. Deeper rows
    // follow the local normal, then relax into horizontal ripples.
    for (const b of waves) {
      const { points: ps, arc, age, seed, curl, scale, size } = b;
      // Keep the phase anchored to the crest. Add or lose one glyph at
      // the ends as it stretches, so existing characters never jump a cell.
      const count = Math.round(b.peak / dx),
        right = Math.round((arc - b.peak) / dx);
      let i = 1;
      for (let j = -count; j < right; j++) {
        const s = b.peak + (j + 0.5) * dx;
        while (i < ps.length - 1 && ps[i].arc < s) i++;
        const a = ps[i - 1],
          z = ps[i],
          f = unit((s - a.arc) / Math.max(z.arc - a.arc, 0.0001));
        const x = mix(a.x, z.x, f),
          y = mix(a.y, z.y, f),
          power = mix(a.charge, z.charge, f);
        if (x < -h * 0.39 || x > w + h * 0.39) continue;
        const l = ps[Math.max(0, i - 3)],
          r = ps[Math.min(ps.length - 1, i + 2)];
        const len = Math.max(0.01, Math.hypot(r.x - l.x, r.y - l.y));
        const nx = (l.y - r.y) / len,
          ny = (r.x - l.x) / len;
        const u = (x - 0.61 * speed * t) / h;
        const chop = sin(14.1 * u + 2.17 * t) + 0.59 * sin(27.4 * u - t * 2.7) + 0.22 * sin(42 * u - 1.5 * t);
        const shade = rand(j * 3.1 + seed);
        const a0 = (0.5 - shade) * power * 0.45;
        const inner = b.innerStart !== undefined && i >= b.innerStart && i < b.innerEnd;
        const visible = inner ? 1 - ease(0.02, 0.31, age) : 1;
        const amplitude = unit((0.664 - y / h) * 2.1);
        for (let k = -1; k <= 15; k++) {
          const depth = k + 0.062 * chop + a0;
          const d = dy * depth;
          const spread = 1 / (1 + Math.max(0, k) * 0.28);
          const px = x + d * nx * spread;
          const py =
            y +
            d * (1 + (ny - 1) * spread) +
            0.27 * dy * sin(u * 13 + t * 0.91 - k * 0.6) * Math.min(1, Math.abs(k) * 0.23);
          if (px < -dx || px > w + dx || py < stamp || py > h * 0.961) continue;
          const surf = wet(px, py);
          const grain = rand(seed + j * 0.761 + k * 41.51);
          const turbulence = sin(8 * u - 1.7 * t - k * 0.68) + sin(u * 18 + 1.12 * t + k * 0.65);
          const front = k === 0,
            above = k < 0;
          const fade =
            visible *
            quiet(px, py) *
            (1 - ease(0.694, 0.967, py / h)) *
            (above ? 1 : ease(0.06, 0.43, surf)) *
            (inner ? 1 - ease(0.2, 4, k) * curl : 0.79 + 0.21 * ease(-0.15, 0.88, ny));
          if (fade < 0.018) continue;
          const froth = unit(0.34 + 0.68 * power + 0.19 * chop + 0.46 * (grain - 0.5));
          const tint = grain < 0.084 + 0.125 * power;
          if (above) {
            if (froth < 0.24) continue;
            const glyph = froth > 0.81 ? '+' : froth > 0.59 ? ':' : '.';
            mark(
              c,
              glyph,
              px,
              py,
              tint ? (dark ? lime : '#618520') : power > 0.5 ? topInk : light,
              (0.34 + 0.5 * power) * fade
            );
          } else if (front) {
            const glyph = '-~=+*x#%'[Math.round(7 * froth)];
            const ink = !dark && surf < 0.34 ? topInk : tint ? lime : froth > 0.34 ? foam : ice;
            mark(c, glyph, px, py, ink, 0.99 * fade);
          } else {
            const value = unit(
              (0.62 + 0.31 * amplitude + 0.21 * turbulence + 0.38 * power + 0.15 * (grain - 0.5)) *
                Math.exp(-k * 0.183)
            );
            const glyph = '..::-==+*x#'[Math.max(1, Math.round(value * 10))];
            const ink =
              k === 1 ? (tint && power > 0.6 ? lime : ice) : k <= 3 ? '#7fc4ff' : turbulence > 0.12 ? blue : '#b39cff';
            const alpha = (0.31 + 0.68 * value) * Math.exp(-0.071 * k) * fade;
            mark(c, glyph, px, py, ink, alpha);
          }
        }
        if (power > 0.52 && age < -0.09 && ny > 0.5 && y < h * 0.4 && j % 2) {
          // Spindrift is emitted along the outward normal of this crest.
          for (let k = 0; k < 3; k++) {
            const phase = (shade + t * (0.85 + 0.22 * rand(j)) + 0.34 * k) % 1;
            const xx = x - size * (0.19 + 0.23 * rand(j + 1)) * phase;
            const yy = y - size * phase * (0.35 - 0.315 * phase) * ny;
            if (yy > stamp && wet(xx, yy) < 0.42)
              mark(c, k === 1 ? ':' : '.', xx, yy, topInk, power * (1 - phase) * ease(-0.09, -0.48, age));
          }
        }
      }
      if (age < 0 || age > 1.8) continue;
      for (let j = 0; j < 120 * scale; j++) {
        const key = seed + j * 4.141;
        const a = age - rand(key) * 0.21;
        if (a <= 0 || a > 1.43) continue;
        const vx = (rand(key + 1) - 0.22) * 1.24,
          vy = 0.35 + 1.17 * rand(key + 2);
        const x = b.cx + size * ((rand(key + 3) - 0.5) * 0.11 + vx * a);
        const y = b.crashY + size * (1.64 * a * a - vy * a);
        if (y < stamp || y >= h * 0.91 || x < 0 || x > w) continue;
        const air = 1 - ease(0.18, 0.61, wet(x, y));
        const ink = j % 9 === 0 ? (dark ? lime : '#507819') : j % 3 === 0 ? light : topInk;
        mark(
          c,
          j % 11 === 0 ? '*' : j % 5 === 0 ? '+' : j % 3 === 0 ? ':' : '.',
          x,
          y,
          ink,
          b.splash * air * (1 - 0.26 * a)
        );
      }
    }
    c.globalAlpha = 1;
    return surface;
  }
  // Below the project the sea diffuses into the paper. There is no
  // surface here. Light passes quietly across a fixed screen of type.
  function dissolve(c, w, h, t, dark) {
    const tones = dark
      ? ['#00093d', '#030d42', '#0a1549', '#101639', '#11112b', '#0b0a1a']
      : ['#00093d', '#0b1a59', '#253c82', '#7687bf', '#e3e5f7', '#fbfaff'];
    const stops = [0.018, 0.2, 0.343, 0.524, 0.759, 0.95];
    const background = c.createLinearGradient(0, 0, 0, h);
    tones.forEach((v, i) => background.addColorStop(stops[i], v));
    c.globalAlpha = 1;
    c.fillStyle = background;
    c.fillRect(0, 0, w, h);
    const pitch = Math.max(5.1, Math.min(7.85, 0.034 * h), w / 240);
    const cols = Math.ceil(w / pitch),
      rows = Math.max(11, Math.round(h / (pitch * 1.41)));
    type(c, Math.min(pitch * 1.58, 12));
    const tones1 = ['#7696ff', '#82c7ff', '#b8a2ff', '#98ddff', '#b6fa61'];
    const tones2 = ['#42377b', '#4a55b3', '#624db3', '#713bb5', '#52711b'];
    for (let i = 0; i < cols; i++) {
      const u = (i + 0.5) / cols,
        seed = rand(i * 31.7);
      const x = u * w;
      const trail = rand(i + 0.364);
      for (let j = 0; j < rows; j++) {
        const v = (j + 0.5) / rows;
        if (v < 0.047 || v > 0.937) continue;
        const hash = rand(i * 17 + j * 341.72);
        const length = 0.914 + 0.16 * (trail - 0.6) + 0.074 * (hash - 0.5);
        // Uneven lengths turn the last few rows into scattered pinpoints.
        const level = 1 - ease(0.212, length, v);
        if (level < 0.025 || hash > level + 0.16) continue;
        const drop = bell((v - (((t * (0.105 + 0.052 * seed) + seed * 4.2) % 1.65) - 0.25)) / 0.12);
        const ray = 0.5 + 0.5 * cos((u + 0.033 * v) * 19 - 0.44 * t + cos(34 * u - 0.29 * t));
        const glow = pow(ray, 4) * (0.46 + 0.54 * seed);
        const scatter = rand(i * 137.423 + j * 9.144);
        const density = unit((0.37 + 0.37 * scatter + 0.14 * glow + 0.23 * drop) * level);
        const ch = '..::-=+*x#'[Math.min(9, Math.floor(density * 10))];
        const shade = scatter > 0.975 && drop > 0.38 ? 4 : scatter > 0.85 ? 3 : seed > 0.82 ? 2 : glow > 0.2 ? 1 : 0;
        const color = dark || v < 0.55 ? tones1[shade] : tones2[shade];
        const alpha = ease(0.04, 0.33, v) * (0.13 + 0.21 * scatter + 0.29 * glow + 0.34 * drop) * Math.sqrt(level);
        mark(c, ch, x, v * h, color, alpha);
      }
    }
    c.globalAlpha = 1;
  }
  return { water, weave, dissolve };
};
