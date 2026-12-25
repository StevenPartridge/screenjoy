import type { HoleSettings } from './course.js';
import { generateHole, holeAddress, settingsFromAddress } from './generator.js';

export type RoundLength = 9 | 18;
export type Round = {
  start: string;
  length: RoundLength;
  scores: number[];
  /** Keep the benchmark for the result screen, even after saving a new best. */
  previousBest?: number[] | null;
};
export type RoundSnapshot = Round & {
  pars: number[];
  best: number[] | null;
  complete: boolean;
  strokes: number;
  toPar: number;
  /** Strokes ahead (negative) or behind the previous record through the same holes. */
  vsBest: number | null;
};

export const BEST_ROUNDS_KEY = 'screenjoy:pocket-golf:bests:v1';
export const sum = (scores: number[]) => scores.reduce((total, n) => total + n, 0);
export const relative = (n: number) => n === 0 ? 'E' : n > 0 ? '+' + n : String(n);
export const roundFinished = (round?: Round) => !!round && round.scores.length === round.length;

export function courseHole(start: HoleSettings, offset: number): HoleSettings {
  return { ...start, index: (start.index + offset) % 1000000 };
}

export function coursePars(round: Round) {
  const start = settingsFromAddress(round.start)!;
  return Array.from({ length: round.length }, (_, i) => generateHole(courseHole(start, i)).par);
}

function validScores(value: unknown, max: number): value is number[] {
  return Array.isArray(value) && value.length <= max &&
    value.every(n => Number.isSafeInteger(n) && n > 0 && n <= Number.MAX_SAFE_INTEGER / 18);
}

/** Regenerate pars and totals. Only store the starting address and actual strokes. */
export function parseRound(value: unknown): Round | null {
  if (!value || typeof value !== 'object') return null;
  const { start, length, scores, previousBest } = value as Round;
  if ((length !== 9 && length !== 18) || typeof start !== 'string' || !validScores(scores, length)) return null;
  const settings = settingsFromAddress(start);
  if (!settings || holeAddress(settings) !== start) return null;
  if (previousBest != null && (scores.length !== length || !validScores(previousBest, length) || previousBest.length !== length)) return null;
  return { start, length, scores, ...(previousBest !== undefined && { previousBest }) };
}

function sameCourse(a: Round, b: Round) {
  return a.start === b.start && a.length === b.length;
}

export class BestRounds {
  private memory: Round[] = [];
  private unavailable = false;
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'>) {}

  get saved() { return !this.unavailable; }

  list(): Round[] {
    if (!this.unavailable) {
      let raw: string | null;
      try { raw = this.storage().getItem(BEST_ROUNDS_KEY); }
      catch { this.unavailable = true; return structuredClone(this.memory); }
      try {
        const rows: unknown = JSON.parse(raw ?? '[]');
        this.memory = Array.isArray(rows) ? rows.map(parseRound).filter((r): r is Round => !!r && roundFinished(r)) : [];
      } catch { this.memory = []; }
    }
    return structuredClone(this.memory);
  }

  best(round: Round) {
    return this.list().find(entry => sameCourse(entry, round))?.scores ?? null;
  }

  /** Persist a real, complete card. Never splice together the best individual holes. */
  record(round: Round) {
    if (!roundFinished(round)) throw new Error('Finish the round before recording a best.');
    const rows = this.list();
    const previous = rows.find(entry => sameCourse(entry, round))?.scores ?? null;
    const scores = previous && sum(previous) <= sum(round.scores) ? previous : round.scores;
    this.memory = [{ start: round.start, length: round.length, scores: [...scores] },
      ...rows.filter(entry => !sameCourse(entry, round))];
    if (!this.unavailable) {
      try { this.storage().setItem(BEST_ROUNDS_KEY, JSON.stringify(this.memory)); }
      catch { this.unavailable = true; }
    }
    return previous;
  }
}

export const bestRounds = new BestRounds(() => globalThis.localStorage);

export function roundSnapshot(round: Round, pars: number[]): RoundSnapshot {
  const strokes = sum(round.scores);
  const complete = roundFinished(round);
  const best = bestRounds.best(round);
  const target = complete ? round.previousBest : best;
  const played = round.scores.length;
  return {
    ...structuredClone(round), pars: [...pars], best, complete, strokes,
    toPar: strokes - sum(pars.slice(0, played)),
    vsBest: target && played ? strokes - sum(target.slice(0, played)) : null,
  };
}
