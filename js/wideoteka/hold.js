// Fixed full traverse time. Elapsed wall time keeps mouse, touch and keyboard
// independent of display refresh rate or dropped rendering frames.
export const traverseSeconds = 120;

export function heldPosition(start, direction, seconds) {
  return Math.max(0, Math.min(1, start + (direction * Math.max(0, seconds)) / traverseSeconds));
}

export function bindHold(button, direction, start, stop) {
  let pointer = null,
    key = null;
  const finish = () => {
    if (pointer === null && key === null) return;
    const id = pointer;
    pointer = key = null;
    stop(button);
    if (id !== null && button.hasPointerCapture(id)) button.releasePointerCapture(id);
  };
  button.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || key !== null || !start(direction, button)) return;
    pointer = e.pointerId;
    button.setPointerCapture(pointer);
    e.preventDefault();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(event, (e) => {
      if (e.pointerId === pointer) finish();
    });
  }
  button.addEventListener('contextmenu', (e) => {
    if (pointer !== null) e.preventDefault();
  });
  button.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (key !== null) {
      e.preventDefault();
      return;
    }
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    if (pointer === null && start(direction, button)) {
      key = e.key;
      e.preventDefault();
    }
  });
  button.addEventListener('keyup', (e) => {
    if (e.key === key) {
      e.preventDefault();
      finish();
    }
  });
  button.addEventListener('blur', () => {
    if (key !== null) finish();
  });
  window.addEventListener('blur', finish);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
  });
  return finish;
}
