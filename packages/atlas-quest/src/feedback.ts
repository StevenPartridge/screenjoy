import { browserStorage, type GameStorage } from "@screenjoy/runtime";
import type { Question } from "./questions.js";

export const FEEDBACK_KEY = "screenjoy.atlas-quest.feedback.v1";
export type Rating = "up" | "down";
export type Vote = {
  id: string; prompt: string; answer: string | null; category: string; family: string | null;
  rating: Rating; seed: string; index: number; legacy?: number; ratedAt: string;
};

function parse(raw: string | null, strict: boolean) {
  const votes = new Map<string, Vote>();
  try {
    const data = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return null;
    for (const item of data) {
      if (typeof item?.id !== "string" || !/^(card|puzzle):./.test(item.id) ||
          typeof item.prompt !== "string" || !(item.answer === null || typeof item.answer === "string") || typeof item.category !== "string" ||
          !(item.family === null || typeof item.family === "string") || !["up", "down"].includes(item.rating) ||
          typeof item.seed !== "string" || !Number.isSafeInteger(item.index) || item.index < 0 ||
          typeof item.ratedAt !== "string" || !Number.isFinite(Date.parse(item.ratedAt)) ||
          (item.legacy !== undefined && (!Number.isSafeInteger(item.legacy) || item.legacy < 0 || item.legacy > item.index))) {
        if (strict) return null;
        continue;
      }
      if (strict && votes.has(item.id)) return null;
      votes.set(item.id, item);
    }
    return votes;
  } catch { return null; }
}

export function parseRatings(raw: string) {
  const votes = parse(raw, true);
  return votes && [...votes.values()];
}

export class Feedback {
  constructor(private storage: GameStorage = browserStorage) {}
  private votes = new Map<string, Vote>();
  private saved = true;

  // Re-read before edits so another tab's ratings survive. If writes are
  // blocked, keep the live collection available for editing and download.
  private read() {
    if (!this.saved) return;
    try { this.votes = parse(this.storage.getItem(FEEDBACK_KEY), false) ?? new Map(); }
    catch { this.saved = false; }
  }

  private status(id: string) {
    return { rating: this.votes.get(id)?.rating, count: this.votes.size, saved: this.saved };
  }

  private save(id: string) {
    if (this.saved) {
      try { this.storage.setItem(FEEDBACK_KEY, JSON.stringify([...this.votes.values()])); }
      catch { this.saved = false; }
    }
    return this.status(id);
  }

  load(id: string) {
    this.read();
    return this.status(id);
  }

  toggle(q: Question, seed: string, index: number, rating: Rating, solved: boolean, legacy = 0) {
    this.read();
    const { id, prompt, answers, correct, category } = q;
    const previous = this.votes.get(id);
    if (previous?.rating === rating) this.votes.delete(id);
    else this.votes.set(id, {
      id, prompt, answer: solved ? answers[correct] : previous?.answer ?? null,
      category, family: id.startsWith("puzzle:") ? category : null,
      rating, seed, index, legacy: legacy || undefined, ratedAt: new Date().toISOString(),
    });
    return this.save(id);
  }

  // Only include an answer in a rating after the player has seen it.
  solved(q: Question) {
    if (this.votes.get(q.id)?.answer !== null) return;
    this.read();
    const vote = this.votes.get(q.id);
    if (vote?.answer !== null) return;
    vote.answer = q.answers[q.correct];
    return this.save(q.id);
  }

  json() {
    this.read();
    return JSON.stringify([...this.votes.values()], null, 2);
  }
}
