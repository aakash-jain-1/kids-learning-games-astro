/**
 * Rhyme Time — rhyme recognition for ages 3–4.
 *
 * "Cat. What rhymes with cat?" One target word with its picture, three
 * picture cards below, tap the one that rhymes.
 *
 * Second preschool-literacy game after Sound Friends, and its natural
 * partner: Sound Friends teaches the sound a word *starts* with, this one
 * teaches the sound it *ends* with. Together they cover the two halves of
 * phonological awareness a preschooler is expected to develop, and rhyme
 * recognition is the one that emerges around age 3 (rhyme *production* is a
 * four-year-old skill and is deliberately out of scope).
 *
 * ── Why the content had to be restructured ─────────────────────────
 *
 * The `rhyming` deck in `@/data/flashcards` has 14 cards, but each one
 * encodes a whole pair as a single display string — `n: 'Cat – Hat'` — with
 * **one** emoji for the pair. That shape works for a browse deck and is
 * useless for a forced choice, which needs every word to be an
 * independently pictured, independently tappable item. So this module
 * declares the pairs as typed `FAMILIES` with an emoji per *word*.
 *
 * What it still takes from the deck is the **fact**, the little rhyming
 * sentence that uses both words ("The cat sat on the mat and wore a funny
 * hat!"). It's spoken after a correct tap, it's already authored, and
 * sourcing it by card name means a rename over there fails this build
 * loudly rather than silently dropping the payoff line.
 *
 * Five of the 14 pairs are dropped, for the two reasons a pair can be
 * unusable here:
 *
 *   - **Can't be pictured**, so the card is unanswerable: **sheep–sleep**,
 *     **song–long**, **sun–fun**, **frog–bog**.
 *   - **Can't be reliably *said***: **bow–snow**. `bow` is a homograph —
 *     /boʊ/ the ribbon, /baʊ/ the bend — and the child never sees the word,
 *     only hears it. A voice that reads the option list as /baʊ/ presents
 *     *bow* as rhyming with *snow* when the two words the child actually
 *     heard don't rhyme at all, which is worse than a missing round: it
 *     teaches a false rhyme, out loud, in a game about listening. 🎀 next to
 *     it doesn't help, because the whole judgement is made by ear.
 *
 * Nine pairs remain — eighteen words, and a run asks about every one of
 * them (see `generateRun`).
 *
 * ── The distractor rule is the pedagogy ────────────────────────────
 *
 * Two guarantees:
 *
 *   1. **No distractor may rhyme with the target.** Every family below has
 *      a distinct rime, so drawing distractors from other families gives
 *      this for free — and `assertDistinctRimes` keeps it that way if
 *      someone adds an eleventh pair.
 *   2. **Tier 3 sets the alliteration trap.** The classic preschool rhyme
 *      error is matching on the *first* sound instead of the last — asked
 *      what rhymes with *cat*, a child reaches for *car*. At tier 3 one
 *      distractor deliberately shares the target's onset, so the round can
 *      only be won by attending to the end of the word. That's why each
 *      word carries an `onset`.
 *
 * ── Why the rime is never spoken on its own ────────────────────────
 *
 * The obvious script is "they both end with *at*", and for `at` that's
 * fine. But speech synthesis has no idea that the `ow` in *bow* and *snow*
 * is /oʊ/ and not the /aʊ/ of *cow*, and mispronouncing the rime teaches
 * the child the wrong sound in the one moment the game is trying to teach
 * the right one. So the spoken script always demonstrates with the two
 * words back to back ("Listen — cat, hat") and says they sound the same at
 * the end; the rime is shown as *text* instead (`rime`, rendered as a chip
 * once the answer is revealed) where it can't be mispronounced.
 *
 * Stats are bespoke (`rhyme_time_stats_v1`), the standard four-field
 * preschool shape with no stages. Filed under `preschool-literacy`.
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

// ── The pool ───────────────────────────────────────────────────────

export type RhymeFamilyId =
  | 'at' | 'og' | 'ee' | 'ouse'
  | 'ar' | 'oon' | 'ake'
  | 'ing' | 'ook';

export type RhymeWordId =
  | 'cat' | 'hat'
  | 'dog' | 'log'
  | 'bee' | 'tree'
  | 'mouse' | 'house'
  | 'star' | 'car'
  | 'moon' | 'spoon'
  | 'cake' | 'lake'
  | 'king' | 'ring'
  | 'book' | 'cook';

export interface RhymeWord {
  readonly id: RhymeWordId;
  /** Display + spoken word, e.g. "Cat". */
  readonly name: string;
  /** Big emoji used as the card face. */
  readonly emoji: string;
  /** The family this word belongs to — its partner shares it. */
  readonly family: RhymeFamilyId;
  /**
   * The sound the word *starts* with, as a phoneme key rather than a
   * letter: `king` and `cat` are both `k`. Used only to build the tier-3
   * alliteration trap, so it needs to be right about sound, not spelling.
   */
  readonly onset: string;
}

export interface RhymeFamily {
  readonly id: RhymeFamilyId;
  /** The shared ending, shown (never spoken) — e.g. "at" for cat/hat. */
  readonly rime: string;
  /** The two words. Either can be the target; the other is the answer. */
  readonly words: readonly [RhymeWordId, RhymeWordId];
  /** The deck's rhyming sentence, spoken after a correct tap. */
  readonly fact: string;
  /** Which `rhyming` deck card backs it, e.g. "Cat – Hat". */
  readonly deckName: string;
}

/**
 * Per-word picture and onset. The deck gives one emoji per *pair*, so
 * every one of these is authored here.
 */
const WORDS: Readonly<Record<RhymeWordId, { emoji: string; onset: string }>> = {
  cat: { emoji: '🐱', onset: 'k' },
  hat: { emoji: '🎩', onset: 'h' },
  dog: { emoji: '🐶', onset: 'd' },
  log: { emoji: '🪵', onset: 'l' },
  bee: { emoji: '🐝', onset: 'b' },
  tree: { emoji: '🌳', onset: 't' },
  mouse: { emoji: '🐭', onset: 'm' },
  house: { emoji: '🏠', onset: 'h' },
  star: { emoji: '⭐', onset: 's' },
  car: { emoji: '🚗', onset: 'k' },
  moon: { emoji: '🌙', onset: 'm' },
  spoon: { emoji: '🥄', onset: 's' },
  cake: { emoji: '🍰', onset: 'k' },
  lake: { emoji: '🏞️', onset: 'l' },
  king: { emoji: '🤴', onset: 'k' },
  ring: { emoji: '💍', onset: 'r' },
  book: { emoji: '📖', onset: 'b' },
  cook: { emoji: '👨‍🍳', onset: 'k' },
};

/** The ten kept pairs, with the deck card each one reads its fact from. */
const FAMILY_SPEC: ReadonlyArray<{
  id: RhymeFamilyId;
  rime: string;
  words: readonly [RhymeWordId, RhymeWordId];
  deckName: string;
}> = [
  { id: 'at', rime: 'at', words: ['cat', 'hat'], deckName: 'Cat – Hat' },
  { id: 'og', rime: 'og', words: ['dog', 'log'], deckName: 'Dog – Log' },
  { id: 'ee', rime: 'ee', words: ['bee', 'tree'], deckName: 'Bee – Tree' },
  { id: 'ouse', rime: 'ouse', words: ['mouse', 'house'], deckName: 'Mouse – House' },
  { id: 'ar', rime: 'ar', words: ['star', 'car'], deckName: 'Star – Car' },
  { id: 'oon', rime: 'oon', words: ['moon', 'spoon'], deckName: 'Moon – Spoon' },
  { id: 'ake', rime: 'ake', words: ['cake', 'lake'], deckName: 'Cake – Lake' },
  { id: 'ing', rime: 'ing', words: ['king', 'ring'], deckName: 'King – Ring' },
  { id: 'ook', rime: 'ook', words: ['book', 'cook'], deckName: 'Book – Cook' },
];

export const FAMILIES: readonly RhymeFamily[] = (() => {
  const deck = DECKS.find((d) => d.key === 'rhyming');
  if (!deck) {
    throw new Error(
      'rhyme-time: no "rhyming" deck in @/data/flashcards. Every pair reads ' +
        'its spoken fact from it — restore the deck.',
    );
  }

  return FAMILY_SPEC.map((spec) => {
    const card = deck.cards.find((c) => c.n === spec.deckName);
    if (!card) {
      throw new Error(
        `rhyme-time: the "rhyming" deck has no "${spec.deckName}" card. ` +
          `Restore it or drop the "${spec.id}" family.`,
      );
    }
    return {
      id: spec.id,
      rime: spec.rime,
      words: spec.words,
      fact: card.f,
      deckName: spec.deckName,
    };
  });
})();

/**
 * Guard the one property the whole game rests on: no two families may share
 * a rime, or a "distractor from another family" could rhyme with the target
 * and the round would have two right answers.
 */
(() => {
  const seen = new Set<string>();
  for (const f of FAMILIES) {
    if (seen.has(f.rime)) {
      throw new Error(
        `rhyme-time: two families share the rime "-${f.rime}". Distractors ` +
          'are drawn from other families, so rimes must be unique or a ' +
          'round can have two right answers.',
      );
    }
    seen.add(f.rime);
  }
})();

const FAMILY_BY_ID: Readonly<Record<RhymeFamilyId, RhymeFamily>> =
  Object.fromEntries(FAMILIES.map((f) => [f.id, f])) as Record<RhymeFamilyId, RhymeFamily>;

const WORD_BY_ID: Readonly<Record<RhymeWordId, RhymeWord>> = (() => {
  const map: Partial<Record<RhymeWordId, RhymeWord>> = {};
  for (const family of FAMILIES) {
    for (const id of family.words) {
      map[id] = {
        id,
        name: id.charAt(0).toUpperCase() + id.slice(1),
        emoji: WORDS[id].emoji,
        family: family.id,
        onset: WORDS[id].onset,
      };
    }
  }
  return map as Record<RhymeWordId, RhymeWord>;
})();

export const ALL_WORDS: readonly RhymeWordId[] = FAMILIES.flatMap((f) => [...f.words]);

export const lookupWord = (id: RhymeWordId): RhymeWord => WORD_BY_ID[id];
export const lookupFamily = (id: RhymeFamilyId): RhymeFamily => FAMILY_BY_ID[id];

// ── Tier progression ───────────────────────────────────────────────

/** Animals and objects a 3yo names without hesitating. */
const TIER_1_FAMILIES: readonly RhymeFamilyId[] = ['at', 'og', 'ee', 'ouse'];
/** Still concrete, but a step further from the everyday. */
const TIER_2_FAMILIES: readonly RhymeFamilyId[] = ['ar', 'oon', 'ake'];
/**
 * Tier 3 is where the alliteration trap is set, so both families here have
 * at least one word that shares an onset with a word outside the family —
 * `cook`/`king` against cat, car, cake; `book` against bee. Three of the
 * four tier-3 rounds therefore carry a trap; `ring` is the one word in the
 * whole pool with no onset twin anywhere, so its round falls back to
 * ordinary distractors.
 */
const TIER_3_FAMILIES: readonly RhymeFamilyId[] = ['ing', 'ook'];

/** The tiers in play order. Together they list every family exactly once. */
const TIERS: ReadonlyArray<readonly RhymeFamilyId[]> = [
  TIER_1_FAMILIES,
  TIER_2_FAMILIES,
  TIER_3_FAMILIES,
];

/**
 * Rounds in one full run — 18, i.e. every word gets a turn as the prompt.
 *
 * Derived from the families so adding a tenth pair lengthens the run
 * instead of leaving it unreachable.
 */
export const TOTAL_ROUNDS = TIERS.reduce((n, tier) => n + tier.length * 2, 0);

// Every family is in exactly one tier. Asserted at module load: the
// promise of a run is "you heard all of them", which is only true if the
// tiers partition FAMILIES.
(() => {
  const flat = TIERS.flat();
  if (new Set(flat).size !== flat.length) {
    throw new Error('rhyme-time: a family appears in more than one tier');
  }
  const missing = FAMILIES.filter((f) => !flat.includes(f.id)).map((f) => f.id);
  if (missing.length > 0) {
    throw new Error(`rhyme-time: families missing from the tiers: ${missing.join(', ')}`);
  }
})();

// ── Round shape ────────────────────────────────────────────────────

export interface RhymeRound {
  /** The word shown in the prompt card. */
  readonly target: RhymeWordId;
  /** Its rhyming partner — the correct card. */
  readonly answer: RhymeWordId;
  /** Words on the three cards, in display order. One is `answer`. */
  readonly tiles: readonly [RhymeWordId, RhymeWordId, RhymeWordId];
  /** Position (0/1/2) of the correct card, so a tap validates without rescanning. */
  readonly correctIndex: 0 | 1 | 2;
  /** Tier this round came from (0-2). Parent stats / debug only. */
  readonly tier: 0 | 1 | 2;
  /** Theme rotated per round — drives the scene background ambience. */
  readonly theme: PreschoolTheme;
}

// ── Helpers ────────────────────────────────────────────────────────

/** Pick a random element from `xs`. Caller asserts `xs.length > 0`. */
const pick = <T>(xs: readonly T[], rand: () => number): T =>
  xs[Math.floor(rand() * xs.length)]!;

/** Fisher-Yates shuffle of `xs` in place. */
const shuffleInPlace = <T>(xs: T[], rand: () => number): T[] => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};

/**
 * Two distractors, neither of which rhymes with the target.
 *
 * Both come from families other than the target's — which is what makes
 * them non-rhyming, given every family's rime is unique — and from
 * different families to each other, so the tray never contains a rhyming
 * pair that isn't the answer.
 *
 * At tier 3 the first distractor is drawn from the words that share the
 * target's **onset**: asked what rhymes with *cook*, the tray will hold
 * *cat* or *car* or *cake*, and the round can only be won by listening to
 * the end of the word rather than the start.
 */
/**
 * Words that start with the same sound as `target` but can't rhyme with it,
 * i.e. the candidates for the tier-3 alliteration trap. Empty for any word
 * whose onset is unique across the pool (`ring`, `dog`, `tree`).
 */
const trapWordsFor = (target: RhymeWordId): RhymeWordId[] => {
  const word = lookupWord(target);
  return ALL_WORDS.filter(
    (w) => lookupWord(w).family !== word.family && lookupWord(w).onset === word.onset,
  );
};

const pickDistractors = (
  target: RhymeWordId,
  tier: 0 | 1 | 2,
  rand: () => number,
): readonly [RhymeWordId, RhymeWordId] => {
  const targetWord = lookupWord(target);
  const eligible = ALL_WORDS.filter((w) => lookupWord(w).family !== targetWord.family);

  const trap = trapWordsFor(target);
  const first = tier === 2 && trap.length > 0 ? pick(trap, rand) : pick(eligible, rand);

  const firstFamily = lookupWord(first).family;
  const rest = eligible.filter((w) => lookupWord(w).family !== firstFamily);
  const second = pick(rest, rand);

  return [first, second];
};

// ── Run ────────────────────────────────────────────────────────────

/** One question: a family plus which of its two words is the prompt. */
interface RunStep {
  readonly familyId: RhymeFamilyId;
  readonly forward: boolean;
  readonly tier: 0 | 1 | 2;
}

/**
 * Order one tier's questions so the same family is never asked twice in a
 * row.
 *
 * "What rhymes with hat?" straight after "what rhymes with cat?" is
 * answerable by pointing at the card you were just shown, from memory,
 * without listening to either word — which is the one thing this game is
 * for. Separating a family's two questions is what keeps the second one
 * real.
 *
 * Greedy by remaining count: take the family with the most questions still
 * owed that isn't the one just asked, ties broken at random. Every family
 * owes two and the smallest tier holds two families, so a valid ordering
 * always exists, and taking the most-owed first is what stops the
 * algorithm stranding a family's last question next to its first — exactly
 * where a shuffle-then-repair pass fails. Lifted from Opposites Friends,
 * which has the same shape of problem.
 */
const orderTier = (
  familyIds: readonly RhymeFamilyId[],
  tier: 0 | 1 | 2,
  rand: () => number,
  startWith: Omit<RunStep, 'tier'> | null = null,
): RunStep[] => {
  const owed = new Map<RhymeFamilyId, number>(familyIds.map((id) => [id, 2]));
  // Which word prompts first; the family's second question flips it.
  const firstForward = new Map<RhymeFamilyId, boolean>(
    familyIds.map((id) => [id, rand() < 0.5]),
  );

  const out: RunStep[] = [];
  let prev: RhymeFamilyId | null = null;

  // A pinned opening question just becomes the first greedy choice, so the
  // rest of the tier is built around it and the no-repeat rule holds
  // through the join like anywhere else.
  if (startWith && owed.has(startWith.familyId)) {
    firstForward.set(startWith.familyId, startWith.forward);
    out.push({ ...startWith, tier });
    owed.set(startWith.familyId, 1);
    prev = startWith.familyId;
  }

  while (out.length < familyIds.length * 2) {
    const candidates = [...owed].filter(([id, n]) => n > 0 && id !== prev);
    const most = Math.max(...candidates.map(([, n]) => n));
    const [familyId, remaining] = pick(
      candidates.filter(([, n]) => n === most),
      rand,
    );

    out.push({
      familyId,
      forward: remaining === 2 ? firstForward.get(familyId)! : !firstForward.get(familyId)!,
      tier,
    });
    owed.set(familyId, remaining - 1);
    prev = familyId;
  }

  return out;
};

/**
 * Build one full run: **every word gets a turn as the prompt** (CONTEXT.md
 * §5 rule 11, adopted here 2026-08-22).
 *
 * Asking a family both ways was always the design — *cat → hat* and
 * *hat → cat* were equally likely — because a child who only ever sees one
 * direction can learn "the hat card is the answer" rather than the rhyme.
 * But the old 8-round session picked one direction per family, so within a
 * sitting each pair was only ever heard one way round, and eight of the
 * nine families was the most a play could reach.
 *
 * Doing both directions also means every one of the eighteen words is
 * spoken as the prompt, which is the position where it's named clearly and
 * on its own; as a distractor it's only ever read out in a list of three.
 *
 * Tier order still runs familiar → less familiar, ending on the two
 * families that can set the alliteration trap.
 *
 * `rand` is injectable so the page can SSR a deterministic round 0
 * (`generateRun(() => 0.42)[0]`) and the specs can assert a stable first
 * paint.
 *
 * `startWith` pins the word the run opens on, which is how the page hands
 * the SSR'd round 0 over to a fresh random run. It exists so the page
 * doesn't have to generate freely and then cut that question out: removing
 * a round from the middle of a run leaves its two former neighbours
 * adjacent, and those can be the same family — the exact collision
 * `orderTier` is here to prevent. Pinning has no such gap. Ignored if the
 * word isn't in the first tier (it always is: the SSR round is a run's
 * round 0), and the caller should check `run[0]` before relying on it.
 */
export const generateRun = (
  rand: () => number = Math.random,
  startWith?: RhymeWordId,
): RhymeRound[] => {
  const rounds: RhymeRound[] = [];
  let prevTheme: PreschoolTheme | null = null;

  const pinned: Omit<RunStep, 'tier'> | null =
    startWith === undefined
      ? null
      : {
          familyId: lookupWord(startWith).family,
          forward: lookupFamily(lookupWord(startWith).family).words[0] === startWith,
        };

  const steps: RunStep[] = TIERS.flatMap((tierPool, tierIndex) =>
    orderTier(tierPool, tierIndex as 0 | 1 | 2, rand, tierIndex === 0 ? pinned : null),
  );

  for (const { familyId, forward, tier } of steps) {
    const family = lookupFamily(familyId);
    const [first, second] = family.words;
    const target = forward ? first : second;
    const answer = forward ? second : first;

    const [d1, d2] = pickDistractors(target, tier, rand);
    const triple: RhymeWordId[] = [answer, d1, d2];
    shuffleInPlace(triple, rand);
    const tiles: readonly [RhymeWordId, RhymeWordId, RhymeWordId] = [
      triple[0]!, triple[1]!, triple[2]!,
    ];

    const themeChoices: readonly ThemeMeta[] =
      prevTheme === null ? THEMES : THEMES.filter((t) => t.key !== prevTheme);
    const theme = pick(themeChoices, rand).key;
    prevTheme = theme;

    rounds.push({
      target,
      answer,
      tiles,
      correctIndex: tiles.indexOf(answer) as 0 | 1 | 2,
      tier,
      theme,
    });
  }

  return rounds;
};

// ── Narration ──────────────────────────────────────────────────────

export interface RoundNarration {
  /** Names the target, asks the question, then reads the three options. */
  readonly intro: string;
  /** Celebrates, then delivers the deck's rhyming sentence. */
  readonly correct: string;
  /** Opens the guided correction. */
  readonly rerun: string;
  /** Names what the child tapped, neutrally, and restates the goal. */
  readonly wrongIs: (tapped: RhymeWordId) => string;
  /** Demonstrates the rhyme with the two words back to back. */
  readonly reveal: string;
}

/**
 * Build the round's script.
 *
 * The intro reads the three options aloud, which is not padding: the child
 * cannot read the labels, so an unspoken option is an option they can't
 * judge. Everything else follows the family's rules — the round is never
 * failed, no score is shown, and the correction names the tapped word
 * without scolding before demonstrating the rhyme.
 */
export const buildNarration = (round: RhymeRound): RoundNarration => {
  const target = lookupWord(round.target);
  const answer = lookupWord(round.answer);
  const family = lookupFamily(target.family);
  const t = target.name.toLowerCase();
  const a = answer.name.toLowerCase();
  const options = round.tiles.map((id) => lookupWord(id).name.toLowerCase());

  return {
    intro: `${target.name}. What rhymes with ${t}? Listen — ${options[0]}, ${options[1]}, or ${options[2]}?`,
    correct: `${rightLead(target.name)} ${target.name} and ${answer.name} rhyme! ${family.fact}`,
    rerun: `${WRONG_LEAD} Let's listen again.`,
    wrongIs: (tapped: RhymeWordId): string => {
      const w = lookupWord(tapped);
      return `${t} and ${w.name.toLowerCase()} end with different sounds. We want the one that rhymes with ${t}.`;
    },
    // Demonstrates with the two words rather than naming the rime — see the
    // header note on why the rime is never spoken alone. "They end the same
    // way" rather than "they sound the same at the end" so that no phrasing
    // here contains a bare rime either ("at" would have been one).
    reveal: `Listen — ${t}, ${a}. They end the same way! ${target.name} and ${answer.name} rhyme.`,
  };
};

// ── Stats ──────────────────────────────────────────────────────────

export const STATS_KEY = 'rhyme_time_stats_v1';

export interface RhymeTimeStats {
  /**
   * Completed runs through every word. Named `sessions` because the
   * on-disk shape is shared across every preschool game; it counted
   * 8-round sessions before 2026-08-22.
   */
  readonly sessions: number;
  /**
   * Chapters finished (§5 rule 11, `lib/chapters.ts`). Counted at each break
   * and once more on completion, so a finished run adds one per chapter here
   * and one to `sessions` — which on its own reports zero for a child who
   * plays a part a day rather than sitting through a whole run in one go.
   */
  readonly chapters: number;
  readonly rounds: number;
  readonly correctFirstTry: number;
  /** `YYYY-MM-DD`, or `''` when never played. */
  readonly lastPlayed: string;
}

const ZERO: RhymeTimeStats = {
  sessions: 0,
  chapters: 0,
  rounds: 0,
  correctFirstTry: 0,
  lastPlayed: '',
};

/** SSR-safe read — returns the zero state on the server or if storage is off. */
export const loadRhymeTimeStats = (): RhymeTimeStats => {
  if (typeof localStorage === 'undefined') return ZERO;
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return ZERO;
    const parsed = JSON.parse(raw) as Partial<RhymeTimeStats>;
    return {
      sessions: Number(parsed.sessions) || 0,
      // Absent before chapters shipped; `|| 0` upgrades an old blob
      // in place rather than discarding a child's history.
      chapters: Number(parsed.chapters) || 0,
      rounds: Number(parsed.rounds) || 0,
      correctFirstTry: Number(parsed.correctFirstTry) || 0,
      lastPlayed: typeof parsed.lastPlayed === 'string' ? parsed.lastPlayed : '',
    };
  } catch {
    return ZERO;
  }
};

export const saveRhymeTimeStats = (stats: RhymeTimeStats): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    /* storage disabled / private mode — match site convention. */
  }
};
