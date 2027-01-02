import { test, expect, type Page } from '@playwright/test';

/**
 * Grid filter-pill legibility (idle `.cat-btn` across all 7 GridLayout games).
 *
 * Sibling of `ctrl-pills.spec.ts` and `headings.spec.ts`: measures rendered
 * pixels rather than CSS values, because the failure mode is a relationship
 * between each pill's ink and the gradient painted behind it.
 *
 * Only `colors` originally overrode `--gl-cat-idle-*`; Numbers, Shapes,
 * Animals, Birds, and Hindi inherited white-on-translucent-white, which
 * disappeared against their pale and mid-saturation light-mode gradients
 * (Hindi's cream middle band was the worst). Checking both light and dark
 * modes also catches a light-mode re-ink that forgets to restore white ink
 * in dark mode.
 */

const GRID_GAMES = [
  'alphabets',
  'numbers',
  'colors',
  'shapes',
  'animals',
  'birds',
  'hindi',
] as const;

/** WCAG AA contrast floor for small UI text. */
const MIN_CONTRAST = 4.5;

const relLum = ([r, g, b]: readonly number[]): number => {
  const ch = (v: number): number => {
    const s = v! / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r!) + 0.7152 * ch(g!) + 0.0722 * ch(b!);
};

const contrast = (a: readonly number[], b: readonly number[]): number => {
  const [hi, lo] = [relLum(a), relLum(b)].sort((m, n) => n - m) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** Composite `rgba` foreground over an opaque `rgb` backdrop. */
const composite = (
  [fr, fg, fb, fa]: readonly number[],
  [br, bg, bb]: readonly number[],
): number[] => [
  Math.round(fr! * fa! + br! * (1 - fa!)),
  Math.round(fg! * fa! + bg! * (1 - fa!)),
  Math.round(fb! * fa! + bb! * (1 - fa!)),
];

const parseRgba = (css: string): [number, number, number, number] => {
  const parts = css.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1];
  return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
};

/** Dominant (modal) colour inside `png` — what the pill ink sits on. */
const modalColour = async (page: Page, png: string): Promise<number[]> =>
  page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();

    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const tally = new Map<number, number>();
    for (let i = 0; i < data.length; i += 4) {
      const key =
        ((data[i]! >> 4) << 8) | ((data[i + 1]! >> 4) << 4) | (data[i + 2]! >> 4);
      tally.set(key, (tally.get(key) ?? 0) + 1);
    }

    let best = 0;
    let bestKey = 0;
    for (const [key, n] of tally) {
      if (n > best) {
        best = n;
        bestKey = key;
      }
    }
    return [
      (((bestKey >> 8) & 0xf) << 4) + 8,
      (((bestKey >> 4) & 0xf) << 4) + 8,
      ((bestKey & 0xf) << 4) + 8,
    ];
  }, png);

const setMode = async (page: Page, dark: boolean): Promise<void> => {
  await page.evaluate((d) => {
    localStorage.setItem(
      'kids_settings_v1',
      JSON.stringify({ dark: d, sound: false, autoSpeak: false, fontSize: 'medium' }),
    );
  }, dark);
  await page.reload();
  if (dark) {
    await expect(page.locator('body')).toHaveClass(/dark-mode/);
  } else {
    await expect(page.locator('body')).not.toHaveClass(/dark-mode/);
  }
  // `.cat-btn` has a 0.22s colour transition; wait for it to settle so we
  // measure the resting state rather than a mid-fade frame.
  await page.waitForTimeout(300);
};

test.describe('grid filter pills stay legible across all themes', () => {
  test.beforeEach(() => test.slow());

  test('every idle .cat-btn clears WCAG AA contrast in light and dark modes', async ({
    page,
  }) => {
    const failures: string[] = [];

    for (const game of GRID_GAMES) {
      await page.goto(`games/${game}-game.html`);

      for (const dark of [false, true]) {
        await setMode(page, dark);

        const idlePills = page.locator('.cat-btn:not(.active)');
        const count = await idlePills.count();
        expect(count, `${game} should have idle filter pills`).toBeGreaterThan(0);

        for (let i = 0; i < count; i++) {
          const pill = idlePills.nth(i);
          await expect(pill).toBeVisible();

          const inkCss = await pill.evaluate((el) => getComputedStyle(el).color);
          const bg = await modalColour(page, (await pill.screenshot()).toString('base64'));
          const fg = composite(parseRgba(inkCss), bg);
          const ratio = contrast(fg, bg);

          if (ratio < MIN_CONTRAST) {
            const label = ((await pill.textContent()) ?? '').trim();
            failures.push(
              `${game} (${dark ? 'dark' : 'light'}) "${label}": ${ratio.toFixed(2)}:1 — ` +
                `rgb(${fg}) on rgb(${bg})`,
            );
          }
        }
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
  });
});
