// The backdrop is painted once per selection. Only two surfaces are needed
// for the dissolve. Reading the local cover keeps the player out of this path.
const cap = (x) => Math.max(0, Math.min(x, 1));
const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
const blend = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
const ramps = [
  '  .:,~+*xo0#@',
  '  .,;+o*xO8%@',
  '  .:-=/+X*$#@',
  '  .,~-+=*o8%@',
  '  .:-/|+X#%M@',
  '  .:+[]xX#8%@',
  '  .:,~/+=*#%@',
];

// Light from two spools and a bent, five-colour strip of magnetic tape.
function shelf(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w * 3;
  canvas.height = h * 3;
  const c = canvas.getContext('2d');
  c.scale(canvas.width, canvas.height);
  c.fillStyle = '#080916';
  c.fillRect(0, 0, 1, 1);
  c.save();
  c.scale(1, (w / h) * 0.64);
  for (const [x, y, a] of [
    [0.11, 0.26, -0.32],
    [0.91, 0.73, 0.23],
  ]) {
    c.save();
    c.translate(x, (y * h) / (w * 0.64));
    c.rotate(a);
    for (let i = 0; i < 13; i++) {
      c.strokeStyle = ['#533c8b', '#38618d', '#558b8d', '#8662c7'][i % 4];
      c.lineWidth = i % 4 ? 0.007 : 0.011;
      c.beginPath();
      c.arc(0, 0, 0.064 + i * 0.016, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.strokeStyle = '#e3bcee';
      c.lineWidth = 0.014;
      c.beginPath();
      c.moveTo(0.026, 0);
      c.lineTo(0.062, 0);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
  const colors = ['#5f55eb', '#40bdb3', '#f7bc4f', '#e96e64', '#cf458a'];
  colors.forEach((v, i) => {
    const y = (i - 2) * 0.036;
    c.lineWidth = 0.027;
    c.strokeStyle = v;
    c.beginPath();
    c.moveTo(-0.1, 0.76 + y);
    c.bezierCurveTo(0.29, 0.83 + y, 0.18, 0.23 + y, 0.55, 0.42 + y);
    c.bezierCurveTo(0.81, 0.57 + y, 0.82, 0.16 + y, 1.08, 0.24 + y);
    c.stroke();
  });
  return canvas;
}

function raster(layer, img, entry, idx) {
  const width = layer.clientWidth,
    height = layer.clientHeight;
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / (width * height)));
  const cell = Math.max(width < 680 ? 5.8 : 7.3, width / 280, height / 210);
  const w = Math.ceil(width / cell),
    h = Math.ceil(height / (cell * 1.41));
  const grid = idx < 0;
  const source = grid ? shelf(w, h) : img;
  const sample = document.createElement('canvas');
  sample.width = w;
  sample.height = h;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  const zoom = Math.max(width / source.width, height / source.height);
  const dx = grid ? 1 : (source.width * zoom) / width,
    dy = grid ? 1 : (source.height * zoom) / height;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, (w * (1 - dx)) / 2, (h * (1 - dy)) / 2, w * dx, h * dy);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const n = w * h,
    light = new Float32Array(n);
  for (let i = 0; i < n; i++)
    light[i] = pixels[i * 4] * 0.28 + pixels[i * 4 + 1] * 0.54 + pixels[i * 4 + 2] * 0.18;
  const ranked = light.slice().sort(),
    low = ranked[Math.floor(n * 0.11)],
    high = ranked[Math.floor(n * 0.977)];
  const gain = 1 / Math.max(42, high - low);
  const shades = grid ? ['#8480ff', '#3edac5', '#ffd87b', '#f081ba'] : entry.wave;
  const inks = shades.map(rgb);
  const ink = grid ? [174, 187, 255] : rgb(entry.ink);
  const alphabet = grid ? '  .:~+*oXO#%@' : ramps[idx] || ramps[0];
  layer.width = Math.round(width * scale);
  layer.height = Math.round(height * scale);
  const out = layer.getContext('2d');
  out.scale(layer.width / w, layer.height / h);
  // Work in CSS pixels to avoid fractional type sizes.
  const cw = width / w,
    ch = height / h;
  out.scale(1 / cw, 1 / ch);
  out.font = '600 ' + Math.round(cw * 1.48) + 'px Plex,Menlo,monospace';
  out.textBaseline = 'middle';
  out.textAlign = 'center';
  let seed = 3187;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        u = (x + 0.5) / w,
        v = (y + 0.5) / h;
      const noise = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const contrast =
        Math.abs(light[i] - (light[i + w] ?? light[i])) + Math.abs(light[i] - (light[i + 1] ?? light[i]));
      const l = cap(
        (light[i] - low) * gain * 0.82 + Math.min(0.38, contrast * gain * 0.62) + 0.19 * (noise - 0.28),
      );
      const symbol = alphabet[Math.floor(l * (alphabet.length - 1) + 0.5)];
      if (symbol === ' ') continue;
      const t = cap(u * 0.65 + v * 0.17 + 0.18 * l) * (inks.length - 1);
      const a = Math.floor(t);
      const hue = blend(inks[a], inks[Math.min(inks.length - 1, a + 1)], t - a);
      const tint = blend(ink, hue, 0.73);
      const original = [pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]];
      const col = blend(tint, original, grid ? 0.68 : 0.33);
      out.fillStyle = 'rgb(' + col.join(',') + ')';
      out.globalAlpha = (grid ? 0.3 : 0.35) * (0.29 + 0.71 * l) * (0.73 + 0.27 * noise);
      out.fillText(symbol, (x + 0.5) * cw, (y + 0.56) * ch);
    }
  layer.dataset.motif = grid ? 'tape' : entry.title;
}

export function createBackdrop(shots, library, reduced) {
  const holder = document.createElement('div');
  holder.id = 'backdrop';
  holder.ariaHidden = 'true';
  const layers = [document.createElement('canvas'), document.createElement('canvas')];
  holder.append(...layers);
  document.body.prepend(holder);
  let current = -2,
    front = 0,
    timer,
    generation = 0;
  async function paint() {
    const token = ++generation,
      idx = current;
    if (idx === -2) return;
    let img = null;
    if (idx >= 0) {
      img = new Image();
      img.src = shots[idx];
      try {
        await img.decode();
      } catch {
        return;
      }
    }
    if (token !== generation) return;
    const next = 1 - front;
    raster(layers[next], img, library[idx], idx);
    layers[front].classList.remove('lit');
    layers[next].classList.add('lit');
    front = next;
  }
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(paint, 140);
  });
  return (idx) => {
    if (idx === current) return;
    current = idx;
    holder.classList.toggle('general', idx < 0);
    clearTimeout(timer);
    timer = setTimeout(paint, reduced.matches ? 0 : 55);
  };
}
