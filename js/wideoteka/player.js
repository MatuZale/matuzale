import { trackControls } from './tracks.js';
import { createDiscMotor } from './disc-motor.js';
import { english } from './language.js';
import { winding, clock, drawFallback } from './transport.js';
import { bindHold, heldPosition, traverseSeconds } from './hold.js';
import { tapeAudio } from './audio.js';
import { readout, percent, knob } from './panel.js';
import { videoScreen } from './video-screen.js';
import { embed } from './youtube.js';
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
  const showTrack = trackControls(english, jumpTrack);
  const screen = videoScreen(detail, english);
  let motor = null;
  let opts,
    source = 'empty',
    started = false,
    cuedAt = 0,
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
    yt = null,
    destroyTube = null,
    seekPending = null,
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
    return (
      !loading &&
      duration > 0 &&
      (source === 'youtube' ? !!yt : source === 'file' && film.readyState >= 1 && !film.error)
    );
  }
  function ui() {
    const ready = available();
    screen.disabled = !ready;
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
    $('play').title = $('play').ariaLabel = ready
      ? english
        ? 'Play video'
        : 'Odtwórz film'
      : currentLabel;
    $('mode').textContent = hold
      ? hold.direction < 0
        ? english
          ? '◀◀ Rewinding'
          : '◀◀ Przewijanie'
        : english
          ? 'Fast forward ▶▶'
          : 'Przewijanie ▶▶'
      : currentLabel;
    $('mode').classList.toggle('playing', running || !!hold);
    $('counter-mode').textContent = !ready
      ? loading
        ? 'LOAD'
        : 'STOP'
      : started || opts?.kind === 'md'
        ? 'TIME'
        : 'TAPE';
    reels.forEach((b, k) => {
      b.hidden = !ready || running || opts?.kind === 'md';
      b.disabled = b.hidden;
      b.classList.toggle('turning', !!hold && hold.direction === (k ? 1 : -1));
    });
  }
  function setRun(value) {
    if (value) started = true;
    running = value;
    ui();
    schedule();
  }
  function jumpTrack(seconds) {
    if (!detail.open || !opts?.tracks || !available() || hold) return;
    audio.clack(false);
    const resume = seekPending?.resume ?? running;
    elapsed = Math.min(seconds, duration);
    if (source === 'file') film.currentTime = elapsed;
    else if (!started) {
      cuedAt = elapsed;
      yt.cueVideoById({ videoId: new URL(opts.youtube).searchParams.get('v'), startSeconds: elapsed });
    } else {
      seekPending = { to: elapsed, until: performance.now() + 2000, resume };
      yt.seekTo(elapsed, true);
      if (resume) yt.playVideo();
      else yt.pauseVideo();
    }
    display();
    redraw();
  }
  function display() {
    showTrack(opts?.tracks, elapsed, available());
    if (!available()) {
      readout($('elapsed'), '--:--');
      readout($('total'), '--:--');
      return;
    }
    const f = limit(elapsed / duration, 0, 1);
    const pct = Math.round(f * 1000);
    readout($('elapsed'), !started && opts.kind !== 'md' ? percent(1000 - pct) : clock(elapsed));
    readout($('total'), !started && opts.kind !== 'md' ? percent(pct) : clock(duration));
  }
  function sampleFilm() {
    if (source === 'file') {
      if (Number.isFinite(film.duration) && film.duration > 0) duration = film.duration;
      elapsed = film.currentTime || 0;
    } else if (source === 'youtube' && yt) {
      const len = yt.getDuration();
      if (len > 0) duration = len;
      if (!started) {
        elapsed = cuedAt;
        return;
      }
      const at = yt.getCurrentTime() || 0;
      if (seekPending) {
        if (Math.abs(at - seekPending.to) > 0.3 && performance.now() < seekPending.until) return;
        seekPending = null;
      }
      elapsed = yt.getPlayerState() === 0 ? duration : at;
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
    // The spindle keeps moving after the media clock has stopped. Use the
    // same angle for the WebGL rotor, the Canvas fallback and the shelf.
    let rotor;
    if (motor) {
      const rate = source === 'youtube' ? yt?.getPlaybackRate?.() : film.playbackRate;
      const ratio = hold ? hold.direction * 3 : running ? (rate || 1) : 0;
      if (reduced.matches) {
        motor = null;
      } else {
        motor.drive(time, ratio);
        rotor = motor.sample(time);
      }
    }
    const spinning = rotor && (rotor.speed !== 0 || rotor.angle !== memory.get(opts.index)?.state.angleL);
    if (previous < 0 || spinning || (elapsed !== previous && (!reduced.matches || !running || time - lastDraw > 200))) {
      const state = winding(elapsed, duration);
      state.angleL = rotor ? rotor.angle : state.angleL + phaseL;
      state.angleR += phaseR;
      if (reduced.matches) state.angleL = state.angleR = state.guideAngle = 0;
      previous = elapsed;
      lastDraw = time;
      if (available()) memory.set(opts.index, { elapsed, duration, state, source });
      const ok = draw3D(face, state, zoomed, tiltX, tiltY);
      $('simple').hidden = ok;
      if (!ok) drawFallback($('simple'), opts.cover, state, zoomed, opts.kind === 'md');
    }
    if (running || hold || seekPending || rotor?.speed) schedule();
  }
  function pause() {
    if (!available()) return;
    if (seekPending) seekPending.resume = false;
    if (source === 'file') film.pause();
    if (source === 'youtube' && yt) yt.pauseVideo();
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
    if (commit && source === 'youtube' && yt) {
      // One seek on release, so a held key never floods the remote player.
      if (!started) {
        cuedAt = elapsed;
        yt.cueVideoById({ videoId: new URL(opts.youtube).searchParams.get('v'), startSeconds: elapsed });
      } else {
        seekPending = { to: elapsed, until: performance.now() + 1650 };
        yt.seekTo(elapsed, true);
        yt.pauseVideo();
      }
    }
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
        if (source === 'file') $('status').textContent = english ? 'Playback error' : 'Błąd odtwarzania';
      });
    else if (source === 'youtube' && yt) {
      seekPending = null;
      $('status').textContent = '';
      yt.playVideo();
    }
  }
  function cleanup() {
    showTrack(null, 0);
    motor = null;
    clearTimeout(waitingNotice);
    stopHold(null, false);
    releaseAll();
    audio.off(false);
    if (destroyTube) {
      destroyTube();
      destroyTube = null;
    }
    yt = null;
    seekPending = null;
    loading = false;
    phaseL = phaseR = 0;
    source = 'empty';
    started = false;
    running = false;
    cuedAt = 0;
    crt.disconnect();
    film.pause();
    film.removeAttribute('src');
    film.removeAttribute('poster');
    film.load();
    film.hidden = true;
    $('tube').hidden = true;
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
    if (yt) {
      yt.setVolume(Math.round(volume * 100));
      if (volume === 0) yt.mute();
      else if (yt.isMuted()) yt.unMute();
    }
    audio.volume(volume);
  }
  knob((v) => {
    volume = v;
    syncVolume();
  });
  function startTube() {
    loading = true;
    source = 'youtube';
    currentLabel = english ? 'Loading video' : 'Ładowanie filmu';
    $('frame').hidden = true;
    $('tube').hidden = false;
    ui();
    redraw();
    destroyTube = embed($('tube'), opts.youtube, {
      ready(player, start) {
        yt = player;
        cuedAt = start;
        duration = player.getDuration();
        elapsed = start;
        loading = false;
        currentLabel = 'YouTube';
        syncVolume();
        ui();
        redraw();
      },
      change(state) {
        if (hold) {
          if (state === 1) yt.pauseVideo();
          return;
        }
        if (seekPending && !seekPending.resume && state === 1) {
          yt.pauseVideo();
          return;
        }
        if (state === 1) $('status').textContent = '';
        setRun(state === 1);
        redraw();
      },
      blocked() {
        loading = false;
        setRun(false);
        $('status').textContent = english ? 'Press PLAY' : 'Naciśnij PLAY';
      },
      error(code) {
        if ([101, 150].includes(code))
          unavailable(
            english ? 'YouTube only' : 'Tylko YouTube',
            english ? 'Click the logo' : 'Kliknij logo',
          );
        else
          unavailable(
            english ? 'Video unavailable' : 'Film niedostępny',
            english ? 'Click the logo' : 'Kliknij logo',
          );
      },
    });
  }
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
    document.querySelector('.deck-meter').ariaLabel = opts.tracks
      ? (english ? 'Track and time' : 'Utwór i czas')
      : (english ? 'Tape counter' : 'Licznik taśmy');
    const md = opts.kind === 'md';
    if (md) motor = createDiscMotor(memory.get(opts.index)?.state.angleL);
    document.querySelector('.recorder').ariaLabel = md
      ? 'MiniDisc'
      : english
        ? 'Tape transport'
        : 'Mechanizm kasety';
    $('eject').title = $('eject').ariaLabel = english ? 'Eject' : md ? 'Wyjmij MiniDisc' : 'Wyjmij kasetę';

    if (navigator.userActivation?.isActive) audio.prime();
    if (!opts.cover.complete) opts.cover.addEventListener('load', redraw, { once: true });
    setZoom(false);
    $('frame').src = opts.poster;
    $('frame').alt = english ? 'Still from ' + opts.title : 'Kadr z filmu „' + opts.title + '”';
    $('d-title').textContent = opts.title;
    $('d-meta').textContent = opts.series + '  ·  ' + opts.time + (md ? '  ·  MD 60' : '  ·  1080p');
    $('copy').textContent = opts.description;
    $('status').textContent = '';
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
    if (opts.src) {
      crt.connect();
      source = 'file';
      currentLabel = english ? 'Loading video' : 'Ładowanie filmu';
      film.hidden = false;
      film.poster = opts.poster;
      loading = true;
      ui();
      film.src = opts.src;
      film.preload = 'auto';
      waitingNotice = setTimeout(() => {
        if (loading && source === 'file')
          $('status').textContent = english ? 'Loading original…' : 'Wczytuję oryginał…';
      }, 5000);
    } else if (
      opts.youtube &&
      ['http:', 'https:'].includes(location.protocol) &&
      navigator.onLine !== false
    ) {
      startTube();
    } else
      unavailable(
        opts.youtube ? (english ? 'YouTube only' : 'Tylko YouTube') : english ? 'Still frame' : 'Kadr',
      );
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
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,iframe,[role=slider]')) return;
    if (e.key.toLowerCase() === 'f' && !e.repeat && available()) {
      e.preventDefault();
      screen.toggle();
      return;
    }
    if (e.target.closest('button,video,a')) return;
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
      unavailable(english ? 'No video' : 'Brak filmu');
      return;
    }
    loading = false;
    clearTimeout(waitingNotice);
    $('status').textContent = '';
    currentLabel = english ? 'Original' : 'Oryginał';
    ui();
    redraw();
  });
  film.addEventListener('error', () => {
    if (source === 'file' && detail.open && film.hasAttribute('src'))
      unavailable(english ? 'Video unavailable' : 'Film niedostępny');
  });
  function setZoom(v) {
    zoomed = v;
    tiltX = tiltY = 0;
    const label =
      opts?.kind === 'md'
        ? v
          ? english
            ? 'Show full MiniDisc'
            : 'Pokaż cały MiniDisc'
          : english
            ? 'Zoom in on disc'
            : 'Powiększ płytę'
        : v
          ? english
            ? 'Show full cassette'
            : 'Pokaż całą kasetę'
          : english
            ? 'Zoom in on reels'
            : 'Powiększ szpule';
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
  reduced.addEventListener('change', () => {
    if (detail.open && opts?.kind === 'md' && !reduced.matches) motor = createDiscMotor();
    redraw();
  });
  return { open, redraw, audio, state: (i) => memory.get(i)?.state || winding() };
}
