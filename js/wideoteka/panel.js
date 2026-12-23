import { english } from './language.js';
// Fixed-width, seven-segment phosphors behind a smoked window. Text alternatives
// stay available even when an entire readout is drawn as a single vector.
const segments = [
  'M2 1L4 0H12L14 1L12 3H4Z',
  'M14 2L15.5 3V11L14 13L12.5 11V4Z',
  'M14 14L15.5 16V24L14 25L12.5 23V16Z',
  'M2 26L4 24H12L14 26L12 27H4Z',
  'M1.5 14L3 16V23L1.5 25L0 24V16Z',
  'M1.5 2L3 4V11L1.5 13L0 11V3Z',
  'M2 13.5L4 12H12L14 13.5L12 15H4Z',
];
const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
export const percent = (n) => (n / 10).toFixed(1).replace('.', english ? '.' : ',') + '%';
export function readout(node, text) {
  if (node.dataset.value === text) return;
  node.dataset.value = text;
  const label = node.querySelector('span');
  label.textContent = text;
  let pen = 0,
    lit = '',
    unlit = '';
  for (const c of text.endsWith('%') ? text.padStart(6, ' ') : text) {
    if (c === '.') {
      lit += '<path d="M' + pen + ' 23h3.4v4H' + pen + 'Z"/>';
      pen += 6;
      continue;
    }
    if (c === ',') {
      lit += '<path d="M' + pen + ' 23h3.4v4l-2.8 3H' + (pen - 1) + 'l1-3H' + pen + 'Z"/>';
      pen += 6;
      continue;
    }
    if (c === ':') {
      lit += '<path d="M' + pen + ' 6h3v3h-3z m0 12h3v3h-3z"/>';
      pen += 6;
      continue;
    }
    if (c === '%') {
      lit +=
        '<g transform="translate(' +
        pen +
        ' 8)" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M1 18L13 0"/><circle cx="3" cy="3" r="2.25"/><circle cx="11" cy="15" r="2.25"/></g>';
      pen += 15;
      continue;
    }
    const mask = c === ' ' ? 0 : (masks[Number(c)] ?? 64);
    let active = '',
      blank = '';
    segments.forEach((s, i) => {
      if ((mask >> i) & 1) active += s;
      else blank += s;
    });
    lit += '<path transform="translate(' + pen + ')" d="' + active + '"/>';
    unlit += '<path transform="translate(' + pen + ')" d="' + blank + '"/>';
    pen += 18.5;
  }
  const svg = node.querySelector('svg');
  svg.setAttribute('viewBox', '-1 -1 ' + (pen + 6) + ' 32');
  svg.innerHTML =
    '<g transform="translate(3 0) skewX(-5)" fill="currentColor" stroke="none"><g opacity=".072">' +
    unlit +
    '</g>' +
    lit +
    '</g>';
}
export function knob(onLevel) {
  const control = document.getElementById('volume');
  let level = 65,
    saved = 65,
    drag;
  function set(n) {
    level = Math.min(100, Math.max(0, Math.round(n)));
    control.style.setProperty('--angle', level * 2.7 - 135 + 'deg');
    control.setAttribute('aria-valuenow', level);
    control.setAttribute('aria-valuetext', level + '%');
    control.title = level
      ? (english ? 'Volume ' : 'Głośność ') +
        level +
        (english ? '% · drag or click to mute' : '% · przeciągnij lub kliknij, aby wyciszyć')
      : english
        ? 'Click to unmute'
        : 'Kliknij, aby włączyć dźwięk';
    control.classList.toggle('silent', level === 0);
    if (level > 0) saved = level;
    onLevel(level / 100);
  }
  control.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: level, moved: false };
    control.setPointerCapture(e.pointerId);
  };
  control.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = drag.y - e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (drag.moved) set(drag.start + dx + dy);
  };
  control.onpointerup = (e) => {
    if (drag && drag.id === e.pointerId && !drag.moved) set(level ? 0 : saved);
    drag = null;
  };
  control.onpointercancel = control.onlostpointercapture = () => (drag = null);
  control.onkeydown = (e) => {
    const value = {
      ArrowLeft: level - 5,
      ArrowDown: level - 5,
      ArrowRight: level + 5,
      ArrowUp: level + 5,
      Home: 0,
      End: 100,
      ' ': level ? 0 : saved,
      Enter: level ? 0 : saved,
    }[e.key];
    if (value !== undefined) {
      e.preventDefault();
      e.stopPropagation();
      set(value);
    }
  };
  control.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      set(level - Math.sign(e.deltaY) * 3);
    },
    { passive: false },
  );
  set(level);
}
