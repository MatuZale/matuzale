export const kasane = [
  [0, '58m South', 'Lost'],
  [322, 'adamlondon', 'Tethered'],
  [517, 'DavZ', 'Light Pollution'],
  [819, 'Tape Arcade', 'Fragments'],
  [1094, 'Gemini Drive', 'Coasting'],
  [1299, 'Hoenson', 'Off Grid'],
  [1509, 'Moiré Lights & Tape Arcade', 'Axial'],
  [1703, 'NIELSIR', 'Decaf'],
  [1890, 'NiElsir & Edelways', 'Daytrip'],
  [2104, 'T-120', 'Brake'],
  [2321, 'NØVMBR', 'TeleVisions'],
  [2662, 'Saint Seduce', 'Through the night'],
  [2857, 'St.Cliche', 'VOID'],
  [3067, 'evansgleb', 'Without Me'],
  [3264, 'Zane Alexander', 'Decibels'],
  [3419, 'killhussein & Hotel Pools', 'Interface (slowed)'],
];

export function trackIndex(tracks, seconds) {
  let index = 0;
  while (index + 1 < tracks.length && tracks[index + 1][0] <= seconds) index++;
  return index;
}

// Five columns of seven lamps. The low bit is the top row.
const glyphs = {
  A:[126,9,9,9,126], B:[127,73,73,73,54], C:[62,65,65,65,34], D:[127,65,65,34,28],
  E:[127,73,73,73,65], F:[127,9,9,9,1], G:[62,65,73,73,122], H:[127,8,8,8,127],
  I:[0,65,127,65,0], J:[32,64,65,63,1], K:[127,8,20,34,65], L:[127,64,64,64,64],
  M:[127,2,12,2,127], N:[127,4,8,16,127], O:[62,65,65,65,62], P:[127,9,9,9,6],
  Q:[62,65,81,33,94], R:[127,9,25,41,70], S:[38,73,73,73,50], T:[1,1,127,1,1],
  U:[63,64,64,64,63], V:[31,32,64,32,31], W:[63,64,56,64,63], X:[99,20,8,20,99],
  Y:[7,8,112,8,7], Z:[97,81,73,69,67], Ø:[126,81,73,69,63], É:[124,84,86,85,68],
  0:[62,81,73,69,62], 1:[0,66,127,64,0], 2:[66,97,81,73,70], 3:[33,65,69,75,49],
  4:[24,20,18,127,16], 5:[39,69,69,69,57], 6:[60,74,73,73,48], 7:[1,113,9,5,3],
  8:[54,73,73,73,54], 9:[6,73,73,41,30], '&':[54,73,85,34,80], '-':[8,8,8,8,8],
  '(':[28,34,65], ')':[65,34,28], '.':[96,96], ' ':[0,0,0], '·':[8,28,8],
};

function matrixText(text) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  let x = 0, dots = '';
  for (const letter of text.toUpperCase()) {
    for (const column of glyphs[letter] || glyphs[' ']) {
      for (let y = 0; y < 7; y++) {
        if (column & (1 << y)) dots += 'M' + x + ' ' + y + 'h.84v.84h-.84z';
      }
      x++;
    }
    x++;
  }
  svg.setAttribute('viewBox', '0 0 ' + (x - 1) + ' 7');
  path.setAttribute('d', dots);
  svg.append(path);
  return svg;
}

function marquee(panel) {
  const viewport = panel.querySelector('.matrix-window');
  const strip = panel.querySelector('.matrix-strip');
  let motion;
  function fit() {
    motion?.cancel();
    const text = strip.firstElementChild;
    if (!text) return;
    if (strip.childElementCount > 1) strip.lastElementChild.remove();
    const width = text.getBoundingClientRect().width;
    if (!viewport.clientWidth || width <= viewport.clientWidth) return;
    // Keep the artist readable for a beat, then loop across an unlit gap.
    const copy = text.cloneNode(true);
    strip.append(copy);
    const pitch = copy.getBoundingClientRect().left - text.getBoundingClientRect().left;
    const duration = 1550 + pitch * 30;
    motion = strip.animate([
      { transform: 'translateX(0)' },
      { transform: 'translateX(0)', offset: 1550 / duration },
      { transform: 'translateX(-' + pitch + 'px)' },
    ], { duration, iterations: Infinity });
  }
  new ResizeObserver(fit).observe(viewport);
  return (text) => {
    strip.replaceChildren(...(text ? [matrixText(text)] : []));
    fit();
  };
}

const two = (n) => String(n).padStart(2, '0');
export function trackControls(english, jump) {
  const panel = document.getElementById('tracks');
  const prev = document.getElementById('track-prev');
  const next = document.getElementById('track-next');
  const render = marquee(panel);
  const number = document.getElementById('track-number');
  const label = document.getElementById('track-label');
  const deck = panel.closest('.console');
  panel.setAttribute('aria-label', english ? 'Soundtrack' : 'Ścieżka dźwiękowa');
  prev.title = prev.ariaLabel = english ? 'Previous track' : 'Poprzedni utwór';
  next.title = next.ariaLabel = english ? 'Next track' : 'Następny utwór';
  let list, index = -1, enabled;
  function go(step) {
    const target = list?.[index + step];
    if (enabled && target) jump(target[0]);
  }
  prev.onclick = () => go(-1);
  next.onclick = () => go(1);
  return (tracks, seconds, ready) => {
    const current = tracks?.length ? trackIndex(tracks, seconds) : -1;
    if (list === tracks && current === index && enabled === ready) return;
    list = tracks;
    index = current;
    enabled = ready;
    deck.classList.toggle('with-tracks', index >= 0);
    panel.hidden = prev.hidden = next.hidden = index < 0;
    prev.disabled = !ready || index <= 0;
    next.disabled = !ready || index < 0 || index >= list.length - 1;
    if (index < 0) {
      render('');
      return;
    }
    const [start, artist, title] = list[index];
    const stamp = two(Math.floor(start / 60)) + ':' + two(start % 60);
    const count = two(index + 1) + '/' + two(list.length);
    number.textContent = count;
    label.textContent = artist + ' — ' + title;
    panel.title = count + ' · ' + stamp + ' · ' + label.textContent;
    render(artist + ' · ' + title);
  };
}
