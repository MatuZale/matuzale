// Contact has its own lifecycle. Bentos still uses the original ASCII shark.
(() => {
  const canvas = document.querySelector('.contact__gates');
  if (!canvas || !window.IntersectionObserver || !window.ResizeObserver) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const assetBase = new URL('../assets/contact/', document.currentScript.src);
  let frame = 0,
    last = 0,
    time = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  let render,
    visible = false,
    light = false;

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (last && now - last < 24) return;
    const dt = last ? Math.min(0.07, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    const follow = 1 - Math.exp(-dt * 3.1);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    render(time, x, y, light);
  }

  function sync() {
    const paused =
      !visible ||
      document.hidden ||
      reduced.matches ||
      root.classList.contains('deck-open') ||
      root.classList.contains('is-tape-paused');
    if (paused) {
      cancelAnimationFrame(frame);
      frame = last = 0;
    }
    if (!render || !visible || document.hidden) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(2, window.devicePixelRatio || 1, 1450 / Math.max(w, h));
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    const isLight = root.dataset.theme ? root.dataset.theme === 'light' : !dark.matches;
    if (
      width !== canvas.width ||
      height !== canvas.height ||
      light !== isLight ||
      !canvas.classList.contains('is-ready')
    ) {
      canvas.width = width;
      canvas.height = height;
      light = isLight;
      render(time, x, y, light);
      canvas.classList.add('is-ready');
    }
    if (!paused && !frame) frame = requestAnimationFrame(tick);
  }

  async function start() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const assets = {};
    await Promise.all(
      ['tree', 'leaves', 'stone', 'sky'].map(async (name) => {
        const image = new Image();
        image.src = new URL(name + '.webp', assetBase).href;
        await image.decode();
        assets[name] = image;
      }),
    );
    render = landscape(ctx, assets, (w, h) => {
      const layer = document.createElement('canvas');
      layer.width = w;
      layer.height = h;
      return layer;
    });
    const section = canvas.closest('#contact');
    const clamp = (value) => Math.max(-1, Math.min(1, value));
    section.addEventListener(
      'pointermove',
      (event) => {
        if (!frame) return;
        const rect = canvas.getBoundingClientRect();
        targetX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1);
        targetY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1);
      },
      { passive: true },
    );
    section.addEventListener('pointerleave', () => {
      targetX = targetY = 0;
    });
    // A resize or a page restore can put a stopped canvas back on screen
    // before the next observer delivery. Recheck only on lifecycle events.
    function refreshVisibility() {
      const r = canvas.getBoundingClientRect();
      visible = r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
      sync();
    }
    new ResizeObserver(refreshVisibility).observe(canvas);
    window.addEventListener('pageshow', refreshVisibility);
    new MutationObserver(sync).observe(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    document.addEventListener('visibilitychange', refreshVisibility);
    document.addEventListener('tape-pause-change', sync);
    reduced.addEventListener('change', sync);
    dark.addEventListener('change', sync);
    new IntersectionObserver((entries) => {
      // A quick exit and re-entry can be delivered together.
      visible = entries.at(-1).isIntersecting;
      sync();
    }).observe(canvas);
    refreshVisibility();
  }

  // The static frame stays in place if textures fail to load or decode.
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      near.disconnect();
      start().catch((error) => console.warn('Contact landscape unavailable', error));
    },
    { rootMargin: '400px' },
  );
  near.observe(canvas);
  // The first gate is a window onto a second perspective space.
  // Distances along the gallery are measured in units of the focal length.
  function landscape(c, assets, makeCanvas) {
    const { sky, tree, leaves, stone } = assets,
      sin = Math.sin,
      cos = Math.cos;
    const wrap = (t) => t - Math.floor(t),
      sat = (t) => Math.max(0, Math.min(1, t));
    const ease = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
    const rgb = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * sat(t))).join(',') + ')';
    function gradient(x, y, X, Y, ...colors) {
      const g = c.createLinearGradient(x, y, X, Y);
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    }
    function fill(x, y, w, h, paint) {
      c.fillStyle = paint;
      c.fillRect(x, y, w, h);
    }
    function poly(points, color) {
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    function glow(x, y, r, color) {
      let g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + '00');
      fill(x - r, y - r, 2 * r, 2 * r, g);
    }
    const dust = makeCanvas(256, 256),
      dc = dust.getContext('2d');
    let seed = 1223;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 22000; i++) {
      dc.fillStyle = rand() < 0.5 ? '#fff5dc21' : '#0b081822';
      dc.fillRect(rand() * 256, rand() * 256, 1, 1);
    }
    const grain = c.createPattern(dust, 'repeat');
    function cloud(i, x, y, w, h, opacity = 1) {
      if (opacity <= 0.002) return;
      c.globalAlpha = sat(opacity);
      c.drawImage(sky, (i % 3) * 448, (Math.floor(i / 3) % 2) * 352, 448, 352, x - w / 2, y - h / 2, w, h);
      c.globalAlpha = 1;
    }
    function gate(x, y, z, camX, camY, fog) {
      const front = 1 / z,
        back = 1 / (z + 0.128),
        X = 500 + camX,
        Y = 570 + camY;
      const left = x - 235 * front,
        right = x + 235 * front,
        top = y - 490 * front;
      const l = x - 165 * front,
        r = x + 165 * front,
        b = y - 416 * front;
      const L = X + (l - X) * z * back,
        R = X + (r - X) * z * back,
        B = Y + (b - Y) * z * back;
      const h = y + 330 * front;
      const fogColor = [245, 181, 173],
        tint = (a) => rgb(a, fogColor, fog);
      poly([l - 1, b - 1, L + 1, B - 1, L + 1, h, l - 1, h], tint([53, 38, 43]));
      poly([r + 1, b - 1, R - 1, B - 1, R - 1, h, r + 1, h], tint([170, 98, 57]));
      poly([l - 1, b - 1, r + 1, b - 1, R + 1, B + 1, L - 1, B + 1], tint([20, 15, 28]));
      c.save();
      c.beginPath();
      c.rect(left, top, 470 * front, h - top);
      c.rect(l, b, 330 * front, h - b + 1);
      c.clip('evenodd');
      fill(
        left,
        top,
        470 * front,
        h - top,
        gradient(left, top, right, h, tint([74, 58, 56]), tint([28, 23, 35]), tint([60, 37, 42])),
      );
      if (fog < 0.77) {
        const strength = c.globalAlpha;
        c.globalAlpha *= 0.68 * (1 - fog) * ease((0.77 - fog) * 4);
        c.drawImage(stone, left, top, 470 * front, h - top);
        c.globalAlpha = strength;
        fill(
          left,
          top,
          470 * front,
          h - top,
          gradient(left, top, right, h, '#ffb25c1c', '#0c071584', '#1a0b2960'),
        );
        fill(left, top, 5 * front, h - top, '#f5965399');
        fill(r, b, 2 * front, h - b, '#ffb06a8c');
        fill(left, top, 470 * front, 2 * front, '#ffca978c');
      }
      c.restore();
    }
    function crescent(x, y) {
      glow(x, y, 88, '#ffdfaf30');
      c.save();
      c.translate(x, y);
      c.rotate(0.25);
      c.beginPath();
      c.arc(0, 0, 22, -Math.PI / 2, Math.PI / 2);
      c.bezierCurveTo(20, 14, 20, -14, 0, -22);
      c.fillStyle = '#ffefd5';
      c.fill();
      c.restore();
    }
    const stars = Array.from({ length: 92 }, () => [
      rand() * 460 + 270,
      100 + rand() * 380,
      rand() * 1.25,
      rand() * 6.28,
    ]);
    const flakes = Array.from({ length: 21 }, () => [rand(), rand(), rand(), rand()]);
    // The gallery is a continuous path. Only the longer excursions have a
    // beginning and end. Their spacing varies without reseeding every frame.
    const trips = [2];
    function flight(t) {
      while (trips.at(-1) <= t) {
        const i = trips.length;
        trips.push(trips.at(-1) + 43 + 22 * wrap(i * 0.618034 + 0.09 * sin(i * 3.2)));
      }
      const i = Math.max(0, trips.findIndex((start) => start > t) - 1);
      const age = t - trips[i];
      const enter = ease((age - 2.8) / 5.25);
      const returnTrip = ease((age - 13.45) / 5.9);
      return {
        age,
        id: i,
        push: enter * (1 - returnTrip),
        vista: ease((age - 5) / 2.8) * (1 - ease((age - 14) / 2.8)),
        lift: ease((age - 5.5) / 3.25) * (1 - ease((age - 12) / 4.4)),
      };
    }

    // Seven lobes fold along a central ridge. Rotate the facets in 3D instead
    // of scaling a sprite through zero when the wind turns it edge-on.
    const rim = [
      [0, -1],
      [0.12, -0.57],
      [0.24, -0.69],
      [0.2, -0.26],
      [0.59, -0.76],
      [0.55, -0.49],
      [0.7, -0.56],
      [0.46, -0.16],
      [0.98, -0.34],
      [0.79, -0.08],
      [0.89, -0.06],
      [0.52, 0.13],
      [0.72, 0.27],
      [0.47, 0.31],
      [0.56, 0.43],
      [0.17, 0.37],
      [0.06, 0.31],
      [0, 0.38],
    ];
    const outline = rim.concat(
      rim
        .slice(1, -1)
        .reverse()
        .map(([a, b]) => [-a, b]),
    );
    function maple(X, Y, size, roll, pitch, yaw, opacity) {
      if (opacity < 0.005) return;
      c.save();
      c.globalAlpha = sat(opacity);
      c.translate(X, Y);
      c.rotate(roll);
      c.scale(size, size);
      const cp = cos(pitch),
        sp = sin(pitch),
        cy = cos(yaw),
        sy = sin(yaw);
      function project(a, b, h) {
        const z = h * cp + b * sp;
        return [a * cy + z * sy, b * cp - h * sp];
      }
      const base = project(0, 0.29, 0.12);
      const edge = outline.map(([a, b]) => project(a, b, -0.24 * Math.abs(a) + 0.11 * b * b));
      const side = cy * cp;
      const tones =
        side > 0
          ? ['#a91b15', '#e33414', '#ff531c', '#ef3210', '#ff7631']
          : ['#ca3916', '#ff7028', '#ffac49', '#ed4a1f', '#ff8939'];
      poly(edge.flat(), tones[1]);
      for (let k = 0; k < edge.length; k++) {
        const j = (k + 1) % edge.length;
        poly([...base, ...edge[k], ...edge[j]], tones[(k + Math.floor(k / 4)) % 5]);
      }
      c.lineCap = 'round';
      c.strokeStyle = '#ffbc63';
      c.lineWidth = 0.016;
      for (const k of [0, 4, 8, 12, 22, 26, 30]) {
        c.beginPath();
        c.moveTo(...base);
        c.lineTo(...edge[k]);
        c.stroke();
      }
      c.lineWidth = 0.035;
      c.strokeStyle = '#ae421d';
      c.beginPath();
      c.moveTo(...base);
      c.quadraticCurveTo(...project(0.02, 0.66, 0.03), ...project(-0.16, 1.04, -0.05));
      c.stroke();
      c.restore();
    }
    function followLeaf(f, x, y, z) {
      const a = f.age;
      if (a <= 0 || a >= 13.3) return;
      // The starting point is attached to the near bough. A brief updraft
      // at the threshold carries it past the camera and back toward the sky.
      const k = ease(a / 2.1),
        away = ease((a - 5.3) / 5.8),
        rise = ease((a - 7.9) / 5.3);
      const startX = x + 24 / z,
        startY = y - 181 / z;
      const X =
        startX * (1 - k) +
        k *
          (454 +
            91 * sin(a * 1.28 - 0.56) +
            22 * sin(a * 2.9) +
            away * (109 + 147 * sin(a * 0.77 + f.id)) -
            rise * 121);
      const Y =
        startY * (1 - k) +
        k *
          (531 +
            41 * sin(a * 2.07) -
            167 * ease((a - 2.45) / 2.2) +
            178 * ease((a - 5.2) / 2.5) -
            328 * rise);
      const size = (10 + 58 * ease(a / 4.7)) * (1 - 0.85 * away);
      maple(
        X,
        Y,
        size,
        0.43 + a * 1.17 + 0.54 * sin(3 * a),
        0.71 * sin(2.56 * a),
        a * 1.28 + 0.43 * sin(2 * a),
        ease(a * 3) * (1 - ease((a - 11.65) / 1.65)),
      );
    }

    // Bake the sunlit edges, fissures and moss of a basalt outcrop once.
    // The near strata, canopy, hanging roots and loose rocks have separate depths.
    function crag() {
      const tex = makeCanvas(1000, 700),
        g = tex.getContext('2d');
      g.setTransform(2, 0, 0, 2, 500, 118);
      function face(points, paint) {
        g.beginPath();
        for (const [a, b] of points) g.lineTo(a, b);
        g.closePath();
        g.fillStyle = paint;
        g.fill();
      }
      function column(X, Y, w, h) {
        const left = X - w * 0.5,
          right = X + w * 0.5,
          tip = X - w * 0.26 + rand() * w * 0.52;
        const low = Y + h,
          br = Y + h * (0.38 + 0.36 * rand()),
          ridge = X + w * (rand() * 0.45 - 0.34);
        const rock = [
          [left, Y],
          [X, Y - w * 0.15],
          [right, Y],
          [right - 2, br],
          [tip, low],
          [left + 3, br - 5],
        ];
        const value = rand();
        face(rock, rgb([32, 23, 41], [84, 53, 60], value));
        face(
          [rock[0], [ridge, Y], [ridge - 3, br], rock[4], rock[5]],
          rgb([61, 40, 52], [139, 76, 58], rand()),
        );
        face([rock[0], [ridge, Y], [left + 3, br], rock[5]], rgb([120, 65, 56], [231, 148, 88], rand()));
        face(
          [[ridge, Y], rock[2], rock[3], rock[4], [ridge - 3, br]],
          rgb([28, 24, 44], [70, 48, 62], rand()),
        );
        face([[ridge - 3, br], rock[3], rock[4]], '#19152880');
        g.save();
        g.beginPath();
        rock.forEach((p) => g.lineTo(...p));
        g.closePath();
        g.clip();
        for (let i = 0; i < 60; i++) {
          const a = left + rand() * w,
            b = Y + rand() * h;
          face(
            [
              [a, b],
              [a + rand() * 7, b - 4],
              [a + rand() * 3 - 2, b + rand() * 32],
            ],
            rand() < 0.6 ? '#100d2344' : '#eba77226',
          );
        }
        g.restore();
      }
      face(
        [
          [-196, 6],
          [-110, -10],
          [196, 2],
          [115, 60],
          [28, 123],
          [-74, 101],
        ],
        '#241f32',
      );
      for (let i = 0; i < 33; i++) {
        const X = -184 + i * 11.5;
        column(X, rand() * 13, 20 + rand() * 39, 22 + (1 - Math.abs(X - 12) / 211) * (112 + rand() * 121));
      }
      for (let i = 0; i < 65; i++) {
        const X = -193 + i * 6;
        column(X, rand() * 9, 9 + rand() * 19, 7 + rand() * 41);
      }
      for (let i = 0; i < 80; i++) {
        const a = rand() * 367 - 184,
          b = rand() * 76 + 6;
        g.beginPath();
        g.moveTo(a, 7);
        g.quadraticCurveTo(a + rand() * 15 - 5, b * 0.8, a - 3, b);
        g.strokeStyle = i % 2 ? '#493940' : '#352334';
        g.lineWidth = 0.45 + rand();
        g.stroke();
      }
      for (let i = 0; i < 2700; i++) {
        const a = rand() * 403 - 202,
          b = rand() * 13 - 7 + sin(a * 0.035) * 3 + sin(a * 0.14) * 2;
        g.fillStyle = rgb([48, 39, 33], [215, 142, 54], rand() * 0.65 + 0.31 * sat(-b * 0.14));
        g.beginPath();
        g.ellipse(a, b, rand() * 7 + 1, rand() * 4 + 1, rand(), 0, Math.PI * 2);
        g.fill();
      }
      return tex;
    }
    const islandRock = crag();
    const gravel = Array.from({ length: 18 }, () => [rand(), rand(), rand(), rand()]);
    function island(t, f, px, py) {
      const p = f.lift;
      if (p < 0.27) return;
      const approach = ease((f.age - 5) / 10);
      const X = 554 - 71 * approach - 18 * px + 16 * sin(t * 0.4);
      const Y = 447 + 295 * (1 - p) + 10 * sin(0.74 * t) - 11 * py;
      const scale = (0.63 + 0.32 * approach) * (0.58 + 0.42 * p);
      c.save();
      c.globalAlpha = ease((p - 0.27) / 0.57);
      c.translate(X, Y);
      c.scale(scale, scale);
      for (const [a, b, d, e] of gravel) {
        const xx = (a < 0.5 ? -1 : 1) * (119 + 145 * b) + 13 * sin(t * 0.4 + e * 6),
          yy = 45 + 159 * d + 11 * cos(t * 0.52 + a * 9),
          r = 2 + 10 * e * e;
        poly(
          [xx - r, yy, xx + 0.66 * r, yy - 0.45 * r, xx + r, yy + 0.73 * r, xx, yy + 1.57 * r],
          '#433046',
        );
        poly([xx - r, yy, xx, yy + 0.16 * r, xx, yy + 1.57 * r], '#bd7756');
      }
      // A miniature stone doorway echoes the arch the viewer came through.
      const drift = 16 * px + 32 * (approach - 0.5);
      c.save();
      c.translate(-116 + drift, -8);
      c.scale(0.28, 0.28);
      c.translate(-500, -790);
      gate(500, 570, 1, 14, 0, 0.03);
      c.restore();
      c.drawImage(islandRock, -250, -59, 500, 350);
      const dx = 84 - drift * 0.45;
      c.drawImage(tree, dx - 277, -295, 506, 531);
      c.drawImage(leaves, dx - 277 + sin(1.35 * t) * 3, -295 + 1.4 * cos(t), 506, 531);
      c.restore();
    }

    function render(t, px, py, light) {
      const f = flight(t),
        push = f.push;
      let w = c.canvas.width,
        h = c.canvas.height,
        u = Math.min(w / 1040, h / 1000);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      c.setTransform(u, 0, 0, u, w * 0.5 - u * 500, h * 0.5 - u * 485);
      let move = sin(0.22 * t),
        z = (0.985 + 0.047 * cos(t * 0.27)) * (1 - 0.864 * push),
        camX = px * 24 + 13 * move,
        camY = py * 15 + 6 * sin(0.31 * t);
      let x = 500 - (camX / z) * (1 - 0.63 * push) + (1 / z - 1) * push * 11,
        y = 570 - camY / z + (1 / z - 1) * push * 36;
      let left = x - 165 / z,
        right = x + 165 / z,
        b = y - 416 / z;
      glow(x, y - 130, 458 + 110 * push, light ? '#f8b98269' : '#b787a41e');
      c.save();
      c.beginPath();
      c.rect(left - 2, b - 2, right - left + 4, 837 - b);
      c.clip();
      fill(
        -120,
        -100,
        1240,
        1000,
        gradient(0, 60, 0, 630, '#1d224c', '#5a6391', '#9e8ea3', '#f4ac9f', '#ffdbb0'),
      );
      glow(390 - 95 * push, 538, 235 + 190 * push, '#ffce98b0');
      for (const [a, d, r, p] of stars) {
        c.globalAlpha = (0.52 + 0.32 * sin(t * 0.71 + p)) * (1 - sat((d - 220) / 225));
        fill(a, d, r, r, '#fff6dd');
      }
      c.globalAlpha = 1;
      c.save();
      c.translate(480 - 155 * push - px * 6 * push, 249 - 50 * push);
      c.scale(1 + 0.57 * push, 1 + 0.57 * push);
      crescent(0, 0);
      c.restore();
      if (push > 0) {
        c.globalAlpha = push;
        glow(300, 524, 365, '#ffb07669');
        c.globalAlpha = 1;
        for (let i = 0; i < 13; i++) {
          cloud(
            i,
            20 + wrap(i * 0.077 + t * 0.006) * 990,
            483 + sin(i * 3.1 + t * 0.14) * 29,
            250 + 97 * cos(4 * i),
            74 + 28 * sin(i),
            push * 0.65,
          );
        }
      }
      // Successive arches emerge from the haze and pass the rim of the opening.
      const travel = t / 15 + 0.12 + 0.123 * sin(0.134 * t) + 0.06 * sin(0.091 * t) + 0.49 * push,
        phase = wrap(travel);
      for (let i = 7; i >= 0 && f.vista < 1; i--) {
        let depth = 0.43 + 1.98 * (i + 1 - phase),
          id = i + Math.floor(travel),
          fog = sat(1 - Math.exp(-0.42 * (depth - 1)));
        // Close arches cross the camera. Distant ones dissolve into the cloud deck.
        const near = 1 - ease((depth - 0.43) / 0.93);
        depth -= 0.31 * push * near;
        const dissolve = f.vista * (1 - near * (1 - ease((f.vista - 0.32) / 0.58)));
        fog = 1 - (1 - sat(fog)) * (1 - ease(dissolve * 2.9));
        if (depth < 0.27 || dissolve > 0.91) continue;
        let a = 500 - ((camX * 1.7 + 24 * sin(t * 0.23) + 10) * ease((depth - 0.43) * 2.1)) / depth,
          d = 570 - (camY * 2) / depth;
        let width = 1 / depth;
        if (depth < 15) {
          c.save();
          c.globalAlpha = 1 - ease(dissolve * 1.95);
          gate(a, d, depth, camX, camY, fog);
          c.restore();
        }
        const mirror = sin(id * 8.15 + 0.6) > 0;
        if (depth < 7 && cos(id * 4.12) > -0.63) {
          if (mirror) {
            c.save();
            c.translate(2 * a, 0);
            c.scale(-1, 1);
          }
          c.globalAlpha =
            ease((depth - 1.1) * 1.8) * ease((7 - depth) * 0.25) * 0.66 * (1 - ease(dissolve * 2.8));
          c.drawImage(tree, a - 113 * width, d - 298 * width, 500 * width, 525 * width);
          c.globalAlpha = 1;
          if (mirror) c.restore();
        }
        for (let j = 0; j < 5; j++) {
          const k = wrap(j * 0.2 + t * 0.008 + id * 0.235);
          cloud(
            j + id,
            500 + 690 * (k - 0.5) - camX / depth,
            571 + 115 / depth + 12 * sin(id * 30 + j * 45 + t * 0.19),
            190 + 355 / depth,
            37 + 146 / depth,
            0.43 * ease(depth - 0.95) * ease(14 - depth) * (1 - ease(dissolve * 1.25)),
          );
        }
      }
      if (f.vista > 0) {
        c.globalAlpha = f.vista;
        fill(-100, 375, 1200, 285, gradient(0, 375, 0, 660, '#efb1a400', '#ffcfada6', '#ffceaa00'));
        c.globalAlpha = 1;
      }
      fill(-100, 495, 1200, 320, gradient(0, 495, 0, 820, '#f6b8a600', '#ffcfae9c', '#cb898e'));
      island(t, f, px, py);
      for (let i = 0; i < 12; i++) {
        const p = wrap(i * 0.087 + t / (6 + 3 * wrap(i * 0.76)));
        const X =
          500 + 123 * sin(7 * i) + 20 * sin(t * 1.25 + i) - camX * 0.7 + (i % 2 ? 184 : -180) * push;
        const Y = 620 - p * (362 + 92 * push) + 7 * cos(13 * p + i);
        maple(
          X,
          Y,
          3 + 3 * wrap(i * 0.7),
          p * 8 + i,
          0.5 * sin(9 * p),
          p * 9 + i,
          ease(p * 9) * ease((1 - p) * 6) * 0.91,
        );
      }
      for (let i = 0; i < 10; i++)
        cloud(
          i,
          205 + wrap(i * 0.1 + t * 0.012) * 590,
          677 + sin(7 * i + 0.21 * t) * 24,
          248,
          122 + 22 * cos(i),
          0.84 * (1 - 0.59 * push),
        );
      c.restore();
      if (z > 0.16) gate(x, y, z, camX, camY, 0);
      c.save();
      c.translate(x, y);
      c.scale(1 / z, 1 / z);
      c.translate(-500, -570);
      // The bough has passed above the camera before the open sky fills the canvas.
      if (push < 0.99) {
        c.globalAlpha = 1 - ease((push - 0.78) / 0.21);
        c.drawImage(tree, 387 - camX * 0.08, 272 - camY * 0.08, 500, 525);
        c.drawImage(
          leaves,
          387 - camX * 0.1 + 2.6 * sin(t * 1.35) + 1.2 * sin(2.1 * t),
          272 - camY * 0.1 + 1.3 * sin(t * 0.92),
          500,
          525,
        );
        for (const [a, f, k, l] of flakes) {
          let p = wrap(t / (6 + 6 * f) + a),
            wind = sin(9 * p + 5 * l);
          let X = 484 + 315 * k + (k < 0.52 ? -175 : 112) * p + wind * (18 + 22 * p);
          let Y = 386 + 397 * p + 25 * cos(k * 17) + 8 * sin(10 * p);
          c.save();
          c.translate(X, Y);
          c.rotate(p * 15 + wind);
          c.scale(1 + 0.6 * l, 0.3 + 0.7 * Math.abs(cos(p * 18)));
          c.globalAlpha = ease(p * 7) * ease((1 - p) * 6) * (1 - ease((push - 0.45) / 0.31));
          poly([-4, 0, 0, -2, 3, -1, 6, 0, 1, 2], f > 0.6 ? '#ff8b45' : '#cf4228');
          c.restore();
        }
      }
      c.restore();
      followLeaf(f, x, y, z);
      // Fog banks travel at independent depths, wrapping outside the viewport.
      for (let row = 0; row < 3; row++) {
        for (let j = 0; j < 9; j++) {
          let p = wrap(j / 9 + row * 0.36 + t * (0.006 + 0.0025 * row));
          let X = 500 + (p - 0.5) * 1580 - camX * (1.15 + 0.18 * row);
          let Y =
            746 +
            row * 83 +
            push * (54 + 12 * row) +
            sin(j * 3.5 + row * 0.84 + t * 0.19) * 36 +
            cos(X * 0.014) * 40 -
            camY * 1.4;
          cloud(
            j + 2 * row,
            X,
            Y,
            (362 + 59 * row) * (1 + 0.18 * sin(9 * j)),
            (244 + 33 * row) * (1 + 0.18 * cos(j * 22 + t * 0.12)),
            ease((655 - Math.abs(X - 500)) / 240) * (0.96 + 0.02 * row),
          );
        }
      }
      // Mist occludes the change of scale on the way back.
      const veil = ease((f.age - 12) / 2.7) * (1 - ease((f.age - 14.9) / 3.45));
      if (veil > 0)
        for (let i = 0; i < 9; i++) {
          const dir = i % 2 ? 1 : -1;
          const dx = (f.age - 14.64) * 144;
          cloud(i, 500 + dir * (dx + 42 * i), 513 + 84 * cos(i * 8) - dx * 0.29, 632, 392, veil * 0.9);
        }
      c.globalAlpha = 0.18;
      fill(0, 0, 1000, 1000, grain);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'destination-in';
      fill(-600, -600, 2200, 2200, gradient(0, 705, 0, 977, '#000', '#000000d0', '#00000059', '#0000'));
      let mask = c.createLinearGradient(0, 0, 1000, 0);
      for (const [p, a] of [
        [0, 0],
        [0.12, 0.55],
        [0.24, 1],
        [0.77, 1],
        [0.88, 0.55],
        [1, 0],
      ])
        mask.addColorStop(p, 'rgba(0,0,0,' + a + ')');
      fill(-600, -600, 2200, 2200, mask);
      if (push > 0) {
        const halo = c.createRadialGradient(500, 487, 0, 500, 487, 500);
        halo.addColorStop(0.59, '#000');
        halo.addColorStop(0.8, 'rgba(0,0,0,' + (1 - push * 0.28) + ')');
        halo.addColorStop(1, 'rgba(0,0,0,' + (1 - ease(push * 2)) + ')');
        fill(-600, -600, 2200, 2200, halo);
      }
      c.globalCompositeOperation = 'source-over';
    }
    return render;
  }
})();
