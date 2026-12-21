import { createRandom, seedFrom } from "@screenjoy/runtime";
import { shuffle, puzzles, type Random } from "./puzzles.js";
import { trivia, type Card, type Entry } from "./trivia.js";

export type Question = {
  id: string; category: string; prompt: string; answers: string[]; correct: number; hint: string; explanation: string;
};

const randomFor = (key: string) => createRandom(seedFrom(key));
const groupsPerDeck = trivia.length / 3;

function slotAt(seed: string, gate: number) {
  const group = Math.floor(gate / 5);
  const slot = gate % 5;
  const second = randomFor(`schedule/${seed}/${group}`)() < 0.5 ? 3 : 4;
  return {
    isPuzzle: slot === 1 || slot === second,
    puzzlesBefore: group * 2 + Number(slot > 1) + Number(slot > second),
  };
}

// Reconstruct the original 148-card shuffle once when upgrading a bookmark.
// The two retired piano questions have no matching ID in the expanded bank.
function answered(seed: string, gates: number) {
  const count = gates - slotAt(seed, gates).puzzlesBefore;
  const key = "cards/" + seed;
  const ids = shuffle(Array.from({ length: 148 }, (_, i) => i + 1), randomFor(key));
  const random = randomFor(key + "/0");
  const old = [...shuffle(ids.slice(0, 74), random), ...shuffle(ids.slice(74), random)];
  return new Set(old.slice(0, count).map(i => "archive-" + String(i).padStart(3, "0")));
}

// Deal unseen cards before returning to anything from the old archive.
// Pick the hard slots first, spreading them across separate groups of five.
function deal(random: Random, opening: string, unseen: Card[], seen: Card[]) {
  const deck: Card[] = [];
  const recent = new Map<string, number>();
  for (const batch of [unseen, seen]) {
    if (!batch.length) continue;
    const hard = shuffle(batch.filter(card => card[9] === 3), random);
    const regular = shuffle(batch.filter(card => card[9] !== 3), random);
    const start = deck.length;
    const end = start + batch.length;
    const slots: number[] = [];
    // Leave the shared trio to the smaller, previously answered batch.
    for (let i = start - start % 3; i + 2 < end; i += 3) {
      const low = Math.max(start, i, 1);
      slots.push(low + Math.floor(random() * (i + 3 - low)));
    }
    const harder = new Set(shuffle(slots, random).slice(0, hard.length));
    while (deck.length < end) {
      const n = deck.length;
      const pool = !regular.length || (hard.length && harder.has(n)) ? hard : regular;
      const fits = ([topic]: Card) => {
        if (!n) return topic === opening;
        if (n === trivia.length - 1 && topic === opening) return false;
        return n < 6 ? !deck.some(card => card[0] === topic) : topic !== deck[n - 1][0];
      };
      let at = pool.findIndex(card => fits(card) && n - (recent.get(card[2]) ?? -30) >= 30);
      if (at < 0) at = pool.findIndex(fits);
      // A short legacy tail can contain only one topic.
      if (at < 0 && batch === seen && batch.length < 12) at = 0;
      if (at < 0) return null;
      const [card] = pool.splice(at, 1);
      recent.set(card[2], n);
      deck.push(card);
    }
  }
  return deck;
}

let cached: { seed: string; cycle: number; legacy: number; deck: Card[] } | undefined;

function archive(seed: string, cycle: number, legacy: number) {
  if (cached && cached.seed === seed && cached.cycle === cycle && cached.legacy === legacy) return cached.deck;
  const random = randomFor(`archive/v2/${seed}/${cycle}`);
  const previous = legacy && !cycle ? answered(seed, legacy) : new Set<string>();
  const unseen: Card[] = [], seen: Card[] = [];
  for (const card of trivia) (previous.has(card[8]) ? seen : unseen).push(card);
  // Keep one opening topic across cycles, and close each on a different topic.
  // On upgrades choose a topic absent from the old deck, even if only
  // one previously answered card remains at the end.
  const newTopics = ["Film & TV", "Games & internet", "Sports"];
  const opening = legacy ? newTopics[seedFrom(seed) % newTopics.length] : trivia[seedFrom(seed) % trivia.length][0];
  let deck = deal(random, opening, unseen, seen);
  for (let retry = 0; !deck && retry < 32; retry++) deck = deal(random, opening, unseen, seen);
  deck ??= [...shuffle(unseen, random), ...shuffle(seen, random)];
  cached = { seed, cycle, legacy, deck };
  return deck;
}

// Pair a lighter family with a more involved one. Shuffle both lists
// independently every 24 puzzles so all families play before one returns.
const light = [0, 2, 4, 5, 6, 7, 8, 9, 13, 18, 20, 21];
const involved = puzzles.map((_, i) => i).filter(i => !light.includes(i));

function familyAt(seed: string, ordinal: number) {
  const round = Math.floor(ordinal / puzzles.length);
  const random = randomFor(`families/${seed}/${round}`);
  const rows = [shuffle(light, random), shuffle(involved, random)];
  return rows[ordinal % 2][Math.floor(ordinal % puzzles.length / 2)];
}

function identity([category, prompt]: Entry) {
  // Reordering the same three clues doesn't make a new puzzle.
  if (category === "Common connections") return prompt.match(/[A-Z]{2,}/g)!.sort().join(" ");
  return prompt;
}

function puzzleCard(seed: string, ordinal: number) {
  const family = familyAt(seed, ordinal);
  const seen = new Set<string>();
  const first = ordinal - ordinal % (groupsPerDeck * 2);
  // Each family appears exactly once per round. Reconstruct only this
  // family's earlier draws in the current deck, including partial rounds.
  let entry: Entry;
  for (let round = Math.floor(first / puzzles.length); ; round++) {
    const random = randomFor(`roll/${seed}/${family}/${round}`);
    entry = puzzles[family](random);
    for (let retry = 0; seen.has(identity(entry)) && retry < 128; retry++) entry = puzzles[family](random);
    seen.add(identity(entry));
    if (round === Math.floor(ordinal / puzzles.length)) return entry;
  }
}

export function question(seed: string, index: number, legacy = 0): Question {
  const gate = index - legacy;
  const { isPuzzle, puzzlesBefore } = slotAt(seed, gate);
  const position = gate - puzzlesBefore;
  const entry = isPuzzle
    ? puzzleCard(seed, puzzlesBefore)
    : archive(seed, Math.floor(position / trivia.length), legacy)[position % trivia.length];
  const [category, prompt, answer, a, b, c, hint, explanation] = entry;
  const answers = shuffle([answer, a, b, c], randomFor(`options/v2/${seed}/${gate}`));
  const id = entry.length === 10 ? "card:" + entry[8] : "puzzle:" + category + "/" + identity(entry);
  return { id, category, prompt, answers, correct: answers.indexOf(answer), hint, explanation };
}
