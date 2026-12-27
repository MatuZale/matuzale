import { english, translateUI } from './language.js';
import * as T from './three.module.min.js';
import { winding } from './transport.js';
import { bindHold, heldPosition, traverseSeconds } from './hold.js';
import { num } from './data.js';

// Callouts follow real points on the exploded meshes. Top/bottom placement
// becomes left/right in portrait so that the parts remain large on a phone.
const tapeSections = [
  [
    'Korpus B',
    'Tylna połówka obudowy ustala położenie osi i zamyka mechanizm.',
    'Obudowa B',
    [-320, 268, -40],
    0.09,
    0,
    0.81,
    0,
  ],
  [
    'Folie',
    'Dwie cienkie folie oddzielają nawój od obudowy i zmniejszają tarcie.',
    'Folia ślizgowa B',
    [-256, 238, -22],
    0.292,
    0,
    0.66,
    1,
  ],
  [
    'Szpule',
    'Przytrzymaj szpulę lub strzałkę, żeby przewinąć samą taśmę. Pozycja filmu się nie zmieni.',
    'Piasta L',
    [0, 0, 0],
    0.46,
    0,
    0.52,
    0,
  ],
  [
    'Prowadnice',
    'Rolki i stalowe prowadnice utrzymują taśmę na wysokości głowicy.',
    'Rolka L',
    [0, 0, 0],
    0.295,
    1,
    0.41,
    1,
  ],
  [
    'Docisk',
    'Sprężyna z filcem dociska taśmę do głowicy. Za nią znajduje się metalowy ekran.',
    'Poduszka filcowa',
    [0, 0, 0],
    0.535,
    1,
    0.29,
    0,
  ],
  [
    'Korpus A',
    'Przezroczyste okno ze skalą pozwala śledzić ilość taśmy na obu szpulach.',
    'Obudowa A',
    [-440, 271, 50],
    0.68,
    0,
    0.175,
    1,
  ],
  [
    'Etykiety',
    'Po obu stronach są oddzielne etykiety z otworami na okno kasety.',
    'Etykieta A',
    [280, -105, 53],
    0.812,
    1,
    0.074,
    0,
  ],
  [
    'Wkręty',
    'Cztery wkręty w narożnikach i piąty przy głowicy łączą obie części obudowy.',
    'Wkręt 02',
    [0, 0, 51],
    0.89,
    0,
    0.057,
    1,
  ],
];
if (english)
  [
    ['Shell B', 'The back half of the shell positions the reel hubs and encloses the mechanism.'],
    ['Liners', 'Two thin liners reduce friction between the tape packs and the shell.'],
    ['Reels', 'Hold a reel or an arrow to wind the tape. This demo leaves the video position unchanged.'],
    ['Guides', 'The rollers and steel guides keep the tape aligned with the head.'],
    ['Pad', 'A leaf spring presses the felt pad against the tape. A metal shield sits behind it.'],
    ['Shell A', 'The window and scale show how much tape is left on each reel.'],
    ['Labels', 'Each face has its own printed label with a cutout for the cassette window.'],
    ['Screws', 'Four corner screws and a fifth near the head hold the shell together.'],
  ].forEach(([name, description], i) => {
    tapeSections[i][0] = name;
    tapeSections[i][1] = description;
  });
const discSections = [
  [
    'Tacka',
    'Tray',
    'Tylna ścianka chroni płytę. Obróć ją, żeby zobaczyć kadr z KASANE.',
    'Turn the protective tray over to see a frame from KASANE.',
    [-235, 228, 0],
  ],
  [
    'Wkładka',
    'Liner',
    'Cienki pierścień oddziela płytę od tacki.',
    'A thin ring separates the platter from the tray.',
    [-150, -224, 0],
  ],
  [
    'Płyta',
    'Disc',
    'Obracaj płytę i obserwuj, jak zmieniają się pasma barw.',
    'Turn the disc to shift the bands of colour.',
    [40, 220, 4],
  ],
  [
    'Piasta',
    'Hub',
    'Stalowy środek ustala oś obrotu płyty.',
    'The steel hub centres the rotating platter.',
    [40, 0, 10],
  ],
  [
    'Ramka',
    'Frame',
    'Bursztynowa ramka otacza płytę i utrzymuje okienko.',
    'The amber frame surrounds the platter and holds the window.',
    [234, 247, 20],
  ],
  [
    'Okienko',
    'Window',
    'Przezroczysta osłona oddziela lustrzaną powierzchnię od przesłony.',
    'A clear shield protects the reflective surface beneath the shutter.',
    [80, -224, 22],
  ],
  [
    'Przesłona',
    'Shutter',
    'Na metalu widnieją symbole dwóch map zespolonych z filmu.',
    'The metal carries the symbols of the two complex maps in the film.',
    [-196, 55, 32],
  ],
  [
    'Wkręty',
    'Screws',
    'Cztery wkręty zwalniają ramkę przed rozłożeniem obudowy.',
    'Four screws release the frame before the shell separates.',
    [0, 0, 30],
  ],
].map(([pl, en, info, description, point], i) => [
  english ? en : pl,
  english ? description : info,
  'MD' + (i + 1),
  point,
  [0.093, 0.216, 0.33, 0.458, 0.59, 0.704, 0.809, 0.911][i],
  i % 2,
  [0.864, 0.748, 0.63, 0.505, 0.39, 0.272, 0.173, 0.082][i],
  i % 2,
]);
const $ = (id) => document.getElementById(id);
const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
const icon = (name) => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const layers =
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>';
export function createAssembly({ stage, reduced, invalidate, layout, prepare, restingPose, restore }) {
  const button = document.createElement('button');
  button.id = 'explode';
  button.className = 'text-btn';
  button.hidden = true;
  button.innerHTML = layers + '<span>Rozłóż</span>';
  button.title = 'Rozłóż kasetę (D)';
  button.ariaLabel = 'Rozłóż kasetę';
  $('open').before(button);
  stage.insertAdjacentHTML('beforeend', '<div id="parts-map"><svg aria-hidden="true"></svg></div>');
  stage.insertAdjacentHTML(
    'afterend',
    `<section class="service" hidden aria-label="Budowa kasety">
    <div class="part-readout">
      <button class="circle" id="part-prev" aria-label="Poprzedni zespół">${icon('left')}</button>
      <div aria-live="polite" aria-atomic="true"><h2 id="part-title"></h2><p id="part-info"></p></div>
      <button class="circle" id="part-next" aria-label="Następny zespół">${icon('right')}</button>
    </div>
    <div class="service-bar">
      <div class="service-tool">
        <button id="whole" aria-label="Całość" class="text-btn" aria-pressed="true">${layers}<span>Całość</span></button>
        <button id="part-turn" class="circle" title="Obróć (R)" aria-label="Obróć">${icon('rotate')}</button>
        <button id="part-home" class="circle" title="Ustaw widok początkowy" aria-label="Ustaw widok początkowy"><svg viewBox="0 0 24 24"><path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="3"/></svg></button>
      </div>
      <label id="spacing"><span>Rozstaw</span><input id="separate" type="range" min="0" max="100" step="1" value="100" aria-label="Rozstaw części"><output id="part-value" for="separate">100%</output></label>
      <div id="wind-trial" hidden>
        <button class="circle" id="trial-left" aria-label="Przytrzymaj, aby nawijać na lewą szpulę">${icon('rew')}</button>
        <output id="trial-read" aria-label="Procent taśmy na prawej szpuli">0,0%</output>
        <button class="circle" id="trial-right" aria-label="Przytrzymaj, aby nawijać na prawą szpulę">${icon('fwd')}</button>
      </div>
      <button id="assemble"  class="text-btn">${icon('tape')}Złóż kasetę</button>
    </div>
  </section>`,
  );
  const bar = stage.nextElementSibling,
    map = $('parts-map'),
    lines = map.querySelector('svg');
  translateUI(button);
  translateUI(bar);
  const gallery = document.querySelectorAll('body > header .modes, #shrink, #deck > .info, #deck > footer');
  const picker = $('inspect'),
    slider = $('separate');
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 12000);
  const raycaster = new T.Raycaster(),
    point = new T.Vector3(),
    bounds = new T.Box3(),
    box = new T.Box3();
  let sections = tapeSections;
  const partTags = sections.map(([title], i) => {
    const marker = document.createElement('button');
    marker.className = 'part-tag';
    marker.innerHTML = '<b>' + num(i + 1) + '</b><span>' + title + '</span>';
    marker.ariaLabel = (english ? 'Inspect · ' : 'Pokaż osobno · ') + title;
    marker.title = title;
    marker.onclick = () => select(i + 1, true);
    const line = document.createElementNS(lines.namespaceURI, 'path');
    lines.append(line);
    map.append(marker);
    return { marker, line };
  });
  let active = false,
    closing = false,
    model,
    shelf,
    travel = 0,
    flight = null,
    section = 0,
    title = '',
    drag,
    moved,
    open = 0,
    target = 1,
    pitch = 0,
    yaw = 0,
    turn = 0,
    tilt = 0,
    mode = false,
    w = 0,
    h = 0,
    scale = 1,
    ignoreClick = false,
    clock = 0,
    duration = 0,
    from = 0;
  let trial = null,
    audio,
    original,
    trialState;
  function hasReels() {
    return section === 3 && !model?.isDisc;
  }
  function refreshReadout() {
    const value = (trialState.fraction * 100).toFixed(1).replace('.', english ? '.' : ',') + '%';
    if ($('trial-read').value !== value) $('trial-read').value = value;
  }
  function beginTrial(direction, button) {
    if (trial || !active || closing || !hasReels()) return false;
    const start = trialState.fraction;
    if (direction > 0 ? start >= 1 : start <= 0) {
      audio.clack();
      return false;
    }
    const base = winding(start * traverseSeconds, traverseSeconds);
    trial = {
      button,
      direction,
      start,
      since: performance.now(),
      dl: trialState.angleL - base.angleL,
      dr: trialState.angleR - base.angleR,
      dg: trialState.guideAngle - base.guideAngle,
    };
    audio.wind(direction, start);
    button.classList.add('running');
    invalidate();
    return true;
  }
  function advanceTrial() {
    const t = (performance.now() - trial.since) / 1000;
    const f = heldPosition(trial.start, trial.direction, t);
    trialState = winding(f * traverseSeconds, traverseSeconds);
    trialState.angleL += trial.dl;
    trialState.angleR += trial.dr;
    trialState.guideAngle += trial.dg;
    if (reduced.matches) trialState.angleL = trialState.angleR = trialState.guideAngle = 0;
    audio.update(trial.direction, f, t);
    refreshReadout();
    return f === (trial.direction > 0 ? 1 : 0);
  }
  function stopTrial(button) {
    if (!trial || (button && button !== trial.button)) return;
    advanceTrial();
    trial.button.classList.remove('running');
    trial = null;
    audio.off(!document.hidden);
    invalidate();
  }
  const hubs = [0, 1].map((i) => {
    const hub = document.createElement('button');
    hub.className = 'demo-hub';
    hub.hidden = true;
    hub.tabIndex = -1;
    const button = $(i ? 'trial-right' : 'trial-left');
    hub.ariaLabel = button.ariaLabel;
    hub.title = button.ariaLabel;
    stage.append(hub);
    // A held hub must never bubble into the shelf's swipe recognizer.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
      hub.addEventListener(type, (event) => event.stopPropagation());
    for (const key of [hub, button]) bindHold(key, i ? 1 : -1, beginTrial, stopTrial);
    return hub;
  });
  document.querySelector('body > header [data-cards]').addEventListener('click', () => stopTrial());
  function home() {
    scale = 1;
    const portrait = stage.clientHeight > stage.clientWidth * 1.08;
    mode = portrait;
    turn = section ? ([1, 6, 7, 2].includes(section) ? 0.57 : 0.28) : portrait ? 0.18 : 1.0;
    tilt = section ? -0.27 : portrait ? -1.045 : -0.207;
    if (section === 8) {
      turn = 0.87;
      tilt = -0.45;
    }
    if (section === 5) {
      turn = 0.52;
      tilt = -0.6;
    }
    pitch = tilt;
    yaw = turn;
    invalidate();
  }
  function select(index, focus = false) {
    if (closing || (flight && travel < 0.62)) return;
    if (flight && index) {
      flight = null;
      travel = open = target = 1;
      duration = 0;
      lighting();
    }
    stopTrial();
    section = (index + sections.length + 1) % (sections.length + 1);
    const row = sections[section - 1];
    $('part-title').textContent = row ? num(section) + '  /  ' + row[0] : title;
    $('part-info').textContent = row
      ? row[1]
      : english
        ? 'Pick a part for a closer look. Drag to rotate the model.'
        : 'Wybierz część, żeby obejrzeć ją z bliska. Przeciągnij, żeby obrócić model.';
    $('whole').setAttribute('aria-pressed', String(!section));
    $('spacing').hidden = hasReels();
    $('spacing').classList.toggle('inactive', !!section);
    $('wind-trial').hidden = !hasReels();
    for (const hub of hubs) hub.hidden = !hasReels();
    if (hasReels()) refreshReadout();
    slider.disabled = !!section;
    if (focus) $('whole').focus({ preventScroll: true });
    home();
  }
  function animate(to) {
    from = open;
    clock = performance.now();
    target = to;
    duration = reduced.matches ? 0 : Math.max(180, Math.abs(to - from) * 1140);
    invalidate();
  }
  function updateSlider() {
    const n = Math.round(open * 100);
    if (slider.value === String(n) && slider.style.getPropertyValue('--pos')) return;
    slider.value = n;
    $('part-value').value = n + '%';
    slider.style.setProperty('--pos', 'calc(' + n + '% + ' + (16 - 0.32 * n) + 'px)');
    slider.style.setProperty('--spin', n * 7.2 + 'deg');
  }
  // One reversible timeline for the camera, neighbours, controls and hardware.
  // Manual spacing stays independent once we reach the workbench.
  const ramp = (lo, hi) => T.MathUtils.smoothstep(travel, lo, hi);
  function lighting() {
    const style = document.body.style;
    style.setProperty('--shelf-alpha', 1 - ramp(0, 0.21));
    style.setProperty('--bench-alpha', ramp(0.02, 0.48));
    style.setProperty('--tools-alpha', ramp(0.21, 0.46));
    style.setProperty('--labels-alpha', ramp(0.74, 0.99));
  }
  function sizeBar() {
    if (active) stage.style.setProperty('--service-height', bar.offsetHeight + 'px');
  }
  // The panel and stage share a grid. Defer size changes out of the
  // observer delivery so rotating a phone never triggers a resize loop.
  new ResizeObserver(() => {
    if (active) requestAnimationFrame(sizeBar);
  }).observe(bar);
  function fly(to) {
    const span = flight || to ? 1 : open;
    flight = {
      to,
      span,
      start: travel,
      ms: reduced.matches ? 0 : Math.abs(travel - to) * (to ? 1740 : 1350),
      clock: performance.now(),
    };
    duration = 0;
    invalidate();
  }
  function show() {
    if (active || button.hidden) return;
    const prepared = prepare();
    if (!prepared) return;
    ({ model, title, audio, original, shelf } = prepared);
    sections = model.isDisc ? discSections : tapeSections;
    for (const [i, { marker }] of partTags.entries()) {
      const label = sections[i][0];
      marker.querySelector('span').textContent = label;
      marker.title = label;
      marker.ariaLabel = (english ? 'Inspect · ' : 'Pokaż osobno · ') + label;
    }
    bar.ariaLabel = model.isDisc ? 'MiniDisc' : english ? 'Cassette parts' : 'Budowa kasety';
    $('assemble').innerHTML =
      icon(model.isDisc ? 'disc' : 'tape') +
      (english ? 'Reassemble' : model.isDisc ? 'Złóż MiniDisc' : 'Złóż kasetę');
    audio.prime();
    trialState = original;
    active = true;
    closing = false;
    open = travel = 0;
    drag = null;
    document.body.classList.add('exploded');
    for (const el of gallery) el.inert = true;
    bar.hidden = false;
    picker.ariaLabel = english
      ? 'Rotate the model. Select a part to inspect it.'
      : 'Obracaj model. Wybierz część, aby obejrzeć ją osobno.';
    select(0);
    sizeBar();
    updateSlider();
    lighting();
    layout();
    fly(1);
    $('assemble').focus({ preventScroll: true });
  }
  function done() {
    stopTrial();
    for (const hub of hubs) hub.hidden = true;
    active = false;
    closing = false;
    section = 0;
    drag = flight = shelf = null;
    bar.hidden = true;
    model.assemble(0);
    model.position.set(0, 0, 0);
    model.setWinding(original);
    map.classList.remove('ready');
    document.body.classList.remove('exploded', 'dragging');
    for (const el of gallery) el.inert = false;
    for (const key of ['shelf', 'bench', 'tools', 'labels'])
      document.body.style.removeProperty('--' + key + '-alpha');
    restore();
    button.focus({ preventScroll: true });
  }
  function returnToShelf() {
    // Measure the real resting layout again: the screen may have rotated.
    // No browser paint occurs between measuring and restoring the stage.
    document.body.classList.remove('exploded');
    const end = restingPose();
    document.body.classList.add('exploded');
    if (flight && travel < 0.65) end.previous = shelf;
    shelf = end;
    sizeBar();
    layout();
    fly(0);
  }
  function close() {
    if (!active || closing) return;
    audio.prime();
    stopTrial();
    drag = null;
    closing = true;
    if (!section) return returnToShelf();
    // An isolated part has its own magnification. Dissolve back to the full
    // assembly before the same screws and shells begin their return.
    const rejoin = () => {
      if (!active) return;
      closing = false;
      select(0);
      closing = true;
      returnToShelf();
      if (!reduced.matches) $('scene').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 185 });
    };
    if (reduced.matches) rejoin();
    else $('scene').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130 }).onfinish = rejoin;
  }
  function place() {
    if (hasReels())
      for (const [i, hub] of hubs.entries()) {
        const mesh = model.getObjectByName(i ? 'Piasta P' : 'Piasta L');
        point.set(0, 0, 0).applyMatrix4(mesh.matrixWorld).project(camera);
        hub.style.left = ((1 + point.x) * w) / 2 + 'px';
        hub.style.top = ((1 - point.y) * h) / 2 + 'px';
        hub.style.width = clamp((149 * w) / (camera.right - camera.left), 38, 162) + 'px';
      }
    const shown = !section && travel > 0.74 && open > 0.03 && scale <= 1.075;
    if (!shown && map.contains(document.activeElement)) $('whole').focus({ preventScroll: true });
    map.classList.toggle('ready', shown);
    if (!shown) return;
    for (const [i, { marker, line }] of partTags.entries()) {
      const [, , name, position, u, edge, v, side] = sections[i];
      const obj = model.getObjectByName(name);
      point
        .set(...position)
        .applyMatrix4(obj.matrixWorld)
        .project(camera);
      const x = Math.round(((1 + point.x) * w) / 2),
        y = Math.round(((1 - point.y) * h) / 2);
      const a = Math.round(mode ? (side ? w - 26 : 26) : w * u),
        b = Math.round(mode ? h * v : edge ? h - 26 : 26);
      const bend = mode
        ? (side ? -1 : 1) * Math.min(42, Math.abs(a - x) * 0.42)
        : (edge ? -1 : 1) * Math.min(60, Math.abs(b - y) * 0.54);
      marker.style.left = a + 'px';
      marker.style.top = b + 'px';
      line.setAttribute(
        'd',
        'M' +
          a +
          ' ' +
          b +
          (mode ? 'h' : 'v') +
          bend +
          'L' +
          x +
          ' ' +
          y +
          'm-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
      );
    }
  }
  function draw(gl, scene, time, width, height) {
    if (w !== width || h !== height) {
      w = width;
      h = height;
      const portrait = h > w * 1.08;
      if (mode !== portrait) home();
      map.classList.toggle('vertical', mode);
    }
    if (trial && advanceTrial()) stopTrial();
    model.setWinding(hasReels() ? trialState : original);
    const before = open;
    if (flight) {
      const f = flight;
      const t = f.ms && !reduced.matches ? clamp((time - f.clock) / f.ms, 0, 1) : 1;
      travel = T.MathUtils.lerp(f.start, f.to, t);
      open = target = f.span * clamp((travel - 0.2) / 0.765, 0, 1);
      lighting();
      if (t === 1) {
        flight = null;
        if (closing) {
          audio.hardware(before, open);
          updateSlider();
          done();
          return;
        }
      }
    } else if (duration) {
      const t = clamp((time - clock) / duration, 0, 1);
      open = T.MathUtils.lerp(from, target, t);
      if (t === 1) duration = 0;
    } else open = target;
    audio.hardware(before, open);
    updateSlider();
    const ease = (v, t) => (reduced.matches || drag || Math.abs(t - v) < 0.002 ? t : v + (t - v) * 0.2);
    yaw = ease(yaw, turn);
    pitch = ease(pitch, tilt);
    scene.children.forEach((o) => (o.visible = o === model));
    model.visible = true;
    model.assemble(section ? 1 : open, section);
    model.position.set(0, 0, 0);
    model.scale.setScalar(1);
    const pose = ramp(0.015, 0.62);
    const mix = T.MathUtils.lerp;
    // A quick reversal starts from the frame on screen, even during a flip.
    const previous = shelf.previous || shelf;
    const back = previous === shelf ? 1 : 1 - T.MathUtils.smoothstep(travel, 0, flight.start);
    const origin =
      previous === shelf ? shelf.rotation : previous.rotation.clone().slerp(shelf.rotation, back);
    model.rotation.set(pitch, yaw, 0.035, 'ZXY');
    model.quaternion.slerp(origin, 1 - pose);
    model.shift.set(0, 0);
    model.luminance.value = mix(previous.light, 1, pose);
    model.updateMatrixWorld(true);
    bounds.makeEmpty();
    for (const m of model.children) {
      if (!m.visible) continue;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.copy(m.geometry.boundingBox);
      // Rotation of a circular reel must not change its projected bounds.
      if (
        m.userData.role.startsWith('pack') ||
        m.userData.role.startsWith('hub') ||
        m.userData.role.startsWith('roller')
      ) {
        const hub = m.userData.role.startsWith('hub'),
          roller = m.userData.role.startsWith('roller');
        const radius = hub ? 98 : roller ? 43 : m.userData.role === 'packL' ? model.radii.x : model.radii.y;
        const mid = point.copy(m.position).applyMatrix4(model.matrixWorld);
        const localZ = model.matrixWorld.elements,
          depth = hub ? 40 : roller ? 24 : 19;
        for (const [k, i] of [
          ['x', 8],
          ['y', 9],
          ['z', 10],
        ]) {
          const half = radius * Math.sqrt(Math.max(0, 1 - localZ[i] ** 2)) + depth * Math.abs(localZ[i]);
          box.min[k] = mid[k] - half;
          box.max[k] = mid[k] + half;
        }
        bounds.union(box);
        continue;
      }
      bounds.union(box.applyMatrix4(m.matrixWorld));
    }
    bounds.getCenter(point);
    const margin = section ? 32 : mode ? Math.min(91, w * 0.22) : Math.min(121, h * 0.28);
    const fitPixel =
      Math.max(
        (bounds.max.x - bounds.min.x) / (w - (mode ? margin : Math.min(70, w * 0.08))),
        (bounds.max.y - bounds.min.y) / (h - (!mode ? margin : 42)),
      ) / scale;
    const frame = ramp(0.025, 0.96);
    const startScale = mix(previous.scale, shelf.scale, back);
    const startSize = mix(previous.size, shelf.size, back);
    const pixel = mix(1000 / (startSize * startScale), fitPixel, frame);
    const depth = mix(shelf.distance / startScale, 4600, pose);
    camera.position.copy(point).multiplyScalar(frame);
    camera.position.z += depth;
    camera.left = -(camera.right = (w * pixel) / 2);
    camera.bottom = -(camera.top = (h * pixel) / 2);
    camera.updateProjectionMatrix();
    if (pose < 1) {
      // In camera space w = 1 at the cassette centre. Vary only the
      // perspective term until all layers share the same scale (orthographic).
      const p = camera.projectionMatrix.elements;
      p[11] = -(1 - pose) / depth;
      p[15] = pose;
      p[14] = p[10] * depth;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const rect = stage.getBoundingClientRect();
      function project(item, view) {
        const r = view.rect;
        return new T.Vector2(
          (2 * (r.left - rect.left) + (1 + item.shift.x) * r.width - w) / w,
          (2 * (rect.top - r.top) + (item.shift.y - 1) * r.height + h) / h,
        );
      }
      model.shift
        .copy(project(previous, previous))
        .lerp(project(shelf, shelf), back)
        .multiplyScalar(1 - pose);
      const leave = ramp(0, 0.265);
      if (leave < 1)
        for (const peer of shelf.peers) {
          const m = peer.mesh;
          m.visible = true;
          m.scale.setScalar(peer.scale / startScale);
          m.shift.copy(project(peer, shelf));
          m.shift.x += Math.sign(peer.shift.x) * leave * 0.82;
          m.luminance.value = peer.light * (1 - leave * 0.93);
        }
    }
    camera.updateMatrixWorld();
    gl.render(scene, camera);
    place();
    if (flight || trial || open !== target || yaw !== turn || pitch !== tilt) invalidate();
  }
  function handle(e) {
    if (!active || e.target.closest('.demo-hub')) return;
    e.stopImmediatePropagation();
    if (closing || travel < 0.62 || e.target.closest('.part-tag')) return;
    if (e.type === 'pointerdown' && e.isPrimary && e.button === 0) {
      drag = { x: e.clientX, y: e.clientY, a: yaw, b: pitch, id: e.pointerId };
      moved = false;
      ignoreClick = false;
      picker.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');
    } else if (e.type === 'pointermove' && drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) moved = true;
      if (moved) {
        turn = drag.a + (dx * 4.2) / Math.min(880, w);
        tilt = clamp(drag.b + (dy * 3.1) / Math.min(780, h), -1.54, 1.54);
        invalidate();
      }
    } else if (
      ['pointerup', 'pointercancel', 'lostpointercapture'].includes(e.type) &&
      drag &&
      e.pointerId === drag.id
    ) {
      drag = null;
      document.body.classList.remove('dragging');
      ignoreClick = moved;
    } else if (e.type === 'wheel') {
      e.preventDefault();
      scale = clamp(scale * Math.exp(-e.deltaY * 0.0015), 0.75, 2.4);
      invalidate();
    }
  }
  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
    'pointerleave',
    'wheel',
  ])
    stage.addEventListener(type, handle, { capture: true, passive: false });
  stage.addEventListener(
    'click',
    (e) => {
      if (!active || e.target.closest('.part-tag,.demo-hub')) return;
      e.stopImmediatePropagation();
      if (closing || travel < 0.62 || ignoreClick) {
        ignoreClick = false;
        return;
      }
      if (section) {
        select(0);
        return;
      }
      if (!e.detail) {
        select(1);
        return;
      }
      const b = stage.getBoundingClientRect();
      raycaster.setFromCamera(
        { x: (2 * (e.clientX - b.left)) / w - 1, y: 1 - (2 * (e.clientY - b.top)) / h },
        camera,
      );
      const hit = raycaster.intersectObjects(
        model.children.filter((m) => m.visible),
        false,
      )[0];
      if (hit) select(hit.object.userData.section);
    },
    true,
  );
  function keys(e) {
    if (!active) return false;
    if (closing) return true;
    const key = e.key.toLowerCase();
    if (e.target === slider && !['escape', 'r', 'd'].includes(key)) return true;
    if (key === 'escape' || key === 'd') {
      if (section && key === 'escape') select(0, true);
      else close();
    } else if (key === 'r') turn += Math.PI;
    else if (key === 'arrowleft' || key === 'arrowright')
      select(section + (key === 'arrowleft' ? -1 : 1), true);
    else if (/^[0-8]$/.test(key)) select(+key, true);
    else if (key === 'home') home();
    else return true;
    e.preventDefault();
    invalidate();
    return true;
  }
  slider.oninput = () => {
    if (closing) return;
    if (flight) {
      flight = null;
      travel = 1;
      lighting();
    }
    audio.prime();
    audio.hardware(open, +slider.value / 100);
    open = target = from = +slider.value / 100;
    duration = 0;
    updateSlider();
    invalidate();
  };
  button.onclick = show;
  $('assemble').onclick = close;
  $('part-next').onclick = () => select(section + 1);
  $('part-prev').onclick = () => select(section - 1);
  $('part-turn').onclick = () => {
    turn += Math.PI;
    invalidate();
  };
  $('part-home').onclick = () => home();
  $('whole').onclick = () => {
    if (closing || flight) return;
    select(0);
    if (open < 1) animate(1);
  };
  return {
    button,
    draw,
    keys,
    show,
    done,
    get active() {
      return active;
    },
  };
}
