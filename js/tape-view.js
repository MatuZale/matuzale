// The TV keeps playing its selected channel while the sleeve is in hand.
(() => {
  const dialog = document.querySelector('#vhs-view');
  const inspect = document.querySelector('.tape-shelf__inspect');
  if (!dialog || !inspect) return;

  const box = dialog.querySelector('.vhs-box');
  const stage = dialog.querySelector('.vhs-view__stage');
  const pull = dialog.querySelector('[data-vhs-pull]');
  const parts = {};
  for (const part of box.children) parts[part.className.slice('vhs-box__'.length)] = part;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => motion.matches || document.documentElement.classList.contains('is-tape-paused');
  let frame,
    drag,
    pose,
    target,
    renderer,
    loadModel,
    request = 0,
    zoom = 1;
  const turnButton = dialog.querySelector('[data-vhs-turn]');
  const closer = document.createElement('button');
  closer.type = 'button';
  closer.className = 'vhs-view__detail';
  closer.hidden = true;
  pull.after(closer);
  const splitButton = document.createElement('button');
  splitButton.type = 'button';
  splitButton.dataset.vhsSplit = '';
  splitButton.hidden = true;
  pull.after(splitButton);
  const bench = document.createElement('div');
  bench.className = 'vhs-bench';
  bench.hidden = true;
  bench.innerHTML =
    '<div><select></select><input type="range" min="0" max="100" step="1" value="100"><output>100%</output></div><p aria-live="polite"></p>';
  stage.after(bench);
  const list = bench.querySelector('select'),
    slider = bench.querySelector('input'),
    readout = bench.querySelector('output');
  const all = document.createElement('button');
  all.type = 'button';
  all.hidden = true;
  readout.after(all);
  all.onclick = () => isolate(0);
  // Keep the select as the data source. Both menus use the same keyboard
  // navigation and constrain the list to the space inside the dialog.
  function menu(select, up) {
    const wrapper = document.createElement('div'),
      button = document.createElement('button'),
      options = document.createElement('div');
    wrapper.className = 'vhs-menu' + (up ? ' vhs-menu-up' : '');
    options.className = 'vhs-options';
    options.setAttribute('role', 'listbox');
    options.id = up ? 'vhs-components' : 'vhs-titles';
    button.type = 'button';
    button.className = 'vhs-select';
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-controls', options.id);
    select.before(wrapper);
    wrapper.append(select, button, options);
    select.hidden = true;
    let renderedLabel,
      renderedIndex,
      opened = false,
      index = 0,
      search = '',
      oldTime = 0;
    function close() {
      opened = false;
      button.setAttribute('aria-expanded', 'false');
      wrapper.classList.remove('show-list');
      options.inert = true;
    }
    function sync() {
      const selected = select.selectedOptions[0];
      if (!selected) return;
      // Camera and housing animations refresh the controls. Keep the active
      // row and its keyboard focus if the list itself hasn't changed.
      if (renderedLabel === select.ariaLabel && renderedIndex === select.selectedIndex) return;
      renderedLabel = select.ariaLabel;
      renderedIndex = select.selectedIndex;
      button.textContent =
        up && select.selectedIndex === 0 && document.documentElement.lang === 'pl' ? 'Całość' : selected.text;
      button.title = select.ariaLabel;
      button.ariaLabel = select.ariaLabel + ' · ' + selected.text;
      options.ariaLabel = select.ariaLabel;
      options.replaceChildren(
        ...Array.from(select.options, (o, i) => {
          const row = document.createElement('div');
          row.setAttribute('role', 'option');
          row.tabIndex = -1;
          row.setAttribute('aria-selected', String(o.selected));
          const prefix = document.createElement('b'),
            title = document.createElement('span');
          const parts = o.text.split(' / ');
          prefix.textContent = parts.length > 1 ? parts.shift() : '—';
          title.textContent = parts.join(' / ');
          row.append(prefix, title);
          row.onclick = () => choose(i);
          return row;
        }),
      );
      close();
    }
    function focus(i) {
      index = (i + select.length) % select.length;
      const row = options.children[index];
      row.focus({ preventScroll: true });
      if (row.offsetTop < options.scrollTop) options.scrollTop = row.offsetTop;
      if (row.offsetTop + row.offsetHeight > options.scrollTop + options.clientHeight)
        options.scrollTop = row.offsetTop + row.offsetHeight - options.clientHeight;
    }
    function choose(i) {
      select.selectedIndex = i;
      close();
      button.focus({ preventScroll: true });
      select.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
    }
    function open() {
      sync();
      const bounds = dialog.getBoundingClientRect(),
        r = button.getBoundingClientRect();
      options.style.maxHeight =
        Math.min(354, up ? r.top - bounds.top - 20 : bounds.bottom - r.bottom - 20) + 'px';
      options.inert = false;
      opened = true;
      wrapper.classList.add('show-list');
      button.setAttribute('aria-expanded', 'true');
      focus(select.selectedIndex);
    }
    button.onclick = () => (opened ? close() : open());
    wrapper.addEventListener('keydown', (e) => {
      if (!opened) {
        if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        open();
        return;
      }
      e.stopPropagation();
      if (e.key === 'Tab') {
        close();
        button.focus({ preventScroll: true });
        return;
      }
      e.preventDefault();
      if (e.key === 'Escape') {
        close();
        button.focus({ preventScroll: true });
      } else if (e.key === 'Enter' || e.key === ' ') choose(index);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
        focus(index + (e.key === 'ArrowDown' ? 1 : -1));
      else if (e.key === 'Home') focus(0);
      else if (e.key === 'End') focus(select.length - 1);
      else if (e.key.length === 1) {
        const now = performance.now();
        search = (now - oldTime > 800 ? '' : search) + e.key.toLowerCase();
        oldTime = now;
        const id = Array.from(select.options).findIndex((o) =>
          o.text.split(' / ').pop().toLowerCase().startsWith(search),
        );
        if (id >= 0) focus(id);
      }
    });
    dialog.addEventListener(
      'pointerdown',
      (e) => {
        if (!wrapper.contains(e.target)) close();
      },
      true,
    );
    dialog.addEventListener('close', close);
    window.addEventListener('resize', close);
    sync();
    return sync;
  }
  const syncSections = menu(list, true);
  const titleSelect = dialog.querySelector('#choice');
  const syncTitles = titleSelect ? menu(titleSelect, false) : () => {};
  const sections = [
    [
      'Wszystkie części',
      'All parts',
      'Wybierz część na modelu lub z listy. Przeciągnij, żeby obrócić.',
      'Pick a part on the model or from the list. Drag to rotate.',
    ],
    [
      'Wkręty',
      'Screws',
      'Pięć wkrętów od spodu łączy obie połówki obudowy.',
      'Five screws secure the two halves of the shell from below.',
    ],
    [
      'Dolna obudowa',
      'Lower shell',
      'Przez otwory od spodu magnetowid napędza szpule.',
      'The VCR drives the reels through the openings in the base.',
    ],
    [
      'Hamulce szpul',
      'Reel brakes',
      'Zapadki blokują szpule, gdy kaseta jest poza magnetowidem.',
      'The pawls lock the reels while the tape is outside the VCR.',
    ],
    [
      'Szpule i piasty',
      'Reels and hubs',
      'Zębate kołnierze współpracują z hamulcami. W piasty wchodzą trzpienie napędu.',
      'The brakes engage the toothed flanges. The drive spindles fit inside the hubs.',
    ],
    [
      'Taśma magnetyczna',
      'Magnetic tape',
      'Pasek taśmy o szerokości 12,7 mm łączy oba nawoje i biegnie pod klapką.',
      'A 12.7 mm strip runs between the two tape packs behind the guard.',
    ],
    [
      'Prowadnice',
      'Tape guides',
      'Dwie prowadnice kierują taśmę wzdłuż przedniej krawędzi kasety.',
      'Two guides route the tape along the front of the cassette.',
    ],
    [
      'Kołnierze szpul',
      'Reel flanges',
      'Przezroczyste tarcze utrzymują taśmę na szpulach i pozwalają śledzić nawój.',
      'The clear discs hold the tape on the reels while keeping the packs visible.',
    ],
    [
      'Sprężyna dociskowa',
      'Reel spring',
      'Stalowa sprężyna pod pokrywą delikatnie dociska obie piasty.',
      'The steel spring under the lid keeps light pressure on both hubs.',
    ],
    [
      'Górna obudowa',
      'Upper shell',
      'Żebrowana pokrywa mieści okienka i tuleje, w które wchodzą wkręty.',
      'The ribbed lid holds the windows and the posts that receive the screws.',
    ],
    [
      'Okienka',
      'Windows',
      'Podziałka przy szybkach pomaga ocenić, ile taśmy zostało na szpuli.',
      'The scale beside each window shows how much tape remains on the reel.',
    ],
    [
      'Etykiety',
      'Labels',
      'Nadruki na froncie i grzbiecie identyfikują wybrany projekt.',
      'The face and spine labels identify the selected project.',
    ],
    [
      'Klapka ochronna',
      'Tape guard',
      'Uchylna klapka osłania odcinek taśmy między prowadnicami.',
      'The hinged guard protects the section of tape between the guides.',
    ],
  ];
  let split = 0,
    detail = 0,
    desired = false,
    working = false,
    focus = 0,
    focusFrame = 0;
  const pl = () => document.documentElement.lang === 'pl';
  const say = (a, b) => (pl() ? a : b);
  function labels() {
    const lang = pl() ? 0 : 1;
    splitButton.textContent = desired ? say('Złóż', 'Assemble') : say('Rozłóż', 'Take apart');
    splitButton.title = desired
      ? say('Złóż kasetę VHS', 'Reassemble the VHS tape')
      : say('Rozłóż kasetę VHS', 'Take the VHS tape apart');
    splitButton.setAttribute('aria-pressed', String(desired));
    const partLabel = say('Wybierz część', 'Select a part');
    if (list.ariaLabel !== partLabel) {
      list.ariaLabel = partLabel;
      list.replaceChildren(
        ...sections.map((s, i) => new Option((i ? String(i).padStart(2, '0') + ' / ' : '') + s[lang], i)),
      );
    }
    slider.ariaLabel = say('Rozstaw części', 'Part spacing');
    list.value = String(detail);
    syncSections();
    syncTitles();
    bench.querySelector('p').textContent = sections[detail][2 + lang];
    slider.disabled = slider.hidden = readout.hidden = !!detail;
    all.hidden = !detail;
    all.textContent = say('← Całość', '← All parts');
    closer.textContent = zoom > 1 ? '1×' : say('1,6×', '1.6×');
    closer.title = closer.ariaLabel =
      zoom > 1 ? say('Cała kaseta', 'Fit tape') : say('Powiększ detal', 'Zoom in');
  }
  // Keep the print name before CH 03 encodes the shelf.
  const names = new WeakMap(
    Array.from(document.querySelectorAll('.project-tape__name'), (el) => [el, el.textContent]),
  );
  let decode;
  async function tune() {
    if (!document.documentElement.classList.contains('is-binary')) {
      decode?.();
      decode = null;
    } else if (!decode) {
      const { binaryChannel } = await import('./wideoteka/binary.js');
      if (!decode && dialog.open && document.documentElement.classList.contains('is-binary'))
        decode = binaryChannel(dialog, !!titleSelect);
    }
  }
  document.addEventListener('channelchange', () => {
    if (!dialog.open) return;
    tune();
    labels();
  });
  const portrait = () => stage.clientHeight > stage.clientWidth * 1.08;
  function view() {
    if (!pose || !renderer) return;
    const t = Math.max(0, Math.min(1, split / 0.34)),
      fade = t * t * (3 - 2 * t);
    bench.hidden = split === 0 && !desired;
    if (!bench.hidden) {
      const n = Math.round(split * 100);
      bench.style.opacity = desired && !working ? 1 : fade;
      bench.style.pointerEvents = working && fade < 0.7 ? 'none' : 'auto';
      slider.value = n;
      slider.style.setProperty('--pos', 'calc(' + n + '% + ' + (16 - 0.32 * n) + 'px)');
      slider.style.setProperty('--spin', n * 7.2 + 'deg');
      readout.value = n + '%';
    }
    renderer.draw({
      ...pose,
      zoom,
      split,
      detail,
      focus,
      reserve: (desired && !working ? 1 : fade) * bench.offsetHeight,
    });
  }
  // Move the camera in 3D while fading the other layers. Going from one
  // part to another passes through the full assembly instead of cutting.
  function isolate(id, after) {
    if (!desired) return;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(focusFrame);
    working = false;
    const out = detail > 0 && detail !== id;
    const part = out ? 0 : id,
      from = focus,
      to = part ? 1 : 0,
      fromZoom = zoom;
    const start = performance.now(),
      duration = still() ? 0 : out ? 320 : 460;
    const yaw = part === 1 ? 138 : part === 2 ? 156 : part === 5 ? 26 : part ? 22 : portrait() ? 9 : 52;
    const pitch = part === 5 ? -39 : part ? -19 : portrait() ? -64 : -16;
    const prev = pose,
      oldSplit = split;
    if (part) detail = part;
    const delta = ((((yaw - prev.yaw) % 360) + 540) % 360) - 180;
    labels();
    function step(time) {
      const t = duration ? Math.max(0, Math.min(1, (time - start) / duration)) : 1;
      const k = t * t * (3 - 2 * t);
      focus = from + (to - from) * k;
      zoom = fromZoom + (1 - fromZoom) * k;
      split = oldSplit + (1 - oldSplit) * k;
      pose = { open: 1, yaw: prev.yaw + delta * k, pitch: prev.pitch + (pitch - prev.pitch) * k };
      target = { ...pose, split };
      draw(pose);
      if (t < 1) {
        focusFrame = requestAnimationFrame(step);
        return;
      }
      focusFrame = 0;
      detail = part;
      labels();
      view();
      if (id !== part) isolate(id, after);
      else if (after) after();
    }
    step(start);
  }
  list.onchange = () => isolate(+list.value);
  slider.oninput = () => {
    if (detail || !desired) return;
    cancelAnimationFrame(frame);
    working = false;
    const next = +slider.value / 100;
    renderer.audio.prime();
    renderer.audio.hardware(split, next);
    split = next;
    target = { ...pose, split };
    view();
  };
  splitButton.onclick = () => {
    if (!renderer) return;
    renderer.audio.prime();
    if (detail) return isolate(0, () => splitButton.click());
    desired = !desired;
    labels();
    move(desired ? (portrait() ? 9 : 52) : -14, 1, desired ? 1 : 0);
  };
  function magnify(amount) {
    zoom = Math.max(1, Math.min(1.85, amount));
    labels();
    view();
  }
  async function loadTape(id, source) {
    const current = ++request;
    stage.classList.add('vhs-pending');
    try {
      loadModel ||= import('./vhs-model.js').then((module) => module.createVHS(stage));
      renderer = await loadModel;
      if (!renderer || current !== request || !dialog.open) return;
      view();
      if (!(await renderer.show(id, source)) || current !== request) return;
      splitButton.hidden = closer.hidden = false;
      magnify(zoom);
    } catch {
      // Retain the printed CSS sleeve if WebGL or the texture decoder is unavailable.
      if (current === request) renderer?.hide();
    } finally {
      if (current === request) stage.classList.remove('vhs-pending');
    }
  }

  let tall;
  function resize() {
    if (pose && desired && !detail && !working && tall !== portrait()) {
      pose.pitch = portrait() ? -64 : -16;
      pose.yaw = portrait() ? 9 : 52;
    }
    tall = portrait();
    const scale = Math.min(1.34, (stage.clientHeight - 22) / 374, (stage.clientWidth - 16) / 328);
    box.style.setProperty('--size', scale);
    view();
  }

  // Project each face separately. This keeps the cutout and the exposed tape
  // correctly stacked even when the browser flattens nested 3D transforms.
  function draw({ yaw, pitch, open }) {
    view();
    const r = (yaw * Math.PI) / 180;
    const a = (pitch * Math.PI) / 180;
    const shift = open * 46 * Math.cos(r);
    box.style.setProperty(
      '--pose',
      `perspective(1180px) translateX(${-shift}px) rotateX(${pitch}deg) rotateY(${yaw}deg)`,
    );
    box.style.setProperty('--shine', 48 + Math.sin(r * 1.2) * 40 + '%');
    box.style.setProperty('--pull', `translateX(${1 + open * 96}px)`);
    const ray = Math.cos(a) * 1180;
    const x = Math.cos(r) * shift - Math.sin(r) * ray;
    const z = Math.sin(r) * shift + Math.cos(r) * ray;
    const y = -Math.sin(a) * 1180;
    parts.front.hidden = z <= 22.5;
    parts.back.hidden = z >= -22.5;
    parts.spine.hidden = x >= -92;
    parts.tape.hidden = z <= 19;
    parts.under.hidden = z >= -19;
    parts.end.hidden = x <= 93 + open * 96;
    parts.roof.hidden = y <= 164;
    parts.base.hidden = y >= -164;
  }

  // One reversible path: in the sleeve [0,1], then apart [1,2].
  function move(yaw, open, spread = 0) {
    cancelAnimationFrame(frame);
    drag = null;
    const from = pose,
      startZoom = zoom;
    const delta = ((((yaw - from.yaw) % 360) + 540) % 360) - 180;
    const slide = Math.abs(open - from.open),
      separate = Math.abs(spread - split);
    const change = slide + separate;
    const startSplit = split;
    const msSlide = slide ? 320 + 1060 * slide : 0;
    const msSplit = separate ? 195 + (spread ? 1550 : 1230) * separate : 0;
    const duration = msSlide + msSplit || 655;
    target = {
      yaw: from.yaw + delta,
      pitch: spread ? (portrait() ? -64 : -16) : open ? -13 : -6,
      open,
      split: spread,
    };
    pull.setAttribute('aria-pressed', String(!!open));
    working = !!change;
    const start = performance.now();
    const clamp = (n) => Math.min(1, Math.max(0, n));
    const smooth = (x) => x * x * (3 - 2 * x);
    function step(now) {
      const t = still() ? 1 : clamp((now - start) / duration);
      const time = t * duration;
      const a = msSlide ? clamp((time - (open ? 0 : msSplit)) / msSlide) : 1;
      const b = msSplit ? clamp((time - (spread ? msSlide : 0)) / msSplit) : 1;
      const next = t === 1 ? spread : startSplit + (spread - startSplit) * b;
      if (next !== split) renderer?.audio.hardware(split, next);
      split = next;
      const rotate = smooth(clamp(t * 2.35));
      if (change) zoom = startZoom + (1 - startZoom) * rotate;
      const unbox = slide ? smooth(clamp(a * 2.35)) : 0;
      const angle = (first, intermediate, last) => {
        if (slide && separate) {
          const via = intermediate + 360 * Math.round((first - intermediate) / 360);
          if (spread) return first + (via - first) * unbox + (last - via) * smooth(clamp(b * 1.45));
          return first + (via - first) * smooth(b) + (last - via) * unbox;
        }
        return (
          first + (last - first) * (change ? (separate ? smooth(clamp(b * 1.45)) : rotate) : smooth(t))
        );
      };
      pose = {
        yaw: angle(from.yaw, -14, target.yaw),
        pitch: angle(from.pitch, -13, target.pitch),
        open: t === 1 ? open : from.open + (open - from.open) * a,
      };
      draw(pose);
      if (t < 1) frame = requestAnimationFrame(step);
      else {
        working = false;
        if (change) labels();
      }
    }
    step(start);
  }

  const sizeObserver = new ResizeObserver(resize);
  inspect.addEventListener('click', () => {
    const tape = document.querySelector('.tape-shelf__stacks .project-tape[aria-expanded="true"]');
    if (!tape) return;
    const name = tape.querySelector('.project-tape__name');
    dialog.querySelector('#vhs-title').textContent =
      'CH ' + tape.dataset.tapeChannel + ' / ' + (names.get(name) || name.textContent);
    const id = tape.dataset.sleeve;
    const source = (face) => 'assets/vhs/' + id + '-' + face + '.webp';
    for (const face of ['front', 'spine', 'back', 'tape']) {
      parts[face].style.backgroundImage = `url("${source(face)}")`;
    }
    inspect.focus({ preventScroll: true });
    zoom = 1;
    cancelAnimationFrame(focusFrame);
    focusFrame = focus = 0;
    desired = working = false;
    split = detail = 0;
    bench.hidden = true;
    labels();
    dialog.showModal();
    tune();
    resize();
    sizeObserver.observe(stage);
    pose = { yaw: 64, pitch: -10, open: 0 };
    move(18, 0);
    loadTape(id, source);
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    decode?.();
    decode = null;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(focusFrame);
    focusFrame = 0;
    request++;
    renderer?.hide();
    closer.hidden = splitButton.hidden = true;
    sizeObserver.disconnect();
    stage.classList.remove('is-held', 'vhs-pending');
    drag = null;
  });
  function toggleZoom() {
    if (!working && stage.classList.contains('vhs-ready')) magnify(zoom > 1 ? 1 : 1.6);
  }
  closer.addEventListener('click', toggleZoom);
  stage.addEventListener('dblclick', toggleZoom);
  turnButton.addEventListener('click', () => {
    if (focusFrame) return;
    if (desired) return move(target.yaw + 180, 1, 1);
    const yaw = ((target.yaw % 360) + 360) % 360;
    if (target.open && stage.classList.contains('vhs-ready')) move(yaw < 80 || yaw > 270 ? 164 : -14, 1);
    else move(yaw < 50 || yaw > 315 ? 88 : yaw < 130 ? 170 : 18, 0);
  });
  pull.addEventListener('click', () => {
    if (detail) return isolate(0, () => pull.click());
    if (desired) renderer?.audio.prime();
    desired = false;
    labels();
    if (target.open) move(18, 0);
    else move(-14, 1);
  });
  document.addEventListener('keydown', (e) => {
    if (!dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.target === list) return;
    if (e.key.toLowerCase() === 'd' && !splitButton.hidden && !e.repeat) {
      e.preventDefault();
      splitButton.click();
    }
    if (e.key === 'Escape' && detail) {
      e.preventDefault();
      isolate(0);
    }
  });
  stage.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (focusFrame || (working && (split > 0 || desired))) return;
    cancelAnimationFrame(frame);
    stage.setPointerCapture(e.pointerId);
    // A drag can interrupt an opening or closing slide. Finish the slide
    // afterwards so its button always agrees with the position of the tape.
    drag = { x: e.clientX, y: e.clientY, pose, open: target.open, moved: false };
    stage.classList.add('is-held');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4 && !drag.moved) return;
    drag.moved = true;
    const yaw = drag.pose.yaw + (e.clientX - drag.x) * 0.85;
    const limit = stage.classList.contains('vhs-ready') ? 88 : 16;
    const pitch = Math.min(limit, Math.max(-limit, drag.pose.pitch - (e.clientY - drag.y) * 0.48));
    pose = { yaw, pitch, open: drag.pose.open };
    target = { yaw, pitch, open: drag.open };
    draw(pose);
  });
  stage.addEventListener('pointerup', (e) => {
    if (!drag || drag.moved || working || !desired || !split || focusFrame) return;
    const rect = stage.getBoundingClientRect();
    const id = detail ? 0 : renderer.pick(e.clientX - rect.left, e.clientY - rect.top);
    if (detail || id) isolate(id);
  });
  stage.addEventListener('lostpointercapture', () => {
    stage.classList.remove('is-held');
    if (dialog.open && drag && drag.open !== pose.open) move(pose.yaw, drag.open);
    drag = null;
  });
})();
