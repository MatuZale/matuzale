// Geometry in tenths of a millimetre. The visual tape thickness is scaled to
// the actual duration. Equal areas unwind and wind in every interval.
export const core = 98,
  full = 250;
const linearSpeed = 420;
const tau = Math.PI * 2;
export function winding(seconds = 0, duration = 0) {
  const valid = Number.isFinite(duration) && duration > 0;
  const time = Number.isFinite(seconds) ? Math.max(0, valid ? Math.min(seconds, duration) : seconds) : 0;
  const fraction = valid ? time / duration : 0;
  const area = (full * full - core * core) * fraction;
  const left = Math.sqrt(full * full - area),
    right = Math.sqrt(core * core + area);
  // Integrate speed/r(t) analytically. Seeking to t gives exactly the same
  // position as playing to t, including when playbackRate is changed.
  const length = linearSpeed * time;
  return {
    fraction,
    left,
    right,
    angleL: ((2 * length) / (full + left)) % tau,
    angleR: ((2 * length) / (core + right)) % tau,
    guideAngle: (length / 41) % tau,
  };
}

export const clock = (seconds) => {
  const t = Math.floor(Math.max(0, Number.isFinite(seconds) ? seconds : 0));
  const padded = (n) => String(n).padStart(2, '0');
  return (
    (t >= 3600 ? Math.floor(t / 3600) + ':' : '') + padded(Math.floor(t / 60) % 60) + ':' + padded(t % 60)
  );
};

// Canvas alternative for browsers without WebGL. Use the same time and radii,
// preserving the hub cutouts, stationary window scale and highlights.
export function drawFallback(canvas, cover, state, magnify, disc = false) {
  if (!cover?.naturalWidth) return;
  const c = canvas.getContext('2d');
  c.resetTransform();
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.scale(canvas.width / 1000, canvas.height / 630);
  if (magnify) {
    c.translate(500, 315);
    c.scale(1.48, 1.48);
    c.translate(-500, -288);
  }
  if (disc) {
    c.drawImage(cover, 185, 0, 630, 630);
    // The printed front is square. Mask the rotor in its 630-unit artwork
    // and reconstruct the sector underneath the fixed shutter by symmetry.
    c.save();
    c.translate(500, 315);
    c.beginPath();
    c.arc(0, 0, 273, 0, tau);
    c.clip();
    c.beginPath();
    c.rect(-315, -315, 630, 630);
    c.roundRect(-315, -83, 249, 166, 12);
    c.clip('evenodd');
    c.rotate(state.angleL);
    c.drawImage(cover, -315, -315, 630, 630);
    c.beginPath();
    c.rect(-315, -315, 315, 630);
    c.clip();
    c.scale(-1, 1);
    c.drawImage(cover, -315, -315, 630, 630);
    c.restore();
    return;
  }
  c.drawImage(cover, 0, 0, 1000, 630);
  c.save();
  c.beginPath();
  c.roundRect(187, 187, 626, 202, 101);
  c.clip();
  const gradient = (x, y, x2, y2, colors) => {
    const g = c.createLinearGradient(x, y, x2, y2);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  c.fillStyle = gradient(0, 187, 0, 389, ['#0d141e', '#747c80', '#a4a6a1', '#596065', '#18181f']);
  c.fillRect(187, 187, 626, 202);
  const disk = (r, fill, stroke, w = 1) => {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = w;
      c.strokeStyle = stroke;
      c.stroke();
    }
  };
  for (const [x, r, angle] of [
    [288, state.left, state.angleL],
    [712, state.right, state.angleR],
  ]) {
    c.save();
    c.translate(x, 288);
    disk(r + 3, '#15141c', '#e4dfc78c', 2);
    disk(
      r,
      gradient(-150, -100, 110, 135, ['#140f13', '#50382b', '#21161b', '#523a32', '#150e13']),
      '#a87a50',
      2.4,
    );
    for (let j = 98; j < r; j += 3.8) disk(j, null, '#d7ad9542', 1.2);
    c.save();
    c.rotate(-angle);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r - 0.5, 0, 0.24);
    c.closePath();
    c.fillStyle = '#ffcc9221';
    c.fill();
    c.restore();
    const copy = (rad) => {
      c.save();
      c.beginPath();
      c.arc(0, 0, rad, 0, tau);
      c.clip();
      c.clearRect(-rad, -rad, 2 * rad, 2 * rad);
      c.drawImage(cover, -x, -288, 1000, 630);
      c.restore();
    };
    copy(96);
    c.rotate(-angle);
    copy(77);
    c.restore();
  }
  for (const i of [-1, 1]) {
    const y = 288 + i * 56;
    c.fillStyle = '#f6efdb';
    c.fillRect(408, y, 184, 1.8);
    for (let j = 0; j <= 40; j++)
      c.fillRect(410 + j * 4.5, y, 1.4, -i * (j % 10 === 0 ? 12 : j % 5 === 0 ? 8 : 4));
  }
  c.fillStyle = gradient(255, 215, 736, 366, [
    '#37b9b31c',
    '#a7467633',
    '#ffffff06',
    '#dfb66b2b',
    '#6580de29',
  ]);
  c.fillRect(187, 187, 626, 202);
  c.restore();
}
