/**
 * Weather Helper — everyday weather reasoning for ages 3–4.
 *
 * "Rain is falling! What keeps you dry?" A weather scene appears at the top
 * using identity read from `@/data/weather`; three big helper cards sit below
 * it and the child taps the one that matches the weather.
 *
 * ── Content comes straight from `@/data/weather` ───────────────────
 *
 * Weather names, emojis, seasons, and facts come from `ALL_CARDS` in
 * `src/data/weather.ts` so the browse deck and this game stay in sync.
 * Native emojis are used on both prompt and helper cards (zero external
 * image fetches, instant offline load).
 *
 * ── Collision groups ───────────────────────────────────────────────
 *
 * Overlapping climates must never share a round, so a child tapping "coat"
 * for "snowy" or "ice cream" for "sunny" is never unfairly corrected:
 *   - `sunny` / `hot` / `summer`
 *   - `snowy` / `cold` / `winter`
 *   - `rainy` / `thunderstorm`
 *
 * ── Full run + chapters (§5 rule 11) ───────────────────────────────
 *
 * All 12 everyday weather helpers appear once, ordered everyday weather →
 * temperature & storms → seasons. `chapterSizes(12)` cuts the run into two
 * short chapters of 6 + 6 via `lib/chapters.ts`.
 *
 * Filed under `preschool-cognitive` (`weather_helper_stats_v1`).
 */

import { ALL_CARDS, type Season } from '@/data/weather';
import { WRONG_LEAD, rightLead } from '@/data/preschool-narration';
import {
  THEMES,
  type PreschoolTheme,
  type ThemeMeta,
} from '@/lib/preschool-themes';

export { THEMES, THEME_BY_KEY } from '@/lib/preschool-themes';
export type { PreschoolTheme, ThemeMeta } from '@/lib/preschool-themes';

export type WeatherId =
  | 'sunny' | 'rainy' | 'snowy' | 'windy'
  | 'hot' | 'cold' | 'thunderstorm' | 'foggy'
  | 'spring' | 'summer' | 'autumn' | 'winter';

export interface WeatherHelperMeta {
  readonly id: WeatherId;
  /** Weather card name from `@/data/weather`, e.g. "Rainy". */
  readonly name: string;
  /** Weather emoji from `@/data/weather`. */
  readonly emoji: string;
  /** Season from `@/data/weather`. */
  readonly season: Season;
  /** Kid-friendly fact from `@/data/weather`. */
  readonly fact: string;
  /** Label for the matching helper card, e.g. "Umbrella". */
  readonly helperName: string;
  /** Emoji for the matching helper card, e.g. "☂️". */
  readonly helperEmoji: string;
  /** Spoken question at the start of the round. */
  readonly prompt: string;
  /** Short badge under the weather title. */
  readonly kicker: string;
  /** Reusable "why it fits" hint spoken on a guided miss. */
  readonly hint: string;
}

const DECK_NAME: Readonly<Record<WeatherId, string>> = {
  sunny: 'Sunny',
  rainy: 'Rainy',
  snowy: 'Snowy',
  windy: 'Windy',
  hot: 'Hot',
  cold: 'Cold',
  thunderstorm: 'Thunderstorm',
  foggy: 'Foggy',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

const COPY: Readonly<
  Record<
    WeatherId,
    { helperName: string; helperEmoji: string; prompt: string; kicker: string; hint: string }
  >
> = {
  sunny: {
    helperName: 'Sunglasses',
    helperEmoji: '🕶️',
    prompt: "It's bright and sunny! What shades your eyes?",
    kicker: 'bright sky',
    hint: 'sunglasses shade your eyes when the sun is bright',
  },
  rainy: {
    helperName: 'Umbrella',
    helperEmoji: '☂️',
    prompt: 'Rain is falling! What keeps you dry?',
    kicker: 'falling rain',
    hint: 'an umbrella blocks the rain and keeps you dry',
  },
  snowy: {
    helperName: 'Scarf',
    helperEmoji: '🧣',
    prompt: "It's snowy outside! What keeps your neck warm?",
    kicker: 'soft snow',
    hint: 'a scarf keeps you warm when it snows',
  },
  windy: {
    helperName: 'Kite',
    helperEmoji: '🪁',
    prompt: 'The wind is blowing! What flies high in the sky?',
    kicker: 'moving air',
    hint: 'a kite rides on the wind and flies high',
  },
  hot: {
    helperName: 'Water',
    helperEmoji: '🥤',
    prompt: 'It feels super hot! What helps you cool down?',
    kicker: 'very warm',
    hint: 'drinking cool water helps when the day is hot',
  },
  cold: {
    helperName: 'Coat',
    helperEmoji: '🧥',
    prompt: 'It feels very cold! What should you put on?',
    kicker: 'chilly air',
    hint: 'a cosy coat keeps you warm when it is cold',
  },
  thunderstorm: {
    helperName: 'House',
    helperEmoji: '🏠',
    prompt: 'Lightning is flashing! Where is the safest place to be?',
    kicker: 'boom & flash',
    hint: 'staying inside a house keeps you safe in a storm',
  },
  foggy: {
    helperName: 'Flashlight',
    helperEmoji: '🔦',
    prompt: "It's foggy and hard to see! What lights the way?",
    kicker: 'misty ground',
    hint: 'a flashlight shines through thick fog',
  },
  spring: {
    helperName: 'Tulip',
    helperEmoji: '🌷',
    prompt: "It's spring! What starts blooming in the garden?",
    kicker: 'fresh season',
    hint: 'flowers like tulips bloom when spring arrives',
  },
  summer: {
    helperName: 'Ice Cream',
    helperEmoji: '🍦',
    prompt: "It's sunny summer! What cool treat melts in the sun?",
    kicker: 'hottest season',
    hint: 'cool ice cream is a favourite summer treat',
  },
  autumn: {
    helperName: 'Squirrel',
    helperEmoji: '🐿️',
    prompt: "It's autumn and leaves fall! Who gathers food for winter?",
    kicker: 'falling leaves',
    hint: 'squirrels gather nuts in autumn before winter',
  },
  winter: {
    helperName: 'Hot Cocoa',
    helperEmoji: '☕',
    prompt: "It's a chilly winter day! What warm drink feels cosy?",
    kicker: 'coldest season',
    hint: 'a mug of hot cocoa warms you up in winter',
  },
};

const TIERS: ReadonlyArray<readonly WeatherId[]> = [
  ['sunny', 'rainy', 'snowy', 'windy'],
  ['hot', 'cold', 'thunderstorm', 'foggy'],
  ['spring', 'summer', 'autumn', 'winter'],
];

export const ALL_WEATHERS: readonly WeatherId[] = TIERS.flat();

/** Rounds in one full run — all 12 everyday weather helpers once. */
export const TOTAL_ROUNDS = ALL_WEATHERS.length;

const META_BY_ID: Readonly<Record<WeatherId, WeatherHelperMeta>> = (() => {
  const out: Partial<Record<WeatherId, WeatherHelperMeta>> = {};
  for (const id of ALL_WEATHERS) {
    const name = DECK_NAME[id];
    const card = ALL_CARDS.find((c) => c.n === name);
    if (!card) {
      throw new Error(
        `weather-helper: no "${name}" card in @/data/weather. Restore it or update DECK_NAME.`,
      );
    }
    const copy = COPY[id];
    out[id] = {
      id,
      name: card.n,
      emoji: card.e,
      season: card.season,
      fact: card.f,
      helperName: copy.helperName,
      helperEmoji: copy.helperEmoji,
      prompt: copy.prompt,
      kicker: copy.kicker,
      hint: copy.hint,
    };
  }
  return out as Record<WeatherId, WeatherHelperMeta>;
})();

export const lookupWeather = (id: WeatherId): WeatherHelperMeta => META_BY_ID[id];

/**
 * Climate groups whose helpers are interchangeable to a three-year-old —
 * never offer two members from the same group in one round.
 */
const COLLISION_GROUPS: ReadonlyArray<readonly WeatherId[]> = [
  ['sunny', 'hot', 'summer'],
  ['snowy', 'cold', 'winter'],
  ['rainy', 'thunderstorm'],
];

const collidesWith = (id: WeatherId): ReadonlySet<WeatherId> => {
  const out = new Set<WeatherId>();
  for (const group of COLLISION_GROUPS) {
    if (!group.includes(id)) continue;
    for (const member of group) if (member !== id) out.add(member);
  }
  return out;
};

// ── Round shape ────────────────────────────────────────────────────

export interface WeatherHelperRound {
  readonly target: WeatherId;
  readonly tiles: readonly [WeatherId, WeatherId, WeatherId];
  readonly correctIndex: 0 | 1 | 2;
  readonly tier: 0 | 1 | 2;
  readonly theme: PreschoolTheme;
}

const pick = <T>(xs: readonly T[], rand: () => number): T =>
  xs[Math.floor(rand() * xs.length)]!;

const shuffleInPlace = <T>(xs: T[], rand: () => number): T[] => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};

const pickDistractors = (
  target: WeatherId,
  rand: () => number,
): readonly [WeatherId, WeatherId] => {
  const banned = new Set<WeatherId>([target]);
  for (const other of collidesWith(target)) banned.add(other);
  const pool = shuffleInPlace(
    ALL_WEATHERS.filter((id) => !banned.has(id)),
    rand,
  );
  return [pool[0]!, pool[1]!];
};

/**
 * Build one full run covering all 12 weather helpers exactly once,
 * tier-ordered. `startWith` pins the SSR'd round 0 to the front (§5 rule 11).
 */
export const generateRun = (
  rand: () => number = Math.random,
  startWith?: WeatherId,
): WeatherHelperRound[] => {
  const rounds: WeatherHelperRound[] = [];
  let prevTheme: PreschoolTheme | null = null;

  for (let tierIdx = 0; tierIdx < TIERS.length; tierIdx++) {
    const tierTargets = shuffleInPlace([...TIERS[tierIdx]!], rand);
    if (tierIdx === 0 && startWith !== undefined) {
      const idx = tierTargets.indexOf(startWith);
      if (idx > 0) {
        tierTargets.splice(idx, 1);
        tierTargets.unshift(startWith);
      }
    }

    for (const target of tierTargets) {
      const [d1, d2] = pickDistractors(target, rand);
      const triple = shuffleInPlace([target, d1, d2], rand);
      const tiles: readonly [WeatherId, WeatherId, WeatherId] = [
        triple[0]!,
        triple[1]!,
        triple[2]!,
      ];

      const themeChoices: readonly ThemeMeta[] =
        prevTheme === null ? THEMES : THEMES.filter((t) => t.key !== prevTheme);
      const theme = pick(themeChoices, rand).key;
      prevTheme = theme;

      rounds.push({
        target,
        tiles,
        correctIndex: tiles.indexOf(target) as 0 | 1 | 2,
        tier: tierIdx as 0 | 1 | 2,
        theme,
      });
    }
  }

  return rounds;
};

// ── Narration ──────────────────────────────────────────────────────

export interface RoundNarration {
  readonly intro: string;
  readonly correct: string;
  readonly rerun: string;
  readonly wrongIs: (tapped: WeatherId) => string;
  readonly reveal: string;
}

export const buildNarration = (round: WeatherHelperRound): RoundNarration => {
  const target = lookupWeather(round.target);
  const helperLower = target.helperName.toLowerCase();

  return {
    intro: target.prompt,
    correct: `${rightLead(target.name)} ${target.helperName}! ${target.hint}.`,
    rerun: `${WRONG_LEAD} Let's check the weather together.`,
    wrongIs: (tapped: WeatherId): string => {
      const w = lookupWeather(tapped);
      return `That's ${w.helperName.toLowerCase()} — for ${w.name.toLowerCase()} weather.`;
    },
    reveal: `Pick ${helperLower} — ${target.hint}.`,
  };
};

// ── Stats ──────────────────────────────────────────────────────────

export const STATS_KEY = 'weather_helper_stats_v1';

export interface WeatherHelperStats {
  readonly sessions: number;
  readonly chapters: number;
  readonly rounds: number;
  readonly correctFirstTry: number;
  readonly lastPlayed: string;
}

const ZERO: WeatherHelperStats = {
  sessions: 0,
  chapters: 0,
  rounds: 0,
  correctFirstTry: 0,
  lastPlayed: '',
};

export const loadWeatherHelperStats = (): WeatherHelperStats => {
  if (typeof localStorage === 'undefined') return ZERO;
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return ZERO;
    const parsed = JSON.parse(raw) as Partial<WeatherHelperStats>;
    return {
      sessions: Number(parsed.sessions) || 0,
      chapters: Number(parsed.chapters) || 0,
      rounds: Number(parsed.rounds) || 0,
      correctFirstTry: Number(parsed.correctFirstTry) || 0,
      lastPlayed: typeof parsed.lastPlayed === 'string' ? parsed.lastPlayed : '',
    };
  } catch {
    return ZERO;
  }
};

export const saveWeatherHelperStats = (stats: WeatherHelperStats): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    /* storage disabled / private mode */
  }
};
