// The local XY plane is the print face, with the moving guard at +Y.
// Dimensions in millimetres. A vertical tape turns 90° to enter the slipcase.
import * as T from './wideoteka/three.module.min.js';

export function hardware(materials) {
  const {
    abs,
    edge,
    dark,
    black,
    paper,
    interior,
    ink,
    white,
    ivory,
    chrome,
    steel,
    oxide,
    glass,
    clear,
    label,
    title,
    back,
    spine,
    logo,
    warning,
    code,
    band,
  } = materials;
  const half = Math.PI / 2,
    turn = Math.PI * 2;
  const tape = new T.Group(),
    sleeve = new T.Group();
  tape.name = 'VHS';
  sleeve.name = 'Slipcase';
  let parent;
  function group(root, name, x = 0, y = 0, z = 0) {
    parent = new T.Group();
    root.add(parent);
    parent.position.set(x, y, z);
    parent.name = name;
    return parent;
  }
  function put(g, m, x, y, z) {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function rect(w, h, r = 0, x = 0, y = 0) {
    const shape = new T.Shape();
    const l = x - w / 2,
      b = y - h / 2,
      t = y + h / 2,
      d = x + w / 2;
    shape.moveTo(l + r, b);
    shape.lineTo(d - r, b);
    if (r) shape.quadraticCurveTo(d, b, d, b + r);
    shape.lineTo(d, t - r);
    if (r) shape.quadraticCurveTo(d, t, d - r, t);
    shape.lineTo(l + r, t);
    if (r) shape.quadraticCurveTo(l, t, l, t - r);
    shape.lineTo(l, b + r);
    if (r) shape.quadraticCurveTo(l, b, l + r, b);
    return shape;
  }
  function hole(shape, x, y, r, n = 48) {
    const path = new T.Path();
    for (let i = 0; i < n; i++) {
      const a = (i * turn) / n;
      path[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    path.closePath();
    shape.holes.push(path);
  }
  function shell(g, m, x, y, z, h, bev = 0.15) {
    const geo = new T.ExtrudeGeometry(g, {
      depth: h - bev * 2,
      curveSegments: 5,
      bevelEnabled: bev > 0,
      bevelSize: bev,
      bevelThickness: bev,
      bevelSegments: 2,
    });
    geo.translate(0, 0, bev - h / 2);
    return put(geo, m, x, y, z);
  }
  function box(m, x, y, z, w, h, d, r = 0) {
    return r
      ? shell(rect(w, h, r), m, x, y, z, d, Math.min(0.24, r * 0.54, d * 0.28))
      : put(new T.BoxGeometry(w, h, d), m, x, y, z);
  }
  function plane(m, x, y, z, w, h, ry = 0) {
    const obj = put(new T.PlaneGeometry(w, h), m, x, y, z);
    obj.rotation.y = ry;
    return obj;
  }
  function disk(m, x, y, z, r, h, n = 64) {
    const g = new T.CylinderGeometry(r, r, h, n);
    g.rotateX(half);
    return put(g, m, x, y, z);
  }
  function ring(m, x, y, z, r, t, n = 64) {
    return put(new T.TorusGeometry(r, t, 6, n), m, x, y, z);
  }
  function collar(m, x, y, z, inner, outer, h) {
    const path = new T.Shape();
    path.absarc(0, 0, outer, 0, turn);
    hole(path, 0, 0, inner);
    const geo = new T.ExtrudeGeometry(path, { depth: h, curveSegments: 36, bevelEnabled: false });
    geo.translate(0, 0, -h / 2);
    return put(geo, m, x, y, z);
  }
  function inset(m, x, y, z, w, h, r, t) {
    const a = rect(w, h, r);
    a.holes.push(rect(w - 2 * t, h - 2 * t, Math.max(0.15, r - t)));
    shell(a, m, x, y, z, 0.48, 0.08);
  }
  // Hollow printed cardboard with a matching thumb cutout on both faces.
  group(sleeve, 'Printed stock');
  const cover = new T.Shape();
  cover.moveTo(-54, -96);
  cover.lineTo(54, -96);
  cover.lineTo(54, -19.2);
  cover.bezierCurveTo(47, -19.2, 41.7, -14.5, 41.7, -8.5);
  cover.lineTo(41.7, 8.5);
  cover.bezierCurveTo(41.7, 14.5, 47, 19.2, 54, 19.2);
  cover.lineTo(54, 96);
  cover.lineTo(-54, 96);
  cover.closePath();
  for (const s of [-1, 1]) {
    shell(cover, paper, 0, 0, s * 12.69, 0.79, 0.07);
    const g = new T.ShapeGeometry(cover, 18);
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, 0.5 + (s * position.getX(i)) / 108, 0.5 + position.getY(i) / 192);
    if (s < 0) {
      g.setIndex(Array.from(g.index.array).reverse());
      g.computeVertexNormals();
    }
    put(g, s > 0 ? title : back, 0, 0, s * 13.12);
    box(interior, 0, s * 95.45, 0, 108, 0.93, 24.78, 0.14);
    box(ink, 0, s * 96.02, 0, 108, 0.23, 25.53);
    box(interior, 51.9, s * 94.75, 0, 4, 0.4, 24.25);
  }
  box(ink, -53.55, 0, 0, 0.98, 191.9, 25.75, 0.22);
  plane(spine, -54.31, 0, 0, 26.21, 192, -half);
  // Two real openings in the lid. The cover glass sits below the moulded lip.
  const bodyY = -8.5,
    ax = 51;
  const lid = group(tape, 'lid');
  const windows = group(tape, 'windows'),
    sticker = group(tape, 'sticker'),
    base = group(tape, 'base');
  parent = lid;
  const front = rect(185.6, 84.8, 1.35);
  const windowW = 48,
    windowH = 57;
  for (const s of [-1, 1]) front.holes.push(rect(windowW, windowH, 2.4, s * ax));
  shell(front, abs, 0, bodyY, 10.43, 1.55, 0.28);
  for (const s of [-1, 1]) {
    const x = s * ax;
    inset(dark, x, bodyY, 11.31, 50.4, 59.4, 3.55, 1.1);
    inset(edge, x, bodyY, 11.44, 51.2, 60.2, 3.8, 0.28);
    inset(black, x, bodyY, 10.25, 48.5, 57.5, 2.1, 0.85);
    parent = windows;
    inset(clear, x, bodyY, 10.58, 47.5, 56.5, 2.05, 0.5);
    box(glass, x, bodyY, 10.74, 47.43, 56.46, 0.21, 2.2);
    for (let j = 0; j < 13; j++) {
      const y = bodyY + (j - 6) * 3.35;
      box(white, x - s * 21.35, y, 10.88, j % 3 === 0 ? 2.45 : 1.04, 0.18, 0.04);
    }
    parent = lid;
    // Raised knurled grips and registration grooves.
    for (let i = 0; i < 10; i++) {
      const xx = s * (78.05 + i * 1.12);
      box(dark, xx, bodyY, 11.24, 0.68, 59.45, 0.17);
      box(edge, xx + 0.28, bodyY, 11.36, 0.22, 59.4, 0.12);
    }
    for (const dir of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const yy = bodyY + dir * (32 + i * 1.35);
        box(dark, s * 57, yy, 11.25, 60, 0.74, 0.16);
        box(edge, s * 57, yy + 0.31, 11.35, 60, 0.22, 0.11);
      }
  }
  parent = lid;
  box(dark, 0, bodyY, 11.28, 50, 59.3, 0.32, 1.1);
  box(abs, 0, bodyY, 11.52, 49.05, 58.4, 0.3, 1.15);
  inset(edge, 0, bodyY, 11.68, 49, 58.3, 1.2, 0.26);
  box(black, 0, bodyY + 0.7, 11.73, 48.6, 21.82, 0.16, 0.75);
  parent = sticker;
  plane(label, 0, bodyY + 0.7, 11.87, 47.6, 20.54);
  parent = lid;
  plane(warning, 0, bodyY - 18.7, 11.72, 41, 9.3);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) box(edge, s * (13 + i * 2.1), bodyY + 19, 11.78, 0.75, 7, 0.2);
  }
  const arrow = new T.Shape();
  arrow.moveTo(0, 4.2);
  arrow.lineTo(5, 0);
  arrow.lineTo(2.2, 0);
  arrow.lineTo(2.2, -4);
  arrow.lineTo(-2.2, -4);
  arrow.lineTo(-2.2, 0);
  arrow.lineTo(-5, 0);
  arrow.closePath();
  shell(arrow, edge, 0, bodyY + 19, 11.79, 0.32, 0.1);
  // Side walls are split at the injection seam.
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      parent = side > 0 ? lid : base;
      box(abs, s * 92.07, bodyY, side * 5.2, 1.6, 82.4, 9.82, 0.45);
      if (s > 0) box(abs, 0, bodyY - 41.6, side * 5.25, 184.5, 1.63, 9.96, 0.28);
      if (s > 0) box(dark, 0, bodyY - 41.39, side * 0.26, 183, 1.35, 0.49);
      for (let i = 0; i < 24; i++)
        box(edge, s * 93.01, bodyY - 26 + i * 2.12, side * 4.68, 0.28, 0.59, 8.94);
      // A gap at each end lets the tape leave the housing.
      box(black, s * 30, 33.2, side * 5.3, 59.7, 1.62, 9.7, 0.3);
    }
    parent = base;
    box(dark, s * 92.97, 22.4, 0, 0.52, 6, 9);
    box(edge, s * 93.22, 22.4, 0, 0.54, 3.2, 5.6);
  }
  parent = sticker;
  box(black, 0, -51.18, 0, 136, 0.46, 16.9, 0.12);
  const strip = plane(band, 0, -51.48, 0, 134, 15.2);
  strip.rotation.x = -half;
  parent = base;
  box(black, 78, -51.17, 0.4, 11, 0.4, 8.8);
  box(edge, 78, -51.5, 0.4, 8.7, 0.44, 6.6);
  // Dust flap, hinge caps and the fine ridges along its leading edge.
  group(tape, 'guard');
  box(black, 0, 42.4, -9.19, 185, 16.85, 2.64, 0.65);
  box(abs, 0, 42.95, 9.57, 186.25, 16.35, 3.35, 0.8);
  box(dark, 0, 50.27, -0.8, 186.05, 2.6, 18.4, 0.46);
  box(edge, 0, 49.9, 11.2, 185, 0.46, 0.34);
  box(black, 0, 34.41, 10.55, 184.7, 0.58, 1.7);
  for (const s of [-1, 1]) {
    box(abs, 92.4 * s, 42.43, 0, 2.16, 16.14, 20.1, 0.53);
    disk(edge, 92.97 * s, 40.5, 0, 4.5, 1.4).rotation.y = half;
    disk(black, 93.72 * s, 40.5, 0, 2, 1).rotation.y = half;
  }
  for (let j = 0; j < 3; j++) box(edge, 0, 47.4 - j * 0.77, -10.51, 179, 0.32, 0.35);
  plane(logo, 69, 42.23, 11.33, 26, 8.3);
  plane(code, -63, 42.23, 11.33, 39, 7.6);
  for (let i = 0; i < 6; i++) box(dark, 0, 39.17 + i * 1.18, 11.28, 68, 0.49, 0.11);
  // Moulded reel flanges, tape packs, rings and spindle drive sockets.
  for (const s of [-1, 1]) {
    const hub = group(tape, s < 0 ? 'supply' : 'takeup', s * ax, bodyY);
    const radius = s < 0 ? 33.6 : 22.3;
    disk(black, 0, 0, -7.76, 40.8, 1.07, 104);
    ring(dark, 0, 0, -7.18, 38.21, 0.46);
    for (let i = 0; i < 88; i++) {
      const a = (i * turn) / 88;
      box(edge, 40.86 * Math.cos(a), 40.86 * Math.sin(a), -7.76, 1.4, 1.45, 1.12).rotation.z = a + 0.18;
    }
    group(tape, 'pack', s * ax, bodyY);
    collar(oxide, 0, 0, -0.17, 14.03, radius, 13.2);
    collar(dark, 0, 0, 6.46, 14.03, radius, 0.14);
    ring(oxide, 0, 0, 6.54, radius, 0.32, 96);
    ring(edge, 0, 0, 6.58, radius - 0.58, 0.19, 96);
    for (let i = 0; i < 32; i++) {
      const r = 14.75 + (radius - 14.9) * (i / 32);
      ring(i % 3 === 0 ? oxide : black, 0, 0, 6.56, r, i % 5 === 0 ? 0.092 : 0.049, 96);
    }
    group(tape, 'flange', s * ax, bodyY);
    collar(clear, 0, 0, 6.87, 14.04, 40.1, 0.28);
    ring(clear, 0, 0, 6.96, 15.4, 0.51);
    for (let i = 0; i < 6; i++) {
      const a = (i * turn) / 6;
      box(clear, 25 * Math.cos(a), 25 * Math.sin(a), 6.99, 18, 0.45, 0.28).rotation.z = a;
    }
    ring(clear, 0, 0, 7.02, 39.89, 0.38, 96);
    parent = hub;
    disk(ivory, 0, 0, -0.17, 14, 14.08);
    ring(white, 0, 0, -6.8, 14.03, 0.31);
    ring(chrome, 0, 0, 6.94, 14.36, 0.27);
    disk(ivory, 0, 0, 7.45, 13.94, 1.35);
    ring(white, 0, 0, 8.05, 13.1, 0.27);
    disk(white, 0, 0, 8.32, 9.92, 0.56);
    ring(ivory, 0, 0, 8.57, 9.64, 0.35);
    disk(ivory, 0, 0, 8.66, 4.08, 0.5);
    disk(chrome, 0, 0, 9.08, 2.21, 0.67);
    disk(edge, 0, 0, 9.46, 1.35, 0.1);
    for (let j = 0; j < 6; j++) {
      const a = (j * turn) / 6 + 0.19;
      const x = Math.cos(a),
        y = Math.sin(a);
      disk(ivory, x * 6.86, y * 6.86, 8.61, 1.27, 0.14, 18);
      disk(dark, x * 6.86, y * 6.86, 8.72, 0.91, 0.08, 18);
      box(white, x * 11.32, y * 11.32, 8.21, 2.14, 0.66, 0.48).rotation.z = a;
      box(ivory, x * 9.1, y * 9.1, -9.6, 3.6, 2.7, 2.65, 0.41).rotation.z = a;
    }
    collar(white, 0, 0, -9.31, 10.15, 13.63, 2.46);
    ring(ivory, 0, 0, -10.37, 12.88, 0.43);
    ring(dark, 0, 0, -8.45, 6.4, 0.44);
    hub.rotation.z = s * 0.33;
  }
  // Recessed screw wells, unlock pin, sensor apertures and underside.
  parent = base;
  const rear = rect(185.6, 84.8, 1.4);
  const screws = [
    [-87, -44],
    [87, -44],
    [-87, 28],
    [87, 28],
    [0, -36],
  ];
  for (const s of [-1, 1]) {
    hole(rear, s * ax, 0, 14.9, 70);
    hole(rear, s * 72, 33, 3.47);
    rear.holes.push(rect(9.4, 6, 0.76, s * 25, 34));
  }
  hole(rear, 0, 9.5, 4.3);
  for (const [x, y] of screws) hole(rear, x, y - bodyY, 3.03, 24);
  shell(rear, abs, 0, bodyY, -10.38, 1.58, 0.21);
  for (const s of [-1, 1]) {
    ring(dark, s * ax, bodyY, -11.03, 15.36, 0.55, 72);
    ring(edge, s * ax, bodyY, -11.19, 17.07, 0.27, 72);
    ring(black, s * ax, bodyY, -11.19, 18.9, 0.21, 72);
    ring(edge, s * 72, 24.5, -11.17, 4.08, 0.38, 40);
    disk(black, s * 72, 24.5, -8.1, 4.3, 0.67, 40);
    box(black, s * 25, 25.5, -8.31, 11, 8, 0.35);
    inset(edge, s * 25, 25.5, -11.2, 11, 7.5, 0.82, 0.39);
    for (let k = 0; k < 8; k++) box(edge, s * (77 + k * 1.18), bodyY, -11.24, 0.5, 51, 0.23);
    for (let k = 0; k < 4; k++) box(dark, s * 48, -37 - k * 1.85, -11.22, 55, 0.63, 0.17);
    box(dark, 42 * s, 17.5, -11.24, 29, 1, 0.19);
    box(edge, 42 * s, 17.05, -11.24, 29, 0.28, 0.27);
  }
  ring(edge, 0, 1, -11.12, 5.17, 0.55);
  disk(black, 0, 1, -6, 5.12, 0.8);
  box(ivory, 0, 1, -8.3, 5, 1.73, 1.9);
  inset(dark, 0, -17.28, -11.26, 43, 15, 1.1, 0.49);
  plane(logo, 0, -17.28, -11.38, 30.4, 9.72, Math.PI);
  // Tubular bosses accept each screw from below. Keep the recesses in the base.
  for (const [x, y] of screws) {
    parent = base;
    ring(edge, x, y, -11.11, 3.5, 0.32, 32);
    collar(black, x, y, -8.46, 1.52, 3.32, 1);
    parent = lid;
    collar(dark, x, y, 3.48, 1.19, 2.7, 12.4);
    ring(edge, x, y, -2.62, 2.2, 0.36, 28);
    group(tape, 'screw', x, y, 0);
    disk(chrome, 0, 0, -9.48, 2.31, 0.88, 40);
    ring(chrome, 0, 0, -9.83, 1.96, 0.31, 40);
    for (const a of [0.15, half + 0.15]) box(black, 0, 0, -9.99, 3.1, 0.67, 0.24).rotation.z = x * 0.1 + a;
    disk(chrome, 0, 0, -1.7, 0.99, 14.7, 24);
    const helix = Array.from(
      { length: 139 },
      (_, i) => new T.Vector3(1.09 * Math.cos(i * 0.58), 1.09 * Math.sin(i * 0.58), -8.3 + i * 0.098),
    );
    put(new T.TubeGeometry(new T.CatmullRomCurve3(helix), 150, 0.168, 4, false), chrome, 0, 0, 0);
  }
  // Bent stainless strip resting against the two reel thrust pins.
  group(tape, 'spring');
  box(steel, 0, bodyY, 9.28, 30, 7.9, 0.48, 0.3);
  for (const s of [-1, 1]) {
    box(steel, s * 32.8, bodyY, 9.13, 36.4, 3.8, 0.32, 0.5).rotation.y = s * 0.012;
    box(edge, s * 32.8, bodyY, 9.34, 25, 0.39, 0.09);
    disk(steel, s * ax, bodyY, 9.04, 3.05, 0.34, 36);
    disk(dark, s * 7, bodyY, 9.03, 1.58, 0.65);
    disk(edge, s * 7, bodyY, 8.61, 0.84, 0.42);
  }
  group(tape, 'locks');
  box(ivory, 0, -21.5, -7.04, 7.5, 23, 2.6, 0.65);
  for (const s of [-1, 1]) {
    disk(white, s * 7.6, -23, -6.84, 3.6, 2.62);
    disk(chrome, s * 7.6, -23, -5.15, 1.4, 0.74);
    box(ivory, s * 11.5, -18.5, -7.2, 3.2, 13, 1.91, 0.54).rotation.z = -s * 0.69;
    box(white, s * 12.1, -13.7, -7.23, 7.3, 2.41, 1.74, 0.34);
    box(white, s * 4.7, -26, -6.93, 8, 2.9, 1.98, 0.37).rotation.z = s * 0.67;
    ring(chrome, s * 7.6, -23, -5.43, 2.61, 0.27, 32);
  }
  box(chrome, 0, -27, -5.21, 17, 0.4, 0.46);
  // One continuous magnetic ribbon. The outer tangents feed around two posts.
  const path = [];
  for (const s of [-1, 1]) {
    const radius = s < 0 ? 33.6 : 22.3;
    const px = 82,
      py = 42,
      r = 4;
    const guide = group(tape, 'roller', s * px, py);
    disk(chrome, 0, 0, 0, r, 15.2);
    for (const dz of [-1, 1]) {
      disk(ivory, 0, 0, dz * 7.7, 5, 0.65);
      disk(edge, 0, 0, dz * 8.15, 2, 0.77);
      ring(chrome, 0, 0, dz * 8.37, 1.52, 0.38, 24);
      parent = dz < 0 ? base : lid;
      box(abs, s * 81, 36, dz * 9.44, 17, 18, 1.24, 2.1);
      parent = guide;
    }
    const a = Math.atan2(py - bodyY, px - ax) - Math.acos((radius - r) / Math.hypot(py - bodyY, px - ax));
    const points = [[s * (ax + radius * Math.cos(a)), bodyY + radius * Math.sin(a)]];
    for (let i = 0; i <= 22; i++) {
      const u = a + ((half - a) * i) / 22;
      points.push([s * (px + r * Math.cos(u)), py + r * Math.sin(u)]);
    }
    path.push(...(s < 0 ? points : points.reverse()));
  }
  group(tape, 'ribbon');
  const xyz = [],
    tri = [];
  for (const [i, [x, y]] of path.entries()) {
    xyz.push(x, y, -6.35, x, y, 6.35);
    const j = i * 2;
    if (i) tri.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const ribbon = new T.BufferGeometry();
  ribbon.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  ribbon.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(path.length * 4), 2));
  ribbon.setIndex(tri);
  ribbon.computeVertexNormals();
  put(ribbon, oxide, 0, 0, 0);
  return { tape, sleeve };
}
