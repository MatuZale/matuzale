import { english, localizeLibrary } from './language.js';
import { setupIdent } from './ident.js';
import { createBackdrop } from './ascii.js';
import { createPlayer } from './player.js';
import { connectCollections } from './switch.js';
import * as T from './three.module.min.js';
import { library, num } from './data.js';
import { tape, partsReady } from './model.js';
import { miniDisc, discReady } from './minidisc.js';
import { createAssembly } from './assembly.js';
import { mark, markReady } from './brand.js';

const $ = (id) => document.getElementById(id);
const { PI } = Math,
  clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const count = library.length,
  mod = (i) => ((i % count) + count) % count;
const reduced = matchMedia('(prefers-reduced-motion: reduce)'),
  touch = matchMedia('(pointer:coarse)');
const stage = $('stage'),
  root = document.documentElement;
const shots = library.map((_, i) => 'assets/wideoteka/' + i + (i === 4 ? '.png' : '.jpg'));
const backdrop = createBackdrop(shots, library, reduced);
const covers = [],
  dots = [],
  items = [],
  cache = new Map();
const discArt = new Image();
discArt.src = shots[library.findIndex((item) => item.kind === 'md')];
const startIndex = location.hash === '#kasane' ? library.findIndex((d) => d.kind === 'md') : 0;
let selected = startIndex,
  grid = false,
  zoom = false,
  drag = null,
  width = 0,
  height = 0,
  size = 1,
  stride = 0,
  sideRatio = 0;
let gl,
  scene,
  camera,
  lost = false,
  loaded = false,
  last = 0,
  frameId = 0;
let yaw = 0,
  pitch = 0,
  ty = 0,
  tx = 0,
  lean = 0,
  targetLean = 0,
  flip = 0,
  flipped = false,
  index = startIndex,
  pos = startIndex,
  hover = 0;
let macro = false,
  panX = 0,
  panY = 0,
  magnification = 1;
const fallback = $('standin');
const extent = new T.Vector3(),
  angles = new T.Euler(0, 0, 0, 'ZXY');
// Constrain the perspective projection rather than the unrotated label bounds.
function fit(rx, ry, rz) {
  const md = library[selected].kind === 'md';
  const w = md ? 345 : 500,
    h = md ? 325 : 315;
  const d = 2350;
  let factor = 1;
  angles.set(rx, ry, rz, 'ZXY');
  for (let i = 0; i < 8; i++) {
    extent.set(i & 1 ? w : -w, i & 2 ? h : -h, i & 4 ? 63 : -63).applyEuler(angles);
    let frac = Math.max(Math.abs(extent.x) / width, Math.abs(extent.y) / height);
    const reach = (frac * size * d) / 480 + extent.z;
    if (reach > d) factor = Math.min(factor, d / reach);
  }
  return factor;
}
function toggleMacro(value) {
  macro = value;
  panX = panY = 0;
  document.body.classList.toggle('macro', macro);
  $('magnify').setAttribute('aria-pressed', String(macro));
  caption();
  invalidate();
}
const icons = (el, icon) => el.querySelector('use').setAttribute('href', '#i-' + icon);
const configured = (i) => window.MatuzaleVideos?.[library[i].title]?.trim() || '';
function youtubeLink(i) {
  try {
    const url = new URL(configured(i));
    const id =
      url.hostname === 'youtu.be'
        ? url.pathname.slice(1)
        : /^(www\.|m\.)?youtube\.com$/.test(url.hostname)
          ? url.searchParams.get('v')
          : '';
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) return '';
    const at = url.searchParams.get('t') || '';
    return 'https://www.youtube.com/watch?v=' + id + (/^\d+s?$/.test(at) ? '&t=' + at : '');
  } catch {
    return '';
  }
}
localizeLibrary(library);
library.forEach((d, i) => {
  // All captions share a grid cell. Reserve exactly the tallest text at this width.
  const spacer = document.createElement('span');
  spacer.textContent = d.description;
  spacer.setAttribute('aria-hidden', 'true');
  $('description').append(spacer);
  const preview = new Image();
  preview.src = 'assets/wideoteka/' + 'front' + i + '.webp';
  if (d.kind === 'md') preview.dataset.disc = '';
  preview.alt = '';
  preview.draggable = false;
  fallback.appendChild(preview);
  covers.push(preview);
  const toggle = document.createElement('button');
  toggle.setAttribute('aria-label', num(i + 1) + ' · ' + d.title);
  toggle.title = d.title;
  toggle.onclick = () => jump(i);
  dots.push(toggle);
  $('dots').append(toggle);
  const tile = document.createElement('button');
  tile.appendChild(preview.cloneNode());
  const desc = document.createElement('span'),
    time = document.createElement('time');
  desc.textContent = d.title;
  if (youtubeLink(i)) {
    const tag = document.createElement('i');
    tag.setAttribute('aria-label', english ? 'Available on YouTube' : 'Dostępny w YouTube');
    tag.setAttribute('role', 'img');
    tag.title = english ? 'Available on YouTube' : 'Dostępny w YouTube';
    desc.append(tag);
  }
  time.textContent = d.time;
  desc.append(time);
  tile.append(desc);
  tile.onclick = () => {
    jump(i, true);
    changeView(false);
    $('inspect').focus({ preventScroll: true });
  };
  items.push(tile);
  $('grid').appendChild(tile);
});
function caption() {
  backdrop(grid ? -1 : selected);
  const d = library[selected];
  const md = d.kind === 'md';
  root.style.setProperty('--accent', d.ink);
  root.style.setProperty(
    '--ink',
    d.ink
      .match(/[a-f0-9]{2}/gi)
      .map((s) => parseInt(s, 16))
      .join(','),
  );
  $('name').textContent = d.title;
  $('meta').replaceChildren(
    d.series,
    document.createElement('b'),
    Object.assign(document.createElement('time'), { textContent: d.time }),
    document.createElement('b'),
    md ? 'MD 60' : '1080p',
  );
  $('inspect').ariaLabel =
    (english
      ? zoom
        ? 'Zoom out of '
        : 'Select '
      : (zoom ? 'Oddal' : 'Wybierz') + (md ? ' MiniDisc ' : ' kasetę ')) + d.title;
  $('inspect').removeAttribute('title');
  const video = youtubeLink(selected);
  for (const a of [$('yt-main'), $('yt-out')]) {
    a.hidden = !video;
    if (video) {
      a.href = video;
      a.title = a.ariaLabel = english
        ? 'Watch ' + d.title + ' on YouTube (new tab)'
        : 'Otwórz „' + d.title + '” w YouTube (nowa karta)';
    } else a.removeAttribute('href');
  }

  const medium = md ? 'MiniDisc' : english ? 'tape' : 'kasetę';
  $('open').querySelector('span').textContent = (english ? 'Select ' : 'Wybierz ') + medium;
  icons($('open'), md ? 'disc' : 'tape');
  $('stage').ariaLabel = md ? 'MiniDisc' : english ? 'Cassette model' : 'Model kasety';
  $('zoom').title = $('zoom').ariaLabel = english ? 'Zoom in' : 'Powiększ ' + medium;
  $('turn').title = (english ? 'Turn ' : 'Obróć ') + medium + ' (R)';
  $('explode').ariaLabel = english
    ? md
      ? 'Take the MiniDisc apart'
      : 'Take the cassette apart'
    : 'Rozłóż ' + medium;
  $('explode').title = $('explode').ariaLabel + ' (D)';
  $('hint').textContent = macro
    ? english
      ? 'Drag to see details'
      : 'Przeciągnij, aby obejrzeć detale'
    : zoom
      ? reduced.matches
        ? english
          ? 'Click to zoom out'
          : 'Kliknij, aby oddalić'
        : english
          ? 'Drag to rotate the ' + medium
          : 'Przeciągnij, aby obracać ' + medium
      : touch.matches
        ? english
          ? 'Swipe to change titles'
          : 'Przesuń, aby zmienić film'
        : reduced.matches
          ? english
            ? 'Use the arrows to select a title'
            : 'Wybierz film strzałkami'
          : english
            ? 'Move the pointer to tilt the ' + medium
            : 'Porusz kursorem, aby przechylić ' + medium;
  dots.forEach((el, i) => el.setAttribute('aria-current', String(i === selected)));
}
function measureShelf() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  const slim = width < 690,
    portrait = height > width * 0.73;
  const ideal = zoom
    ? 0.89
    : slim
      ? 0.76
      : portrait
        ? 0.69
        : clamp(0.65 - (width - 760) * 0.00023, 0.48, 0.665);
  size = Math.min(width * ideal, height * (zoom ? 1.4 : 1.13), zoom ? 1480 : 1070);
  sideRatio = slim ? 0.69 : 0.76;
  stride = width * 0.5 + size * sideRatio * 0.5 - Math.min(width * (slim ? 0.07 : 0.162), size * 0.51);
  const minDist = size * (0.5 + sideRatio * 0.5 + 0.09);
  stride = Math.max(minDist, stride);
}
function layout() {
  if (grid) return;
  measureShelf();
  panX = panY = 0;
  stage.style.setProperty('--tape', size + 'px');
  stage.style.setProperty('--edge', Math.max(0, width * 0.5 - stride + size * 0.43) + 'px');
  if (detail.open) {
    player.redraw();
    return;
  }
  if (gl && width && height) {
    let dpr = clamp(Math.max(1.33, window.devicePixelRatio || 1), 1, 2.1);
    dpr = Math.min(dpr, Math.sqrt(4.2e6 / (width * height)));
    if (gl.getPixelRatio() !== dpr) gl.setPixelRatio(dpr);
    if (
      gl.domElement.width !== Math.floor(width * dpr) ||
      gl.domElement.height !== Math.floor(height * dpr)
    )
      gl.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = (360 / PI) * Math.atan(((height / size) * 500) / camera.position.z);
    camera.updateProjectionMatrix();
  }
  invalidate();
}
function reset() {
  ty = tx = targetLean = hover = 0;
}
function jump(n, instant = false) {
  const distance = mod(n - selected + Math.floor(count / 2)) - Math.floor(count / 2);
  if (!distance && !instant) return;
  index += distance;
  selected = mod(n);
  drag = null;
  reset();
  flip = 0;
  flipped = false;
  if (instant || reduced.matches || Math.abs(distance) > 1) {
    pos = index;
    pitch = yaw = lean = 0;
  }
  caption();
  invalidate();
}
function changeView(value) {
  grid = value;
  backdrop(grid ? -1 : selected);
  reset();
  $('wall').setAttribute('aria-pressed', String(grid));
  $('shelf').setAttribute('aria-pressed', String(!grid));
  $('grid').hidden = !grid;
  $('deck').hidden = grid;
  window.scrollTo(0, 0);
  if (!grid) {
    layout();
    invalidate();
  }
}
function inspect(resize = true) {
  zoom = !zoom;
  reset();
  drag = null;
  $('magnify').hidden = !zoom;
  if (zoom) {
    pos = index;
    ty = yaw = flipped ? PI : 0;
    flip = 0;
    pitch = tx = 0;
  } else {
    toggleMacro(false);
    magnification = 1;
  }
  document.body.classList.toggle('zoomed', zoom);
  $('shrink').hidden = !zoom;
  if (!zoom) {
    flipped = Math.cos(yaw) < 0;
    flip = flipped ? PI : 0;
    ty = tx = 0;
    yaw = modAngle(yaw - flip);
    pitch = clamp(pitch, -0.55, 0.55);
  }
  caption();
  if (resize) {
    layout();
    (zoom ? $('shrink') : $('inspect')).focus({ preventScroll: true });
  }
}
function modAngle(a) {
  return a - Math.round(a / (2 * PI)) * 2 * PI;
}
function turn() {
  flipped = !flipped;
  if (zoom) {
    panX = panY = 0;
    ty += PI;
    tx = 0;
    if (ty > 2 * PI) {
      ty -= 2 * PI;
      yaw -= 2 * PI;
    }
  } else {
    ty = tx = 0;
  }
  invalidate();
}
function init() {
  try {
    const canvas = $('scene'),
      ctx = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!ctx) {
      canvas.hidden = true;
      return;
    }
    gl = new T.WebGLRenderer({ canvas, context: ctx, antialias: true, alpha: true });
    scene = new T.Scene();
    assembly.button.hidden = false;
    camera = new T.PerspectiveCamera(26, 1, 1450, 3400);
    camera.position.z = 2350;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
      if (assembly.active) assembly.done();
      assembly.button.hidden = true;
      player.redraw();
      fallback.hidden = false;
      canvas.hidden = true;
      invalidate();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      lost = false;
      assembly.button.hidden = false;
      canvas.hidden = false;
      layout();
    });
    layout();
  } catch (e) {
    gl = null;
    console.warn('Tryb podglądu', e);
  }
}
function model(i) {
  let obj = cache.get(i);
  if (!obj) {
    obj =
      library[i].kind === 'md'
        ? miniDisc(discArt, invalidate)
        : tape(library[i], i, mark, width < 720 ? 1550 : 2200);
    obj.frustumCulled = false;
    obj.traverse((n) => (n.frustumCulled = false));
    cache.set(i, obj);
    scene.add(obj);
  }
  return obj;
}
function invalidate() {
  if (!frameId && !grid && !document.hidden) frameId = requestAnimationFrame(draw);
}
function draw(time) {
  frameId = 0;
  if (grid || !width || !height || document.hidden || detail.open) return;
  if (assembly.active && gl && !lost) {
    assembly.draw(gl, scene, time, width, height);
    fallback.hidden = true;
    // On the last frame the shelf takes over before the canvas is presented.
    if (assembly.active) return;
  }
  const elapsed = Math.min(48, last ? time - last : 17);
  last = time;
  let again = false;
  const ease = (v, t, rate, eps = 0.00065) => {
    if (Math.abs(t - v) < eps || reduced.matches) return t;
    again = true;
    return v + (t - v) * (1 - Math.exp(-elapsed / rate));
  };
  pos = ease(pos, index, 105, 0.00045);
  pitch = ease(pitch, tx, drag ? 44 : 86);
  yaw = ease(yaw, ty, drag ? 44 : 86);
  lean = ease(lean, targetLean, 95);
  flip = ease(flip, zoom ? 0 : flipped ? PI : 0, 130);
  magnification = ease(magnification, macro ? 2 : 1, 87);
  composeShelf();
  if (again) invalidate();
}
function composeShelf(render = true) {
  const useGL = gl && !lost && loaded;
  if (useGL) cache.forEach((o) => (o.visible = false));
  const visible = new Set();
  for (let i = 0; i < count; i++) {
    const delta = mod(i - pos + count * 0.5) - count * 0.5,
      dist = Math.abs(delta);
    const x = zoom ? panX : delta * stride,
      front = Math.max(0, 1 - dist),
      edge = 1 - front;
    const show = zoom ? i === selected : Math.abs(x) < width * 0.5 + size * 0.56;
    if (!show) {
      covers[i].hidden = true;
      continue;
    }
    visible.add(i);
    const raised = hover === i + 1 && !reduced.matches && !zoom && dist > 0.9;
    let s = (1 - (1 - sideRatio) * edge) * (raised ? 1.044 : 1);
    const brightness = 1 - (raised ? 0.11 : 0.36) * edge;
    const dir = Math.sign(delta);
    const rz = zoom ? 0 : front * (0.108 + lean) + edge * (-0.125 * dir);
    const rx = zoom ? pitch : front * (-0.122 + pitch) + edge * 0.085;
    const ry = zoom ? yaw + flip : front * (-0.157 + yaw + flip) - dir * edge * 0.265;
    if (zoom) s *= fit(rx, ry, rz) * magnification;
    else if (dist < 0.01) s *= fit(rx, ry, rz);
    const dy = zoom ? panY : size * (edge * 0.007 - (raised ? 0.022 : 0));
    if (useGL) {
      const obj = model(i);
      obj.visible = true;
      obj.assemble(0);
      obj.shift.set((2 * x) / width, (-2 * dy) / height);
      obj.rotation.set(rx, ry, rz, 'ZXY');
      obj.scale.setScalar(s);
      if (obj.isDisc) obj.lamp.set(0, 0);
      obj.setWinding(player.state(i));
      obj.luminance.value = brightness;
    } else {
      let el = covers[i];
      el.hidden = false;
      let back = Math.cos(ry) * Math.cos(rx) < 0;
      if (el.dataset.back !== String(back)) {
        el.src = 'assets/wideoteka/' + (back ? 'back' : 'front') + i + '.webp';
        el.dataset.back = String(back);
      }
      el.style.transform =
        'translate(-50%,-50%) translate(' +
        x +
        'px,' +
        dy +
        'px) perspective(' +
        size * 2.35 +
        'px) scale(' +
        s +
        ') rotateZ(' +
        -rz +
        'rad) rotateX(' +
        -rx +
        'rad) rotateY(' +
        (ry + (back ? PI : 0)) +
        'rad)';
      el.style.filter = 'brightness(' + brightness + ')';
    }
  }
  if (useGL && render) {
    gl.render(scene, camera);
    fallback.hidden = true;
    if (cache.size > 4)
      for (const [i, t] of cache)
        if (!visible.has(i)) {
          scene.remove(t);
          t.release();
          cache.delete(i);
          if (cache.size <= 4) break;
        }
  }
}
// Keep the exact projected pose, including hover, zoom, flip and carousel motion.
function shelfPose(main) {
  const pose = (mesh) => ({
    mesh,
    scale: mesh.scale.x,
    shift: mesh.shift.clone(),
    light: mesh.luminance.value,
  });
  return {
    ...pose(main),
    rotation: main.quaternion.clone(),
    rect: stage.getBoundingClientRect(),
    size,
    distance: camera.position.z,
    peers: scene.children.filter((m) => m !== main && m.visible).map(pose),
  };
}
$('prev').onclick = $('edgeL').onclick = () => jump(selected - 1);
$('next').onclick = $('edgeR').onclick = () => jump(selected + 1);
$('shelf').onclick = () => changeView(false);
$('wall').onclick = () => changeView(true);
$('zoom').onclick = $('shrink').onclick = inspect;
$('turn').onclick = turn;
$('magnify').onclick = () => toggleMacro(!macro);
let preventClick = false;
$('inspect').onclick = (e) => {
  if (e.detail && preventClick) return;
  if (zoom) inspect();
  else showWork();
};
for (const [el, offset] of [
  [$('edgeL'), -1],
  [$('edgeR'), 1],
]) {
  el.onpointerenter = () => {
    hover = mod(selected + offset) + 1;
    invalidate();
  };
  el.onpointerleave = () => {
    hover = 0;
    invalidate();
  };
}
function tilt(e) {
  const b = stage.getBoundingClientRect();
  const px = clamp((e.clientX - width / 2) / (size / 2), -1, 1);
  const py = clamp((e.clientY - b.top - height / 2) / (size * 0.32), -1, 1);
  ty = -px * 0.31 + 0.09;
  tx = py * 0.27 + 0.058;
  targetLean = -px * 0.047;
  invalidate();
}
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary) return;
  preventClick = false;
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    a: ty,
    b: tx,
    px: panX,
    py: panY,
    target: e.target,
  };
  if (e.target?.setPointerCapture) e.target.setPointerCapture(e.pointerId);
  if (e.target === $('inspect')) {
    document.body.classList.add('dragging');
    if (!zoom && !reduced.matches) tilt(e);
  }
});
stage.addEventListener('pointermove', (e) => {
  if (!e.isPrimary) return;
  if (drag) {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) preventClick = true;
    if (macro) {
      panX = clamp(drag.px + dx, -size * 0.68, size * 0.68);
      panY = clamp(drag.py + dy, -size * 0.42, size * 0.42);
      invalidate();
      return;
    }
    if (reduced.matches) return;
    if (zoom) {
      ty = drag.a + (dx / size) * 4.85;
      tx = clamp(drag.b + (dy / size) * 3.1, -1.47, 1.47);
      invalidate();
    } else if (drag.target === $('inspect')) tilt(e);
  } else if (!zoom && !reduced.matches && e.pointerType !== 'touch') {
    if (e.target === $('inspect')) tilt(e);
    else if (ty || tx || targetLean) {
      ty = tx = targetLean = 0;
      invalidate();
    }
  }
});
stage.addEventListener('pointerleave', () => {
  if (!drag && !zoom) {
    reset();
    invalidate();
  }
});
stage.addEventListener(
  'click',
  (e) => {
    if (e.detail && preventClick) {
      e.preventDefault();
      e.stopPropagation();
      preventClick = false;
    }
  },
  true,
);
function release(e) {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag = null;
  document.body.classList.remove('dragging');
  if (zoom) {
    if (!macro) {
      yaw -= ty - modAngle(ty);
      ty = modAngle(ty);
    }
  } else {
    if (
      e.type === 'pointerup' &&
      Math.abs(dx) > Math.min(85, size * 0.19) &&
      Math.abs(dx) > Math.abs(dy) * 1.25
    ) {
      preventClick = true;
      jump(selected - Math.sign(dx));
    } else if (e.pointerType === 'touch' || preventClick || e.type === 'pointercancel') {
      reset();
      invalidate();
    }
  }
}
stage.onpointerup = stage.onpointercancel = release;
const detail = $('detail');
const playerCamera = new T.PerspectiveCamera(20, 1, 1450, 3400);
playerCamera.position.z = 2350;
const player = createPlayer({
  reduced,
  draw3D(face, state, expanded, x, y) {
    if (!gl || lost || !loaded) return false;
    const canvas = $('scene');
    if (canvas.parentElement !== face) face.appendChild(canvas);
    const w = face.clientWidth,
      h = face.clientHeight;
    if (!w || !h) return false;
    if (canvas.dataset.dock !== w + 'x' + h) {
      gl.setPixelRatio(Math.min(2.5, Math.max(1.7, devicePixelRatio)));
      gl.setSize(w, h, false);
      canvas.dataset.dock = w + 'x' + h;
    }
    const scale = expanded ? 1.46 : 0.935;
    playerCamera.aspect = w / h;
    playerCamera.fov = (360 / PI) * Math.atan((500 * h) / (w * scale * 2350));
    playerCamera.updateProjectionMatrix();
    cache.forEach((o) => (o.visible = false));
    const main = model(selected);
    main.visible = true;
    main.assemble(0);
    main.shift.set(0, expanded ? -0.126 : 0);
    main.scale.setScalar(main.isDisc ? Math.min(1.17, (1.48 * h) / w) : 1);
    if (main.isDisc) {
      // Match the optical preview. Move the light more than the cartridge.
      const u = x / 0.12, v = y / 0.1;
      main.lamp.set(0.16 * u, -0.118 * v);
      main.rotation.set(-0.018 + 0.016 * v, -0.023 + 0.042 * u, 0, 'ZXY');
    } else main.rotation.set(y, -x, 0, 'ZXY');
    main.luminance.value = 1;
    main.setWinding(state);
    gl.render(scene, playerCamera);
    return true;
  },
  release3D() {
    const canvas = $('scene');
    delete canvas.dataset.dock;
    stage.insertBefore(canvas, $('inspect'));
    layout();
  },
});
function showWork() {
  player.open({
    ...library[selected],
    index: selected,
    src: '',
    youtube: youtubeLink(selected),
    poster: shots[selected],
    // The shelf image may show the reverse after a flip. The drive needs the front.
    cover: library[selected].kind === 'md' ? items[selected].querySelector('img') : covers[selected],
  });
}
$('open').onclick = () => showWork();
$('screen').hidden = !document.fullscreenEnabled;
$('screen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {
    $('screen').hidden = true;
  }
};
document.addEventListener('fullscreenchange', () => {
  let full = !!document.fullscreenElement;
  icons($('screen'), full ? 'contract' : 'expand');
  $('screen').title = $('screen').ariaLabel = full
    ? english
      ? 'Exit full screen'
      : 'Opuść pełny ekran'
    : english
      ? 'Full screen'
      : 'Pełny ekran';
  layout();
});
const assembly = createAssembly({
  stage,
  reduced,
  layout,
  invalidate,
  prepare() {
    if (!gl || lost || grid || detail.open || !loaded) return;
    const main = model(selected);
    if (!main.visible) composeShelf(false);
    const shelf = shelfPose(main);
    preventClick = false;
    drag = null;
    reset();
    pos = index;
    const original = player.state(selected);
    main.setWinding(original);
    return { model: main, title: library[selected].title, audio: player.audio, original, shelf };
  },
  restingPose() {
    if (zoom) inspect(false);
    measureShelf();
    yaw = pitch = lean = 0;
    flip = flipped ? PI : 0;
    composeShelf(false);
    return shelfPose(model(selected));
  },
  restore() {
    caption();
    layout();
    invalidate();
  },
});
window.addEventListener('keydown', (e) => {
  if (detail.open || root.classList.contains('deck-open') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (assembly.keys(e)) return;
  const key = e.key.toLowerCase();
  if (key === 'd' && !grid) {
    assembly.show();
    return;
  }
  if (key === 'escape') {
    if (macro) toggleMacro(false);
    else if (zoom) inspect();
    else if (grid) changeView(false);
    else if (flipped) turn();
    else if (window.parent !== window && !document.fullscreenElement)
      document.querySelector('body > header a.brand')?.click();
    return;
  }
  if (key === 'g' && !zoom) {
    changeView(!grid);
    return;
  }
  if (grid) return;
  if (key === 'r') turn();
  else if (key === '2' && zoom) toggleMacro(!macro);
  else if (key === 'z') inspect();
  else if (key === 'arrowleft' || key === 'arrowright') {
    e.preventDefault();
    const step = key === 'arrowleft' ? -1 : 1;
    if (zoom) {
      ty += (step * PI) / 6;
      invalidate();
    } else jump(selected + step);
  } else if (!zoom && /^\d$/.test(key) && +key <= count && +key > 0) jump(+key - 1);
  else if (key === 'enter' && !e.target.closest('button,a,input,video')) showWork();
});
window.addEventListener('resize', layout);
new ResizeObserver(layout).observe(stage);
document.addEventListener('visibilitychange', invalidate);
reduced.addEventListener('change', () => {
  reset();
  caption();
  invalidate();
});
setupIdent(reduced);
connectCollections();
caption();
layout();
let meshAvailable = true;
Promise.allSettled([
  discReady.catch(() => {
    meshAvailable = false;
  }),
  partsReady.catch(() => {
    meshAvailable = false;
  }),
  markReady,
  document.fonts.load('600 18px Plex'),
  document.fonts.ready,
]).then(() => {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      loaded = true;
      if (meshAvailable) init();
      invalidate();
    }),
  );
});
