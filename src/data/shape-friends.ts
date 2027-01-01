/**
 * Shape Friends — geometry recognition for ages 3–4.
 *
 * "Find the triangle!" A shape name appears with a short, concrete clue
 * ("3 sides and 3 corners"); three big pure-CSS shapes sit below it and the
 * child taps the matching one.
 *
 * ── Why this game ──────────────────────────────────────────────────
 *
 * The browse-only Shapes grid deck teaches shape names by tapping a chart,
 * but never asks the child to *find* one from a choice of three. Early-math
 * standards pair cardinality and patterns with shape recognition, and a
 * forced-choice game closes that loop inside `preschool-math` with zero
 * external image requests.
 *
 * ── Content comes straight from `src/data/shapes.ts` ───────────────
 *
 * All 14 shapes (`name`, `cssClass`, `group`, `fact`) are read out of
 * `ALL_CARDS` so the browse deck and the game can never drift. Visual
 * rendering reuses the shared pure-CSS `.gl-shape-figure--<cssClass>`
 * primitives in `src/styles/shape-figures.css`.
 *
 * What *is* authored locally:
 *   - **`CLUE`** — one short, child-friendly "what to look for" hint per
 *     shape, spoken during the guided correction and shown softly under
 *     the prompt name so a miss teaches a reusable visual rule rather than
 *     just pointing at the right card.
 *   - **`CONFUSABLE_GROUPS`** — keeps the multi-sided polygons
 *     (`pentagon` / `hexagon` / `octagon`) and the slanted four-siders
 *     (`parallelogram` / `trapezoid`) from crowding the same round for a
 *     three-year-old.
 *
 * ── Full run, no sampled sessions (§5 rule 11) ─────────────────────
 *
 * 14 shapes is a finite set worth completing: every shape appears as the
 * target **exactly once**, ordered round → basic → special (curves first,
 * then straight-edged, then polygons — the same sequence as `shapes.ts`).
 * `TOTAL_ROUNDS` is derived from `ALL_SHAPES.length`, so adding a shape
 * lengthens the run automatically. At 14 rounds (>= 12), `lib/chapters.ts`
 * splits the run into two gentle chapters of 7 + 7.
 *
 * Stats are bespoke (`shape_friends_stats_v1`), filed under
 * `preschool-math`, with the shared `chapters` field so stopping at the
 * halfway break counts as progress on `/stats`.
 */

import { ALL_CARDS, type ShapeCard, type ShapeGroup } from '@/data/shapes';
import { WRONG_LEAD, rightLead } from '@/data/preschool-narration';
import {
  THEMES,
  type PreschoolTheme,
  type ThemeMeta,
} from '@/lib/preschool-themes';

export { THEMES, THEME_BY_KEY } from '@/lib/preschool-themes';
export type { PreschoolTheme, ThemeMeta } from '@/lib/preschool-themes';

export type ShapeId = ShapeCard['cssClass'];

export interface ShapeMeta {
  readonly id: ShapeId;
  /** Display + spoken name, e.g. "Circle". */
  readonly name: string;
  /** Modifier slug for `.gl-shape-figure--<id>`. */
  readonly cssClass: string;
  /** Pedagogical group (`round` / `basic` / `special`) from `shapes.ts`. */
  readonly group: ShapeGroup;
  /** Kid-friendly fact from `shapes.ts`, spoken after a correct tap. */
  readonly fact: string;
  /** Short visual clue shown on the prompt and spoken on a guided miss. */
  readonly clue: string;
}

/**
 * Authored visual cues — one concrete "what to look for" phrase per shape.
 * Phrased so a pre-reader can scan for the distinguishing feature rather
 * than memorize an abstract label.
 */
const CLUE: Readonly<Record<string, string>> = {
  circle: 'round with no corners',
  oval: 'like a stretched circle',
  heart: 'the love shape with a point',
  crescent: 'curved like a slice of moon',
  square: '4 equal sides and 4 corners',
  rectangle: '2 long sides and 2 short sides',
  triangle: '3 sides and 3 corners',
  diamond: 'a square turned on its point',
  parallelogram: '4 slanted sides',
  trapezoid: 'wider on the bottom than the top',
  pentagon: '5 sides and 5 corners',
  hexagon: '6 sides and 6 corners',
  octagon: '8 sides like a stop sign',
  star: '5 pointy tips',
};

export const ALL_SHAPES: readonly ShapeId[] = ALL_CARDS.map((c) => c.cssClass);

const META_BY_ID: Readonly<Record<string, ShapeMeta>> = Object.fromEntries(
  ALL_CARDS.map((card) => {
    const clue = CLUE[card.cssClass];
    if (!clue) {
      throw new Error(
        `shape-friends: missing CLUE entry for "${card.cssClass}". Add one so every shape has a guided hint.`,
      );
    }
    return [
      card.cssClass,
      {
        id: card.cssClass,
        name: card.name,
        cssClass: card.cssClass,
        group: card.group,
        fact: card.fact,
        clue,
      } satisfies ShapeMeta,
    ];
  }),
);

export const lookupShape = (id: ShapeId): ShapeMeta => {
  const meta = META_BY_ID[id];
  if (!meta) throw new Error(`shape-friends: unknown shape "${id}"`);
  return meta;
};

/**
 * Rounds in one full run — every shape in `src/data/shapes.ts` once (14).
 * Derived from the shared deck so adding a shape extends the run instead
 * of leaving it unreachable.
 */
export const TOTAL_ROUNDS = ALL_SHAPES.length;

/**
 * Visually similar shapes that should never share the same round for a
 * three-year-old: a pentagon vs a hexagon or a parallelogram vs a
 * trapezoid requires fine side-counting that defeats quick recognition.
 */
const CONFUSABLE_GROUPS: ReadonlyArray<readonly ShapeId[]> = [
  ['pentagon', 'hexagon', 'octagon'],
  ['parallelogram', 'trapezoid'],
];

const collidesWith = (id: ShapeId): ReadonlySet<ShapeId> => {
  const out = new Set<ShapeId>();
  for (const group of CONFUSABLE_GROUPS) {
    if (!group.includes(id)) continue;
    for (const member of group) if (member !== id) out.add(member);
  }
  return out;
};

// ── Round shape ────────────────────────────────────────────────────

export interface ShapeRound {
  /** Target shape id — the correct answer. */
  readonly target: ShapeId;
  /** Three distinct shape ids in display order. One is `target`. */
  readonly tiles: readonly [ShapeId, ShapeId, ShapeId];
  /** Index (0/1/2) of `target` in `tiles`. */
  readonly correctIndex: 0 | 1 | 2;
  /** Tier this round came from (0 = round, 1 = basic, 2 = special). */
  readonly tier: 0 | 1 | 2;
  /** Theme rotated per round — drives the scene background ambience. */
  readonly theme: PreschoolTheme;
}

// ── Helpers ────────────────────────────────────────────────────────

const TIER_ORDER: readonly ShapeGroup[] = ['round', 'basic', 'special'];

const pick = <T>(xs: readonly T[], rand: () => number): T =>
  xs[Math.floor(rand() * xs.length)]!;

const shuffleInPlace = <T>(xs: T[], rand: () => number): T[] => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};

const pickDistractors = (target: ShapeId, rand: () => number): readonly [ShapeId, ShapeId] => {
  const banned = new Set<ShapeId>([target]);
  for (const c of collidesWith(target)) banned.add(c);
  const pool = shuffleInPlace(
    ALL_SHAPES.filter((id) => !banned.has(id)),
    rand,
  );
  return [pool[0]!, pool[1]!];
};

// ── Run generation ─────────────────────────────────────────────────

/**
 * Build one full run: every shape asked once, ordered curves → basic →
 * special. `startWith` pins the SSR'd round 0 to the front of a fresh
 * random run so the DOM handoff never duplicates or drops a shape (§5
 * rule 11).
 */
export const generateRun = (
  rand: () => number = Math.random,
  startWith?: ShapeId,
): ShapeRound[] => {
  const rounds: ShapeRound[] = [];
  let prevTheme: PreschoolTheme | null = null;

  for (let tierIdx = 0; tierIdx < TIER_ORDER.length; tierIdx++) {
    const group = TIER_ORDER[tierIdx]!;
    const tierTargets = shuffleInPlace(
      ALL_CARDS.filter((c) => c.group === group).map((c) => c.cssClass),
      rand,
    );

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
      const tiles: readonly [ShapeId, ShapeId, ShapeId] = [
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
  /** Asks the question — "Find the circle!" */
  readonly intro: string;
  /** Celebrates and delivers the shape's fact from `shapes.ts`. */
  readonly correct: string;
  /** Opens the guided correction. */
  readonly rerun: string;
  /** Names the tapped shape neutrally and restates the target. */
  readonly wrongIs: (tapped: ShapeId) => string;
  /** Points at the right shape with its reusable visual clue. */
  readonly reveal: string;
}

const articleFor = (word: string): string =>
  /^[aeiou]/i.test(word) ? 'an' : 'a';

export const buildNarration = (round: ShapeRound): RoundNarration => {
  const target = lookupShape(round.target);
  const t = target.name.toLowerCase();

  return {
    intro: `Find the ${t}!`,
    correct: `${rightLead(target.name)} That's the ${t}! ${target.fact}`,
    rerun: `${WRONG_LEAD} Let's look at the shapes together.`,
    wrongIs: (tapped: ShapeId): string => {
      const w = lookupShape(tapped);
      const wn = w.name.toLowerCase();
      return `That one is ${articleFor(wn)} ${wn}. We're looking for the ${t}.`;
    },
    reveal: `Here is the ${t} — ${target.clue}.`,
  };
};

// ── Stats ──────────────────────────────────────────────────────────

export const STATS_KEY = 'shape_friends_stats_v1';

export interface ShapeFriendsStats {
  readonly sessions: number;
  /**
   * Chapters finished (§5 rule 11, `lib/chapters.ts`). Counted at each break
   * and once more on completion so stopping halfway still counts as progress.
   */
  readonly chapters: number;
  readonly rounds: number;
  readonly correctFirstTry: number;
  /** `YYYY-MM-DD`, or `''` when never played. */
  readonly lastPlayed: string;
}

const ZERO: ShapeFriendsStats = {
  sessions: 0,
  chapters: 0,
  rounds: 0,
  correctFirstTry: 0,
  lastPlayed: '',
};

/** SSR-safe read — returns the zero state on the server or if storage is off. */
export const loadShapeFriendsStats = (): ShapeFriendsStats => {
  if (typeof localStorage === 'undefined') return ZERO;
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return ZERO;
    const parsed = JSON.parse(raw) as Partial<ShapeFriendsStats>;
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

export const saveShapeFriendsStats = (stats: ShapeFriendsStats): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    /* storage disabled / private mode — match site convention. */
  }
};
