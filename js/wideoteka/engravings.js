// The clear window starts at y=172. Keep the centre of every orbit above it.
// Work in label coordinates so the small prints and the 3D textures agree.
const { PI, sin, cos, exp } = Math;
const tau = 2 * PI;

function threads(c, count, steps, curve, width = 1) {
  for (let i = 0; i < count; i++) {
    c.beginPath();
    for (let j = 0; j <= steps; j++) {
      const [x, y] = curve(j / steps, i / (count - 1));
      c.lineTo(x, y);
    }
    c.lineWidth = width * (i % 7 === 0 ? 1.65 : 0.85);
    c.stroke();
  }
}

function silk(c) {
  // Two interlaced lobes with a moving phase difference.
  threads(c, 56, 240, (s, t) => {
    const a = tau * s, b = 3.2 * t;
    return [119 * sin(a) + 22 * cos(3 * a + b), 42 * sin(2 * a + 0.54 * b) + 16 * cos(5 * a - b)];
  }, 0.84);
}

function flower(c) {
  // The radius modulates with the argument of z^8 on the unit circle.
  // Counter-rotate the inner petals like the blades of an iris.
  for (const [radius, order, ink] of [[61, 8, c.strokeStyle], [39, -7, '#ffd58e'], [20, 6, '#ac78ff']]) {
    c.strokeStyle = ink;
    threads(c, 17, 320, (s, t) => {
      const a = tau * s;
      const b = a + 0.26 * t * Math.sign(order) + 0.18 * sin(order * a);
      const r = radius * (0.73 + 0.27 * cos(order * a) - 0.34 * t);
      return [1.55 * r * cos(b), r * sin(b)];
    }, 0.8);
  }
  c.fillStyle = '#fff0bd';
  for (let i = 0; i < 48; i++) {
    const a = i * 2.39996, r = 6 + 2.8 * Math.sqrt(i);
    c.fillRect(r * cos(a), r * sin(a), 1.45, 1.45);
  }
}

function thorn(c) {
  c.translate(35, -5);
  threads(c, 36, 380, (s, t) => {
    const a = s * 4.65 * PI, b = a - 0.48 + 0.36 * t;
    const spine = Math.pow(0.5 + 0.5 * cos(13 * a + 1.7 * t), 9);
    const r = (55 + 12 * t + 38 * spine * (1 - t)) * exp(-0.219 * a);
    return [-2.27 * r * cos(b), r * sin(b)];
  });
}

function lago(c) {
  // Contours on opposite banks share a winding channel of bare aluminium.
  for (const bank of [-1, 1]) {
    threads(c, 33, 190, (s, t) => {
      const a = 6.7 * s - 3.35, f = a + bank * t * 1.6;
      return [36 * a + 15 * cos(3 * f), 24 * sin(a) + 11 * sin(3 * f) + bank * (15 + 64 * t + 7 * cos(2 * f))];
    }, 1.62);
  }
}

function vhs(c, wave) {
  wave.forEach((ink, i) => {
    c.strokeStyle = ink;
    threads(c, 6, 115, (s, t) => {
      const a = tau * s, k = i - 2;
      return [248 * s - 124 + 12 * sin(a), 29 * sin(a - 0.4) + (12 * k + t * 8 - 4) * cos(a * 0.67)];
    }, 1.65);
  });
}

function boxes(c) {
  // Bin an actual Clifford orbit. The square sizes encode the visit counts.
  const bins = new Uint16Array(82 * 40);
  let x = 0.1, y = 0;
  for (let i = 0; i < 26000; i++) {
    [x, y] = [sin(-1.4 * y) + cos(-1.4 * x), sin(1.6 * x) + 0.7 * cos(1.6 * y)];
    bins[Math.floor((x + 2) * 20) + 82 * Math.floor((y + 1.7) * 11)]++;
  }
  bins.forEach((n, i) => {
    if (!n) return;
    const w = Math.min(3.2, 0.48 + 0.45 * Math.sqrt(n));
    c.fillRect((i % 82 - 40) * 3.21 - w / 2, (Math.floor(i / 82) - 19) * 3.18 - w / 2, w, w);
  });
}

function rays(c) {
  for (let k = -5; k <= 5; k++) {
    c.save();
    c.translate(0, 62);
    c.rotate(k * 0.235);
    threads(c, 10, 64, (s, t) => {
      const a = tau * s;
      const r = (113 - 27 * t) * sin(a / 2) ** 2;
      return [r * (0.24 * sin(a) + 0.11 * t), -r];
    }, 1.17);
    c.restore();
  }
}

const drawings = { silk, flower, thorn, lago, vhs, boxes, rays };
export function engrave(c, d, back) {
  c.save();
  c.translate(back ? 500 : 650, 109);
  if (back) c.scale(-1.32, 1);
  const colors = {
    flower: ['#ff4c89', '#ff884d', '#ffe8a5', '#ff647b', '#fc498f'],
    thorn: ['#9755ef', '#e295ff', '#ffae6e', '#fffaa4', '#ffd959'],
    rays: ['#8c2525', '#ffc248', '#fff7b4', '#ffce51', '#9d2818'],
    lago: ['#302188', '#0064bc', '#009b9c', '#0740aa'],
  }[d.kind] || d.wave;
  const ink = c.createLinearGradient(-115, -23, 115, 19);
  colors.forEach((color, i) => ink.addColorStop(i / (colors.length - 1), color));
  c.strokeStyle = c.fillStyle = ink;
  c.lineJoin = 'round';
  drawings[d.kind](c, d.wave);
  c.restore();
}
