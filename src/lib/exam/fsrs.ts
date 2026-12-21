// FSRS-5 spaced-repetition scheduler (Free Spaced Repetition Scheduler).
// Pure: no I/O. Maps 1:1 onto `review_queue` rows (stability, difficulty, reps,
// lapses, state, last_review_at, due_at).
//
// Model (FSRS-5, default published parameters, desired retention 0.9):
//   R(t, S)   = (1 + FACTOR * t / S) ^ DECAY            DECAY = -0.5, FACTOR = 19/81
//   S0(G)     = w[G-1]
//   D0(G)     = w4 - e^(w5 * (G - 1)) + 1               clamped to [1, 10]
//   D'        = D - w6 * (G - 3) * (10 - D) / 9          (linear damping)
//   D''       = w7 * D0(4) + (1 - w7) * D'               (mean reversion)
//   S'recall  = S * (e^w8 * (11 - D) * S^-w9 * (e^(w10 * (1 - R)) - 1) * hard * easy + 1)
//                 hard = w15 if G = 2, easy = w16 if G = 4
//   S'forget  = min(S / e^(w17 * w18), w11 * D^-w12 * ((S + 1)^w13 - 1) * e^(w14 * (1 - R)))
//               (post-lapse cap as in the FSRS-5 reference, ts-fsrs 4.x / fsrs-rs)
//   S'short   = S * e^(w17 * (G - 3 + w18))              (same-day reviews)
//   interval  = S / FACTOR * (r^(1/DECAY) - 1)  (= S days at r = 0.9)
//
// Learning steps (new / learning / relearning cards) are short fixed delays;
// graduating to `review` schedules in whole days from stability.

export type ReviewCard = {
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: "new" | "learning" | "review" | "relearning";
  lastReviewAt: Date | null;
  dueAt: Date;
};

export type Grade = 1 | 2 | 3 | 4; // again, hard, good, easy

/** FSRS-5 default parameters (w0..w18). */
export const FSRS_DEFAULT_WEIGHTS: readonly number[] = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
  1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];

export const DESIRED_RETENTION = 0.9;
export const MAXIMUM_INTERVAL_DAYS = 36500;

const w = FSRS_DEFAULT_WEIGHTS;
const DECAY = -0.5;
const FACTOR = 19 / 81; // so that R(S, S) = 0.9
const MIN_STABILITY = 0.01;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Delay (minutes) for cards still in a learning step, by grade. */
const LEARNING_STEP_MINUTES: Record<1 | 2 | 3, number> = { 1: 1, 2: 5, 3: 10 };
const RELEARNING_STEP_MINUTES = 10;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * MINUTE_MS);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

function forgettingCurve(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + (FACTOR * Math.max(0, elapsedDays)) / stability, DECAY);
}

function initStability(g: Grade): number {
  return Math.max(MIN_STABILITY, w[g - 1]);
}

function initDifficulty(g: Grade): number {
  return w[4] - Math.exp(w[5] * (g - 1)) + 1;
}

function nextDifficulty(d: number, g: Grade): number {
  const delta = -w[6] * (g - 3);
  const damped = d + (delta * (10 - d)) / 9;
  const reverted = w[7] * initDifficulty(4) + (1 - w[7]) * damped;
  return clamp(reverted, 1, 10);
}

function recallStability(d: number, s: number, r: number, g: Grade): number {
  const hard = g === 2 ? w[15] : 1;
  const easy = g === 4 ? w[16] : 1;
  return (
    s *
    (Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hard * easy +
      1)
  );
}

function forgetStability(d: number, s: number, r: number): number {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  return Math.min(sf, s / Math.exp(w[17] * w[18]));
}

function shortTermStability(s: number, g: Grade): number {
  return s * Math.exp(w[17] * (g - 3 + w[18]));
}

/** Interval in whole days for a stability at the desired retention. */
function nextIntervalDays(stability: number): number {
  const raw = (stability / FACTOR) * (Math.pow(DESIRED_RETENTION, 1 / DECAY) - 1);
  return clamp(Math.round(raw), 1, MAXIMUM_INTERVAL_DAYS);
}

function elapsedDays(card: ReviewCard, now: Date): number {
  if (!card.lastReviewAt) return 0;
  return Math.max(0, (now.getTime() - card.lastReviewAt.getTime()) / DAY_MS);
}

export function newCard(now: Date): ReviewCard {
  return {
    stability: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    state: "new",
    lastReviewAt: null,
    dueAt: new Date(now.getTime()),
  };
}

/** Probability of recall right now (0..1). New / never-reviewed cards return 0. */
export function retrievability(card: ReviewCard, now: Date): number {
  if (card.state === "new" || !card.lastReviewAt || card.stability <= 0) return 0;
  return forgettingCurve(elapsedDays(card, now), card.stability);
}

/** Apply a review with the given grade at `now`; returns a new card (input untouched). */
export function scheduleReview(card: ReviewCard, grade: Grade, now: Date): ReviewCard {
  const g = clamp(Math.round(grade), 1, 4) as Grade;
  const reps = card.reps + 1;

  // First ever review: initialise memory state.
  if (card.state === "new" || card.stability <= 0 || !card.lastReviewAt) {
    const stability = initStability(g);
    const difficulty = clamp(initDifficulty(g), 1, 10);
    if (g === 4) {
      return {
        stability,
        difficulty,
        reps,
        lapses: card.lapses,
        state: "review",
        lastReviewAt: now,
        dueAt: addDays(now, nextIntervalDays(stability)),
      };
    }
    return {
      stability,
      difficulty,
      reps,
      lapses: card.lapses,
      state: "learning",
      lastReviewAt: now,
      dueAt: addMinutes(now, LEARNING_STEP_MINUTES[g]),
    };
  }

  const t = elapsedDays(card, now);
  const r = forgettingCurve(t, card.stability);
  const difficulty = nextDifficulty(card.difficulty, g);
  const sameDay = t < 1;

  if (card.state === "learning" || card.state === "relearning") {
    const stability = Math.max(
      MIN_STABILITY,
      sameDay ? shortTermStability(card.stability, g) : g === 1 ? forgetStability(card.difficulty, card.stability, r) : recallStability(card.difficulty, card.stability, r, g),
    );
    if (g <= 2) {
      return {
        stability,
        difficulty,
        reps,
        lapses: card.lapses,
        state: card.state,
        lastReviewAt: now,
        // Again restarts at the first step; Hard repeats the longer step.
        dueAt: g === 1
          ? addMinutes(now, card.state === "relearning" ? RELEARNING_STEP_MINUTES : LEARNING_STEP_MINUTES[1])
          : addMinutes(now, LEARNING_STEP_MINUTES[3]),
      };
    }
    return {
      stability,
      difficulty,
      reps,
      lapses: card.lapses,
      state: "review",
      lastReviewAt: now,
      dueAt: addDays(now, nextIntervalDays(stability)),
    };
  }

  // state === "review"
  if (g === 1) {
    const stability = Math.max(
      MIN_STABILITY,
      sameDay ? Math.min(card.stability, shortTermStability(card.stability, g)) : forgetStability(card.difficulty, card.stability, r),
    );
    return {
      stability,
      difficulty,
      reps,
      lapses: card.lapses + 1,
      state: "relearning",
      lastReviewAt: now,
      dueAt: addMinutes(now, RELEARNING_STEP_MINUTES),
    };
  }

  const stability = Math.max(
    MIN_STABILITY,
    sameDay ? shortTermStability(card.stability, g) : recallStability(card.difficulty, card.stability, r, g),
  );
  return {
    stability,
    difficulty,
    reps,
    lapses: card.lapses,
    state: "review",
    lastReviewAt: now,
    dueAt: addDays(now, nextIntervalDays(stability)),
  };
}
