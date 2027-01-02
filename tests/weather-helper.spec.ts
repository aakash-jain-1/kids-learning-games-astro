import { test, expect, type Page } from '@playwright/test';
import {
  ALL_WEATHERS,
  TOTAL_ROUNDS,
  generateRun,
  buildNarration,
  lookupWeather,
} from '../src/data/weather-helper';
import { chapterEnds } from '../src/lib/chapters';

const GAME_URL = 'games/weather-helper-game.html';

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

test.describe('weather helper (preschool cognitive — match the weather)', () => {
  test('generateRun visits all 12 weather helpers once and keeps collision groups apart', () => {
    const run = generateRun(() => 0.37);
    expect(run).toHaveLength(TOTAL_ROUNDS);
    expect(new Set(run.map((r) => r.target)).size).toBe(ALL_WEATHERS.length);

    const groups = [
      new Set(['sunny', 'hot', 'summer']),
      new Set(['snowy', 'cold', 'winter']),
      new Set(['rainy', 'thunderstorm']),
    ];

    for (const round of run) {
      expect(new Set(round.tiles).size).toBe(3);
      expect(round.tiles[round.correctIndex]).toBe(round.target);
      for (const group of groups) {
        expect(round.tiles.filter((id) => group.has(id)).length).toBeLessThanOrEqual(1);
      }
    }

    const sample = buildNarration(run[0]!);
    expect(sample.intro).toBe(lookupWeather(run[0]!.target).prompt);
  });

  test('SSR renders header, stage, prompt, three distinct helper cards, and caption', async ({
    page,
  }) => {
    await page.goto(GAME_URL);

    await expect(page.locator('body')).toHaveAttribute('data-theme', 'weatherhelper');
    await expect(page.locator('#whProgressText')).toHaveText(`1 / ${TOTAL_ROUNDS}`);
    await expect(page.locator('#whPromptName')).not.toBeEmpty();
    await expect(page.locator('#whPromptKicker')).not.toBeEmpty();
    await expect(page.locator('#whCaption')).not.toBeEmpty();

    const tiles = page.locator('.wh-tile');
    await expect(tiles).toHaveCount(3);
    const ids = await tiles.evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-weather')),
    );
    expect(new Set(ids).size).toBe(3);
    await expect(page.locator('#whNextBtn')).toBeDisabled();
  });

  test('tapping the matching helper lights correct state and counts first-try stats', async ({
    page,
  }) => {
    await stubSpeech(page);
    await openGame(page);

    const target = await page.locator('#whStage').getAttribute('data-target');
    const rightTile = page.locator(`.wh-tile[data-weather="${target}"]`);
    await rightTile.click();

    await expect(rightTile).toHaveClass(/wh-tile--correct/);
    await expect(page.locator('#whNextBtn')).toBeEnabled();

    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('weather_helper_stats_v1') ?? '{}'),
    );
    expect(stats.rounds).toBe(1);
    expect(stats.correctFirstTry).toBe(1);
  });

  test('tapping a wrong helper shows error feedback, speaks correction, and reveals right helper', async ({
    page,
  }) => {
    await stubSpeech(page);
    await openGame(page);

    const target = await page.locator('#whStage').getAttribute('data-target');
    const wrongTile = page.locator(`.wh-tile:not([data-weather="${target}"])`).first();
    const rightTile = page.locator(`.wh-tile[data-weather="${target}"]`);
    const wrongId = await wrongTile.getAttribute('data-weather');

    await wrongTile.click();
    await expect(wrongTile).toHaveClass(/wh-tile--wrong/);
    await expect(rightTile).toHaveClass(/wh-tile--reveal/, { timeout: 10_000 });
    await expect(page.locator('#whNextBtn')).toBeEnabled({ timeout: 10_000 });

    const spoken = await page.evaluate(
      () => (window as unknown as { __spoken: string[] }).__spoken,
    );
    expect(spoken.some((line) => line.startsWith('Not that one.'))).toBe(true);
    expect(
      spoken.some((line) =>
        line.toLowerCase().includes(lookupWeather(wrongId as typeof ALL_WEATHERS[number]).helperName.toLowerCase()),
      ),
    ).toBe(true);

    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('weather_helper_stats_v1') ?? '{}'),
    );
    expect(stats.rounds).toBe(1);
    expect(stats.correctFirstTry).toBe(0);
  });

  test('a full run asks every weather helper once across 2 chapters and finishes cleanly', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await stubSpeech(page);
    await openGame(page);

    const breaks = chapterEnds(TOTAL_ROUNDS);
    const seen = new Set<string>();
    let chaptersSeen = 0;

    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await expect(page.locator('#whProgressText')).toHaveText(`${i + 1} / ${TOTAL_ROUNDS}`);
      const target = (await page.locator('#whStage').getAttribute('data-target'))!;
      seen.add(target);

      await page.locator(`.wh-tile[data-weather="${target}"]`).click();
      await expect(page.locator('#whNextBtn')).toBeEnabled();
      await page.locator('#whNextBtn').click();

      if (breaks.has(i)) {
        chaptersSeen += 1;
        await expect(page.locator('#stBreak')).toBeVisible();
        const midStats = await page.evaluate(() =>
          JSON.parse(localStorage.getItem('weather_helper_stats_v1') ?? '{}'),
        );
        expect(midStats.chapters).toBe(chaptersSeen);
        expect(midStats.sessions).toBe(0);
        await page.locator('#stBreakGo').click();
      }
    }

    expect(seen.size).toBe(TOTAL_ROUNDS);
    await expect(page.locator('#whDone')).toHaveClass(/wh-done--show/);
    const stats = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('weather_helper_stats_v1') ?? '{}'),
    );
    expect(stats.sessions).toBe(1);
    expect(stats.chapters).toBe(2);
    expect(stats.rounds).toBe(TOTAL_ROUNDS);
    expect(stats.correctFirstTry).toBe(TOTAL_ROUNDS);
  });

  test('home page links to Weather Helper and /stats lists it under preschool-cognitive', async ({
    page,
  }) => {
    await page.goto('./');
    const homeCard = page.locator('a.home-card[href*="weather-helper-game"]');
    await expect(homeCard).toHaveCount(1);
    await expect(homeCard).toContainText('Weather Helper');

    await page.goto('stats.html');
    const section = page.locator('.stats-section[data-family="preschool-cognitive"]');
    const card = section.locator('.stats-card[data-game-id="weather-helper"]');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Weather Helper');
    await expect(card).toHaveAttribute('data-family', 'preschool-cognitive');
    await expect(card.locator('.stats-row')).toHaveCount(5);
  });
});
