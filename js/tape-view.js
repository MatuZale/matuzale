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
  let frame, drag, pose, target;

  function resize() {
    const scale = Math.min(1.34, (stage.clientHeight - 22) / 374, (stage.clientWidth - 16) / 328);
    box.style.setProperty('--size', scale);
  }

  // Project each face separately. This keeps the cutout and the exposed tape
  // correctly stacked even when the browser flattens nested 3D transforms.
  function draw({ yaw, pitch, open }) {
    const r = (yaw * Math.PI) / 180;
    const a = (pitch * Math.PI) / 180;
    const shift = open * 46 * Math.cos(r);
    box.style.setProperty(
      '--pose',
      `perspective(1180px) translateX(${-shift}px) rotateX(${pitch}deg) rotateY(${yaw}deg)`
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

  function move(yaw, open) {
    cancelAnimationFrame(frame);
    drag = null;
    // Take the short route even after several full turns by hand.
    const delta = ((((yaw - pose.yaw) % 360) + 540) % 360) - 180;
    target = { yaw: pose.yaw + delta, pitch: -6, open };
    pull.setAttribute('aria-pressed', String(Boolean(open)));
    const from = pose;
    const start = performance.now();
    function step(now) {
      const t = still() ? 1 : Math.max(0, Math.min(1, (now - start) / 720));
      const k = t * t * (3 - 2 * t);
      pose = {
        yaw: from.yaw + delta * k,
        pitch: from.pitch + (target.pitch - from.pitch) * k,
        open: from.open + (open - from.open) * k,
      };
      draw(pose);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    step(start);
  }

  const sizeObserver = new ResizeObserver(resize);
  inspect.addEventListener('click', () => {
    const tape = document.querySelector('.tape-shelf__stacks .project-tape[aria-expanded="true"]');
    if (!tape) return;
    dialog.querySelector('#vhs-title').textContent =
      'CH ' + tape.dataset.tapeChannel + ' / ' + tape.querySelector('.project-tape__name').textContent;
    for (const face of ['front', 'spine', 'back', 'tape']) {
      parts[face].style.backgroundImage = `url("assets/vhs/${tape.dataset.sleeve}-${face}.webp")`;
    }
    inspect.focus({ preventScroll: true });
    dialog.showModal();
    resize();
    sizeObserver.observe(stage);
    pose = { yaw: 64, pitch: -10, open: 0 };
    move(18, 0);
  });
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    cancelAnimationFrame(frame);
    sizeObserver.disconnect();
    stage.classList.remove('is-held');
    drag = null;
  });
  dialog.querySelector('[data-vhs-turn]').addEventListener('click', () => {
    const yaw = ((target.yaw % 360) + 360) % 360;
    move(yaw < 50 || yaw > 315 ? 88 : yaw < 130 ? 170 : 18, 0);
  });
  pull.addEventListener('click', () => (target.open ? move(18, 0) : move(-14, 1)));
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(frame);
    stage.setPointerCapture(e.pointerId);
    // A drag can interrupt an opening or closing slide. Finish the slide
    // afterwards so its button always agrees with the position of the tape.
    drag = { x: e.clientX, y: e.clientY, pose, open: target.open };
    stage.classList.add('is-held');
  });
  stage.addEventListener('pointermove', e => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const yaw = drag.pose.yaw + (e.clientX - drag.x) * 0.85;
    const pitch = Math.min(16, Math.max(-16, drag.pose.pitch - (e.clientY - drag.y) * 0.2));
    pose = { yaw, pitch, open: drag.pose.open };
    target = { yaw, pitch, open: drag.open };
    draw(pose);
  });
  stage.addEventListener('lostpointercapture', () => {
    stage.classList.remove('is-held');
    if (dialog.open && drag && drag.open !== pose.open) move(pose.yaw, drag.open);
    drag = null;
  });
})();
