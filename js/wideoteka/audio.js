// Load the latch when the library opens. Load the motor on first interaction.
const load = (name) =>
  fetch('assets/wideoteka/' + name + '.wav')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);
const click = load('click');
const parts = load('mechanism');
function sample(ctx, bytes) {
  if (!bytes) return null;
  const pcm = new DataView(bytes);
  const buffer = ctx.createBuffer(1, (bytes.byteLength - 44) / 2, pcm.getUint32(24, true));
  const out = buffer.getChannelData(0);
  for (let i = 0; i < out.length; i++) out[i] = pcm.getInt16(44 + 2 * i, true) / 32768;
  return buffer;
}
export function tapeAudio() {
  let ctx,
    motor,
    latch,
    mechanism,
    turnTime = -1,
    latchTime = -1,
    master,
    loop,
    level = 0.65;
  function prime() {
    if (!level) return false;
    try {
      if (!ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return false;
        ctx = new Context({ latencyHint: 'interactive' });
        master = ctx.createGain();
        master.gain.value = level;
        master.connect(ctx.destination);
        parts.then((bytes) => {
          mechanism = sample(ctx, bytes);
        });
        click.then((bytes) => {
          latch = sample(ctx, bytes);
        });
        load('wind').then((bytes) => {
          motor = sample(ctx, bytes);
        });
      }
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
      return !!latch;
    } catch {
      return false;
    }
  }
  function voice(buffer) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    return { source, gain: gain.gain };
  }
  // The sprite contains six short screwdriver strokes, the two shell snaps
  // and a final seating tick in 125 ms slots. Trigger off actual displacement,
  // so dragging, dropped frames or reversing never leave a queued soundtrack.
  function hardware(before, after) {
    if (before === after || !level || !mechanism || document.hidden || ctx.state !== 'running') return;
    const time = ctx.currentTime,
      opening = after > before;
    function play(slot, rate, amp) {
      const { source, gain } = voice(mechanism);
      source.playbackRate.value = rate;
      gain.value = amp;
      source.start(time, slot / 8, 1 / 8);
    }
    const crosses = (at) => (opening ? before < at && after >= at : before >= at && after < at);
    // The clips release just as the first gap appears in the casing.
    if (crosses(0.185) && time - latchTime > 0.078) {
      latchTime = time;
      play(opening ? 6 : 7, opening ? 1.01 : 0.95, 0.82);
    }
    if (time - turnTime < 0.029 || time - latchTime < 0.029) return;
    if (!opening && crosses(0.016)) {
      turnTime = time;
      play(8, 0.95, 0.76);
      return;
    }
    const teeth = [0.008, 0.061, 0.099, 0.134, 0.166, 0.201, 0.24, 0.286];
    const hit = teeth.findIndex(crosses);
    if (hit < 0) return;
    const n = opening ? hit : teeth.length - 1 - hit;
    turnTime = time;
    play(n % 6, (opening ? 0.87 : 1.04) + n * 0.023, 0.6 + (n % 3) * 0.06);
  }
  function clack(full = true) {
    if (!prime()) return;
    const { source, gain } = voice(latch);
    source.playbackRate.value = (full ? 1 : 1.19) + Math.random() * 0.04;
    gain.value = full ? 0.69 : 0.36;
    source.start(ctx.currentTime, full ? 0 : 0.056);
  }
  function off(engaged = true) {
    if (!loop) return;
    const { source, gain } = loop;
    const t = ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(0, t, 0.006);
    source.stop(t + 0.04);
    loop = null;
    if (engaged) clack();
  }
  function wind(direction, frac) {
    off(false);
    if (!prime() || !motor) return;
    loop = voice(motor);
    const { source, gain } = loop;
    const t = ctx.currentTime;
    source.loop = true;
    gain.value = 0;
    gain.setTargetAtTime(0.8, t, 0.023);
    source.playbackRate.setValueAtTime(0.55, t);
    source.playbackRate.exponentialRampToValueAtTime(rate(direction, frac), t + 0.125);
    source.start(t, Math.random() * motor.duration);
  }
  const rate = (direction, frac) =>
    0.94 + 0.23 * (direction > 0 ? 1 - frac : frac) + (direction < 0 ? 0.035 : 0);
  function update(direction, frac, elapsed) {
    if (loop && elapsed > 0.13)
      loop.source.playbackRate.setTargetAtTime(rate(direction, frac), ctx.currentTime, 0.075);
  }
  function volume(v) {
    level = v;
    if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.01);
  }
  return { prime, wind, off, update, clack, volume, hardware };
}
