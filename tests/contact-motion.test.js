import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate } from 'node:timers/promises';

// Drive the same lifecycle as the browser, with a spy in place of the painter.
const source = readFileSync(new URL('../js/contact-gates.js', import.meta.url), 'utf8');
const frames = new Map(), observers = [], times = [];
let id = 0, onResize, top = 100;
const eventTarget = () => {
  const handlers = {};
  return {
    addEventListener(name, fn) { (handlers[name] ??= []).push(fn); },
    emit(name) { for (const fn of handlers[name] || []) fn({ type: name }); },
  };
};
const flags = new Set();
const canvas = {
  ...eventTarget(), clientWidth: 450, clientHeight: 450,
  getContext: () => ({}), closest: eventTarget,
  classList: { contains: name => flags.has(name), add: name => flags.add(name) },
  getBoundingClientRect: () => ({ top, bottom: top + 450, left: 100, right: 550 }),
};
const document = {
  ...eventTarget(), hidden: false, currentScript: { src: 'https://example.test/js/contact-gates.js' },
  documentElement: { dataset: {}, classList: canvas.classList },
  querySelector: () => canvas,
};
const motion = { ...eventTarget(), matches: false };
const window = {
  ...eventTarget(), document, URL, console, innerHeight: 800, innerWidth: 1024, devicePixelRatio: 1,
  Image: class { async decode() {} },
  matchMedia: q => q.includes('reduced-motion') ? motion : { ...eventTarget(), matches: true },
  requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
  cancelAnimationFrame(key) { frames.delete(key); },
  ResizeObserver: class { constructor(cb) { onResize = cb; } observe() {} },
  MutationObserver: class { observe() {} },
  IntersectionObserver: class {
    constructor(cb) { observers.push((...values) => cb(values.map(isIntersecting => ({ isIntersecting })))); }
    observe() {}
    disconnect() {}
  },
  record(t) { times.push(t); },
};
window.window = window;
runInNewContext(source.replace(/function landscape\([^)]*\) \{/, '$& return record;'), window);
observers[0](true);
await setImmediate();
const visibility = observers[1];
const check = expected => assert.equal(frames.size, expected, 'expected ' + expected + ' animation callback(s)');
function tick(t) {
  check(1);
  const [[key, callback]] = frames;
  frames.delete(key);
  callback(t);
}
visibility(true);
tick(10);
tick(50);
assert(times.at(-1) > 0);
visibility(false, true);
check(1);
top = 900;
visibility(true, false);
check(0);
top = 100;
visibility(true);
tick(110);
flags.add('is-tape-paused');
document.emit('tape-pause-change');
onResize();
check(0);
flags.delete('is-tape-paused');
document.emit('tape-pause-change');
check(1);
document.hidden = true;
document.emit('visibilitychange');
check(0);
document.hidden = false;
document.emit('visibilitychange');
window.emit('pageshow');
check(1);
motion.matches = true;
motion.emit('change');
check(0);
motion.matches = false;
motion.emit('change');
check(1);
top = 900;
visibility(false);
top = 100;
onResize();
check(1);
top = 900;
visibility(false);
top = 100;
window.emit('pageshow');
check(1);
const time = times.at(-1);
tick(31000);
tick(31050);
assert(times.at(-1) > time && times.at(-1) - time < 0.1);
console.log('Contact: batched visibility, resize, page restore, pause, clock and reduced motion passed');
