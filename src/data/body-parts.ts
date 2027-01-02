/**
 * Body Parts Helper — functional body-parts recognition for ages 3–4.
 *
 * "Which one helps you smell yummy food and flowers?" A simple function
 * prompt appears; three big body-part cards sit below it and the child taps
 * the one that does that job.
 *
 * ── Content comes straight from `@/data/flashcards` ────────────────
 *
 * Identity (`name`, `emoji`, `fact`) is read out of the `bodyparts` deck in
 * `src/data/flashcards.ts` so the browse deck and this game can never drift.
 * Only the function question (`prompt`), the short card kicker (`job`), and
 * the reusable guided hint (`hint`) are authored locally.
 *
 * ── Collision groups ───────────────────────────────────────────────
 *
 * A three-year-old tapping "thumb" or "fingers" when asked about "hand" — or
 * "foot" for "leg", or "tongue" for "mouth" — is making a reasonable real-
 * world connection, not a mistake. Those groups never share a round:
 *   - `mouth` / `tongue` / `tooth`
 *   - `hand` / `thumb` / `fingers`
 *   - `leg` / `foot`
 *
 * ── Full run + chapters (§5 rule 11) ───────────────────────────────
 *
 * All 15 body parts appear as the target exactly once, ordered face & senses
 * → hands, arms & legs → inside your body. `TOTAL_ROUNDS` is derived from
 * `ALL_PARTS.length`, and `lib/chapters.ts` splits 15 rounds into three short
 * parts of 5 + 5 + 5.
 *
 * Filed under `preschool-cognitive` with the standard four-field stats shape
 * plus `chapters` (`body_parts_stats_v1`).
 */

import { DECKS } from '@/data/flashcards';
import { WRONG_LEAD, rightLead } from '@/data/preschool-narration';
import {
  THEMES,
  type PreschoolTheme,
  type ThemeMeta,
} from '@/lib/preschool-themes';

export { THEMES, THEME_BY_KEY } from '@/lib/preschool-themes';
export type { PreschoolTheme, ThemeMeta } from '@/lib/preschool-themes';

export type BodyPartId =
  | 'eyes' | 'ear' | 'nose' | 'mouth' | 'tongue' | 'tooth'
  | 'hand' | 'thumb' | 'fingers' | 'arm' | 'leg' | 'foot'
  | 'brain' | 'heart' | 'bone';

export interface BodyPartMeta {
  readonly id: BodyPartId;
  /** Display + spoken name from the `bodyparts` deck (e.g. "Ear"). */
  readonly name: string;
  /** Emoji face from the `bodyparts` deck. */
  readonly emoji: string;
  /** Kid-friendly fact from the `bodyparts` deck, spoken after a correct tap. */
  readonly fact: string;
  /** Function-based question spoken at the start of the round. */
  readonly prompt: string;
  /** Short 2–4 word badge on the prompt card. */
  readonly job: string;
  /** Short "what it does" phrase for the guided correction. */
  readonly hint: string;
}

const DECK_NAME: Readonly<Record<BodyPartId, string>> = {
  eyes: 'Eyes',
  ear: 'Ear',
  nose: 'Nose',
  mouth: 'Mouth',
  tongue: 'Tongue',
  tooth: 'Tooth',
  hand: 'Hand',
  thumb: 'Thumb',
  fingers: 'Fingers',
  arm: 'Arm',
  leg: 'Leg',
  foot: 'Foot',
  brain: 'Brain',
  heart: 'Heart',
  bone: 'Bone',
};

const COPY: Readonly<Record<BodyPartId, { prompt: string; job: string; hint: string }>> = {
  eyes: {
    prompt: 'Which one helps you see bright colours?',
    job: 'helps you see',
    hint: 'your eyes are for seeing',
  },
  ear: {
    prompt: 'Which one helps you hear music and birds?',
    job: 'helps you hear',
    hint: 'your ear is for listening and hearing',
  },
  nose: {
    prompt: 'Which one helps you smell yummy food and flowers?',
    job: 'helps you smell',
    hint: 'your nose is for smelling',
  },
  mouth: {
    prompt: 'Which one helps you talk, sing, and smile?',
    job: 'helps you talk & smile',
    hint: 'your mouth is for talking and smiling',
  },
  tongue: {
    prompt: 'Which one helps you taste sweet and salty things?',
    job: 'helps you taste',
    hint: 'your tongue is for tasting food',
  },
  tooth: {
    prompt: 'Which one helps you chew crunchy food?',
    job: 'helps you chew',
    hint: 'your tooth is for chewing food',
  },
  hand: {
    prompt: 'Which one helps you wave hello and draw pictures?',
    job: 'helps you wave & draw',
    hint: 'your hand is for waving and holding',
  },
  thumb: {
    prompt: 'Which one gives a big thumbs up?',
    job: 'big thumbs up',
    hint: 'your thumb helps you grip and give a thumbs up',
  },
  fingers: {
    prompt: 'Which ones help you point and count to ten?',
    job: 'help you point & count',
    hint: 'your fingers are for pointing and counting',
  },
  arm: {
    prompt: 'Which one helps you give a big hug?',
    job: 'helps you hug',
    hint: 'your arm is for hugging and reaching',
  },
  leg: {
    prompt: 'Which one helps you jump and dance?',
    job: 'helps you jump & dance',
    hint: 'your leg is for jumping and dancing',
  },
  foot: {
    prompt: 'Which one helps you kick a ball?',
    job: 'helps you kick a ball',
    hint: 'your foot stands on the ground and kicks a ball',
  },
  brain: {
    prompt: 'Which one inside your head helps you think and dream?',
    job: 'helps you think & dream',
    hint: 'your brain is for thinking and remembering',
  },
  heart: {
    prompt: 'Which one goes bump-bump and pumps your blood?',
    job: 'pumps your blood',
    hint: 'your heart beats inside your chest and pumps blood',
  },
  bone: {
    prompt: 'Which hard part inside you holds your body up strong?',
    job: 'holds you up strong',
    hint: 'your bone is hard and helps hold your body up',
  },
};

const TIERS: ReadonlyArray<readonly BodyPartId[]> = [
  // Face & senses first — most concrete and familiar to a 3yo.
  ['eyes', 'ear', 'nose', 'mouth', 'tongue', 'tooth'],
  // Limbs & hands next.
  ['hand', 'thumb', 'fingers', 'arm', 'leg', 'foot'],
  // Inside the body last.
  ['brain', 'heart', 'bone'],
];

export const ALL_PARTS: readonly BodyPartId[] = TIERS.flat();

/** Rounds in one full run — every body part asked once (15). */
export const TOTAL_ROUNDS = ALL_PARTS.length;

const META_BY_ID: Readonly<Record<BodyPartId, BodyPartMeta>> = (() => {
  const deck = DECKS.find((d) => d.key === 'bodyparts');
  if (!deck) {
    throw new Error(
      'body-parts: no "bodyparts" deck in @/data/flashcards. Restore it before building.',
    );
  }

  const out: Partial<Record<BodyPartId, BodyPartMeta>> = {};
  for (const id of ALL_PARTS) {
    const name = DECK_NAME[id];
    const card = deck.cards.find((c) => c.n === name);
    if (!card) {
      throw new Error(
        `body-parts: the "bodyparts" deck has no "${name}" card. Restore it or drop "${id}".`,
      );
    }
    const copy = COPY[id];
    out[id] = {
      id,
      name: card.n,
      emoji: card.e ?? '❓',
      fact: card.f,
      prompt: copy.prompt,
      job: copy.job,
      hint: copy.hint,
    };
  }
  return out as Record<BodyPartId, BodyPartMeta>;
})();

export const lookupPart = (id: BodyPartId): BodyPartMeta => META_BY_ID[id];

/**
 * Overlapping body parts that must never appear together as target +
 * distractor in the same round.
 */
const COLLISION_GROUPS: ReadonlyArray<readonly BodyPartId[]> = [
  ['mouth', 'tongue', 'tooth'],
  ['hand', 'thumb', 'fingers'],
  ['leg', 'foot'],
];

const collidesWith = (id: BodyPartId): ReadonlySet<BodyPartId> => {
  const out = new Set<BodyPartId>();
  for (const group of COLLISION_GROUPS) {
    if (!group.includes(id)) continue;
    for (const member of group) if (member !== id) out.add(member);
  }
  return out;
};

// ── Round shape ────────────────────────────────────────────────────

export interface BodyPartRound {
  /** Target body part id — the right answer. */
  readonly target: BodyPartId;
  /** Three distinct body parts in display order. One is `target`. */
  readonly tiles: readonly [BodyPartId, BodyPartId, BodyPartId];
  /** Index (0/1/2) of `target` in `tiles`. */
  readonly correctIndex: 0 | 1 | 2;
  /** Difficulty tier (0 = senses/face, 1 = hands/limbs, 2 = inside). */
  readonly tier: 0 | 1 | 2;
  /** Rotating ambient scene background. */
  readonly theme: PreschoolTheme;
}

// ── Run generation ─────────────────────────────────────────────────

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
  target: BodyPartId,
  rand: () => number,
): readonly [BodyPartId, BodyPartId] => {
  const banned = new Set<BodyPartId>([target]);
  for (const other of collidesWith(target)) banned.add(other);
  const pool = shuffleInPlace(
    ALL_PARTS.filter((id) => !banned.has(id)),
    rand,
  );
  return [pool[0]!, pool[1]!];
};

/**
 * Build one full run covering all 15 body parts exactly once, tier-ordered.
 * `startWith` pins the SSR'd round 0 to the front so the DOM handoff never
 * duplicates or drops a question (§5 rule 11).
 */
export const generateRun = (
  rand: () => number = Math.random,
  startWith?: BodyPartId,
): BodyPartRound[] => {
  const rounds: BodyPartRound[] = [];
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
      const tiles: readonly [BodyPartId, BodyPartId, BodyPartId] = [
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
  /** Function question — "Which one helps you smell yummy food and flowers?" */
  readonly intro: string;
  /** Celebrates and speaks the deck fact. */
  readonly correct: string;
  /** Opens the guided correction. */
  readonly rerun: string;
  /** Names the tapped body part neutrally. */
  readonly wrongIs: (tapped: BodyPartId) => string;
  /** Reveals the right answer and its reusable function hint. */
  readonly reveal: string;
}

export const buildNarration = (round: BodyPartRound): RoundNarration => {
  const target = lookupPart(round.target);
  const nameLower = target.name.toLowerCase();

  return {
    intro: target.prompt,
    correct: `${rightLead(target.name)} ${target.fact}`,
    rerun: `${WRONG_LEAD} Let's look together.`,
    wrongIs: (tapped: BodyPartId): string => {
      const w = lookupPart(tapped);
      return `That one is ${w.name.toLowerCase()}.`;
    },
    reveal: `It's ${nameLower} — ${target.hint}.`,
  };
};

// ── Stats ──────────────────────────────────────────────────────────

export const STATS_KEY = 'body_parts_stats_v1';

export interface BodyPartsStats {
  readonly sessions: number;
  readonly chapters: number;
  readonly rounds: number;
  readonly correctFirstTry: number;
  /** `YYYY-MM-DD`, or `''` when never played. */
  readonly lastPlayed: string;
}

const ZERO: BodyPartsStats = {
  sessions: 0,
  chapters: 0,
  rounds: 0,
  correctFirstTry: 0,
  lastPlayed: '',
};

export const loadBodyPartsStats = (): BodyPartsStats => {
  if (typeof localStorage === 'undefined') return ZERO;
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return ZERO;
    const parsed = JSON.parse(raw) as Partial<BodyPartsStats>;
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

export const saveBodyPartsStats = (stats: BodyPartsStats): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    /* storage disabled / private mode */
  }
};
