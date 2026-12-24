import type { Question, QuestionResponse, ScoreResult } from "@/types/exam";
import { countMatches } from "./short-answer";

// NCSBN-style scoring for Next Generation NCLEX item types. Pure: no I/O.
//
//   mcq        0/1
//   sata       +/-  : +1 per correct option selected, -1 per incorrect option
//                     selected, floored at 0; max = number of correct options
//   matrix     single-select rows: 0/1 per row
//              multi-select rows : +/- per row (floored at 0 per row)
//   bowtie     0/1 per slot: 1 condition + actionCount actions + parameterCount
//              parameters (extra picks beyond the slot count are ignored)
//   drag_drop  0/1 per target
//   highlight  +/-  (same rule as sata, over selectable segments)
//   short_answer  different official answers given / answers asked for (civics test)
//
// partialScore = points earned / points available (0..1).
// correct      = full credit (partialScore === 1).

const EPSILON = 1e-9;

function result(points: number, max: number): ScoreResult {
  if (max <= 0) return { correct: false, partialScore: 0 };
  const partialScore = Math.min(1, Math.max(0, points / max));
  return { correct: partialScore >= 1 - EPSILON, partialScore };
}

/** +/- rule: hits minus false positives, floored at 0. Duplicates are ignored. */
function plusMinus(selected: readonly string[], correct: readonly string[]): number {
  const key = new Set(correct);
  let points = 0;
  for (const id of new Set(selected)) points += key.has(id) ? 1 : -1;
  return Math.max(0, points);
}

/** Count of distinct `picked` ids (first `limit` taken) that appear in `correct`. */
function hits(picked: readonly string[], correct: readonly string[], limit: number): number {
  const key = new Set(correct);
  return [...new Set(picked)].slice(0, limit).filter((id) => key.has(id)).length;
}

/**
 * Scores a learner response against a question's answer key.
 * A response whose `type` does not match the question scores 0.
 */
export function scoreResponse(question: Question, response: QuestionResponse): ScoreResult {
  if (response.type !== question.type) return { correct: false, partialScore: 0 };

  switch (question.type) {
    case "mcq": {
      const r = response as Extract<QuestionResponse, { type: "mcq" }>;
      return result(r.selected === question.answer.correct ? 1 : 0, 1);
    }

    case "sata": {
      const r = response as Extract<QuestionResponse, { type: "sata" }>;
      const key = question.answer.correct;
      return result(plusMinus(r.selected, key), new Set(key).size);
    }

    case "matrix": {
      const r = response as Extract<QuestionResponse, { type: "matrix" }>;
      let points = 0;
      let max = 0;
      for (const row of question.options.rows) {
        const key = question.answer.correct[row.id] ?? [];
        const picked = r.selections[row.id] ?? [];
        if (question.options.multiple) {
          points += plusMinus(picked, key);
          max += new Set(key).size;
        } else {
          const unique = [...new Set(picked)];
          points += unique.length === 1 && unique[0] === key[0] ? 1 : 0;
          max += 1;
        }
      }
      return result(points, max);
    }

    case "bowtie": {
      const r = response as Extract<QuestionResponse, { type: "bowtie" }>;
      const { actionCount, parameterCount } = question.options;
      const points =
        (r.condition === question.answer.condition ? 1 : 0) +
        hits(r.actions, question.answer.actions, actionCount) +
        hits(r.parameters, question.answer.parameters, parameterCount);
      return result(points, 1 + actionCount + parameterCount);
    }

    case "drag_drop": {
      const r = response as Extract<QuestionResponse, { type: "drag_drop" }>;
      let points = 0;
      for (const target of question.options.targets) {
        const expected = question.answer.placements[target.id];
        if (expected !== undefined && r.placements[target.id] === expected) points += 1;
      }
      return result(points, question.options.targets.length);
    }

    case "highlight": {
      const r = response as Extract<QuestionResponse, { type: "highlight" }>;
      const key = question.answer.correct;
      return result(plusMinus(r.selected, key), new Set(key).size);
    }

    case "short_answer": {
      const r = response as Extract<QuestionResponse, { type: "short_answer" }>;
      const { need } = question.options;
      return result(Math.min(need, countMatches(question.answer.accepted, r.answers)), need);
    }
  }
}

/** Points-available for a question (useful for showing "3/5" style feedback). */
export function maxPoints(question: Question): number {
  switch (question.type) {
    case "mcq":
      return 1;
    case "sata":
    case "highlight":
      return new Set(question.answer.correct).size;
    case "matrix":
      return question.options.multiple
        ? question.options.rows.reduce(
            (n, row) => n + new Set(question.answer.correct[row.id] ?? []).size,
            0,
          )
        : question.options.rows.length;
    case "bowtie":
      return 1 + question.options.actionCount + question.options.parameterCount;
    case "drag_drop":
      return question.options.targets.length;
    case "short_answer":
      return question.options.need;
  }
}
