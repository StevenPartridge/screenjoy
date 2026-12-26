import { type Move } from "./holdem.js";
import { type Journey, nextHand, readLine, start, step } from "./journey.js";
import { parseSnapshot } from "./save.js";

export * from "./cards.js";
export * from "./holdem.js";
export * from "./journey.js";
export { tendencies, type Memory } from "./memory.js";
export { decide, observe, type Style } from "./strategy.js";
export { milestones, passengers } from "./passengers.js";
export { keyFor, tavernKey, parseBookmark, parseSnapshot } from "./save.js";

export type Turn = Move | "deal" | "auto" | "skip" | { passenger: number; line: number };

/** A missing table is fresh. Never silently restart a damaged snapshot. */
export function resume(previous: string | null, seed = "1944"): Journey {
  if (previous === null) return start(seed);
  const game = parseSnapshot(previous);
  if (!game) throw new TypeError("Invalid poker snapshot");
  return game;
}

/** The local UI and the server apply exactly the same legal transitions. */
export function applyTurn(game: Journey, turn: Turn, seed = "1944", tour = false) {
  if (typeof turn === "object") {
    if (!turn || Array.isArray(turn) || Object.keys(turn).length !== 2 ||
        !Object.hasOwn(turn, "passenger") || !Object.hasOwn(turn, "line")) return false;
    return readLine(game, turn.passenger, turn.line, tour);
  }
  if (turn === "deal") return nextHand(game, seed);
  if (turn === "auto" || turn === "skip") {
    if (!step(game, seed)) return false;
    if (turn === "skip") while (step(game, seed)) { /* Stop on a decision or result. */ }
    return true;
  }
  if (turn !== "call" && turn !== "fold" && !Number.isSafeInteger(turn)) return false;
  return step(game, seed, turn);
}

/** Submit only the turn from the client. The previous JSON and seed belong to the host. */
export function advance(previous: string | null, turn: Turn, seed = "1944"): string | null {
  const game = resume(previous, seed);
  return applyTurn(game, turn, seed) ? JSON.stringify(game) : null;
}
