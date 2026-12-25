import { expect, test, type Page } from '@playwright/test';

/**
 * F4 (motion.md §3.5, §6.4): under reduced motion nothing waits at opacity 0 and nothing slides.
 * /login is the public entry; /login/missing renders the not-found screen, whose content uses FadeIn.
 */
const PAGES = ['/login', '/login/missing'];

/** What is invisible because of opacity 0, and which running animations move something. */
const motionState = (page: Page) =>
  page.evaluate(() => {
    // React Native Web paints an Image as a background and keeps a transparent <img> beside it for
    // alt text and saving; that <img> is at opacity 0 by design, not waiting for an animation.
    const isRnwImageShadow = (element: Element) =>
      element instanceof HTMLImageElement &&
      element.previousElementSibling !== null &&
      getComputedStyle(element.previousElementSibling).backgroundImage.includes(
        new URL(element.src).pathname,
      );
    const atZero = [...document.querySelectorAll('body *')]
      .filter((element) => {
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (isRnwImageShadow(element)) return false;
        // The form primary's check is hidden until the form succeeds, then fades in (shared design.md 9.14):
        // it waits for an outcome, not for an animation. After success it is drawn (dash offset 0) and
        // must be seen, so only a check that is not drawn is excused.
        if (
          element.classList.contains('gd-check') &&
          element.getAttribute('stroke-dashoffset') !== '0'
        )
          return false;
        // An icon swap keeps its icons mounted and hides the ones not showing, on purpose (`GdIconSwap`). Only
        // such an item is excused: an active icon at opacity 0 is a fault.
        if (element.classList.contains('gd-icon-swap-hidden')) return false;
        const box = element.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && Number(style.opacity) === 0;
      })
      .map((element) => element.outerHTML.slice(0, 160));
    const moves = (value: unknown) =>
      typeof value === 'string' &&
      value !== 'none' &&
      !/^(translate[XY]?|scale)\(0(px)?\)$/.test(value);
    const slides = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect
            .getKeyframes()
            .some((frame) => moves(frame.transform) || moves(frame.translate)),
      )
      .map((animation) => (animation instanceof CSSAnimation ? animation.animationName : 'script'));
    const root = getComputedStyle(document.documentElement);
    return {
      atZero,
      slides,
      rise: root.getPropertyValue('--motion-distance-rise').trim(),
      base: root.getPropertyValue('--motion-duration-base').trim(),
    };
  });

/** Mounts one element per motion class and returns the classes whose animation moves it. */
const PRIMITIVE_CLASSES = [
  'gymos-motion-enter',
  'gymos-motion-exit',
  'gymos-motion-stamp',
  'gymos-motion-reveal-cover',
];
const slidingClasses = (page: Page) =>
  page.evaluate((classes) => {
    const probes = classes.map((name) => {
      const probe = document.createElement('span');
      probe.className = name;
      probe.textContent = name;
      document.body.append(probe);
      return probe;
    });
    const moving = probes
      .filter((probe) =>
        probe
          .getAnimations()
          .some(
            (animation) =>
              animation.effect instanceof KeyframeEffect &&
              animation.effect
                .getKeyframes()
                .some(
                  (frame) =>
                    (typeof frame.transform === 'string' && frame.transform !== 'none') ||
                    (typeof frame.translate === 'string' && frame.translate !== 'none'),
                ),
          ),
      )
      .map((probe) => probe.className);
    probes.forEach((probe) => probe.remove());
    return moving;
  }, PRIMITIVE_CLASSES);

/** The computed delay of an entrance whose caller asked for 300 ms, as web FadeIn writes it inline. */
const enterDelay = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('span');
    probe.className = 'gymos-motion-enter';
    probe.style.animationDelay = '300ms';
    probe.textContent = 'delayed';
    document.body.append(probe);
    const delay = getComputedStyle(probe).animationDelay;
    probe.remove();
    return delay;
  });

const ms = (value: string) => (value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000);

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  // The screen arrives after hydration, not at a time after `load`: /login waits for its fonts (an invisible
  // 150 ms hold, then a skeleton for at least 400 ms; auth design.md 7.1), then fades its blocks in from 0.
  // A fixed "200 ms after load" lands in that arrival on a machine of the wrong speed (it failed in CI at
  // 7e15bdae and fails on 414d45cf too under 3x CPU throttling), so the check waits for the screen itself.
  const ARRIVED = {
    '/login': (page: Page) => page.getByRole('textbox', { name: 'Email' }),
    '/login/missing': (page: Page) => page.getByText("This screen isn't on the roster"),
  } as const;

  // Fonts held back 700 ms make /login take its skeleton path: the form must simply replace the skeleton
  // (auth 7.10), not leave it fading over the form and then at opacity 0 until a timer drops it.
  const CASES = [
    ...PAGES.map((path) => ({ path, slowFonts: false })),
    { path: '/login' as const, slowFonts: true },
  ];

  for (const { path, slowFonts } of CASES) {
    test(`${path}${slowFonts ? ' with slow fonts' : ''}: once the screen arrives every fade ends within 120 ms and leaves nothing at opacity 0, and no slide keyframes`, async ({
      page,
    }) => {
      if (slowFonts)
        await page.route(/\.woff2$/, async (route) => {
          await new Promise((done) => setTimeout(done, 700));
          await route.continue();
        });
      await page.goto(path, { waitUntil: 'load' });
      // Attached and laid out; Playwright's visibility ignores opacity, so its fade may not have begun.
      await expect(ARRIVED[path](page)).toBeVisible();
      // Under reduced motion a fade is 120 ms with no delay (shared design.md 10.6): nothing may wait longer.
      const fades = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect instanceof KeyframeEffect &&
              animation.effect.getKeyframes().some((frame) => frame.opacity !== undefined),
          )
          .map((animation) => Number(animation.effect?.getComputedTiming().endTime)),
      );
      expect(fades.filter((endTime) => !(endTime <= 120))).toEqual([]);
      // Let them end; anything still at opacity 0 after that is stuck hidden.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((animation) =>
              Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)),
            )
            .map((animation) =>
              animation.finished.then(
                () => undefined,
                (error: unknown) => {
                  // A cancelled animation (replaced by another) rejects with AbortError and has ended.
                  if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
                },
              ),
            ),
        ),
      );
      const state = await motionState(page);
      expect(state.atZero).toEqual([]);
      expect(state.slides).toEqual([]);
    });
  }

  test('the motion tokens drop movement and keep a 120 ms fade', async ({ page }) => {
    await page.goto('/login');
    const state = await motionState(page);
    expect(parseFloat(state.rise)).toBe(0);
    expect(ms(state.base)).toBe(120);
    expect(await slidingClasses(page)).toEqual([]);
  });

  test('a FadeIn delay from the caller is dropped, as on native', async ({ page }) => {
    await page.goto('/login');
    expect(await enterDelay(page)).toBe('0s');
  });
});

test.describe('normal motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the not-found content rises in and then rests fully visible', async ({ page }) => {
    await page.goto('/login/missing', { waitUntil: 'load' });
    await expect(page.getByText("This screen isn't on the roster")).toBeVisible();
    await expect(page.locator('.brand-splash')).toBeHidden();
    await page.waitForTimeout(600);
    const state = await motionState(page);
    expect(state.atZero).toEqual([]);
    expect(parseFloat(state.rise)).toBe(8);
    expect(ms(state.base)).toBe(220);
    // The same probe that finds no movement under reduced motion finds it here.
    expect(await slidingClasses(page)).toEqual(PRIMITIVE_CLASSES);
    expect(await enterDelay(page)).toBe('0.3s');
  });
});
