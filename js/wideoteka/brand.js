const dark = 'assets/wideoteka/mark.svg',
  light = 'assets/wideoteka/mark-light.svg';
// Use the unmodified mini marks from the Atlas on dark and light label stock.
function readMark(src) {
  const img = new Image(948, 687);
  img.src = src;
  return img;
}
export const mark = { dark: readMark(dark), light: readMark(light) };
export const markReady = Promise.all(Object.values(mark).map((img) => img.decode()));
