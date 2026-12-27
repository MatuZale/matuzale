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

const two = n => String(n).padStart(2, '0');
export function trackControls(english, jump) {
  const panel = document.getElementById('tracks');
  const prev = document.getElementById('track-prev');
  const next = document.getElementById('track-next');
  const label = (button, name) => {
    button.title = name;
    button.setAttribute('aria-label', name);
  };
  panel.setAttribute('aria-label', english ? 'Soundtrack' : 'Ścieżka dźwiękowa');
  label(prev, english ? 'Previous track' : 'Poprzedni utwór');
  label(next, english ? 'Next track' : 'Następny utwór');
  let list, index = -1;
  function go(step) {
    const target = list?.[index + step];
    if (target) jump(target[0]);
  }
  prev.onclick = () => go(-1);
  next.onclick = () => go(1);
  return (tracks, seconds) => {
    const current = tracks?.length ? trackIndex(tracks, seconds) : -1;
    if (list === tracks && current === index) return;
    list = tracks;
    index = current;
    panel.hidden = index < 0;
    if (panel.hidden) return;
    prev.disabled = index === 0;
    next.disabled = index === list.length - 1;
    const [start, artist, title] = list[index];
    document.getElementById('track-number').textContent = two(index + 1) + ' / ' + two(list.length);
    document.getElementById('track-start').textContent = two(Math.floor(start / 60)) + ':' + two(start % 60);
    document.getElementById('track-title').textContent = title;
    document.getElementById('track-artist').textContent = artist;
  };
}
