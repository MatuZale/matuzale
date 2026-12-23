import { num } from './data.js';
const TAU = Math.PI * 2,
  black = '#030408',
  white = '#f9f8ef';
export const holes = [
  [259, 569, 18, 0],
  [379, 569, 19, 1],
  [621, 569, 19, 1],
  [741, 569, 18, 0],
];
export const screwPos = [
  [36, 36],
  [964, 36],
  [36, 594],
  [964, 594],
  [500, 553],
];
export const reels = [288, 712],
  axis = 288;
export function seed(n) {
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
export function textureArt(d, idx, logo, back = false, res = 2400) {
  const cv = document.createElement('canvas');
  cv.width = res;
  cv.height = Math.round(res * 0.63);
  const c = cv.getContext('2d', { alpha: false }),
    rand = seed(32 + idx);
  c.scale(res / 1000, cv.height / 630);
  const path = (p, f, s, w = 1) => {
    if (f) {
      c.fillStyle = f;
      c.fill(p);
    }
    if (s) {
      c.strokeStyle = s;
      c.lineWidth = w;
      c.stroke(p);
    }
  };
  function rect(x, y, w, h, f, r = 0, s, l) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    path(p, f, s, l);
    return p;
  }
  function disk(x, y, r, f, s, l) {
    const p = new Path2D();
    p.arc(x, y, r, 0, TAU);
    path(p, f, s, l);
  }
  function line(x, y, x1, y1, s, l) {
    const p = new Path2D();
    p.moveTo(x, y);
    p.lineTo(x1, y1);
    path(p, null, s, l);
  }
  function grad(x, y, a, b, ...colors) {
    const g = c.createLinearGradient(x, y, a, b);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function radial(x, y, r, ...colors) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function label(
    text,
    x,
    y,
    size,
    color,
    weight = 700,
    spacing = 0,
    font = 'Arial',
    max = 900,
    align = 'left',
  ) {
    c.font = weight + ' ' + size + 'px ' + font;
    c.textAlign = align;
    c.fillStyle = color;
    c.letterSpacing = spacing + 'px';
    c.fillText(text, x, y, max);
    c.letterSpacing = '0px';
  }
  const ink = d.light ? '#101019' : '#f6f7ee',
    accent = d.light ? ink : d.ink,
    shell = d.shell;
  const alu = (x, y, r) =>
    grad(
      x - r,
      y - r,
      x + r,
      y + r,
      '#10121a',
      '#999ca3',
      '#e5e6e2',
      '#898b93',
      '#41444b',
      '#fafbf7',
      '#646878',
      '#1d2225',
    );
  // Injection-moulded body. Concentric welts, inner ridges and rollers below the clear skin.
  rect(0, 0, 1000, 630, grad(0, 0, 400, 630, shell, '#25272c', shell, '#171c1a', shell));
  rect(0, 0, 1000, 630, shell + '98');
  rect(9, 8, 982, 612, null, 18, '#03081298', 6);
  rect(13, 12, 974, 606, null, 16, shell, 3);
  rect(16, 16, 968, 599, null, 18, '#e1fff487', 1.8);
  rect(26, 26, 948, 575, '#00091146', 17, '#03071560', 3);
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) {
      c.translate(1000, 0);
      c.scale(-1, 1);
    }
    for (const x of [25, 31, 34, 39]) {
      line(x, 65, x, 496, '#04181454', 3.3);
      line(x + 1.6, 65, x + 1.6, 510, '#fafdf931', 1.3);
    }
    for (const x of [82, 208, 345, 450]) {
      const w = x == 82 ? 97 : 56;
      rect(x, 4, w, 32, '#040f1538', 4, '#10231d77', 2);
      rect(x + 4, 7, w - 7, 14, shell + '99', 3, '#e1fff546', 1.4);
      rect(x + 5, 23, w - 8, 5, '#00000066', 2);
      for (let j = x + 7; j < x + w - 3; j += 6) line(j, 25, j, 31, '#def4ef9a', 1.2);
    }
    for (let i = 0; i < 19; i++) {
      const y = 205 + 9 * i;
      rect(2, y, 17, 5, '#06171699', 2);
      line(3, y + 4, 17, y + 4, '#edffff83', 1.4);
    }
    rect(34, 485, 185, 120, '#00141127', 16, '#05050b50', 4);
    rect(39, 488, 177, 116, null, 14, '#dcfff44a', 2);
    for (const [x, y, r] of [
      [121, 554, 41],
      [204, 530, 13],
      [71, 492, 9],
    ]) {
      disk(x, y, r + 5, '#020a1166', shell + 'c0', 2);
      disk(x, y, r, '#0317189b', '#d5fff23f', 2);
      disk(
        x - 2,
        y - 2,
        r * 0.89,
        grad(x - r, y, x + r, y, '#bde6d497', shell + '9a', '#c3fff785'),
        shell,
        1.3,
      );
      disk(x, y, r * 0.54, '#040b1266', '#01080c77', 1.7);
      disk(x, y, r * 0.33, shell + '98', '#c4fce193', 1.3);
    }
    line(122, 598, 256, 598, '#1c0c06ba', 6);
    line(66, 496, 87, 572, '#001a1287', 5);
    for (let j = 0; j < 20; j++) {
      const y = 495 + j * 6.05,
        x = 58 + (j > 15 ? 17 : 0);
      rect(x, y, 89, 3.8, '#020e1859', 1.6);
      line(x, y + 3, x + 89, y + 3, '#dbfff491', 1.2);
    }
    c.restore();
  }
  rect(
    0,
    0,
    1000,
    630,
    grad(0, 0, 1000, 550, '#f8fffb33', shell + '35', '#09122116', shell + '49', '#030e171e'),
  );
  for (let i = 0; i < 75; i++) {
    let x = rand() * 1000;
    rect(x, 0, 1.5 + rand() * 12, 630, i % 2 ? '#efffff07' : '#00040908');
  }
  // Label bed
  c.save();
  c.shadowBlur = 10;
  c.shadowColor = '#020407';
  c.shadowOffsetY = 3;
  rect(35, 33, 930, 450, '#070813', 31, '#0c1416', 5);
  c.restore();
  rect(37, 34, 926, 449, null, 31, '#ced4d475', 2);
  rect(42, 40, 916, 436, '#111817', 26, '#000000', 3);
  let p = rect(46, 44, 908, 427, d.label, 23, '#ededec65', 1.7);
  c.save();
  c.clip(p);
  rect(
    42,
    40,
    916,
    436,
    grad(0, 0, 870, 470, '#ffffff14', '#01010108', '#0000001c', '#ffffff10', '#0505050a'),
  );
  // Individually printed guilloches. Line spacing deliberately varies with curvature.
  let spectrum = grad(529, 63, 761, 342, ...d.wave);
  c.save();
  if (back) {
    c.translate(1000, 0);
    c.scale(-1, 1);
  }
  if (d.kind === 'silk') {
    for (let i = 0; i <= 85; i++) {
      let t = i / 85;
      let q = new Path2D();
      q.moveTo(15, 370 + t * 64);
      q.bezierCurveTo(289, 408 + 84 * t, 358 + t * 150, 358, 524 + t * 128, 129 + 78 * t);
      q.bezierCurveTo(620 + 110 * t, -31 + 248 * t, 691 + 164 * t, 103, 826 - 94 * t, -73);
      path(q, null, grad(505, 194, 810, 65, ...d.wave), 1.15 + 0.45 * Math.sin(t * 7));
    }
  } else if (d.kind === 'flower') {
    c.translate(616, 264);
    c.scale(0.7, 1);
    spectrum = grad(-120, -235, 160, -80, ...d.wave);
    for (let i = 0; i < 42; i++) {
      let q = new Path2D();
      for (let j = 0; j <= 540; j++) {
        let a = (j * TAU) / 540,
          r = 158 + i * 2.35 + (48 - i * 0.44) * Math.sin(7 * a + i * 0.044);
        q.lineTo(r * Math.cos(a + i * 0.004), r * Math.sin(a + i * 0.004));
      }
      path(q, null, spectrum, 1.45);
    }
  } else if (d.kind === 'thorn') {
    // Spiral engraved on the label, following the arc in the original still.
    c.translate(686, 99);
    for (let j = 0; j < 72; j++) {
      const t = j / 71,
        q = new Path2D();
      for (let n = 0; n <= 300; n++) {
        const a = n * 0.031,
          rad = (2.1 + 4.5 * t) * Math.exp(a * 0.46);
        const theta = a - 2.67 - t * 0.39 + 0.026 * Math.cos(8 * a + 3 * t);
        q.lineTo(rad * Math.cos(theta), rad * Math.sin(theta) * 0.9);
      }
      path(q, null, grad(-198, 129, 26, -8, ...d.wave), 1.15);
    }
  } else if (d.kind === 'boxes') {
    for (let i = -16; i <= 15; i++)
      for (let j = -15; j <= 16; j++) {
        let r = Math.round(7 + Math.sin(j * 0.55 + i * 0.23) * 5 + rand() * 5);
        rect(639 + i * 13 - r * 0.5, 223 + j * 13 - r * 0.5, r, r, d.wave[Math.floor(rand() * 4)], 1);
      }
  } else if (d.kind === 'rays') {
    for (let i = 0; i < 84; i++) {
      let a = i / 84;
      line(375 + a * 57, 423, 427 + a * 442, 8, spectrum, 1.5 + a * 1.6);
    }
  } else {
    const vhs = d.kind === 'vhs';
    for (let i = 0; i < (vhs ? 5 : 3); i++) {
      const q = new Path2D();
      q.moveTo(1, 326 + i * 26);
      q.bezierCurveTo(702, 690 + i * 28, 496 + i * 62, 33, 663 + i * 52, -32);
      path(q, null, vhs ? d.wave[i] : grad(381, 485, 690, 46, ...d.wave), vhs ? 23 : 37);
    }
  }
  c.restore();
  if (!back && d.kind !== 'silk') {
    rect(46, 44, 505, 129, grad(476, 0, 548, 0, d.label, d.label + '00'));
    rect(756, 44, 203, 367, grad(758, 0, 843, 0, d.label + '00', d.label));
  }
  if (back) {
    rect(46, 45, 908, 371, grad(0, 304, 0, 395, d.label + '00', d.label));
  }
  // Gentle manufacturing texture in the label stock
  for (let j = 0; j < 1400; j++) {
    const x = rand() * 1000,
      y = 42 + rand() * 423;
    line(x, y, x + 60 + rand() * 220, y, j % 2 ? '#00000008' : '#ffffff09', 0.56);
  }
  rect(46, 415, 908, 56, d.label + 'f4');
  line(71, 416, 929, 416, ink + 'af', 1);
  if (!back) {
    c.drawImage(d.light ? logo.light : logo.dark, 68, 70, 117, (117 * 687) / 948);
    label(d.title, 190, 144, 90, ink, 800, -4.3, 'Arial', d.kind === 'silk' ? 294 : 318);
    label(num(idx + 1), 916, 135, 97, ink, 800, -6, 'Arial', 116, 'right');
    label('VOL.', 812, 154, 12, ink, 700, 0.2);
    for (let j = 0; j < 24; j++) line(846 + j * 3, 145, 843 + j * 3, 154, accent, 1.6);
  } else {
    rect(46, 44, 908, 129, d.label + 'db');
    label(d.title, 78, 129, 76, ink, 800, -4, 'Arial', 345);
    label(d.series.toUpperCase(), 920, 103, 26, ink, 700, 1.4, 'Arial', 401, 'right');
    label(
      'MZ–' + num(idx + 1) + '    /    ' + d.time + '    /    2026',
      920,
      138,
      20,
      accent,
      600,
      1,
      'Plex',
      420,
      'right',
    );
  }
  rect(79, 237, 80, 78, accent, 6);
  label(back ? 'B' : 'A', 118, 303, 71, d.label, 900, -3, 'Arial', 65, 'center');
  for (let i = 0; i < 3; i++) {
    let x = 81 + i * 27;
    path(new Path2D('M' + x + ' 332 l20 11 -20 11 Z'), ink);
  }
  c.save();
  c.translate(873, 380);
  c.rotate(-Math.PI / 2);
  label('STEREO', 0, 0, 24, ink, 800, 1.1, 'Arial', 140);
  line(0, 10, 159, 10, ink, 1.2);
  label(
    'TYPE ' + (d.kind === 'lago' ? 'IV' : d.kind === 'rays' ? 'I' : 'II'),
    0,
    33,
    21,
    ink,
    800,
    2.4,
    'Arial',
    115,
  );
  rect(110, 19, 46, 13, accent);
  label(d.kind === 'rays' ? '120   μs   EQ' : '70   μs      EQ', 0, 55, 14, ink, 700, 2.4);
  c.restore();
  for (let j = 0; j < 3; j++) line(80 + 11 * j, 449, 86 + 11 * j, 429, accent, 7);
  label('MATUZALE', 123, 450, 23, ink, 800, 0.15);
  label('MZ–' + num(idx + 1) + '   /   ' + d.time, 300, 450, 18, ink, 600, 0.5, 'Plex');
  label(d.type, 534, 450, 20, ink, 800, 1, 'Arial', 153);
  disk(713, 442, 10, null, ink, 1.8);
  disk(724, 442, 10, null, ink, 1.8);
  label('NR', 743, 449, 18, ink, 700, 0.4);
  for (let x = 797; x < 921; ) {
    const w = 0.8 + Math.floor(rand() * 4);
    rect(x, 432, w, 21, ink);
    x += w + 1 + 2 * rand();
  }
  c.restore();
  // Optical window and wound tape
  let win = (r, f, s, w) => rect(reels[0] - r, axis - r, 424 + 2 * r, 2 * r, f, r, s, w);
  c.save();
  c.shadowColor = '#030306e6';
  c.shadowBlur = 13;
  c.shadowOffsetY = 4;
  win(116, '#090a0d', '#06060a', 3);
  c.restore();
  win(114, null, '#ffffff8a', 1.7);
  win(109, '#15141c', '#030507', 6);
  win(106, null, '#909598', 2);
  win(103, '#15131a', '#010306', 4);
  c.save();
  c.clip(win(101));
  rect(
    157,
    171,
    704,
    246,
    grad(380, 187, 380, 387, '#030405', '#291e1a', '#483728', '#100d10', '#403026', '#110d10'),
  );
  for (let i = 0; i < 2; i++) {
    let x = reels[i],
      r = (i ? 150 : 197) + (i ? 1 : -1) * idx * 4;
    disk(x, axis, r + 3, '#160d0a', '#bcb7a069', 3);
    for (let j = 75; j < r; j += 0.85)
      disk(x, axis, j, null, 'rgba(148,95,67,' + (0.03 + rand() * 0.21) + ')', 0.8);
    c.save();
    c.translate(x, axis);
    c.rotate(-0.27);
    for (let j = 0; j < 10; j++) {
      c.rotate(TAU / 10);
      path(new Path2D('M0 0 L200 0 L200 57 Z'), j % 2 ? '#6b5b411e' : '#ffe6c320');
    }
    c.restore();
    disk(x, axis, r + 6, null, '#dfdac447', 2);
    disk(x, axis, r + 12, null, '#fafde226', 1);
  }
  rect(
    165,
    180,
    666,
    214,
    grad(225, 390, 702, 168, '#18949a45', '#42505a30', '#51182830', '#b590662f', '#2a937549', '#77384951'),
  );
  rect(
    150,
    185,
    700,
    210,
    grad(0, 186, 0, 391, '#00020acc', '#00020a40', '#b5ffff05', '#0a071340', '#01030cbf'),
  );
  for (let i = -1; i <= 1; i += 2) {
    let y = axis + i * 56;
    line(408, y, 592, y, '#f7f5deef', 2);
    for (let j = 0; j <= 40; j++)
      line(
        410 + j * 4.5,
        y,
        410 + j * 4.5,
        y - i * (j % 10 === 0 ? 12 : j % 5 === 0 ? 8 : 4),
        '#f8f6e5dd',
        1.35,
      );
  }
  for (let x of reels) {
    disk(x, axis, 96, '#03040a44');
    disk(x, axis, 85, '#090c0e', alu(x, axis, 94), 3.6);
    disk(x, axis, 78.5, null, '#e6ecd7', 1.4);
    disk(x, axis, 75, d.ink, '#11141d', 3);
    disk(x, axis, 67, '#101417', '#f0f3db8e', 2);
    disk(x, axis, 61, null, alu(x, axis, 64), 6);
    for (let j = 0; j < 12; j++) {
      c.save();
      c.translate(x, axis);
      c.rotate((j * TAU) / 12);
      rect(-2, -95, 4, 8, '#f8f9e3', 0.75);
      c.restore();
    }
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(x, axis);
      c.rotate((j * TAU) / 3 + 0.26);
      disk(0, 71, 5, black);
      c.restore();
    }
  }
  c.restore();
  // Raised head guard
  let guard = new Path2D(
    'M191 630 Q185 628 188 618 L218 509 Q221 497 234 497 H766 Q779 497 782 509 L812 618 Q815 628 809 630Z',
  );
  path(guard, '#101217', '#101217', 9);
  path(guard, shell, '#e6ffffa0', 2);
  c.save();
  c.clip(guard);
  rect(181, 493, 640, 145, grad(225, 510, 732, 651, '#03081573', '#091017ae', '#21222182', '#0b0b119c'));
  for (let y = 500; y < 632; y += 3.8) {
    line(181, y, 823, y, '#02050e35', 1.6);
    line(181, y + 1.7, 823, y + 1.7, '#ebffff2e', 0.87);
  }
  for (const [x, y, r, sq] of holes) {
    for (const [size, col] of [
      [r + 9, '#04111453'],
      [r + 6, '#010409be'],
      [r + 3, '#e2ffff82'],
      [r + 1, '#0a0c11'],
    ]) {
      if (sq) rect(x - size, y - size, size * 2, size * 2, col, 6);
      else disk(x, y, size, col);
    }
  }
  c.restore();
  for (let [x, y] of screwPos) {
    disk(x, y, 29, radial(x, y, 29, '#080906', '#050505be', '#09090900'));
    disk(x, y, 23, '#040408', '#080b13', 2);
    disk(x, y, 21, null, alu(x, y, 23), 2.1);
    disk(x, y, 17, alu(x, y, 18));
  }
  return cv;
}
