import { seedFrom, browserStorage, type GameStorage } from "@screenjoy/runtime";
import { validMemory } from "./memory.js";
import { resumeJourney, start, type Journey } from "./journey.js";
import { passengers } from "./passengers.js";

export const keyFor = (seed = "1944") => "screenjoy.night-train-poker.v1:" + seed;

export const tavernKey = (seed = "1944", tour = false) =>
  "screenjoy.crooked-crown.v1:" + (tour ? "tour:" : "play:") + seed;

// The checksum catches partial or damaged local records. Never silently replace
// an unreadable bookmark with a new table.
export function parseBookmark(raw: string): Journey | undefined {
  const split = raw.indexOf("/");
  const payload = raw.slice(split + 1);
  if (split < 1 || String(seedFrom(payload)) !== raw.slice(0, split)) return;
  return parseSnapshot(payload);
}

export function parseSnapshot(payload: string): Journey | undefined {
  try {
    const game: Journey = JSON.parse(payload);
    const { hand, regulars, queue, stats, recent } = game;
    const { players, board, runout, actor, dealer, awards } = hand;
    const ids = [...queue, ...players.slice(1).map(p => p.id)];
    const cards = [...board, ...runout, ...players.flatMap(p => p.hole)];
    const integer = Number.isSafeInteger;
    const card = (n: number) => integer(n) && n >= 0 && n < 52;
    const seat = (n: number) => integer(n) && n >= 0 && n < players.length;
    // Values formatted as numbers in the table and journal must be numbers.
    if (![game.number, game.arrival, hand.target, hand.lastRaise].every(integer) ||
        (game.memories !== undefined && (game.memories.length !== passengers.length || !game.memories.every(validMemory))) ||
        (hand.aggressor !== undefined && !seat(hand.aggressor)) ||
        (hand.tells !== undefined && (typeof hand.tells !== "object" ||
          !Object.entries(hand.tells).every(([key, value]) => key === "lastBet"
            ? typeof value === "number" && [0, 3, 4, 5].includes(value) && value <= board.length
            : typeof value === "boolean"))) ||
        !game.news.every(line => typeof line === "string") ||
        !regulars.every(r => Array.isArray(r.read) && r.read.every(integer) &&
          Object.entries(r).every(([key, value]) => key === "read" || integer(value))) ||
        !Object.entries(stats).every(([key, value]) => key === "best" || key === "finishes" || integer(value)) ||
        !stats.best.every(card) || !stats.finishes.every(integer) ||
        !recent.every(r => integer(r.number) && integer(r.net) && typeof r.result === "string" &&
          r.lines.every(line => typeof line === "string")) ||
        !hand.log.every(entry => (entry.seat === -1 || seat(entry.seat)) && typeof entry.text === "string") ||
        !awards.every(a => integer(a.chips) && a.winners.length && a.winners.every(seat)) ||
        (awards.length && (!recent.length || actor !== -1)) ||
        ids.length !== passengers.length ||
        regulars.length !== ids.length || !passengers.every((_, i) => ids.includes(i)) ||
        players.length < 2 || players.length > 4 || players[0].id !== -1 ||
        !players.every(p => [p.stack, p.bet, p.total, p.stay].every(n => integer(n) && n >= 0) &&
          typeof p.action === "string" && p.hole.length === 2) ||
        !cards.every(card) || new Set(cards).size !== cards.length ||
        board.length + runout.length !== 5 || ![0, 3, 4, 5].includes(board.length) ||
        !seat(dealer) || (actor !== -1 && !seat(actor)) ||
        stats.finishes.length !== 9 || game.number !== stats.hands + Number(!awards.length)) return;
    return resumeJourney(game);
  } catch { return; }
}

export class Bookmark {
  game: Journey;
  warning = "";
  private last: string | null = null;

  constructor(readonly seed: string, private storage: GameStorage = browserStorage, readonly key = keyFor(seed)) {
    this.game = start(seed);
    try {
      this.last = this.storage.getItem(this.key);
      if (this.last !== null) {
        const saved = parseBookmark(this.last);
        if (saved) this.game = saved;
        else this.warning = "Unreadable save · Playing without saving";
      }
    } catch { this.warning = "Storage unavailable · This session only"; }
  }

  // Another active tab may have taken the turn since this one was hidden.
  refresh() {
    if (this.warning) return false;
    try {
      const raw = this.storage.getItem(this.key);
      if (raw === this.last) return false;
      const saved = raw === null ? start(this.seed) : parseBookmark(raw);
      if (!saved) this.warning = "Save changed · This session only";
      else this.game = saved;
      this.last = raw;
      return true;
    } catch {
      this.warning = "Storage unavailable · This session only";
      return false;
    }
  }

  save() {
    if (this.warning || this.refresh()) return;
    try {
      const payload = JSON.stringify(this.game);
      const raw = seedFrom(payload) + "/" + payload;
      this.storage.setItem(this.key, raw);
      this.last = raw;
    } catch { this.warning = "Couldn’t save · This session only"; }
  }
}
