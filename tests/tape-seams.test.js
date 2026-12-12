// A small lifecycle check for the decorative wave: no browser or GPU required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function events() {
  const handlers = new Map();
  return {
    addEventListener(type, handler) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(handler);
    },
    emit(type, event = {}) { for (const fn of handlers.get(type) || []) fn(event); },
  };
}

const windowEvents = events();
const documentEvents = events();
const motion = { ...events(), matches: false };
const fine = { ...events(), matches: true };
const scheme = { ...events(), matches: false };
const media = query => query.includes('reduced-motion') ? motion : query.includes('any-hover') ? fine : scheme;
let rect = { left: 0, right: 800, top: 300, bottom: 444, width: 800, height: 144 };
const renders = [];
let drawn = [];
function run(page) {
  // The water mixes two backgrounds in an offscreen pixel buffer.
  page.document.createElement = tag => {
    assert.equal(tag, 'canvas');
    const layer = {};
    layer.getContext = () => ({
      createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: img => { layer.image = img; },
    });
    return layer;
  };
  for (const script of ['ascii-transitions', 'tape-seams']) {
    runInNewContext(readFileSync(new URL('../js/' + script + '.js', import.meta.url), 'utf8'), page);
  }
}
const ctx = {
  setTransform() {},
  clearRect() { drawn = []; renders.push(drawn); },
  fillRect() { drawn.push(['background', this.fillStyle]); },
  createLinearGradient() {
    const stops = [];
    return { stops, addColorStop(offset, colour) { stops.push([offset, colour]); } };
  },
  drawImage(layer) { drawn.push(['water', layer.image]); },
  fillText(char, x, y) { drawn.push([char, x, y, this.fillStyle, this.globalAlpha]); },
};
const canvas = { width: 300, height: 150, getContext: () => ctx };
let layoutReads = 0;
const element = { classList: { contains: () => false }, querySelector: () => canvas, getBoundingClientRect: () => { layoutReads++; return rect; } };
let deckOpen = false;
const doc = { ...documentEvents, hidden: false, documentElement: { classList: { contains: name => name === 'deck-open' && deckOpen } }, querySelectorAll: () => [element] };
let observer;
class IntersectionObserver {
  constructor(callback) { this.callback = callback; observer = this; }
  observe() {}
  setVisible(visible) { this.callback([{ target: element, isIntersecting: visible }]); }
}
let mutationObserver;
class MutationObserver { constructor(callback) { this.callback = callback; mutationObserver = this; } observe() {} }
let queue = [];
let time = 100;
const env = {
  ...windowEvents, window: { IntersectionObserver }, document: doc,
  IntersectionObserver, MutationObserver, matchMedia: media,
  innerHeight: 900, devicePixelRatio: 1,
  getComputedStyle: () => ({ getPropertyValue: name => name === '--accent-2' ? '#9955ff' : name === '--bg' ? '#fbfaff' : '#44ddee' }),
  requestAnimationFrame: callback => { queue.push(callback); return queue.length; },
};
const flush = () => {
  const pending = queue;
  queue = [];
  time += 70;
  pending.forEach(callback => callback(time));
};
const snapshot = () => JSON.stringify(renders.at(-1));

run(env);
observer.setVisible(true);
flush();
assert.ok(renders.at(-1).length > 50, 'a visible seam draws a field of characters');
const initial = snapshot();
flush();
assert.notEqual(snapshot(), initial, 'a visible wave moves without scrolling');
assert.equal(queue.length, 1, 'one animation frame is scheduled while visible');
deckOpen = true;
mutationObserver.callback();
flush();
assert.equal(queue.length, 0, 'a modal collection pauses the wave behind it');
deckOpen = false;
mutationObserver.callback();
flush();
assert.equal(queue.length, 1, 'the wave resumes when the collection closes');
rect = { ...rect, top: 140, bottom: 284 };
windowEvents.emit('scroll');
flush();
assert.notEqual(snapshot(), initial, 'the wave continues as the page moves');
const beforePointer = snapshot();
const readsBeforePointer = layoutReads;
for (let i = 0; i < 12; i++) windowEvents.emit('pointermove', { pointerType: 'mouse', clientX: 400, clientY: 148 });
assert.equal(layoutReads, readsBeforePointer, 'pointer events do not force layout before the next frame');
assert.equal(queue.length, 1, 'rapid pointer events coalesce into one frame');
flush();
assert.notEqual(snapshot(), beforePointer, 'the pointer bends the wave');
motion.matches = true;
motion.emit('change');
flush();
assert.equal(queue.length, 0, 'reduced motion stops the animation loop');
const still = snapshot();
rect = { ...rect, top: 210, bottom: 354 };
windowEvents.emit('scroll');
windowEvents.emit('pointermove', { pointerType: 'mouse', clientX: 200, clientY: 230 });
flush();
assert.equal(snapshot(), still, 'reduced motion does not react to scroll or pointer');
observer.setVisible(false);
flush();
assert.equal(queue.length, 0, 'an off-screen seam does not keep animating');
const count = renders.length;
windowEvents.emit('resize');
flush();
assert.equal(renders.length, count, 'off-screen seams are not redrawn');
rect = { left: 0, right: 360, top: 100, bottom: 212, width: 360, height: 112 };
observer.setVisible(true);
flush();
assert.equal(canvas.width, 360, 'the canvas follows a narrow viewport');
assert.equal(canvas.height, 112, 'the canvas fits the seam');
assert.ok(renders.at(-1).length > 20, 'the still field is visible at mobile width');
for (const dark of [false, true]) {
  scheme.matches = dark;
  element.classList.contains = name => name === 'tape-seam--to-bentos';
  run(env);
  observer.setVisible(true);
  flush();
  const [, { width, height, data }] = renders.at(-1).find(entry => entry[0] === 'water');
  const pixel = (x, y) => Array.from(data.subarray((y * width + x) * 4, (y * width + x + 1) * 4));
  const paper = dark ? [11, 10, 26, 255] : [251, 250, 255, 255];
  for (let x = 0; x < width; x++) {
    assert.deepEqual(pixel(x, 0), paper, 'the sky meets the page');
    assert.deepEqual(pixel(x, height - 1), [0, 9, 61, 255], 'the sea meets Bentos');
    let blended = false;
    for (let y = 1; y < height - 1; y++) {
      const red = data[(y * width + x) * 4];
      if (red > 0 && red < paper[0]) blended = true;
    }
    assert.ok(blended, 'a soft shoreline crosses every column');
  }
  assert.ok(renders.at(-1).length > 100, 'the wave is drawn in characters');

  element.classList.contains = name => name === 'tape-seam--from-bentos';
  run(env);
  observer.setVisible(true);
  flush();
  const exit = renders.at(-1);
  assert.ok(!exit.some(entry => entry[0] === 'water'), 'there is only one wave above Bentos');
  const { stops } = exit.find(entry => entry[0] === 'background')[1];
  assert.equal(stops[0][1], '#00093d');
  assert.equal(stops.at(-1)[1], dark ? '#0b0a1a' : '#fbfaff');
  assert.ok(exit.length > 40, 'the lower gradient carries ASCII texture');

  element.classList.contains = name => name === 'tape-seam--contact';
  run(env);
  observer.setVisible(true);
  flush();
  const colors = new Set(renders.at(-1).map(entry => entry[3]));
  assert.ok(colors.size >= 2, 'two threads cross before Contact');
}

// Compare equal times with and without a pointer. Moving the page alone must not
// change the phase abruptly, and the pointer must move the actual colour boundary.
function boundaryWithPointer(usePointer, scroll) {
  const eventsForPage = events();
  const motionSetting = { matches: false, addEventListener() {} };
  let bounds = { left: 0, right: 800, top: 300, bottom: 444, width: 800, height: 144 };
  let surface = [], scheduled = [];
  const context = {
    setTransform() {}, clearRect() {}, fillText() {},
    drawImage({ image: { data, width, height } }) {
      // Integrate water depth for each column, including the overturned lip.
      surface = Array.from({length: width}, (_, x) => {
        let water = 0;
        for (let y = 0; y < height; y++) water += 1 - data[(y * width + x) * 4] / 251;
        return water * bounds.height / height;
      });
    },
  };
  const transitionCanvas = { getContext: () => context };
  const seam = { classList: { contains: name => name === 'tape-seam--to-bentos' }, querySelector: () => transitionCanvas, getBoundingClientRect: () => bounds };
  const page = { hidden: false, documentElement: { classList: { contains: () => false } }, querySelectorAll: () => [seam], addEventListener() {} };
  let io;
  class Observer { constructor(callback) { this.callback = callback; io = this; } observe() {} }
  const testEnv = {
    ...eventsForPage, window: { IntersectionObserver: Observer }, document: page, IntersectionObserver: Observer,
    MutationObserver: class { observe() {} }, innerHeight: 900, devicePixelRatio: 1,
    matchMedia: query => query.includes('any-hover') ? { ...motionSetting, matches: true } : motionSetting,
    getComputedStyle: env.getComputedStyle,
    requestAnimationFrame: callback => { scheduled.push(callback); return scheduled.length; },
  };
  const tick = time => { const callbacks = scheduled; scheduled = []; callbacks.forEach(callback => callback(time)); };
  run(testEnv);
  io.callback([{ target: seam, isIntersecting: true }]);
  tick(100);
  if (scroll) {
    bounds = { ...bounds, top: 140, bottom: 284 };
    eventsForPage.emit('scroll');
  }
  tick(170);
  if (usePointer) eventsForPage.emit('pointermove', { pointerType: 'mouse', clientX: 400, clientY: 200 });
  for (let t = 240; t <= 1080; t += 70) tick(t);
  return surface;
}
const calm = boundaryWithPointer(false, false);
assert.deepEqual(boundaryWithPointer(false, true), calm, 'scrolling does not jump the wave phase');
const disturbed = boundaryWithPointer(true, true);
const middle = calm.length / 2;
assert.ok(Math.abs(disturbed[middle] - calm[middle]) > 3, 'the pointer gently moves the colour boundary');
console.log('tape-seams: animation, scroll, pointer, reduced motion and visibility passed');
