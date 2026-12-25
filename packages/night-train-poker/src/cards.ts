export const ranks = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];
export const suits = ["♣","♦","♥","♠"];
const names = ["Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Jack","Queen","King","Ace"];
const plurals = names.map(name => name === "Six" ? "Sixes" : name + "s");
export const deck = Array.from({ length: 52 }, (_, i) => i);
export const code = (c: number) => ranks[c % 13] + suits[Math.floor(c / 13)];
export const describe = (c: number) => names[c % 13] + " of " + ["clubs","diamonds","hearts","spades"][Math.floor(c / 13)];

export function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const categories = ["High card", "One pair", "Two pair", "Three of a kind", "Straight",
  "Flush", "Full house", "Four of a kind", "Straight flush"];
const unit = 15 ** 5;
export const category = (value: number) => Math.floor(value / unit);

// A category followed by five base-15 tie breakers. Suits never break a tie.
function pack(group: number, values: number[]) {
  let result = group;
  for (let i = 0; i < 5; i++) result = result * 15 + (values[i] ?? 0);
  return result;
}

function straight(values: number[]) {
  let run = 1;
  for (let i = 1; i < values.length; i++) {
    run = values[i] === values[i - 1] - 1 ? run + 1 : 1;
    if (run === 5) return values[i] + 4;
  }
  return run === 4 && values.at(-1) === 2 && values[0] === 14 ? 5 : 0;
}

export function score(cards: number[]) {
  const counts = Array(15).fill(0);
  const flushes: number[][] = [[], [], [], []];
  for (const c of cards) {
    const value = c % 13 + 2;
    counts[value]++;
    flushes[Math.floor(c / 13)].push(value);
  }
  const values: number[] = [], pairs: number[] = [];
  let trips = 0, quads = 0;
  for (let i = 14; i >= 2; i--) {
    if (!counts[i]) continue;
    values.push(i);
    if (counts[i] === 4) quads = i;
    else if (counts[i] === 3 && !trips) trips = i;
    else if (counts[i] >= 2) pairs.push(i);
  }
  const flush = flushes.find(group => group.length >= 5)?.sort((a, b) => b - a);
  if (flush) {
    const high = straight(flush);
    if (high) return pack(8, [high]);
  }
  if (quads) return pack(7, [quads, values.find(v => v !== quads)!]);
  if (trips && pairs.length) return pack(6, [trips, pairs[0]]);
  if (flush) return pack(5, flush);
  const high = straight(values);
  if (high) return pack(4, [high]);
  if (trips) return pack(3, [trips, ...values.filter(v => v !== trips).slice(0, 2)]);
  const [a, b] = pairs;
  if (b) return pack(2, [a, b, values.find(v => v !== a && v !== b)!]);
  if (a) return pack(1, [a, ...values.filter(v => v !== a).slice(0, 3)]);
  return pack(0, values);
}

export function bestFive(cards: number[]) {
  const value = score(cards);
  let best = cards;
  for (const c of cards) {
    if (best.length <= 5) break;
    const fewer = best.filter(n => n !== c);
    if (score(fewer) === value) best = fewer;
  }
  return best;
}

export function handName(value: number) {
  const a = Math.floor(value / 15 ** 4) % 15 - 2;
  const b = Math.floor(value / 15 ** 3) % 15 - 2;
  return [
    names[a] + " high", "Pair of " + plurals[a], plurals[a] + " and " + plurals[b],
    "Three " + plurals[a], "Straight · " + names[a] + " high", "Flush · " + names[a] + " high",
    plurals[a] + " full of " + plurals[b], "Four " + plurals[a],
    a === 12 ? "Royal flush" : "Straight flush · " + names[a] + " high",
  ][category(value)];
}
