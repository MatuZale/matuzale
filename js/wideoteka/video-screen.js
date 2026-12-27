// Keep the same media node and player, including the current seek and volume.
// Native fullscreen targets the media wrapper, never the modal dialog itself.
export function videoScreen(detail, english) {
  const media = detail.querySelector('.media');
  const enter = detail.querySelector('#video-screen');
  const leave = detail.querySelector('#video-return');
  enter.title = enter.ariaLabel = english ? 'Full screen video (F)' : 'Film na pełnym ekranie (F)';
  leave.title = leave.ariaLabel = english ? 'Exit full screen (F)' : 'Opuść pełny ekran (F)';
  let expanded = false;

  function setView(value) {
    if (expanded === value) return;
    expanded = value;
    detail.classList.toggle('cinema', value);
    leave.hidden = !value;
    if (detail.open) (value ? leave : enter).focus({ preventScroll: true });
  }
  async function toggle() {
    if (document.fullscreenElement === media) {
      await document.exitFullscreen();
    } else if (expanded) {
      setView(false);
    } else if (!enter.disabled && detail.open) {
      if (document.fullscreenEnabled && media.requestFullscreen) {
        try {
          await media.requestFullscreen();
          return;
        } catch {
          // A host iframe or a mobile browser can deny native fullscreen.
        }
      }
      if (detail.open) setView(true);
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const full = document.fullscreenElement === media;
    if (full && !detail.open) document.exitFullscreen();
    else setView(full);
  });
  detail.addEventListener('cancel', (event) => {
    if (!expanded) return;
    event.preventDefault();
    toggle();
  });
  detail.addEventListener('close', () => {
    if (document.fullscreenElement === media) document.exitFullscreen();
    setView(false);
  });
  enter.onclick = leave.onclick = toggle;
  return {
    toggle,
    set disabled(value) { enter.disabled = value; },
  };
}
