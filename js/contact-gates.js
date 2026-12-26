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
    new ResizeObserver(sync).observe(canvas);
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('tape-pause-change', sync);
    reduced.addEventListener('change', sync);
    dark.addEventListener('change', sync);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  }

  // The static frame stays in place if textures fail to load or decode.
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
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
        c.globalAlpha = 0.68 * (1 - fog) * ease((0.77 - fog) * 4);
        c.drawImage(stone, left, top, 470 * front, h - top);
        c.globalAlpha = 1;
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
    function render(t, px, py, light) {
      let w = c.canvas.width,
        h = c.canvas.height,
        u = Math.min(w / 1040, h / 1000);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      c.setTransform(u, 0, 0, u, w * 0.5 - u * 500, h * 0.5 - u * 485);
      let move = sin(0.22 * t),
        z = 0.985 + 0.047 * cos(t * 0.27),
        camX = px * 24 + 13 * move,
        camY = py * 15 + 6 * sin(0.31 * t);
      let x = 500 - camX / z,
        y = 570 - camY / z;
      let left = x - 165 / z,
        right = x + 165 / z,
        b = y - 416 / z;
      glow(x, y - 130, 458, light ? '#f8b98269' : '#b787a41e');
      c.save();
      c.beginPath();
      c.rect(left - 2, b - 2, right - left + 4, 837 - b);
      c.clip();
      fill(180, 0, 640, 880, gradient(0, 60, 0, 630, '#1d224c', '#5a6391', '#9e8ea3', '#f4ac9f', '#ffdbb0'));
      glow(390, 538, 235, '#ffce98b0');
      for (const [a, d, r, p] of stars) {
        c.globalAlpha = (0.52 + 0.32 * sin(t * 0.71 + p)) * (1 - sat((d - 220) / 225));
        fill(a, d, r, r, '#fff6dd');
      }
      c.globalAlpha = 1;
      crescent(480, 249);
      // Successive arches emerge from the haze and pass the rim of the opening.
      const travel = t / 15 + 0.12,
        phase = wrap(travel);
      for (let i = 7; i >= 0; i--) {
        let depth = 0.43 + 1.98 * (i + 1 - phase),
          id = i + Math.floor(travel),
          fog = sat(1 - Math.exp(-0.42 * (depth - 1)));
        let a = 500 - ((camX * 1.7 + 24 * sin(t * 0.23) + 10) * ease((depth - 0.43) * 2.1)) / depth,
          d = 570 - (camY * 2) / depth;
        let width = 1 / depth;
        gate(a, d, depth, camX, camY, fog);
        if (depth < 7 && id % 3 !== 1) {
          if (id % 2 === 0) {
            c.save();
            c.translate(2 * a, 0);
            c.scale(-1, 1);
          }
          c.globalAlpha = ease((depth - 1.1) * 1.8) * ease((7 - depth) * 0.25) * 0.66;
          c.drawImage(tree, a - 113 * width, d - 298 * width, 500 * width, 525 * width);
          c.globalAlpha = 1;
          if (id % 2 === 0) c.restore();
        }
        for (let j = 0; j < 5; j++) {
          const k = wrap(j * 0.2 + t * 0.008 + id * 0.235);
          cloud(
            j + id,
            500 + 690 * (k - 0.5) - camX / depth,
            571 + 115 / depth + 12 * sin(id * 30 + j * 45 + t * 0.19),
            190 + 355 / depth,
            37 + 146 / depth,
            0.43 * ease(depth - 0.95) * ease(14 - depth),
          );
        }
      }
      fill(235, 495, 530, 320, gradient(0, 495, 0, 820, '#f6b8a600', '#ffcfae9c', '#cb898e'));
      for (let i = 0; i < 10; i++)
        cloud(
          i,
          205 + wrap(i * 0.1 + t * 0.012) * 590,
          677 + sin(7 * i + 0.21 * t) * 24,
          248,
          122 + 22 * cos(i),
          0.84,
        );
      c.restore();
      gate(x, y, z, camX, camY, 0);
      c.save();
      c.translate(x, y);
      c.scale(1 / z, 1 / z);
      c.translate(-500, -570);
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
        c.globalAlpha = ease(p * 7) * ease((1 - p) * 6);
        poly([-4, 0, 0, -2, 3, -1, 6, 0, 1, 2], f > 0.6 ? '#ff8b45' : '#cf4228');
        c.restore();
      }
      c.restore();
      // Fog banks travel at independent depths, wrapping outside the viewport.
      for (let row = 0; row < 3; row++) {
        for (let j = 0; j < 9; j++) {
          let p = wrap(j / 9 + row * 0.36 + t * (0.006 + 0.0025 * row));
          let X = 500 + (p - 0.5) * 1580 - camX * (1.15 + 0.18 * row);
          let Y =
            746 + row * 83 + sin(j * 3.5 + row * 0.84 + t * 0.19) * 36 + cos(X * 0.014) * 40 - camY * 1.4;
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
      c.globalCompositeOperation = 'source-over';
    }
    return render;
  }
})();
