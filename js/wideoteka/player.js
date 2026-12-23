import { winding, clock, drawFallback } from './transport.js';
import { bindHold, heldPosition, traverseSeconds } from './hold.js';
import { tapeAudio } from './audio.js';
import { readout, percent, knob } from './panel.js';
import { createCRT } from './crt.js';

const $ = (id) => document.getElementById(id);
const limit = (v, min, max) => Math.max(min, Math.min(v, max));

export function createPlayer({ draw3D, release3D, reduced }) {
  const detail = $('detail'),
    film = $('film'),
    face = $('machine'),
    audio = tapeAudio();
  const memory = new Map(),
    releases = [];
  const reels = [$('reel-left'), $('reel-right')],
    keys = ['rewind', 'play', 'forward', 'pause'];
  const crt = createCRT(film, $('frame'), $('phosphor'), reduced);
  let opts,
    source = 'empty',
    started = false,
    elapsed = 0,
    duration = 0,
    running = false,
    frame = 0,
    previous = -1,
    lastDraw = 0,
    tiltX = 0,
    tiltY = 0,
    zoomed = false,
    hold = null,
    phaseL = 0,
    phaseR = 0,
    loading = false,
    waitingNotice,
    volume = 0.65,
    currentLabel = '';

  function schedule() {
    if (!frame && detail.open && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function redraw() {
    previous = -1;
    schedule();
  }
  function available() {
    return !loading && duration > 0 && source === 'file' && film.readyState >= 1 && !film.error;
  }
  function ui() {
    const ready = available();
    display();
    detail.classList.toggle('locked', !loading && !ready);
    detail.classList.toggle('loading', loading);
    const moving = hold
      ? hold.direction > 0
        ? 'forward'
        : 'rewind'
      : running
        ? 'play'
        : started
          ? 'pause'
          : '';
    for (const key of keys) {
      const active = ready && key === moving;
      $(key).classList.toggle('down', active);
      $(key).disabled = !ready || (key === 'pause' && !running && !started);
      document.querySelector('[data-light="' + key + '"]').classList.toggle('lit', active);
    }
    $('play').title = $('play').ariaLabel = ready ? 'Odtwórz film' : currentLabel;
    $('mode').textContent = hold
      ? hold.direction < 0
        ? '◀◀ Przewijanie'
        : 'Przewijanie ▶▶'
      : currentLabel;
    $('mode').classList.toggle('playing', running || !!hold);
    $('counter-mode').textContent = !ready ? (loading ? 'LOAD' : 'STOP') : started ? 'TIME' : 'TAPE';
    reels.forEach((b, k) => {
      b.hidden = !ready || running;
      b.disabled = !ready || running;
      b.classList.toggle('turning', !!hold && hold.direction === (k ? 1 : -1));
    });
  }
  function setRun(value) {
    if (value) started = true;
    running = value;
    ui();
    schedule();
  }
  function display() {
    if (!available()) {
      readout($('elapsed'), '--:--');
      readout($('total'), '--:--');
      return;
    }
    const f = limit(elapsed / duration, 0, 1);
    const pct = Math.round(f * 1000);
    readout($('elapsed'), !started ? percent(1000 - pct) : clock(elapsed));
    readout($('total'), !started ? percent(pct) : clock(duration));
  }
  function sampleFilm() {
    if (source === 'file') {
      if (Number.isFinite(film.duration) && film.duration > 0) duration = film.duration;
      elapsed = film.currentTime || 0;
    }
  }
  function tick(time) {
    frame = 0;
    if (!detail.open || document.hidden) return;
    if (hold) {
      const now = performance.now();
      if (advanceHold(now)) stopHold();
      else if (source === 'file' && !film.seeking && film.readyState > 0 && now - hold.lastSeek > 150) {
        hold.lastSeek = now;
        film.currentTime = elapsed;
      }
    } else sampleFilm();
    display();
    if (previous < 0 || (elapsed !== previous && (!reduced.matches || !running || time - lastDraw > 200))) {
      const state = winding(elapsed, duration);
      state.angleL += phaseL;
      state.angleR += phaseR;
      if (reduced.matches) state.angleL = state.angleR = 0;
      previous = elapsed;
      lastDraw = time;
      if (available()) memory.set(opts.index, { elapsed, duration, state, source });
      const ok = draw3D(face, state, zoomed, tiltX, tiltY);
      $('simple').hidden = ok;
      if (!ok) drawFallback($('simple'), opts.cover, state, zoomed);
    }
    if (running || hold) schedule();
  }
  function pause() {
    if (!available()) return;
    if (source === 'file') film.pause();
    if (!hold) sampleFilm();
    setRun(false);
    redraw();
  }
  function beginHold(direction, button) {
    if (hold || !detail.open || !available()) return false;
    if (running) pause();
    sampleFilm();
    const start = limit(elapsed / duration, 0, 1);
    if (direction < 0 ? start <= 0 : start >= 1) {
      audio.clack(false);
      return false;
    }
    const at = winding(elapsed, duration),
      physical = winding(start * traverseSeconds, traverseSeconds);
    hold = {
      start,
      direction,
      button,
      since: performance.now(),
      lastSeek: performance.now(),
      left: phaseL + at.angleL - physical.angleL,
      right: phaseR + at.angleR - physical.angleR,
    };
    audio.wind(direction, start);
    ui();
    redraw();
    return true;
  }
  function advanceHold(now) {
    const seconds = (now - hold.since) / 1000;
    const f = heldPosition(hold.start, hold.direction, seconds);
    elapsed = f * duration;
    const physical = winding(f * traverseSeconds, traverseSeconds),
      normal = winding(elapsed, duration);
    phaseL = hold.left + physical.angleL - normal.angleL;
    phaseR = hold.right + physical.angleR - normal.angleR;
    audio.update(hold.direction, f, seconds);
    return f === (hold.direction < 0 ? 0 : 1);
  }
  function stopHold(button, commit = true) {
    if (!hold || (button && hold.button !== button)) return;
    if (commit) advanceHold(performance.now());
    hold = null;
    audio.off(commit && !document.hidden);

    if (commit && source === 'file' && film.readyState > 0) film.currentTime = elapsed;
    setRun(false);
    redraw();
  }
  function releaseAll() {
    releases.forEach((f) => f());
    stopHold();
  }
  for (const pair of [reels, [$('rewind'), $('forward')]]) {
    pair.forEach((button, k) => releases.push(bindHold(button, k ? 1 : -1, beginHold, stopHold)));
  }
  function play() {
    if (!available()) return;
    releaseAll();
    if (source === 'file')
      film.play().catch(() => {
        if (source === 'file') $('status').textContent = 'Błąd odtwarzania';
      });
  }
  function cleanup() {
    clearTimeout(waitingNotice);
    stopHold(null, false);
    releaseAll();
    audio.off(false);
    loading = false;
    phaseL = phaseR = 0;
    source = 'empty';
    started = false;
    running = false;
    crt.disconnect();
    film.pause();
    film.removeAttribute('src');
    film.removeAttribute('poster');
    film.load();
    film.hidden = true;
    $('frame').hidden = false;
    elapsed = duration = tiltX = tiltY = 0;
  }
  function unavailable(reason, message = '') {
    cleanup();
    currentLabel = reason;
    $('status').textContent = message;
    memory.delete(opts.index);
    crt.connect();
    ui();
    display();
    redraw();
  }
  function syncVolume() {
    film.volume = volume;
    film.muted = volume === 0;
    audio.volume(volume);
  }
  knob((v) => {
    volume = v;
    syncVolume();
  });
  $('play').onclick = () => {
    audio.clack(false);
    play();
  };
  $('pause').onclick = () => {
    audio.clack();
    releaseAll();
    pause();
  };
  $('eject').onclick = () => {
    audio.clack();
    detail.close();
  };
  film.onclick = () => (running ? pause() : play());
  function open(next) {
    cleanup();
    opts = next;

    if (navigator.userActivation?.isActive) audio.prime();
    if (!opts.cover.complete) opts.cover.addEventListener('load', redraw, { once: true });
    setZoom(false);
    $('frame').src = opts.poster;
    $('frame').alt = 'Kadr z filmu „' + opts.title + '”';
    $('d-title').textContent = opts.title;
    $('d-meta').textContent = opts.series + '  ·  ' + opts.time + '  ·  1080p';
    $('copy').textContent = opts.description;
    $('status').textContent = '';
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
    if (opts.src) {
      crt.connect();
      source = 'file';
      currentLabel = 'Ładowanie filmu';
      film.hidden = false;
      film.poster = opts.poster;
      loading = true;
      ui();
      film.src = opts.src;
      film.preload = 'auto';
      waitingNotice = setTimeout(() => {
        if (loading && source === 'file') $('status').textContent = 'Wczytuję oryginał…';
      }, 5000);
    } else unavailable(opts.youtube ? 'Tylko YouTube' : 'Kadr');
    display();
    redraw();
  }
  detail.addEventListener('close', () => {
    if (detail.open) return;
    cleanup();
    cancelAnimationFrame(frame);
    frame = 0;
    release3D();
  });
  detail.addEventListener('click', (e) => {
    if (e.target === detail) detail.close();
  });
  detail.addEventListener('keydown', (e) => {
    if (e.target.closest('button,input,video,a,iframe,[role=slider]') || e.metaKey || e.ctrlKey) return;
    if (e.key === ' ' && available()) {
      e.preventDefault();
      running ? pause() : play();
    }
  });
  for (const event of [
    'timeupdate',
    'seeking',
    'seeked',
    'ratechange',
    'durationchange',
    'loadeddata',
    'ended',
    'play',
    'playing',
    'pause',
    'waiting',
  ]) {
    film.addEventListener(event, () => {
      if (source !== 'file' || !detail.open || hold) return;
      setRun(!film.paused && !film.ended && !film.seeking && film.readyState >= 2 && event !== 'waiting');
      if (['seeked', 'ended', 'durationchange', 'pause'].includes(event)) redraw();
    });
  }
  film.addEventListener('loadeddata', () => {
    if (source !== 'file' || !detail.open) return;
    const last = memory.get(opts.index);
    if (
      last?.source === 'file' &&
      last.elapsed > 0 &&
      last.elapsed < film.duration - 0.4 &&
      Math.abs(last.duration - film.duration) < 0.1
    )
      film.currentTime = last.elapsed;
    duration = film.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
      unavailable('Brak filmu');
      return;
    }
    loading = false;
    clearTimeout(waitingNotice);
    $('status').textContent = '';
    currentLabel = 'Oryginał';
    ui();
    redraw();
  });
  film.addEventListener('error', () => {
    if (source === 'file' && detail.open && film.hasAttribute('src')) unavailable('Film niedostępny');
  });
  function setZoom(v) {
    zoomed = v;
    tiltX = tiltY = 0;
    const label = v ? 'Pokaż całą kasetę' : 'Powiększ szpule';
    face.classList.toggle('expanded', v);
    $('machine-view').setAttribute('aria-pressed', String(v));
    $('machine-view').ariaLabel = label;
    redraw();
  }
  $('machine-view').onclick = () => setZoom(!zoomed);
  face.onpointermove = (e) => {
    if (hold || zoomed || reduced.matches || e.pointerType === 'touch') return;
    const box = face.getBoundingClientRect();
    tiltX = ((e.clientX - box.left) / box.width - 0.5) * 0.24;
    tiltY = ((e.clientY - box.top) / box.height - 0.5) * 0.2;
    redraw();
  };
  face.onpointerleave = () => {
    tiltX = tiltY = 0;
    redraw();
  };

  new ResizeObserver(redraw).observe(face);
  window.addEventListener('pagehide', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
    redraw();
  });
  reduced.addEventListener('change', redraw);
  return { open, redraw, state: (i) => memory.get(i)?.state || winding() };
}
