import { test, expect } from '@playwright/test';

test('binary channel remembers its tiled hero and respects motion changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const original = page.locator('#attractor'), boxes = page.locator('.hero__binary');
  const picture = () => boxes.evaluate(el => el.toDataURL());
  await page.keyboard.press('3');
  await expect(boxes).toBeVisible();
  await expect(original).toBeHidden();
  await expect(page.locator('.hero__params')).toBeHidden();
  await expect(page.locator('.hero__bits')).toHaveText('00 01 10 11');
  await page.reload();
  await expect(boxes).toBeVisible();
  const frozen = await picture();
  await page.waitForTimeout(200);
  expect(await picture()).toBe(frozen);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(picture).not.toBe(frozen);
  await page.locator('[data-channel="pl"]').click();
  await expect(original).toBeVisible();
  await expect(boxes).toBeHidden();
  await expect(page.locator('.hero__bits')).toBeHidden();
  await expect(page.locator('.hero__params')).toBeVisible();
  await expect(page.locator('.hero__hint')).toHaveText('Atraktor Clifforda');
});

test('Clifford plot fits beside or below the copy and AV only changes its frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const plot = page.locator('#attractor');
  const scope = page.locator('.hero__scope');
  const caption = page.locator('.hero__caption');
  for (const [width, height] of [[1440, 900], [1280, 720], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/?lang=pl');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.hero__params')).toHaveText('a −1.603 b +1.597');
    const box = await plot.boundingBox();
    const actions = await page.locator('.hero__cta').boundingBox();
    const keys = await page.locator('.footer-tape__transport').boundingBox();
    const label = await caption.boundingBox();
    if (width < 760) expect(box.y).toBeGreaterThan(actions.y + actions.height);
    else expect(box.x).toBeGreaterThan(actions.x + actions.width);
    expect(box.y + box.height).toBeLessThan(keys.y);
    expect(label.y + label.height).toBeLessThan(keys.y);
    expect(await caption.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(scope).toHaveCSS('box-shadow', 'none');
    await page.keyboard.press('0');
    await expect(scope).not.toHaveCSS('box-shadow', 'none');
    expect(await plot.boundingBox()).toEqual(box);
    await page.keyboard.press('0');
    await expect(scope).toHaveCSS('box-shadow', 'none');
  }
  await page.locator('.hero__hint').click();
  await expect(page.locator('#project-shelf #art')).toBeInViewport();
});

test('the parameter readout runs with the simulation and stops on tape pause', async ({ page }) => {
  await page.goto('/?lang=en');
  const readout = page.locator('.hero__params');
  await expect(readout).toHaveText(/a −1\.\d{3} b \+1\.\d{3}/);
  const pause = page.locator('[data-tape-action="pause"]');
  await pause.click();
  await expect(page.locator('html')).toHaveClass(/is-tape-paused/);
  const held = await readout.textContent();
  await page.mouse.move(30, 30);
  await page.waitForTimeout(450);
  await expect(readout).toHaveText(held);
  await pause.click();
  await expect(readout).not.toHaveText(held);
});

// Interrupt the first frame after one map pass. Subsequent frames keep the real
// time budget, so the renderer can complete warmup even on a slow machine.
async function instrument(page, action) {
  await page.addInitScript(action => {
    window.__heroWarmup = { calls: 0, paints: 0 };
    const raf = window.requestAnimationFrame;
    const now = performance.now.bind(performance);
    const put = CanvasRenderingContext2D.prototype.putImageData;
    CanvasRenderingContext2D.prototype.putImageData = function (...args) {
      const result = put.apply(this, args);
      if (this.canvas.id === 'attractor') window.__heroWarmup.paints++;
      return result;
    };
    window.requestAnimationFrame = function (callback) {
      if (!String(callback).includes('steady = !dirty')) return raf.call(window, callback);
      return raf.call(window, time => {
        const first = window.__heroWarmup.calls === 0;
        let clockCalls = 0;
        if (first) performance.now = () => now() + (clockCalls++ ? 100 : 0);
        try { callback(time); } finally { if (first) performance.now = now; }
        window.__heroWarmup.calls++;
        if (window.__heroWarmup.calls === 1) {
          if (action === 'pause') { document.documentElement.classList.add('is-tape-paused'); document.dispatchEvent(new CustomEvent('tape-pause-change', { detail: { paused: true } })); }
          if (action === 'scroll') window.scrollTo(0, document.documentElement.scrollHeight);
        }
      });
    };
  }, action);
}

async function counts(page) { return page.evaluate(() => ({ ...window.__heroWarmup })); }

for (const action of ['pause', 'scroll']) {
  test(`interrupted attractor warmup resumes after ${action}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await instrument(page, action);
    await page.goto('/?lang=en');
    await expect.poll(async () => (await counts(page)).calls).toBeGreaterThan(0);
    if (action === 'pause') await expect(page.locator('html')).toHaveClass(/is-tape-paused/);
    else await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(900);
    // Give IntersectionObserver time to settle before comparing work.
    await page.waitForTimeout(150);
    const stopped = await counts(page);
    await page.waitForTimeout(200);
    expect(await counts(page)).toEqual(stopped);
    if (action === 'pause') await page.evaluate(() => { document.documentElement.classList.remove('is-tape-paused'); document.dispatchEvent(new CustomEvent('tape-pause-change', { detail: { paused: false } })); });
    else await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await counts(page)).calls).toBeGreaterThan(stopped.calls);
    await expect.poll(async () => (await counts(page)).paints).toBeGreaterThan(stopped.paints);
    const canvas = page.locator('#attractor');
    const picture = await canvas.evaluate(el => el.toDataURL());
    await page.waitForTimeout(250);
    expect(await canvas.evaluate(el => el.toDataURL())).toBe(picture);
  });
}

test('theme and resize during paused warmup produce the new static picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await instrument(page, 'pause');
  await page.goto('/?lang=en');
  await expect(page.locator('html')).toHaveClass(/is-tape-paused/);
  await page.evaluate(() => document.documentElement.dataset.theme = 'light');
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.waitForTimeout(250);
  const before = await counts(page);
  await page.evaluate(() => { document.documentElement.classList.remove('is-tape-paused'); document.dispatchEvent(new CustomEvent('tape-pause-change', { detail: { paused: false } })); });
  await expect.poll(async () => (await counts(page)).calls).toBeGreaterThan(before.calls);
  await expect.poll(async () => (await counts(page)).paints).toBeGreaterThan(before.paints);
  const canvas = page.locator('#attractor');
  const data = await canvas.evaluate(el => ({ width: el.width, height: el.height, pixel: [...el.getContext('2d').getImageData(0, 0, 1, 1).data] }));
  expect(data.width).toBe(900);
  expect(data.height).toBeGreaterThan(500);
  expect(data.pixel).toEqual([251, 250, 255, 255]);
  const picture = await canvas.evaluate(el => el.toDataURL());
  await page.waitForTimeout(250);
  expect(await canvas.evaluate(el => el.toDataURL())).toBe(picture);
});

test('extreme pointer coordinates cannot poison the running map', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
  await page.goto('/?lang=en');
  const canvas = page.locator('#attractor');
  await expect.poll(() => canvas.evaluate(el => el.width)).toBeGreaterThan(1);
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointermove', { clientX: 1000000, clientY: -1000000 })));
  await expect.poll(() => canvas.evaluate(el => {
    const pixels = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
    const colours = new Set();
    for (let i = 0; i < pixels.length; i += 256) colours.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
    return colours.size;
  }), { timeout: 6000 }).toBeGreaterThan(8);
});
