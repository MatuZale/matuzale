import { binaryChannel } from './binary.js';

// Follow CH 01/02/03 in the portfolio, or the channel in a direct link.
function language() {
  const request = new URLSearchParams(location.search).get('lang');
  if (['pl', 'en', 'bin'].includes(request)) return request;
  try {
    if (window.parent !== window) {
      const parent = window.parent.document.documentElement;
      return parent.classList.contains('is-binary') ? 'bin' : parent.lang === 'pl' ? 'pl' : 'en';
    }
    const saved = location.protocol !== 'file:' && localStorage.getItem('channel');
    if (saved === 'en' || saved === 'bin') return saved;
  } catch {}
  return 'pl';
}
const channel = language();
const binary = channel === 'bin';
document.documentElement.lang = channel === 'pl' ? 'pl' : 'en';
document.documentElement.classList.toggle('is-binary', binary);
export const english = document.documentElement.lang === 'en';
const labels = {
  Kolekcja: 'Collection',
  Widok: 'View',
  Karty: 'Cards',
  Wideoteka: 'Video library',
  Karuzela: 'Carousel',
  Siatka: 'Grid',
  'Pełny ekran': 'Full screen',
  'Zamknij zbliżenie': 'Close zoom',
  'Zamknij zbliżenie (Esc)': 'Close zoom (Esc)',
  'Karuzela filmów': 'Film carousel',
  'Model kasety': 'Cassette model',
  'Wybierz film': 'Select film',
  'Wybierz kasetę': 'Select tape',
  'Wybierz poprzedni film': 'Select previous film',
  'Wybierz następny film': 'Select next film',
  'Poprzedni film': 'Previous film',
  'Poprzedni film (←)': 'Previous film (←)',
  'Następny film': 'Next film',
  'Następny film (→)': 'Next film (→)',
  'Detal ×2': '2× detail',
  'Powiększenie dwukrotne': 'Zoom in 2×',
  'Powiększ kasetę': 'Zoom in',
  'Obróć kasetę (R)': 'Turn tape (R)',
  'Siatka filmów': 'Film grid',
  'Mechanizm kasety': 'Tape transport',
  'Powiększ szpule': 'Zoom in on reels',
  'Lewa szpula. Przytrzymaj, aby przewinąć w lewo': 'Left reel. Hold to rewind',
  'Prawa szpula. Przytrzymaj, aby przewinąć w prawo': 'Right reel. Hold to fast-forward',
  'Licznik taśmy': 'Tape counter',
  'Przytrzymaj, aby przewinąć w lewo': 'Hold to rewind',
  'Przytrzymaj, aby przewinąć w prawo': 'Hold to fast-forward',
  Odtwórz: 'Play',
  Pauza: 'Pause',
  'Wyjmij kasetę': 'Eject',
  Głośność: 'Volume',
  Obróć: 'Turn',
  Wczytywanie: 'Loading',
  Rozłóż: 'Take apart',
  'Rozłóż kasetę': 'Take the cassette apart',
  'Rozłóż kasetę (D)': 'Take the cassette apart (D)',
  'Złóż kasetę': 'Reassemble',
  'Budowa kasety': 'Cassette parts',
  'Poprzedni zespół': 'Previous part',
  'Następny zespół': 'Next part',
  Całość: 'All parts',
  'Obróć (R)': 'Turn (R)',
  'Ustaw widok początkowy': 'Reset view',
  Rozstaw: 'Spacing',
  'Rozstaw części': 'Part spacing',
  'Przytrzymaj, aby nawijać na lewą szpulę': 'Hold to wind onto the left reel',
  'Przytrzymaj, aby nawijać na prawą szpulę': 'Hold to wind onto the right reel',
  'Procent taśmy na prawej szpuli': 'Percentage of tape on the right reel',
  'Wróć do portfolio': 'Back to portfolio',
};
export function translateUI(root) {
  if (!english) return;
  for (const el of [
    root,
    ...root.querySelectorAll('button, span, strong, label, p, a, [aria-label], [title]'),
  ]) {
    for (const attr of ['aria-label', 'title']) {
      const key = el.getAttribute(attr);
      if (Object.hasOwn(labels, key)) el.setAttribute(attr, labels[key]);
    }
    for (const node of el.childNodes) {
      if (node.nodeType !== 3) continue;
      const key = node.data.trim();
      if (Object.hasOwn(labels, key)) node.data = node.data.replace(key, labels[key]);
    }
  }
}

export function localizeLibrary(library) {
  if (english) {
    document.title = 'Video library · Matuzale';
    const descriptions = [
      'Mint-green spirals unfold into a blue rosette. Its arcs keep changing shape while the camera stays still.',
      'Two powers of a complex number set the rhythm. Golden arcs open like an iris, revealing a violet centre.',
      'Branches grow from parallel violet bands. As two fractal parameters shift, a golden spiral curls into view on the right.',
      'A narrow passage between the branches of a fractal, from a four-minute journey through a lagoon.',
      'A fan in five colours drawn from the VHS covers. Rearranging the bands reveals different parts of the same frame.',
      'Squares grow where points on the Clifford orbit return most often. Flecks of colour linger at the edges.',
      'A fine thread forms a series of loops. Halfway through a camera turn they become a crown that opens into a fan.',
      'Two complex maps gradually blend into each other. At 11:16, three bright arcs reach the same ellipse in one, two and three steps.',
    ];
    library.forEach((item, i) => {
      item.description = descriptions[i];
    });
    translateUI(document.body);
  }
  if (window.parent === window) {
    const tools = document.querySelector('header .tools');
    function channelLink(target, label, title) {
      const link = document.createElement('a');
      const url = new URL(location.href);
      url.searchParams.set('lang', target);
      link.href = url.href;
      link.className = 'library-locale';
      link.textContent = label;
      link.title = link.ariaLabel = title;
      tools.prepend(link);
    }
    if (binary) channelLink('en', 'EN', 'Switch to English');
    else channelLink('bin', '01', english ? 'CH 03 · Binary' : 'CH 03 · Binarny');
    if (english) channelLink('pl', 'PL', 'Zmień język na polski');
    else channelLink('en', 'EN', 'Switch to English');
  }
  if (binary) queueMicrotask(() => binaryChannel(document.body));
}
