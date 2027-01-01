import { test, expect, type Page } from '@playwright/test';
import {
  ALL_SHAPES,
  TOTAL_ROUNDS,
  generateRun,
  buildNarration,
  lookupShape,
} from '../src/data/shape-friends';
import { chapterEnds } from '../src/lib/chapters';

/**
 * Shape Friends — preschool geometry recognition smoke suite.
 *
 * Mirrors the contract of the sibling preschool games:
 * - SSR paints round 0 with three distinct pure-CSS shapes (no external images).
 * - Full run covers all 14 shapes exactly once (curves → basic → special).
 * - Correct tap enables Next, bumps first-try stats, and celebrates.
 * - Wrong tap triggers red error tint + shake + `✗`, says `WRONG_LEAD`, names
 *   the tapped shape, reveals the right shape with its visual clue, and does
 *   not bump first-try stats.
 * - Chapter break lands halfway (7 + 7) and banks progress on `/stats`.
 */

const GAME_URL = 'games/shape-friends-game.html';

const stubSpeech = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const win = window as unknown as { __spoken: string[] };
    win.__spoken = [];
    const fake = {
      speaking: false,
      pending: false,
      cancel() {},
      getVoices: () => [],
      speak(u: { text: string; onend?: (e: Event) => void }) {
        win.__spoken.push(u.text);
        setTimeout(() => {
          try {
            u.onend?.(new Event('end'));
          } catch {
            /* noop */
          }
        }, 20);
      },
    };
    Object.defineProperty(window, 'speechSynthesis', {
      get: () => fake,
      configurable: true,
    });
  });
};

const openGame = async (page: Page): Promise<void> => {
  await page.goto(GAME_URL);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      'kids_settings_v1',
      JSON.stringify({ dark: false, sound: true, autoSpeak: true, fontSize: 'medium' }),
    );
  });
  await page.reload();
  await page.locator('h1').first().click(); // spend first-gesture swallow
};

test.describe('shape friends (preschool geometry — find the shape)', () => {
  test('generateRun visits all 14 shapes once and keeps confusable groups apart', () => {
    const run = generateRun(() => 0.37);
    expect(run).toHaveLength(TOTAL_ROUNDS);
    expect(new Set(run.map((r) => r.target)).size).toBe(ALL_SHAPES.length);

    const polygons = new Set(['pentagon', 'hexagon', 'octagon']);
    const slants = new Set(['parallelogram', 'trapezoid']);

    for (const round of run) {
      expect(new Set(round.tiles).size).toBe(3);
      expect(round.tiles[round.correctIndex]).toBe(round.target);
      expect(round.tiles.filter((id) => polygons.has(id)).length).toBeLessThanOrEqual(1);
      expect(round.tiles.filter((id) => slants.has(id)).length).toBeLessThanOrEqual(1);
    }

    const sample = buildNarration(run[0]!);
    expect(sample.intro).toBe(`Find the ${lookupShape(run[0]!.target).name.toLowerCase()}!`);
  });

  test('SSR renders header, stage, prompt with clue, three distinct CSS shapes, and caption', async ({
    page,
  }) => {
    await page.goto(GAME_URL);

    await expect(page.locator('body')).toHaveAttribute('data-theme', 'shapefriends');
    await expect(page.locator('#shProgressText')).toHaveText(`1 / ${TOTAL_ROUNDS}`);
    await expect(page.locator('#shPromptText')).not.toBeEmpty();
    await expect(page.locator('#shPromptClue')).not.toBeEmpty();
    await expect(page.locator('#shCaption')).toContainText('Find the');

    const tiles = page.locator('.sh-tile');
    await expect(tiles).toHaveCount(3);
    const ids = await tiles.evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-shape')),
    );
    expect(new Set(ids).size).toBe(3);
    await expect(page.locator('.sh-tile .gl-shape-figure')).toHaveCount(3);
    await expect(page.locator('#shNextBtn')).toBeDisabled();
  });

  test('tapping the matching shape lights the correct state and counts toward first-try stats', async ({
    page,
  }) => {
    await stubSpeech(page);
    await openGame(page);

    const target = await page.locator('#shStage').getAttribute('data-target');
    const rightTile = page.locator(`.sh-tile[data-shape="${target}"]`);
    await rightTile.click();

    await expect(rightTile).toHaveClass(/sh-tile--correct/);
    await expect(page.locator('#shNextBtn')).toBeEnabled();

    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('shape_friends_stats_v1') ?? '{}'),
    );
    expect(stats.rounds).toBe(1);
    expect(stats.correctFirstTry).toBe(1);
  });

  test('tapping a wrong shape applies error feedback, reveals the right one, and does not bump first-try', async ({
    page,
  }) => {
    await stubSpeech(page);
    await openGame(page);

    const target = await page.locator('#shStage').getAttribute('data-target');
    const wrongTile = page.locator(`.sh-tile:not([data-shape="${target}"])`).first();
    const rightTile = page.locator(`.sh-tile[data-shape="${target}"]`);
    const wrongId = await wrongTile.getAttribute('data-shape');

    await wrongTile.click();
    await expect(wrongTile).toHaveClass(/sh-tile--wrong/);
    await expect(rightTile).toHaveClass(/sh-tile--reveal/, { timeout: 10_000 });
    await expect(page.locator('#shNextBtn')).toBeEnabled({ timeout: 10_000 });

    const spoken = await page.evaluate(
      () => (window as unknown as { __spoken: string[] }).__spoken,
    );
    expect(spoken.some((line) => line.startsWith('Not that one.'))).toBe(true);
    expect(
      spoken.some((line) =>
        line.toLowerCase().includes(lookupShape(wrongId!).name.toLowerCase()),
      ),
    ).toBe(true);

    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('shape_friends_stats_v1') ?? '{}'),
    );
    expect(stats.rounds).toBe(1);
    expect(stats.correctFirstTry).toBe(0);
  });

  test('a full run asks every shape once, pauses halfway, and finishes cleanly', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await stubSpeech(page);
    await openGame(page);

    const breaks = chapterEnds(TOTAL_ROUNDS);
    const seen = new Set<string>();

    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await expect(page.locator('#shProgressText')).toHaveText(`${i + 1} / ${TOTAL_ROUNDS}`);
      const target = (await page.locator('#shStage').getAttribute('data-target'))!;
      seen.add(target);

      await page.locator(`.sh-tile[data-shape="${target}"]`).click();
      await expect(page.locator('#shNextBtn')).toBeEnabled();
      await page.locator('#shNextBtn').click();

      if (breaks.has(i)) {
        await expect(page.locator('#stBreak')).toBeVisible();
        const midStats = await page.evaluate(() =>
          JSON.parse(localStorage.getItem('shape_friends_stats_v1') ?? '{}'),
        );
        expect(midStats.chapters).toBe(1);
        expect(midStats.sessions).toBe(0);
        await page.locator('#stBreakGo').click();
      }
    }

    expect(seen.size).toBe(TOTAL_ROUNDS);
    await expect(page.locator('#shDone')).toHaveClass(/sh-done--show/);
    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('shape_friends_stats_v1') ?? '{}'),
    );
    expect(stats.sessions).toBe(1);
    expect(stats.chapters).toBe(2);
    expect(stats.rounds).toBe(TOTAL_ROUNDS);
    expect(stats.correctFirstTry).toBe(TOTAL_ROUNDS);
  });

  test('home page links to Shape Friends and /stats lists it under preschool-math', async ({
    page,
  }) => {
    await page.goto('./');
    const homeCard = page.locator('a.home-card[href*="shape-friends-game"]');
    await expect(homeCard).toHaveCount(1);
    await expect(homeCard).toContainText('Shape Friends');

    await page.goto('stats.html');
    const section = page.locator('.stats-section[data-family="preschool-math"]');
    const card = section.locator('.stats-card[data-game-id="shape-friends"]');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Shape Friends');
    await expect(card).toHaveAttribute('data-family', 'preschool-math');
    await expect(card.locator('.stats-row')).toHaveCount(5);
  });
});
