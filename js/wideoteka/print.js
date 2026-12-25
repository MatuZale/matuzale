import { engrave } from './engravings.js';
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
  [500, 543],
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
  engrave(c, d, back);
  if (!back) {
    rect(46, 44, 500, 129, grad(507, 0, 546, 0, d.label, d.label + '00'));
    rect(768, 44, 186, 129, grad(768, 0, 810, 0, d.label + '00', d.label));
  } else {
    rect(46, 44, 908, 129, grad(400, 0, 590, 0, d.label, d.label + '00', d.label + '00', d.label));
  }
  // Gentle manufacturing texture in the label stock
  for (let j = 0; j < 1400; j++) {
    const x = rand() * 1000,
      y = 42 + rand() * 423;
    line(x, y, x + 60 + rand() * 220, y, j % 2 ? '#00000008' : '#ffffff09', 0.56);
  }
  rect(46, 415, 908, 56, d.label + 'f4');
  line(71, 415, 929, 415, ink + '60', 1);
  if (!back) {
    c.drawImage(d.light ? logo.light : logo.dark, 68, 70, 117, (117 * 687) / 948);
    label(d.title, 190, 144, 90, ink, 800, -4.3, 'Arial', d.kind === 'silk' ? 294 : 318);
    label(num(idx + 1), 916, 135, 97, ink, 800, -6, 'Arial', 116, 'right');
    label('VOL.', 812, 154, 12, ink, 700, 0.2);
    for (let j = 0; j < 24; j++) line(846 + j * 3, 145, 843 + j * 3, 154, accent, 1.6);
  } else {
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
  // Channel selector on the left. The two arcs echo the windows of the hubs.
  const stock = d.kind === 'rays' ? '#ffdf86' : d.light ? '#075583' : d.ink;
  const onStock = d.light ? (d.kind === 'rays' ? ink : white) : d.label;
  function arc(x, y, radius, start, end, color, weight) {
    const ring = new Path2D();
    ring.arc(x, y, radius, start * TAU, end * TAU);
    path(ring, null, color, weight);
  }
  const center = 112;
  disk(center, axis, 39, stock);
  arc(center, axis, 46, -0.44, 0.44, ink, 2);
  arc(center, axis, 51, -0.30, 0.30, stock, 2);
  label(back ? 'B' : 'A', center, 308, 57, onStock, 900, 0, 'Arial', 56, 'center');
  label('SIDE', center, 218, 16, ink, 700, 3.2, 'Plex', 80, 'center');
  label(d.time, center, 373, 23, ink, 700, 0.5, 'Plex', 94, 'center');

  if (back) {
    // The catalog bars are a graphic signature, not a retail product code.
    c.save();
    c.translate(888, 289);
    c.rotate(-Math.PI / 2);
    const bars = seed(610 + idx);
    for (let x = -76; x < 76; ) {
      const w = 1 + Math.floor(bars() * 4);
      rect(x, -31, w, 42, ink);
      x += w + 1 + Math.floor(bars() * 3);
    }
    label('MZ  26  ' + num(idx + 1), 0, 35, 18, ink, 700, 3, 'Plex', 146, 'center');
    c.restore();
  } else {
    // A stereo phase trace, with one frequency ratio per film.
    const cx = 887;
    arc(cx, 276, 47, 0, 1, ink + '70', 1.2);
    for (let i = 0; i < 24; i++) {
      const a = i * TAU / 24;
      const r = i % 6 ? 44 : 39;
      line(cx + r * Math.cos(a), 276 + r * Math.sin(a),
        cx + 47 * Math.cos(a), 276 + 47 * Math.sin(a), ink, 1.4);
    }
    const phase = new Path2D();
    for (let j = 0; j <= 320; j++) {
      const t = TAU * j / 320;
      phase.lineTo(cx + 32 * Math.sin((idx + 2) * t + 0.54), 276 + 29 * Math.sin((idx + 3) * t));
    }
    path(phase, null, stock, 2.4);
    label('L    +    R', cx, 213, 15, ink, 700, 1, 'Plex', 90, 'center');
    label('STEREO', cx, 357, 22, ink, 900, 0.25, 'Arial', 99, 'center');
  }

  // A continuous twin track runs between the film series and recording stock.
  path(new Path2D('M46 414 H257 L228 473 H46 Z'), stock);
  label('MATUZALE', 72, 451, 26, onStock, 900, -0.9, 'Arial', 144);
  label(d.series.toUpperCase(), 274, 450, 21, ink, 800, 0.35, 'Arial', 230);
  const pair = d.light ? [stock, ink] : [d.wave[0], d.wave.at(-1)];
  for (let k = 0; k < 2; k++) {
    const trace = new Path2D();
    for (let j = 0; j <= 180; j++) {
      const u = j / 180;
      const envelope = Math.sin(Math.PI * u) ** 2;
      const a = TAU * (2.5 + 0.35 * idx) * u + k * 1.5;
      trace.lineTo(518 + 185 * u, 442 + (k ? 3 : -3) + 13 * envelope * Math.sin(a));
    }
    path(trace, null, pair[k], 2.7);
  }
  const type = d.kind === 'lago' ? 'IV' : d.kind === 'rays' ? 'I' : 'II';
  line(721, 458, 737, 426, stock, 3);
  label(d.type + '  ' + type, 845, 441, 20, ink, 800, 1, 'Arial', 182, 'center');
  label((type === 'I' ? '120' : '70') + ' μs  EQ', 845, 460, 14, ink, 700, 2, 'Plex', 154, 'center');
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
