// CH 03. The film's closed Clifford orbit, sampled directly on the visible tile grid.
function createBinaryAttractor(canvas, sin, cos) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const tau = 2 * Math.PI, period = 30000, keys = 240;
  const seeds = 30, warm = 17, visits = 48;
  const ca = Math.cos(.21), sa = Math.sin(.21);
  const smooth = value => {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  };

  // Every fourth sample from the atlas's periodic OKLab colour ramp.
  const ramp = (
    "524ed4 4f51d7 5056dc 525ee3 5666eb 5a6ff2 5d79f7 5e83fa 5c8dfa 5898f7 51a4f2 49afec 41bae5 3bc3df 3acbda 40d2d6 " +
    "4ad9d4 56ded2 63e3d0 72e7ce 80ebcb 8fedc8 9fefc4 b0f0c0 c2f1bb d4f0b6 e3efb0 f1eca9 fce7a2 ffe29a ffda90 ffd185 " +
    "ffc679 ffbc6f ffb166 ffa760 ff9e5f ff9561 ff8b66 ff826d ff7874 fe6f7a fc6781 f96187 f55c8d f15893 ec569a e754a0 " +
    "e153a7 db53ae d554b5 ce57bc c65ac5 be5fce b563d7 ab65df a267e5 9867e8 8d64e8 8160e6 755ae1 6a55dc 6050d7 584ed4"
  ).split(" ").map(hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)));
  const hues = 256, shades = 40, colors = [], brightInk = new Uint8Array(hues * shades);
  for (let h = 0; h < hues; h++) {
    const from = ramp[h >> 2], to = ramp[((h >> 2) + 1) % ramp.length], mix = (h % 4) / 4;
    for (let s = 0; s < shades; s++) {
      const gain = .48 + .64 * s / (shades - 1);
      const [r, g, b] = from.map((v, i) => Math.min(255, Math.round((v + mix * (to[i] - v)) * gain)));
      colors.push(`rgb(${r},${g},${b})`);
      brightInk[h * shades + s] = .2126 * r + .7152 * g + .0722 * b < 127;
    }
  }

  const labels = ["00", "01", "10", "11"], slot = 48;
  const glyphs = document.createElement("canvas");
  glyphs.width = slot * labels.length;
  glyphs.height = slot * 2;
  const pen = glyphs.getContext("2d");
  pen.font = "bold 30px ui-monospace, Menlo, Consolas, monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (let ink = 0; ink < 2; ink++) {
    pen.fillStyle = ink ? "#f7f5e9" : "#101222";
    labels.forEach((label, i) => pen.fillText(label, (i + .5) * slot, (ink + .52) * slot));
  }

  function parameters(phase) {
    return [-1.55 + .145 * Math.cos(phase + .48), 1.56 + .145 * Math.sin(phase - .25),
      1 + .105 * Math.sin(2 * phase + .92), .70 + .085 * Math.cos(phase + .52)];
  }

  let width, height, pitch, unit, x0, y0, radius, cols, normalize, dpr;
  let time = 0;
  const frames = new Map();
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 2200 / Math.max(1, rect.width, rect.height));
    if (rect.width === width && rect.height === height && ratio === dpr) return;
    width = rect.width; height = rect.height; dpr = ratio;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(canvas.width / Math.max(1, width), 0, 0, canvas.height / Math.max(1, height), 0, 0);
    const compact = matchMedia("(max-width: 800px)").matches;
    x0 = width * (compact ? .5 : .70);
    y0 = height * (compact ? .53 : .51);
    unit = Math.min(width / (compact ? 4.55 : 7.75), height / 4.10);
    pitch = Math.max(compact ? 10 : 14, Math.min(21, unit / 8.5));
    radius = Math.ceil(2.6 * unit / pitch) + 1;
    cols = radius * 2 + 1;
    normalize = (4096 * 72) / (seeds * seeds * visits) * (4 * unit / (45 * pitch)) ** 2;
    frames.clear();
  }

  function densityKey(index) {
    index = (index + keys) % keys;
    if (frames.has(index)) return frames.get(index);
    const [a, b, c, d] = parameters(tau * index / keys);
    const counts = new Float32Array(cols * cols), zoom = unit / pitch;
    for (let j = 0; j < seeds; j++) {
      for (let i = 0; i < seeds; i++) {
        let x = 4 * (i + .5) / seeds - 2, y = 3.4 * (j + .5) / seeds - 1.7;
        for (let step = 0; step < warm + visits; step++) {
          const nextX = sin(a * y) + c * cos(a * x);
          y = sin(b * x) + d * cos(b * y);
          x = nextX;
          if (step < warm) continue;
          const gx = radius + (ca * x - sa * y) * zoom;
          const gy = radius - (sa * x + ca * y) * zoom;
          const col = Math.floor(gx), row = Math.floor(gy);
          const fx = gx - col, fy = gy - row, k = row * cols + col;
          counts[k] += (1 - fx) * (1 - fy);
          counts[k + 1] += fx * (1 - fy);
          counts[k + cols] += (1 - fx) * fy;
          counts[k + cols + 1] += fx * fy;
        }
      }
    }
    // Only the three neighbouring samples are needed while playing forward.
    if (frames.size === 3) frames.delete(frames.keys().next().value);
    frames.set(index, counts);
    return counts;
  }

  function draw(elapsed) {
    if (!unit) return;
    time = (time + elapsed) % period;
    const phase = tau * time / period;
    const pos = time * keys / period, k = Math.floor(pos), t = pos - k;
    const prev = densityKey(k - 1), curr = densityKey(k), next = densityKey(k + 1);
    // A quadratic B-spline has a continuous velocity, including at the loop seam.
    const w0 = .5 * (1 - t) ** 2, w2 = .5 * t * t, w1 = 1 - w0 - w2;
    const [a, b, c, d] = parameters(phase);
    const worldPitch = pitch / unit;
    ctx.clearRect(0, 0, width, height);
    for (let row = 0; row < cols; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const density = normalize * (w0 * prev[i] + w1 * curr[i] + w2 * next[i]);
        const level = Math.min(1, Math.log1p(density / 32) / 3.88);
        if (level <= .045) continue;
        const side = .936 * pitch * smooth((level - .045) / .80) ** .28;
        const dx = col - radius, dy = row - radius;
        const x = (ca * dx - sa * dy) * worldPitch, y = (-sa * dx - ca * dy) * worldPitch;
        const det = a * b * (c * d * sin(a * x) * sin(b * y) - cos(a * y) * cos(b * x));
        const hue = .34 + time / period + .22 * Math.tanh(det / 1.9) + .080 * x - .031 * y + .15 * level;
        const shade = Math.floor((hue - Math.floor(hue)) * hues) * shades + Math.round((shades - 1) * level);
        const sx = x0 + dx * pitch - side / 2, sy = y0 + dy * pitch - side / 2;
        ctx.fillStyle = colors[shade];
        ctx.fillRect(sx, sy, side, side);
        const labelAlpha = smooth((side - 5) / 3);
        if (!labelAlpha) continue;
        const label = Math.min(3, Math.floor(4 * level));
        ctx.globalAlpha = labelAlpha;
        ctx.drawImage(glyphs, label * slot, brightInk[shade] * slot, slot, slot, sx, sy, side, side);
        ctx.globalAlpha = 1;
      }
    }
  }
  return { resize, draw };
}
