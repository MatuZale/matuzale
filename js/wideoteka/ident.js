// Sweep three bands around the play mark, then release the colour trail to
// the right. All paths use the same local SVG as the static link.
export function setupIdent(reduced) {
  for (const link of document.querySelectorAll('a.yt-link')) {
    const svg = link.querySelector('svg');
    const tracks = [];
    for (const path of svg.querySelectorAll('[pathLength]')) {
      const curve = path.parentNode.classList.contains('bend');
      const i = [...path.parentNode.querySelectorAll('path[pathLength]')].indexOf(path);
      const delay = curve ? 84 + i * 14 : 841 + i * 38;
      const duration = curve ? 782 - i * 14 : 761;
      const tips = ['#ff2b0b', '#ffea28', '#fffde8'].map((color) => {
        const tip = path.cloneNode(false);
        tip.setAttribute('stroke', color);
        tip.setAttribute('stroke-linecap', 'round');
        tip.style.opacity = 0;
        tip.removeAttribute('pathLength');
        path.parentNode.append(tip);
        return tip;
      });
      tracks.push({ path, delay, duration, tips });
    }
    const shadow = svg.querySelector('.bend path'),
      title = svg.querySelector('.tubetype text'),
      slogan = svg.querySelector('.slogan'),
      arrow = svg.querySelector(':scope > path');
    let playing = [];
    const stop = () => {
      playing.forEach((a) => a.cancel());
      playing = [];
    };
    function start() {
      if (reduced.matches || link.hidden || !svg.animate) return;
      stop();
      function animate(el, frames, duration, delay = 0) {
        if (el) playing.push(el.animate(frames, { duration, delay, fill: 'backwards', easing: 'linear' }));
      }
      animate(shadow, [{ opacity: 0 }, { opacity: 0, offset: 0.87 }, { opacity: 1 }], 875);
      for (const { path, tips, delay, duration } of tracks) {
        path.removeAttribute('pathLength');
        const len = path.getTotalLength(),
          dash = len + 'px ' + (len + 40) + 'px';
        animate(
          path,
          [
            { strokeDasharray: dash, strokeDashoffset: len + 'px' },
            { strokeDasharray: dash, strokeDashoffset: '0px' },
          ],
          duration,
          delay,
        );
        tips.forEach((tip, k) => {
          const segment = (k === 2 ? 9 : 15) + 'px ' + (len + 80) + 'px';
          animate(
            tip,
            [
              { strokeDasharray: segment, strokeDashoffset: '0px', opacity: 0 },
              { opacity: 1, offset: 0.035 },
              { opacity: 1, offset: 0.93 },
              { strokeDasharray: segment, strokeDashoffset: -len + 'px', opacity: 0 },
            ],
            duration,
            delay - 51 + k * 25,
          );
        });
      }
      animate(
        title,
        [
          { opacity: 0, fill: '#b41004', stroke: '#9a0204' },
          { opacity: 0.85, fill: '#d92608', stroke: '#ff3808', offset: 0.19 },
          { opacity: 1, fill: '#fff612', stroke: '#fff000', offset: 0.44 },
          { opacity: 1, fill: '#fffff4', stroke: '#fffed4', offset: 0.78 },
          { opacity: 1, fill: '#fff5c9', stroke: '#fff1bc' },
        ],
        385,
        825,
      );
      animate(
        slogan,
        [
          { opacity: 0, fill: '#ff6330' },
          { opacity: 1, fill: '#ffdc8a' },
        ],
        180,
        1550,
      );
      animate(arrow, [{ opacity: 0 }, { opacity: 1 }], 190, 1610);
    }
    link.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') start();
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) start();
    });
    link.addEventListener('pointerleave', stop);
    link.addEventListener('blur', stop);
    reduced.addEventListener('change', stop);
  }
}
