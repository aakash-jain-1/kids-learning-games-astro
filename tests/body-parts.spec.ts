import { test, expect, type Page } from '@playwright/test';
import {
  ALL_PARTS,
  TOTAL_ROUNDS,
  generateRun,
  buildNarration,
  lookupPart,
} from '../src/data/body-parts';
import { chapterEnds } from '../src/lib/chapters';

/**
 * Body Parts Helper — functional body-parts recognition smoke suite.
 *
 * - SSR renders round 0 with three distinct emoji cards + function prompt.
 * - Full run asks all 15 body parts once (face & senses → limbs → inside) and
 *   keeps overlapping groups (mouth/tongue/tooth, hand/thumb/fingers, leg/foot)
 *   apart.
 * - Correct tap celebrates, enables Next, and bumps first-try stats.
 * - Wrong tap triggers red tint + shake + `✗`, opens with `WRONG_LEAD`, names
 *   the tapped part, reveals the right part, and leaves first-try untouched.
 * - Three chapters (5 + 5 + 5) bank parts finished on `/stats`.
 */

const GAME_URL = 'games/body-parts-game.html';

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
  await page.locator('h1').first().click();
};

test.describe('body parts helper (preschool cognitive — what does it do?)', () => {
  test('generateRun visits all 15 body parts once and keeps collision groups apart', () => {
    const run = generateRun(() => 0.37);
    expect(run).toHaveLength(TOTAL_ROUNDS);
    expect(new Set(run.map((r) => r.target)).size).toBe(ALL_PARTS.length);

    const groups = [
      new Set(['mouth', 'tongue', 'tooth']),
      new Set(['hand', 'thumb', 'fingers']),
      new Set(['leg', 'foot']),
    ];

    for (const round of run) {
      expect(new Set(round.tiles).size).toBe(3);
      expect(round.tiles[round.correctIndex]).toBe(round.target);
      for (const group of groups) {
        expect(round.tiles.filter((id) => group.has(id)).length).toBeLessThanOrEqual(1);
      }
    }

    const sample = buildNarration(run[0]!);
    expect(sample.intro).toBe(lookupPart(run[0]!.target).prompt);
  });

  test('SSR renders header, stage, prompt, chip, three distinct cards, and caption', async ({
    page,
  }) => {
    await page.goto(GAME_URL);

    await expect(page.locator('body')).toHaveAttribute('data-theme', 'bodyparts');
    await expect(page.locator('#bpProgressText')).toHaveText(`1 / ${TOTAL_ROUNDS}`);
    await expect(page.locator('#bpPromptText')).not.toBeEmpty();
    await expect(page.locator('#bpPromptChip')).not.toBeEmpty();
    await expect(page.locator('#bpCaption')).not.toBeEmpty();

    const tiles = page.locator('.bp-tile');
    await expect(tiles).toHaveCount(3);
    const ids = await tiles.evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-part')),
    );
    expect(new Set(ids).size).toBe(3);
    await expect(page.locator('#bpNextBtn')).toBeDisabled();
  });

  test('tapping the matching body part lights the correct state and counts first-try stats', async ({
    page,
  }) => {
    await stubSpeech(page);
    await openGame(page);

    const target = await page.locator('#bpStage').getAttribute('data-target');
    const rightTile = page.locator(`.bp-tile[data-part="${target}"]`);
    await rightTile.click();

    await expect(rightTile).toHaveClass(/bp-tile--correct/);
    await expect(page.locator('#bpNextBtn')).toBeEnabled();

    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('body_parts_stats_v1') ?? '{}'),
    );
    expect(stats.rounds).toBe(1);
    expect(stats.correctFirstTry).toBe(1);
  });

  test('tapping a wrong body part shows error feedback, speaks correction, and reveals right part', async ({
    page,
  }) => {
    await stubSpeech(page);
    await openGame(page);

    const target = await page.locator('#bpStage').getAttribute('data-target');
    const wrongTile = page.locator(`.bp-tile:not([data-part="${target}"])`).first();
    const rightTile = page.locator(`.bp-tile[data-part="${target}"]`);
    const wrongId = await wrongTile.getAttribute('data-part');

    await wrongTile.click();
    await expect(wrongTile).toHaveClass(/bp-tile--wrong/);
    await expect(rightTile).toHaveClass(/bp-tile--reveal/, { timeout: 10_000 });
    await expect(page.locator('#bpNextBtn')).toBeEnabled({ timeout: 10_000 });

    const spoken = await page.evaluate(
      () => (window as unknown as { __spoken: string[] }).__spoken,
    );
    expect(spoken.some((line) => line.startsWith('Not that one.'))).toBe(true);
    expect(
      spoken.some((line) =>
        line.toLowerCase().includes(lookupPart(wrongId as typeof ALL_PARTS[number]).name.toLowerCase()),
      ),
    ).toBe(true);

    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('body_parts_stats_v1') ?? '{}'),
    );
    expect(stats.rounds).toBe(1);
    expect(stats.correctFirstTry).toBe(0);
  });

  test('a full run asks every body part once across 3 chapters and finishes cleanly', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await stubSpeech(page);
    await openGame(page);

    const breaks = chapterEnds(TOTAL_ROUNDS);
    const seen = new Set<string>();
    let chaptersSeen = 0;

    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await expect(page.locator('#bpProgressText')).toHaveText(`${i + 1} / ${TOTAL_ROUNDS}`);
      const target = (await page.locator('#bpStage').getAttribute('data-target'))!;
      seen.add(target);

      await page.locator(`.bp-tile[data-part="${target}"]`).click();
      await expect(page.locator('#bpNextBtn')).toBeEnabled();
      await page.locator('#bpNextBtn').click();

      if (breaks.has(i)) {
        chaptersSeen += 1;
        await expect(page.locator('#stBreak')).toBeVisible();
        const midStats = await page.evaluate(() =>
          JSON.parse(localStorage.getItem('body_parts_stats_v1') ?? '{}'),
        );
        expect(midStats.chapters).toBe(chaptersSeen);
        expect(midStats.sessions).toBe(0);
        await page.locator('#stBreakGo').click();
      }
    }

    expect(seen.size).toBe(TOTAL_ROUNDS);
    await expect(page.locator('#bpDone')).toHaveClass(/bp-done--show/);
    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('body_parts_stats_v1') ?? '{}'),
    );
    expect(stats.sessions).toBe(1);
    expect(stats.chapters).toBe(3);
    expect(stats.rounds).toBe(TOTAL_ROUNDS);
    expect(stats.correctFirstTry).toBe(TOTAL_ROUNDS);
  });

  test('home page links to Body Parts Helper and /stats lists it under preschool-cognitive', async ({
    page,
  }) => {
    await page.goto('./');
    const homeCard = page.locator('a.home-card[href*="body-parts-game"]');
    await expect(homeCard).toHaveCount(1);
    await expect(homeCard).toContainText('Body Parts Helper');

    await page.goto('stats.html');
    const section = page.locator('.stats-section[data-family="preschool-cognitive"]');
    const card = section.locator('.stats-card[data-game-id="body-parts"]');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Body Parts Helper');
    await expect(card).toHaveAttribute('data-family', 'preschool-cognitive');
    await expect(card.locator('.stats-row')).toHaveCount(5);
  });
});
