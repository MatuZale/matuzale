import { test, expect } from '@playwright/test';

// Observe the actual layout after resize/selection observers have run. Geometry
// alone can miss a neighbour covered by the selected sleeve, so also hit-test it.
async function shelfFit(shelf) {
  return shelf.evaluate(async shelf => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const bounds = shelf.getBoundingClientRect();
    const buttons = [...shelf.querySelectorAll('.tape-shelf__stacks .project-tape:not(.is-presented)')];
    const clipped = [], blocked = [];
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      if (box.left < bounds.left - 1 || box.right > bounds.right + 1) clipped.push(button.id || button.className);
      const reachable = [.15, .35, .5, .65, .85].some(x => [.25, .5, .75].some(y => {
        const px = box.left + box.width * x, py = box.top + box.height * y;
        if (px < 0 || px >= innerWidth || py < 0 || py >= innerHeight) return false;
        const hit = document.elementFromPoint(px, py);
        return hit === button || button.contains(hit);
      }));
      if (!reachable) blocked.push(button.id || button.className);
    }
    const cover = shelf.querySelector('.tape-showcase.is-open .tape-showcase__front')?.getBoundingClientRect();
    return { clipped, blocked, overflow: document.documentElement.scrollWidth - innerWidth,
      coverFits: !cover || (cover.left >= bounds.left && cover.right <= bounds.right) };
  });
}

for (const width of [1024, 1100, 1280]) {
  test(`sleeves keep their proportions and align above the spines at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?lang=en');
    const shelf = page.locator('#project-shelf');
    await shelf.scrollIntoViewIfNeeded();
    expect(await shelfFit(shelf)).toEqual({ clipped: [], blocked: [], overflow: 0, coverFits: true });
    for (const key of ['bentos', 'kodlab', 'agent', 'art', 'cold', 'finance', 'cloud', 'sound', 'nbody', 'orbitals', 'physics', 'quantum', 'ww', 'box-field', 'nori']) {
      await shelf.locator(`.project-tape--${key}`).evaluate(el => el.click());
      await expect(shelf.locator('.tape-showcase.is-open')).toHaveCount(1);
      expect(await shelfFit(shelf), `Open ${key} must leave every other spine reachable`).toEqual({ clipped: [], blocked: [], overflow: 0, coverFits: true });
      const geometry = await shelf.locator('.tape-showcase.is-open').evaluate(scene => {
        const frontElement = scene.querySelector('.tape-showcase__front');
        const front = frontElement.getBoundingClientRect();
        const cover = scene.querySelector('.tape-cover').getBoundingClientRect();
        const frame = scene.getBoundingClientRect();
        const title = scene.querySelector('.tape-cover__title').getBoundingClientRect();
        const foot = scene.querySelector('.tape-cover__foot').getBoundingClientRect();
        const art = scene.querySelector('.tape-cover__art').getBoundingClientRect();
        const subtitle = scene.querySelector('.tape-cover__subtitle').getBoundingClientRect();
        const matrix = new DOMMatrixReadOnly(getComputedStyle(frontElement).transform);
        return { width: frontElement.offsetWidth, height: frontElement.offsetHeight,
          lift: frame.top - front.top, titleBottom: title.bottom, subtitleBottom: subtitle.bottom,
          footTop: foot.top, artTop: art.top, artBottom: art.bottom, artLeft: art.left,
          artRight: art.right, coverTop: cover.top, coverBottom: cover.bottom,
          coverLeft: cover.left, coverRight: cover.right, turn: matrix.m13,
          spine: frontElement.dataset.spine };
      });
      expect(geometry.width / geometry.height).toBeCloseTo(184 / 328, 2);
      expect(geometry.lift).toBeGreaterThan(10);
      expect(geometry.titleBottom).toBeLessThan(geometry.footTop);
      expect(geometry.subtitleBottom).toBeLessThan(geometry.footTop);
      expect(Math.abs(geometry.artTop - geometry.coverTop)).toBeLessThan(2);
      expect(Math.abs(geometry.artBottom - geometry.coverBottom)).toBeLessThan(2);
      expect(Math.abs(geometry.artLeft - geometry.coverLeft)).toBeLessThan(2);
      expect(Math.abs(geometry.artRight - geometry.coverRight)).toBeLessThan(2);
      expect(Math.abs(geometry.turn)).toBeGreaterThan(.05);
      expect(geometry.spine).toBeTruthy();
    }
  });
}

for (const mode of ['light', 'dark']) {
  test(`moving spines retain their printed accents in ${mode} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode });
    await page.goto('/?lang=en');
    await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), mode);
    for (const key of ['kodlab', 'agent']) {
      await page.locator(`.project-tape--${key}`).evaluate(el => el.click());
      const matching = await page.evaluate(key => {
        const source = document.querySelector(`.project-tape--${key}`);
        const replica = [...document.querySelectorAll('.tape-showcase')].find(item => item.source === source);
        const properties = ['background-image', 'background-color', 'border-top-width', 'border-top-style', 'border-top-color', 'color', 'font-size', 'letter-spacing', 'order'];
        const copies = replica.querySelectorAll('.tape-showcase__replica *');
        return [...source.querySelectorAll('*')].map((child, index) => {
          const original = getComputedStyle(child), copy = getComputedStyle(copies[index]);
          return properties.map(property => [original.getPropertyValue(property), copy.getPropertyValue(property)]);
        }).flat();
      }, key);
      for (const [original, copy] of matching) expect(copy).toBe(original);
      // Begin putting this sleeve back while the other one comes forward. The
      // closing copy must carry the same top stripe throughout the handover.
      await page.locator(`.project-tape--${key === 'kodlab' ? 'agent' : 'kodlab'}`).evaluate(el => el.click());
      await expect(page.locator(`.project-tape--${key}`)).toHaveClass(/is-presented/);
      const stripe = await page.evaluate(key => {
        const source = document.querySelector(`.project-tape--${key}`);
        const replica = [...document.querySelectorAll('.tape-showcase')].find(item => item.source === source);
        const label = getComputedStyle(source.querySelector('.project-tape__label'));
        const moving = getComputedStyle(replica.querySelector('.project-tape__label'));
        return [label.borderTopWidth, label.borderTopColor, moving.borderTopWidth, moving.borderTopColor];
      }, key);
      expect(stripe.slice(2)).toEqual(stripe.slice(0, 2));
      expect(stripe[0]).toBe('5px');
    }
  });
}

test('replicas stay attached to moving spines during rapid changes', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.locator('#project-shelf').scrollIntoViewIfNeeded();
  const result = await page.evaluate(async () => {
    const samples = [], angles = [];
    const rotation = element => {
      const value = getComputedStyle(element).transform;
      if (value === 'none') return 0;
      const matrix = new DOMMatrixReadOnly(value);
      return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
    };
    const keys = ['kodlab', 'agent', 'bentos', 'physics', 'art', 'cold'];
    for (const key of keys) {
      document.querySelector(`.project-tape--${key}`).click();
      await new Promise(resolve => {
        let frames = 0;
        const frame = () => {
          for (const replica of document.querySelectorAll('.tape-showcase')) {
            const box = replica.getBoundingClientRect();
            const spine = replica.source.getBoundingClientRect();
            samples.push(Math.max(Math.abs(box.left + box.width / 2 - spine.left - spine.width / 2),
              Math.abs(box.top + box.height / 2 - spine.top - spine.height / 2)));
            angles.push(Math.abs(rotation(replica.source) - rotation(replica.querySelector('.tape-showcase__replica'))));
          }
          // Observe two actual rendered frames per change, even on a slow
          // software renderer where 110 ms may contain only a single frame.
          if (++frames < 2) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
    }
    await new Promise(resolve => setTimeout(resolve, 850));
    return { samples, angles, replicas: document.querySelectorAll('.tape-showcase').length,
      hidden: document.querySelectorAll('.project-tape.is-presented').length };
  });
  expect(result.samples.length).toBeGreaterThanOrEqual(12);
  // Allow one rendered frame of motion and small rounding differences in WebKit.
  expect(Math.max(...result.samples)).toBeLessThan(8);
  expect(Math.max(...result.angles)).toBeLessThan(1);
  expect(result.replicas).toBe(1);
  expect(result.hidden).toBe(1);
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'cold');
});

for (const mode of ['reduced motion', 'tape pause']) {
  test(`rapid changes settle in place with ${mode}`, async ({ page }) => {
    if (mode === 'reduced motion') await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?lang=en');
    if (mode === 'tape pause') await page.locator('[data-tape-action="pause"]').evaluate(el => el.click());
    const result = await page.evaluate(() => {
      const deviations = [], angles = [];
      for (const key of ['kodlab', 'agent', 'bentos', 'physics', 'art', 'cold']) {
        document.querySelector(`.project-tape--${key}`).click();
        const replica = document.querySelector('.tape-showcase.is-open');
        const box = replica.getBoundingClientRect(), spine = replica.source.getBoundingClientRect();
        deviations.push(Math.max(Math.abs(box.left + box.width / 2 - spine.left - spine.width / 2),
          Math.abs(box.top + box.height / 2 - spine.top - spine.height / 2)));
        const angle = element => {
          const value = getComputedStyle(element).transform;
          if (value === 'none') return 0;
          const matrix = new DOMMatrixReadOnly(value);
          return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
        };
        angles.push(Math.abs(angle(replica.source) - angle(replica.querySelector('.tape-showcase__replica'))));
      }
      return { deviations, angles, replicas: document.querySelectorAll('.tape-showcase').length,
        hidden: document.querySelectorAll('.project-tape.is-presented').length };
    });
    expect(Math.max(...result.deviations)).toBeLessThan(4);
    expect(Math.max(...result.angles)).toBeLessThan(.1);
    expect(result.replicas).toBe(1);
    expect(result.hidden).toBe(1);
    await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'cold');
  });
}

test('a selected tape comes forward without blocking its neighbours or moving the page', async ({ page }) => {
  await page.goto('/?lang=en');
  const shelf = page.locator('#project-shelf');
  const agent = shelf.locator('.project-tape--agent');
  const kodlab = shelf.locator('.project-tape--kodlab');
  const cold = shelf.locator('.project-tape--cold');
  const showcase = shelf.locator('.tape-shelf__showcase');
  const scene = showcase.locator('.tape-showcase');
  const player = page.locator('#project-player');
  await shelf.scrollIntoViewIfNeeded();
  const scrollBefore = await page.evaluate(() => scrollY);
  const positionsBefore = await Promise.all([kodlab, cold].map(item => item.boundingBox()));
  await agent.click();
  await expect(agent).toHaveAttribute('aria-expanded', 'true');
  await expect(agent).toHaveClass(/is-presented/);
  await expect(scene).toHaveClass(/is-open/);
  await expect(showcase).toHaveAttribute('aria-hidden', 'true');
  await expect(scene.locator('.tape-showcase__front .tape-cover--agent')).toBeVisible();
  await expect(kodlab).toHaveClass(/is-parting-left/);
  await expect(cold).toHaveClass(/is-parting-right/);
  await expect(player).toBeVisible();
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'agent');
  await page.waitForTimeout(900);
  expect(Math.abs(await page.evaluate(() => scrollY) - scrollBefore)).toBeLessThanOrEqual(1);
  const positionsAfter = await Promise.all([kodlab, cold].map(item => item.boundingBox()));
  expect(positionsAfter[0].x).toBeLessThan(positionsBefore[0].x);
  expect(positionsAfter[1].x).toBeGreaterThan(positionsBefore[1].x);
  expect(await showcase.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');

  // A real click still reaches a neighbouring spine while the decoration is in front.
  await cold.click();
  await expect(cold).toHaveAttribute('aria-expanded', 'true');
  await expect(scene.locator('.tape-cover--cold')).toBeVisible();
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'cold');
  await page.locator('.tape-player__close').evaluate(el => el.click());
  await expect(cold).toHaveAttribute('aria-expanded', 'false');
  await expect(shelf.locator('.tape-showcase.is-open')).toHaveCount(0);
  await expect(page.locator('.tape-static')).toBeVisible();
  await page.locator('.tape-player__power').evaluate(el => el.click());
  await expect(player).toHaveClass(/is-off/);
});

for (const width of [375, 760, 800, 1023]) {
  test(`narrow shelf stays flat when a project is selected at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/?lang=en');
    const shelf = page.locator('#project-shelf');
    const tape = shelf.locator('.project-tape--agent');
    await shelf.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => scrollY);
    await tape.click();
    await expect(tape).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'agent');
    await expect(shelf.locator('.tape-shelf__showcase')).toBeHidden();
    await expect(shelf.locator('.project-tape')).toHaveCount(15);
    expect(Math.abs(await page.evaluate(() => scrollY) - scrollBefore)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    // The start of a centred overflowing row can be unreachable at scrollLeft=0.
    // At tablet widths, inspect both ends just as on the phone's scrolling row.
    for (const end of ['first', 'last']) {
      const tape = shelf.locator('.tape-shelf__stacks .project-tape')[end]();
      await shelf.locator('.tape-shelf__stacks').evaluate((row, end) => {
        row.scrollLeft = end === 'first' ? 0 : row.scrollWidth;
      }, end);
      const reachable = await tape.evaluate(async button => {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const row = button.parentElement.getBoundingClientRect(), box = button.getBoundingClientRect();
        return [.2, .5, .8].some(x => [.3, .5, .7].some(y => {
          const px = box.left + box.width * x, py = box.top + box.height * y;
          if (px < row.left || px > row.right || px < 0 || px >= innerWidth || py < 0 || py >= innerHeight) return false;
          const hit = document.elementFromPoint(px, py);
          return hit === button || button.contains(hit);
        }));
      });
      expect(reachable, `${end} tape is reachable at the corresponding scroll limit`).toBe(true);
    }
  });
}

test('the real spine remains keyboard operable when its 3D cover is shown', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const tape = page.locator('#project-shelf .project-tape--agent');
  await tape.focus();
  await page.keyboard.press('Enter');
  await expect(tape).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'agent');
  await page.keyboard.press('Escape');
  await expect(tape).toHaveAttribute('aria-expanded', 'false');
  await expect(tape).toBeFocused();
  await expect(page.locator('.tape-static')).toBeVisible();
});

for (const mode of ['light', 'dark']) {
  test(`visible covers and their edge neighbours receive correct clicks at 1024px in ${mode} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: mode });
    await page.goto('/?lang=en');
    await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), mode);
    const shelf = page.locator('#project-shelf');
    const screen = page.locator('#tape-player-screen');
    await shelf.scrollIntoViewIfNeeded();
    for (const [selected, neighbour] of [['bentos', 'kodlab'], ['art', 'nori'], ['art', 'box-field']]) {
      // Select the edge item without scrolling the page; the actual interactions
      // under test below use native mouse clicks on visible pixels.
      await shelf.locator(`.project-tape--${selected}`).evaluate(el => el.click());
      await expect(screen).toHaveAttribute('data-project', selected);
      const front = shelf.locator('.tape-showcase.is-open .tape-showcase__front');
      await expect(front).toBeVisible();
      const bounds = await front.boundingBox();
      await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await expect(screen).toHaveAttribute('data-project', selected);

      // Probe a few points inside the visible neighbouring spine to find a
      // real hit target; the turned front intentionally catches covered pixels.
      const point = await shelf.locator(`.project-tape--${neighbour}`).evaluate(el => {
        const box = el.getBoundingClientRect();
        for (const y of [.25, .5, .75]) for (const x of [.05, .15, .25, .4, .5, .6, .75, .85, .95]) {
          const px = box.left + box.width * x, py = box.top + box.height * y;
          if (px < 0 || px >= innerWidth || py < 0 || py >= innerHeight) continue;
          const hit = document.elementFromPoint(px, py);
          if (hit && (hit === el || el.contains(hit))) return { x: px, y: py };
        }
        return null;
      });
      expect(point, `A visible part of ${neighbour} must remain clickable`).not.toBeNull();
      await page.mouse.click(point.x, point.y);
      await expect(screen).toHaveAttribute('data-project', neighbour);
    }
  });
}

test('the selected cover follows both themes and reduced motion or pause stays usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/?lang=en');
  const shelf = page.locator('#project-shelf');
  await shelf.locator('.project-tape--kodlab').click();
  const scene = shelf.locator('.tape-showcase');
  const cover = scene.locator('.tape-cover--kodlab');
  const sourceLabel = shelf.locator('.project-tape--kodlab .project-tape__label');
  const replicaLabel = scene.locator('.tape-showcase__replica .project-tape__label');
  await expect(cover).toBeVisible();
  const light = await cover.evaluate(el => getComputedStyle(el).backgroundColor);
  const lightLabel = await replicaLabel.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await expect.poll(() => cover.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(light);
  await expect.poll(() => replicaLabel.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(lightLabel);
  expect(await replicaLabel.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(await sourceLabel.evaluate(el => getComputedStyle(el).backgroundColor));
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'kodlab');
  await page.locator('[data-tape-action="pause"]').evaluate(el => el.click());
  await shelf.locator('.project-tape--bentos').click();
  await expect(scene.locator('.tape-cover--bentos')).toBeVisible();
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'bentos');
  await page.locator('.tape-player__power').evaluate(el => el.click());
  await expect(page.locator('#project-player')).toHaveClass(/is-off/);
  await expect(shelf.locator('.tape-showcase.is-open')).toHaveCount(0);
});

test('the full AV shelf uses matching printed spines, covers and tapes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const tapes = page.locator('#project-shelf .project-tape');
  await expect(tapes).toHaveCount(15);
  await page.locator('[data-av]').evaluate(el => el.click());
  await expect(tapes).toHaveCount(16);
  const keys = await tapes.evaluateAll(async buttons => {
    const ids = [];
    for (const button of buttons) {
      const id = button.dataset.sleeve;
      const spine = getComputedStyle(button, '::after').backgroundImage;
      if (!spine.includes('/vhs/' + id + '-spine.webp')) throw new Error('Unprinted spine ' + id);
      button.click();
      const art = document.querySelector('.tape-showcase.is-open .tape-cover__art');
      if (!getComputedStyle(art).backgroundImage.includes('/vhs/' + id + '-front.webp')) {
        throw new Error('Mismatched sleeve ' + id);
      }
      ids.push(id);
    }
    await Promise.all(ids.flatMap(id => ['front', 'spine', 'tape', 'back'].map(async side => {
      const image = new Image();
      image.src = 'assets/vhs/' + id + '-' + side + '.webp';
      await image.decode();
      const width = side === 'spine' ? 45 : 184;
      if (image.naturalWidth * 328 !== image.naturalHeight * width) throw new Error('Bad proportions ' + image.src);
    })));
    return ids;
  });
  expect(new Set(keys).size).toBe(16);
  expect(keys).toContain('spacewar');
});

test('inspecting the cassette by keyboard or dragging preserves the active TV channel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=pl');
  const inspect = page.locator('.tape-shelf__inspect');
  const dialog = page.locator('#vhs-view');
  await expect(inspect).toBeHidden();
  await page.locator('.project-tape--kodlab').click();
  await inspect.press('Enter');
  await expect(dialog).toHaveAccessibleName('CH 02 / KODLAB');
  await expect(dialog.locator('form button')).toBeFocused();
  await expect(dialog.locator('.vhs-box__front')).toHaveCSS('background-image', /kodlab-front\.webp/);
  const turn = dialog.locator('[data-vhs-turn]');
  await turn.press('Enter');
  await expect(dialog.locator('.vhs-box__spine')).toBeVisible();
  await turn.press('Enter');
  await expect(dialog.locator('.vhs-box__back')).toBeVisible();
  await expect(dialog.locator('.vhs-box__front')).toBeHidden();
  await dialog.getByRole('button', { name: 'Wysuń' }).press('Enter');
  await expect(dialog.getByRole('button', { name: 'Wsuń' })).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('.vhs-box__tape')).toBeVisible();
  const { x, y } = await dialog.locator('.vhs-view__stage').boundingBox();
  await page.mouse.move(x + 115, y + 100);
  await page.mouse.down();
  await page.mouse.move(x + 335, y + 120, { steps: 6 });
  await page.mouse.up();
  await expect(dialog.locator('.vhs-box__back')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(inspect).toBeFocused();
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'kodlab');
  await expect(page.locator('.project-tape--kodlab')).toHaveAttribute('aria-expanded', 'true');
});

test.describe('touch inspection', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });

  test('the AV cassette slides out on a phone and closes back to the flat shelf', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.locator('[data-av]').evaluate(el => el.click());
    await page.locator('.project-tape--spacewar').tap();
    await page.locator('.tape-shelf__inspect').tap();
    const dialog = page.locator('#vhs-view');
    await expect(dialog).toHaveAccessibleName('CH 04 / SPACEWAR!');
    await dialog.locator('[data-vhs-pull]').tap();
    await expect(dialog.locator('[data-vhs-pull]')).toHaveAccessibleName('Slide in');
    const cassette = dialog.locator('.vhs-box__tape');
    await expect(cassette).toHaveCSS('background-image', /spacewar-tape\.webp/);
    const stage = await dialog.locator('.vhs-view__stage').boundingBox();
    const box = await cassette.boundingBox();
    expect(box.x + box.width).toBeLessThan(stage.x + stage.width);
    await dialog.locator('form button').tap();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'spacewar');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});
