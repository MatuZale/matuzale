import { test, expect } from '@playwright/test';

async function expectProject(page, style) {
  await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', style);
  // The source is retained for cloning, while the selected cover is shown on the shelf.
  await expect(page.locator('#tape-player-cover')).toBeHidden();
  await expect(page.locator(`#project-shelf .tape-showcase.is-open .tape-cover--${style}`)).toBeVisible();
}

test('standby and power keep the TV available without a cassette', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const player = page.locator('#project-player');
  const power = player.locator('.tape-player__power');
  await expect(player).toBeVisible();
  await expect(player).toHaveClass(/is-off/);
  await expect(player.locator('#tape-player-screen')).toHaveAttribute('aria-label', 'TV off. Select a tape to explore projects');
  await expect(player.locator('#tape-player-screen')).toHaveText('');
  await expect(player.locator('#tape-player-screen')).toHaveCSS('background-color', 'rgb(8, 10, 12)');
  await expect(player.locator('.tape-player__close')).toBeDisabled();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
  await power.click();
  await expect(player).not.toHaveClass(/is-off/);
  await expect(player.locator('.tape-static')).toBeVisible();
  await expect(power).toHaveAttribute('aria-pressed', 'true');
  await power.click();
  await expect(player).toHaveClass(/is-off/);
  await expect(player.locator('.tape-static')).toHaveCount(0);
  await expect(player.locator('#tape-player-screen')).toHaveText('');
  await page.keyboard.press('2');
  await expect(player.locator('#tape-player-screen')).toHaveAttribute('aria-label', 'Telewizor wyłączony. Wybierz kasetę, aby poznać projekty');
  await expect(power).toHaveAttribute('aria-label', 'Włącz telewizor');
  await page.keyboard.press('1');
  await expect(player.locator('#tape-player-screen')).toHaveAttribute('aria-label', 'TV off. Select a tape to explore projects');
});

test('cabinet keeps its controls outside the tube on desktop and phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1280, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?lang=en');
    const geometry = await page.locator('.tape-player__tv').evaluate(tv => {
      const screen = tv.querySelector('.tape-player__screen').getBoundingClientRect();
      const controls = tv.querySelector('.tape-player__controls').getBoundingClientRect();
      const glass = getComputedStyle(tv, '::after');
      return { screen: { right: screen.right, bottom: screen.bottom, width: screen.width, height: screen.height },
        controls: { left: controls.left, top: controls.top },
        glassWidth: parseFloat(glass.width), glassHeight: parseFloat(glass.height),
        overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(Math.abs(geometry.glassWidth - geometry.screen.width)).toBeLessThan(2);
    expect(Math.abs(geometry.glassHeight - geometry.screen.height)).toBeLessThan(2);
    expect(geometry.overflow).toBe(0);
    if (width > 1000) expect(geometry.controls.left).toBeGreaterThan(geometry.screen.right);
    else expect(geometry.controls.top).toBeGreaterThan(geometry.screen.bottom);
    await page.locator('.project-tape--kodlab').evaluate(el => el.click());
    await expect(page.locator('#tape-player-screen')).toHaveAttribute('data-project', 'kodlab');
    await expect(page.locator('.tape-player__power')).toBeEnabled();
  }
});

test('phone transport yields to the TV panel without hiding keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 844 });
  await page.goto('/?lang=en');
  const root = page.locator('html');
  const transport = page.locator('.footer-tape__transport');
  const key = transport.locator('[data-tape-action="pause"]');
  await key.focus();
  await page.locator('.tape-player__controls').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(key).toBeFocused();
  await expect(root).not.toHaveClass(/tv-controls-on-screen/);
  await expect(transport).toHaveCSS('visibility', 'visible');
  await page.locator('.tape-player__power').evaluate(el => el.focus({ preventScroll: true }));
  await expect(root).toHaveClass(/tv-controls-on-screen/);
  await expect(transport).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('.tape-player__power')).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(root).not.toHaveClass(/tv-controls-on-screen/);
  await expect(transport).toHaveCSS('visibility', 'visible');
});

test('channel dial selects tapes with the keyboard and stays in sync with the shelf and transport', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const tuner = page.locator('#tape-tuner');
  const screen = page.locator('#tape-player-screen');
  const player = page.locator('#project-player');
  await expect(tuner).toHaveValue('0');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'No cassette');
  await expect(tuner).toHaveAttribute('max', '15');
  await tuner.focus();
  await page.keyboard.press('ArrowRight');
  await expect(tuner).toBeFocused();
  await expect(tuner).toHaveValue('1');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'Channel 01: BENTOS');
  await expect(screen).toHaveAttribute('data-project', 'bentos');
  await page.keyboard.press('ArrowRight');
  await expect(tuner).toBeFocused();
  await expect(tuner).toHaveValue('2');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'Channel 02: KODLAB');
  await expect(screen).toHaveAttribute('data-project', 'kodlab');

  await page.locator('.project-tape--art').evaluate(el => el.click());
  await expect(tuner).toHaveValue('4');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'Channel 05: ATTRACTORS');
  await player.locator('.tape-player__close').evaluate(el => el.click());
  await expect(tuner).toHaveValue('0');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'No cassette');
  await expect(screen.locator('.tape-static')).toBeVisible();

  await tuner.focus();
  await page.keyboard.press('ArrowRight');
  await expect(screen).toHaveAttribute('data-project', 'bentos');
  await page.keyboard.press('Home');
  await expect(tuner).toBeFocused();
  await expect(tuner).toHaveValue('0');
  await expect(screen.locator('.tape-static')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await player.locator('.tape-player__power').evaluate(el => el.click());
  await expect(player).toHaveClass(/is-off/);
  await expect(tuner).toHaveValue('0');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'No cassette');
});

test('channel dial tracks the AV game tape and keeps focus after the game loads', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const tuner = page.locator('#tape-tuner');
  const screen = page.locator('#tape-player-screen');
  await page.locator('.project-tape--art').evaluate(el => el.click());
  await expect(tuner).toHaveValue('4');
  await page.locator('[data-av]').evaluate(el => el.click());
  await expect(page.locator('html')).toHaveClass(/is-crt/);
  await expect(tuner).toHaveAttribute('max', '16');
  await expect(tuner).toHaveValue('5');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'Channel 05: ATTRACTORS');
  await tuner.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tuner).toHaveValue('4');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'Channel 04: SPACEWAR!');
  await expect(screen).toHaveAttribute('data-project', 'spacewar');
  await expect(screen.locator('.sw-embed canvas')).toBeVisible();
  await expect(tuner).toBeFocused();
  await page.locator('[data-av]').evaluate(el => el.click());
  await expect(page.locator('html')).not.toHaveClass(/is-crt/);
  await expect(tuner).toHaveAttribute('max', '15');
  await expect(tuner).toHaveValue('0');
  await expect(tuner).toHaveAttribute('aria-valuetext', 'No cassette');
  await expect(screen.locator('.tape-static')).toBeVisible();
});

test('selecting and changing tapes plays projects on the TV', async ({ page }) => {
  await page.goto('/?lang=pl');
  const shelf = page.locator('#project-shelf');
  const player = page.locator('#project-player');
  await expect(shelf.locator('.project-tape')).toHaveCount(15);
  await expect(shelf.locator('.project-tape').last()).toHaveId('art');
  const kodlab = shelf.getByRole('button', { name: /^Kodlab:/ });
  await kodlab.click();
  await expect(player).toBeVisible();
  await expectProject(page, 'kodlab');
  await expect(player).toContainText('Prywatne repozytorium', { ignoreCase: true });
  await expect(kodlab).toHaveAttribute('aria-expanded', 'true');
  await shelf.locator('#art').click();
  await expect(kodlab).toHaveAttribute('aria-expanded', 'false');
  await expectProject(page, 'art');
  await expect(player.locator('.tape-art-preview--art img')).toBeVisible();
  const galleryLink = player.locator('[data-deck-open]');
  const background = page.locator('main#main');
  await expect(background).toBeVisible();
  await galleryLink.click();
  const gallery = page.locator('dialog.deck');
  await expect(gallery).toBeVisible();
  await expect(background).toBeHidden();
  await expect(gallery.locator('.deck__close')).toBeFocused();
  await gallery.locator('.deck__close').click();
  await expect(gallery).toBeHidden();
  await expect(background).toBeVisible();
  await expect(player).toBeVisible();
  await expect(galleryLink).toBeFocused();
  await player.locator('.tape-player__close').click();
  await expect(player).toBeVisible();
  await expect(player.locator('.tape-static')).toBeVisible();
  await expect(shelf.locator('#art')).toBeFocused();
  await kodlab.click();
  await expectProject(page, 'kodlab');
  await page.keyboard.press('Escape');
  await expect(player.locator('.tape-static')).toBeVisible();
  await expect(kodlab).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(player).toHaveClass(/is-off/);
  await expect(kodlab).toBeFocused();
});

test('projects remain readable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('#project-cards')).toBeVisible();
  await expect(page.locator('#project-cards').getByRole('heading', { name: 'Kodlab' })).toBeVisible();
  await expect(page.locator('#art')).toBeVisible();
  await context.close();
});

test('an open project follows the selected language', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  const player = page.locator('#project-player');
  await expect(player.locator('.tape-summary')).toContainText('A personal web and CS learning lab');
  await page.keyboard.press('2');
  await expect(player.locator('.tape-summary')).toContainText('Własne laboratorium');
  await page.keyboard.press('1');
  await expect(player.locator('.tape-summary')).toContainText('A personal web and CS learning lab');
});

test('eject can be interrupted by selecting another tape', async ({ page }) => {
  await page.goto('/?lang=en');
  const shelf = page.locator('#project-shelf');
  const player = page.locator('#project-player');
  const kodlab = shelf.getByRole('button', { name: /^Kodlab:/ });
  await kodlab.click();
  await expectProject(page, 'kodlab');
  await page.evaluate(() => {
    document.querySelector('.tape-player__close').click();
    document.querySelector('#art').click();
  });
  await expectProject(page, 'art');
  await page.waitForTimeout(400);
  await expect(player).toBeVisible();
  await expect(shelf.locator('#art')).toHaveAttribute('aria-expanded', 'true');
  await expect(kodlab).toHaveAttribute('aria-expanded', 'false');
});

test('eject remains usable with reduced motion and tape paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const player = page.locator('#project-player');
  const kodlab = page.getByRole('button', { name: /^Kodlab:/ });
  await kodlab.click();
  await player.locator('.tape-player__close').click();
  await expect(player.locator('.tape-static')).toBeVisible();
  await expect(player).toBeVisible();
  await player.locator('.tape-player__power').click();
  await expect(player).toHaveClass(/is-off/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => document.documentElement.classList.add('is-tape-paused'));
  await kodlab.click();
  await expect(player).toBeVisible();
  await player.locator('.tape-player__close').click();
  await expect(player.locator('.tape-static')).toBeVisible();
  await expect(player).toBeVisible();
  await player.locator('.tape-player__power').click();
  await expect(player).toHaveClass(/is-off/);
});

test('TV keeps its dimensions and contains each project without scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const shelf = page.locator('#project-shelf');
  const player = page.locator('#project-player');
  const screen = page.locator('#tape-player-screen');
  const tapes = shelf.locator('.project-tape');
  let size;
  const tapeCount = await tapes.count();
  for (let i = 0; i < tapeCount; i++) {
    await tapes.nth(i).click();
    await expect(player).toHaveClass(i === 0 ? /is-playing/ : /is-changing/);
    const dimensions = await screen.evaluate(el => ({ width: el.clientWidth, height: el.clientHeight, scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight }));
    if (!size) size = { width: dimensions.width, height: dimensions.height };
    expect({ width: dimensions.width, height: dimensions.height }).toEqual(size);
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width);
    expect(dimensions.scrollHeight).toBeLessThanOrEqual(dimensions.height);
  }
  await expect(player.locator('.tape-art-preview--art img')).toBeVisible();
  await expect(screen.locator('[data-deck-open]')).toBeVisible();
});

test('attractor artwork tilts and returns when the pointer leaves', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.locator('#project-shelf #art').click();
  const picture = page.locator('.tape-art-preview--art');
  await picture.scrollIntoViewIfNeeded();
  await picture.hover({ position: { x: 30, y: 30 } });
  await expect(picture).toHaveClass(/is-print-holo-active/);
  await expect.poll(() => picture.evaluate(el => el.style.getPropertyValue('--print-tilt-y'))).not.toBe('');
  // A trailing scroll event must not extinguish the foil while the pointer is
  // still on the artwork (for example after a smooth scroll settles).
  await page.evaluate(() => window.dispatchEvent(new Event('scroll')));
  await expect(picture).toHaveClass(/is-print-holo-active/);
  await page.mouse.move(1, 1);
  await expect(picture).not.toHaveClass(/is-print-holo-active/);
});

test('hidden station ident returns control and cancels on tape change', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const shelf = page.locator('#project-shelf');
  const player = page.locator('#project-player');
  const screen = page.locator('#tape-player-screen');
  const ident = player.locator('.tape-ident');
  await shelf.getByRole('button', { name: /^Kodlab:/ }).click();
  await player.getByRole('button', { name: 'Play hidden VHS ident' }).click();
  await expect(ident).toBeVisible();
  await expect(screen).toHaveAttribute('inert', '');
  await expect(ident).toBeHidden({ timeout: 4000 });
  await expect(screen).not.toHaveAttribute('inert', '');
  await player.getByRole('button', { name: 'Play hidden VHS ident' }).click();
  await shelf.locator('#art').click();
  await expect(ident).toBeHidden();
  await expect(screen).not.toHaveAttribute('inert', '');
  await player.getByRole('button', { name: 'Play hidden VHS ident' }).click();
  await player.locator('.tape-player__close').click();
  await expect(player.locator('.tape-static')).toBeVisible();
  await expect(player).toBeVisible();
  await expect(screen).not.toHaveAttribute('inert', '');
  await expect(ident).toBeHidden();
  await player.locator('.tape-player__power').click();
  await expect(player).toHaveClass(/is-off/);
});

test('selecting a tape does not move the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const kodlab = page.getByRole('button', { name: /^Kodlab:/ });
  await kodlab.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await kodlab.click();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await expect(page.locator('#project-player')).toBeVisible();
});

test('the shelf offers a link to the current channel without moving the tapes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?lang=pl');
  await page.locator('.hero a[href="#projects"]').click();
  const watch = page.locator('.tape-shelf__watch');
  const hint = page.locator('[data-i18n="tapes.shelfHint"]');
  const stacks = page.locator('.tape-shelf__stacks');
  const player = page.locator('#project-player');
  await expect(watch).toBeHidden();
  await expect(hint).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const top = (await stacks.boundingBox()).y;
  await page.locator('.project-tape--kodlab').click();
  await expect(hint).toBeHidden();
  await expect(watch).toBeInViewport();
  await expect(watch).toContainText('CH 02 POKAŻ NA TV');
  expect((await stacks.boundingBox()).y).toBeCloseTo(top, 0);
  await watch.click();
  await expect(player).toBeFocused();
  await expect(page.locator('#tape-player-title')).toBeInViewport();
  await page.locator('[data-channel="en"]').click();
  await page.locator('#art').evaluate(el => el.click());
  await expect(watch).toContainText('CH 05 VIEW ON TV');
  await expect(player.locator('.tape-detail')).toContainText('36 cards');
  await player.locator('.tape-player__close').evaluate(el => el.click());
  await expect(watch).toBeHidden();
  await expect(hint).toBeVisible();
});

test('all projects fit the TV at phone sizes in both languages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const lang of ['en', 'pl']) {
      await page.goto(`/?lang=${lang}`);
      await page.evaluate(() => document.fonts.ready);
      const results = await page.evaluate(() => {
        const screen = document.querySelector('#tape-player-screen');
        return [...document.querySelectorAll('#project-shelf .project-tape')].map(button => {
          button.click();
          const bounds = screen.getBoundingClientRect();
          const clipped = [...screen.querySelectorAll('.badge, h3, .tape-summary, .tape-detail, .card__links a, figure')].some(el => {
            if (getComputedStyle(el).display === 'none' || el.hidden) return false;
            const box = el.getBoundingClientRect();
            return box.left < bounds.left - 1 || box.right > bounds.right + 1 || box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1;
          });
          return { clipped, overflow: screen.scrollHeight > screen.clientHeight || screen.scrollWidth > screen.clientWidth };
        });
      });
      expect(results).toHaveLength(15);
      expect(results.filter(result => result.clipped || result.overflow)).toEqual([]);
    }
  }
});

test('five-colour glow follows hover, not selection, and respects reduced motion', async ({ page }) => {
  await page.goto('/?lang=en');
  const tape = page.getByRole('button', { name: /^Kodlab:/ });
  await tape.hover();
  await expect.poll(() => tape.evaluate(el => getComputedStyle(el).animationName)).toBe('tape-halo-turn');
  // Sample the actual CSS animation at two points. A wall-clock sleep can
  // observe the same rendered frame twice on a software-rendered browser.
  const halo = await tape.evaluate(el => {
    const animation = el.getAnimations().find(item => item.animationName === 'tape-halo-turn');
    if (!animation) return null;
    const running = animation.playState === 'running';
    const original = animation.currentTime;
    animation.pause();
    animation.currentTime = 1000;
    const first = getComputedStyle(el).getPropertyValue('--tape-halo-angle');
    animation.currentTime = 3000;
    const second = getComputedStyle(el).getPropertyValue('--tape-halo-angle');
    animation.currentTime = original;
    if (running) animation.play();
    return { running, first, second };
  });
  expect(halo?.running).toBe(true);
  expect(halo.first).not.toBe(halo.second);
  await tape.click();
  await page.mouse.move(1, 1);
  await expect(tape).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => tape.evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  const neighbour = page.locator('.project-tape--cold');
  await neighbour.hover();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => neighbour.evaluate(el => getComputedStyle(el).animationName)).toBe('none');
});

test('Kodlab preview follows the language and theme, including the system theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  const image = page.locator('[data-kodlab-preview]');
  await expect(image).toHaveAttribute('src', 'assets/kodlab-en-light.webp');
  await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  await page.keyboard.press('2');
  await expect(image).toHaveAttribute('src', 'assets/kodlab-pl-light.webp');
  await page.locator('#theme-toggle').click();
  await expect(image).toHaveAttribute('src', 'assets/kodlab-pl-dark.webp');
  await page.keyboard.press('1');
  await expect(image).toHaveAttribute('src', 'assets/kodlab-en-dark.webp');
  await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(image).toHaveAttribute('src', 'assets/kodlab-en-dark.webp');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(image).toHaveAttribute('src', 'assets/kodlab-en-light.webp');
});

test('BENTOS keeps its own identity across themes', async ({ page }) => {
  await page.goto('/?lang=en');
  const tape = page.locator('.project-tape--bentos');
  await tape.hover();
  await expect.poll(() => tape.evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await tape.click();
  const screen = page.locator('#tape-player-screen');
  await expect(screen).toHaveAttribute('data-project', 'bentos');
  const before = await screen.evaluate(el => getComputedStyle(el).backgroundImage);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const after = await screen.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(after).toBe(before);
});

test('VHS ident moves its T-120 title and BENTOS controls remain clickable', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.locator('.project-tape--bentos').click();
  const screen = page.locator('#tape-player-screen');
  const ident = page.locator('.tape-ident');
  await page.locator('.tape-player__secret').click();
  await expect(ident).toBeVisible();
  const title = ident.locator('.tape-ident__title');
  await expect(title).toContainText('120');
  // This animation intentionally holds its title still through much of its
  // timeline. Its entry, hold and exit are checked at explicit times below.
  await expect.poll(() => title.evaluate(el => getComputedStyle(el).animationName)).toContain('ident-title');
  await page.locator('.tape-player__close').click();
  await expect(ident).toBeHidden();
  await expect(screen).not.toHaveAttribute('inert', '');
});

for (const width of [1280, 375]) {
  test(`TM ident enters from opposite sides and leaves the frame at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/?lang=en');
    await page.locator('.project-tape--kodlab').evaluate(el => el.click());
    await page.locator('.tape-player__secret').evaluate(el => el.click());
    const ident = page.locator('.tape-ident');
    await expect(ident).toBeVisible();
    const frames = await ident.evaluate(el => {
      const composition = el.querySelector('.tape-ident__composition');
      const title = el.querySelector('.tape-ident__title');
      const stripes = [...el.querySelectorAll('.tape-ident__bars i')];
      const animations = el.getAnimations({ subtree: true });
      animations.forEach(animation => animation.pause());
      return [0, 3800, 7000].map(time => {
        animations.forEach(animation => { animation.currentTime = time; });
        const frame = composition.getBoundingClientRect();
        const logo = title.getBoundingClientRect();
        const bars = stripes.map(stripe => stripe.getBoundingClientRect());
        return {
          frame: { left: frame.left, right: frame.right },
          logo: { left: logo.left, right: logo.right },
          bars: bars.map(bar => ({ left: bar.left, right: bar.right })),
        };
      });
    });
    for (const frame of [frames[0], frames[2]]) {
      // The multicolour title shadow extends 10 px beyond the text's box.
      expect(frame.logo.right + 10).toBeLessThan(frame.frame.left);
      for (const stripe of frame.bars) expect(stripe.left).toBeGreaterThan(frame.frame.right);
    }
    const middle = frames[1];
    expect(middle.logo.left).toBeGreaterThanOrEqual(middle.frame.left);
    expect(middle.logo.right).toBeLessThanOrEqual(middle.frame.right);
    for (const stripe of middle.bars) {
      expect(stripe.left).toBeLessThan(middle.frame.right);
      expect(stripe.right).toBeGreaterThan(middle.frame.left);
    }
  });
}

test('rare VHS tracking stays inside the screen and pauses safely', async ({ page }) => {
  await page.addInitScript(() => {
    const native = window.setTimeout;
    window.setTimeout = function (fn, delay, ...args) {
      return native(fn, fn?.name === 'showInterference' ? 250 : delay, ...args);
    };
  });
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  const screen = page.locator('#tape-player-screen');
  await screen.scrollIntoViewIfNeeded();
  const overlay = screen.locator('.tape-interference');
  await expect(overlay).toHaveClass(/is-tracking/, { timeout: 10000 });
  expect(await overlay.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
  await page.evaluate(() => document.documentElement.classList.add('is-tape-paused'));
  await expect(overlay).not.toHaveClass(/is-tracking/);
  await page.waitForTimeout(500);
  await expect(overlay).not.toHaveClass(/is-tracking/);
  await page.evaluate(() => document.documentElement.classList.remove('is-tape-paused'));
  await expect(overlay).toHaveClass(/is-tracking/, { timeout: 10000 });
  await page.locator('.tape-player__secret').click();
  await expect(overlay).not.toHaveClass(/is-tracking/);
  await expect(screen).toHaveAttribute('inert', '');
  await page.locator('.tape-player__close').click();
  await expect(overlay).not.toHaveClass(/is-tracking/);
  await expect(screen).not.toHaveAttribute('inert', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  await screen.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await expect(overlay).not.toHaveClass(/is-tracking/);
});

test('TM ident follows both page themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  await page.locator('.tape-player__secret').click();
  const ident = page.locator('.tape-ident__art');
  await expect(ident).toBeVisible();
  const light = await ident.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const dark = await ident.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(dark).not.toBe(light);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  expect(await ident.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(light);
});

test('still ident keeps its title readable on desktop and phone in both themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  const trigger = page.locator('.tape-player__secret');
  const ident = page.locator('.tape-ident');
  const title = ident.locator('.tape-ident__title');
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), theme);
      await trigger.evaluate(el => el.click());
      await expect(ident).toHaveClass(/is-still/);
      await expect(title).toBeVisible();
      await expect(title).toContainText('120');
      await expect(title).toHaveCSS('animation-name', 'none');
      const bounds = await ident.evaluate(el => {
        const outer = el.getBoundingClientRect();
        const text = el.querySelector('.tape-ident__title').getBoundingClientRect();
        return { left: text.left - outer.left, right: outer.right - text.right,
          top: text.top - outer.top, bottom: outer.bottom - text.bottom };
      });
      // Allow subpixel rounding, but never crop the title at the CRT's edge.
      for (const distance of Object.values(bounds)) expect(distance).toBeGreaterThanOrEqual(-1);
    }
  }
});

test('replaying a paused ident resets its timer and restores the screen', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: /^Kodlab:/ }).click();
  const pause = page.locator('[data-tape-action="pause"]');
  const trigger = page.locator('.tape-player__secret');
  const screen = page.locator('#tape-player-screen');
  const ident = page.locator('.tape-ident');
  await pause.evaluate(el => el.click());
  await trigger.evaluate(el => el.click());
  await expect(ident).toHaveClass(/is-still/);
  await expect(ident.locator('.tape-ident__title')).toBeVisible();
  await expect(screen).toHaveAttribute('inert', '');
  await page.waitForTimeout(1400);
  await trigger.evaluate(el => el.click());
  await page.waitForTimeout(1300);
  await expect(ident).toBeVisible();
  await expect(ident).toBeHidden({ timeout: 2500 });
  await expect(screen).not.toHaveAttribute('inert', '');
  await pause.evaluate(el => el.click());
  await trigger.evaluate(el => el.click());
  await expect(ident).toHaveClass(/is-running/);
  await pause.evaluate(el => el.click());
  await expect(ident).toBeHidden();
  await expect(screen).not.toHaveAttribute('inert', '');
});

test('all tape sleeves share one size and T-120 format', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  const shelf = page.locator('#project-shelf');
  await expect(shelf.locator('.project-tape')).toHaveCount(15);
  for (const width of [375, 800, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const result = await shelf.locator('.project-tape').evaluateAll(buttons => {
      const sizes = buttons.map(button => `${button.offsetWidth}x${button.offsetHeight}`);
      const formats = buttons.map(button => button.querySelector('.project-tape__format').textContent.trim());
      const last = buttons.at(-1);
      const previous = buttons.at(-2).getBoundingClientRect();
      const gap = last.getBoundingClientRect().left - previous.right;
      const tilted = getComputedStyle(last).transform !== 'none';
      const covers = buttons.map(button => {
        button.click();
        return document.querySelector('#project-player .tape-cover__format').textContent.trim();
      });
      return { sizes: [...new Set(sizes)], formats, covers, gap, tilted, lastId: last.id };
    });
    expect(result.sizes).toHaveLength(1);
    expect(result.formats.every(format => format.startsWith('T-120'))).toBe(true);
    expect(result.covers.every(format => format.startsWith('T-120'))).toBe(true);
    expect(result.lastId).toBe('art');
    expect(result.tilted).toBe(true);
    expect(result.gap).toBeGreaterThanOrEqual(0);
  }
});

test('the art tape connects the existing cards to eight fixed CRT previews offline', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=pl');
  await page.locator('.project-tape--art').evaluate(el => el.click());
  const link = page.locator('#tape-player-screen [data-library-open]');
  await expect(link).toHaveText('Wideoteka');
  await link.click();
  const library = page.frameLocator('.mz-collections iframe');
  await expect(library.locator('#grid button')).toHaveCount(8);
  let fixed;
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await library.locator('#dots button').nth(n-1).click();
    await library.locator('#open').click();
    await expect(library.locator('.media:is(.analogue, .scan-only)')).toBeVisible();
    await expect(library.locator('#crt, video[src], iframe')).toHaveCount(0);
    await expect(library.locator('.piano button:disabled')).toHaveCount(4);
    await expect(library.locator('#yt-out')).toBeVisible({ visible: [1,2,3,4,7,8].includes(n) });
    const panel = await library.locator('#eject').boundingBox();
    if (!fixed) fixed = panel;
    expect(panel).toEqual(fixed);
    await library.locator('#eject').click();
  }
  await library.locator('header [data-cards]').click();
  await expect(page.locator('.deck .tcard')).toHaveCount(36);
  await page.locator('.deck__library').click();
  await library.locator('a.brand').click();
  await expect(link).toBeFocused();
});

test('YouTube transport follows the player and locks on embedding errors', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/wideoteka.html');
  await expect(page.locator('#grid button')).toHaveCount(8);
  await expect(page.locator('script[src*="youtube"], #tube iframe')).toHaveCount(0);
  // Model YouTube's asynchronous events without contacting it from the test server.
  await page.evaluate(() => {
    window.YT = { Player: class {
      constructor(node, { events, videoId, playerVars }) {
        window.player = this;
        this.events = events;
        this.videoId = videoId;
        this.state = -1;
        this.time = playerVars.start;
        this.seeks = [];
        node.replaceWith(document.createElement('iframe'));
        queueMicrotask(() => events.onReady({ target: this }));
      }
      getDuration() { return this.state === -1 ? 0 : this.videoId === 'YAM4y_5lz_w' ? 3600 : 240; }
      getCurrentTime() { return this.time; }
      getPlayerState() { return this.state; }
      change(state) {
        this.state = state;
        this.events.onStateChange({ target: this, data: state });
      }
      playVideo() { this.change(1); }
      pauseVideo() { this.change(2); }
      seekTo(time) { this.seeks.push(time); this.time = time; }
      setVolume(level) { this.level = level; }
      isMuted() { return this.muted; }
      mute() { this.muted = true; }
      unMute() { this.muted = false; }
      destroy() { this.destroyed = true; }
    }};
  });
  const open = async n => {
    await page.locator('#dots button').nth(n-1).click();
    await page.locator('#open').click();
    await expect(page.locator('#tube iframe')).toBeVisible();
    await expect(page.locator('#play')).toBeDisabled();
  };
  await open(4);
  expect(await page.evaluate(() => [window.player.videoId, window.player.time])).toEqual(['p64ENdqLyQU', 3]);
  await page.evaluate(() => window.player.change(5));
  await expect(page.locator('#total')).toHaveText(/,\d%$/);
  await page.locator('#volume').press('Home');
  expect(await page.evaluate(() => window.player.muted)).toBe(true);
  await page.locator('#play').click();
  await expect(page.locator('#elapsed')).toHaveText('00:03');
  await page.evaluate(() => { window.player.time = 68; });
  await expect(page.locator('#elapsed')).toHaveText('01:08');
  await page.locator('#pause').click();
  await page.locator('#reel-right').hover();
  await page.mouse.down();
  await expect(page.locator('#reel-right')).toHaveClass(/turning/);
  await expect(page.locator('#elapsed')).not.toHaveText('01:08');
  expect(await page.evaluate(() => window.player.seeks.length)).toBe(0);
  await page.mouse.up();
  expect(await page.evaluate(() => window.player.seeks.length)).toBe(1);
  await expect(page.locator('#pause')).toHaveClass(/down/);
  const position = await page.locator('#eject').boundingBox();
  await page.locator('#eject').click();
  await expect(page.locator('#tube iframe')).toHaveCount(0);
  expect(await page.evaluate(() => window.player.destroyed)).toBe(true);
  await open(8);
  expect(await page.evaluate(() => window.player.videoId)).toBe('YAM4y_5lz_w');
  await page.evaluate(() => window.player.change(5));
  await expect(page.locator('#total')).toHaveText('1:00:00');
  await expect(page.locator('#reel-left')).toBeHidden();
  await expect(page.locator('#reel-right')).toBeHidden();
  await page.locator('#eject').click();
  await open(3);
  await page.evaluate(() => window.player.events.onError({ data: 150 }));
  await expect(page.locator('#tube iframe')).toHaveCount(0);
  await expect(page.locator('.piano button:disabled')).toHaveCount(4);
  await expect(page.locator('#mode')).toHaveText('Tylko YouTube');
  await expect(page.locator('#yt-out')).toHaveAttribute('href', /ekkTgy4-nQY/);
  expect(await page.locator('#eject').boundingBox()).toEqual(position);
});

test('KASANE opens a disc instead of reels and leaves tape inspection intact', async ({page}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/wideoteka.html?lang=pl#kasane');
  await expect(page.locator('#name')).toHaveText('KASANE');
  await expect(page.locator('#yt-main')).toHaveAttribute('href', /YAM4y_5lz_w/);
  await page.locator('#explode').click();
  await expect(page.locator('#parts-map')).toHaveClass(/ready/);
  await page.keyboard.press('3');
  await expect(page.locator('#part-title')).toContainText('Płyta');
  await expect(page.locator('#wind-trial')).toBeHidden();
  await page.locator('#assemble').click();
  await expect(page.locator('.service')).toBeHidden();
  await page.locator('#next').click();
  await expect(page.locator('#name')).toHaveText('Iryzacja');
  await page.locator('#explode').click();
  await expect(page.locator('#parts-map')).toHaveClass(/ready/);
  await page.keyboard.press('3');
  await expect(page.locator('#part-title')).toContainText('Szpule');
  await expect(page.locator('#wind-trial')).toBeVisible();
});
