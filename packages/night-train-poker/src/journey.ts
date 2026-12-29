import { createRandom, seedFrom } from "@screenjoy/runtime";
import { bestFive, category, code, handName, ranks, score, shuffle } from "./cards.js";
import { act, buyIn, deal, payouts, reveal, showdown, type Hand, type Move, type Seat } from "./holdem.js";
import { milestones, passengers } from "./passengers.js";
import { emptyMemory, legacyActions, remember, witnessed, type Memory } from "./memory.js";
import { decide, observe } from "./strategy.js";

function record() {
  return { hands: 0, wins: 0, entered: 0, raised: 0, showdowns: 0, shownWins: 0, net: 0 };
}

export type RecordBook = ReturnType<typeof record>;
export type Regular = RecordBook & { visits: number; read: number[]; faced: number; beaten: number };
type History = { number: number; net: number; result: string; lines: string[] };
export type Journey = {
  number: number;
  hand: Hand;
  queue: number[];
  arrival: number;
  news: string[];
  regulars: Regular[];
  memories: Memory[];
  stats: RecordBook & {
    rebuys: number; biggest: number; best: number[]; finishes: number[];
    streak: number; longest: number; splits: number;
  };
  recent: History[];
};

export const shortName = (id: number) => id === -1 ? "You" : passengers[id].name.split(" ")[0];
export const signed = (n: number) => n > 0 ? "+" + n : String(n);

export function unlocked(game: Journey, id: number) {
  const current = !game.hand.awards.length && game.hand.players.some(p => p.id === id);
  return milestones.filter(at => game.regulars[id].hands + Number(current) >= at).length;
}

export function readLine(game: Journey, id: number, line: number, tour = false) {
  if (!Number.isSafeInteger(id) || !game.regulars[id]) return false;
  const read = game.regulars[id].read;
  if (!Number.isInteger(line) || line < 0 || line >= (tour ? milestones.length : unlocked(game, id)) * 4 || read.includes(line)) return false;
  if (line % 2 && !read.includes(line - 1)) return false;
  read.push(line);
  return true;
}

function shuffleFor(seed: string, number: number) {
  return createRandom(seedFrom(`${seed}/deal/${number}`));
}

function arrive(id: number, random: () => number): Seat {
  return { id, stack: buyIn, stay: 20 + Math.floor(random() * 11) };
}

export function start(seed: string): Journey {
  const random = createRandom(seedFrom(seed + "/seating"));
  const queue = shuffle(passengers.map((_, i) => i), random);
  const regulars = passengers.map(() => ({ ...record(), visits: 0, read: [] as number[], faced: 0, beaten: 0 }));
  const guests = queue.splice(0, 3).map(id => {
    regulars[id].visits++;
    return arrive(id, random);
  });
  const hand = deal([{ id: -1, stack: buyIn, stay: 0 }, ...guests], 1, shuffleFor(seed, 1));
  return {
    number: 1, hand, queue, arrival: 0, news: [], regulars, recent: [], memories: passengers.map(emptyMemory),
    stats: { ...record(), rebuys: 0, biggest: 0, best: [], finishes: Array(9).fill(0), streak: 0, longest: 0, splits: 0 },
  };
}

// Gallery v1 saves used the Tavern names directly. Keep those historical
// witnesses when a table predates opponent memory.
const tavernNames = ["Nettle", "Borin", "Zahra", "Pip", "Grub", "Maud", "Orrin", "Rattle", "Vesper"];

// Upgrade in memory. Persist through the usual save on the next real action.
// Each name in a settled log identifies a passenger who was actually seated.
export function resumeJourney(game: Journey) {
  if (game.memories) return game;
  game.memories = passengers.map(emptyMemory);
  for (const { lines } of [...game.recent].reverse()) {
    const observation = legacyActions(lines);
    if (!observation) continue;
    passengers.forEach((person, id) => {
      if (lines.some(line => line.startsWith(shortName(id) + " · ") || line.startsWith(tavernNames[id] + " · "))) {
        remember(game.memories[id], observation, person.style.recall);
      }
    });
  }
  if (!game.hand.awards.length) {
    const actions = game.hand.log.map(({ seat, text }) => seat === 0 ? "You · " + text : text);
    const partial = legacyActions(actions);
    if (partial) game.hand.tells = partial;
  }
  return game;
}

export function leaving(p: Seat) {
  return p.id !== -1 && (p.stack === 0 || p.stay === 1);
}

function nextGuest(game: Journey) {
  // Every fifth visit can go to the longest-waiting guest with a locked
  // chapter. Counting visits keeps the rotation stable across reloads.
  // If the front guest waits this time, they get the next opening.
  const visits = game.regulars.reduce((sum, guest) => sum + guest.visits, 0);
  if ((visits + 1) % 5 === 0) {
    const index = game.queue.findIndex(id => unlocked(game, id) < milestones.length);
    if (index > 0) return game.queue.splice(index, 1)[0];
  }
  return game.queue.shift()!;
}

export function nextHand(game: Journey, seed: string) {
  if (!game.hand.awards.length) return false;
  const { players, dealer } = game.hand;
  const number = ++game.number;
  const random = createRandom(seedFrom(`${seed}/seating/${number}`));
  game.news = [];
  const seats: Seat[] = [];
  const departures: number[] = [];
  for (const { id, stack, stay } of players) {
    if (leaving({ id, stack, stay })) {
      departures.push(id);
      game.news.push(shortName(id) + (stack ? " cashed out" : " ran out of chips"));
    } else {
      if (!stack) game.stats.rebuys++;
      seats.push({ id, stack: stack || buyIn, stay: id === -1 ? 0 : stay - 1 });
    }
  }
  // Leave gaps between visits. No clock, random eviction, or mid-hand replacement.
  if (players.length === 4 && seats.length < 4) game.arrival = number + 7;
  if (seats.length === 1 || (seats.length < 4 && number >= game.arrival)) {
    const id = nextGuest(game);
    seats.push(arrive(id, random));
    const returning = game.regulars[id].visits++;
    game.news.push(shortName(id) + (returning ? " is back" : " joined"));
    game.arrival = number + 7;
  }
  // Even a priority seat requires a hand away from the table.
  game.queue.push(...departures);
  const next = players.slice(dealer + 1).find(p => !leaving(p)) ?? players[0];
  const button = seats.findIndex(s => s.id === next.id);
  game.hand = deal(seats, button, shuffleFor(seed, number));
  return true;
}

export function result(hand: Hand) {
  const { players, awards } = hand;
  const { winners } = awards[0];
  const names = winners.map(i => shortName(players[i].id)).join(" & ");
  const verb = winners.length > 1 ? " split " : winners[0] === 0 ? " win " : " wins ";
  return names + verb + awards[0].chips + (awards.length > 1 ? " · Side pot" + (awards.length > 2 ? "s" : "") : "");
}

export function winningHand(hand: Hand) {
  if (!showdown(hand)) return "Everyone else folded";
  const { winners } = hand.awards[0];
  const values = hand.players.filter(p => !p.folded)
    .map(p => score([...p.hole, ...hand.board])).sort((a, b) => b - a);
  const [best, second] = values;
  const name = handName(best);
  if (winners.length > 1 || name !== handName(second)) return name;
  // The same named hand can be decided by the second or third kicker.
  for (let place = 15 ** 3; place >= 1; place /= 15) {
    const high = Math.floor(best / place) % 15;
    if (high > Math.floor(second / place) % 15) {
      const label = category(best) === 5 ? " wins" : " kicker";
      return name + " · " + ranks[high - 2] + label;
    }
  }
  return name;
}

export function logLines(hand: Hand) {
  const { players, awards, board } = hand;
  const lines = ["Your cards · " + players[0].hole.map(code).join(" "),
    ...hand.log.map(entry => entry.seat < 0 ? entry.text : shortName(players[entry.seat].id) + " · " + entry.text)];
  if (showdown(hand)) {
    const winner = players[awards[0].winners[0]];
    lines.push("Best five · " + bestFive([...winner.hole, ...board]).map(code).join(" ") + " · " + winningHand(hand));
    for (const p of players.filter(p => !p.folded)) {
      lines.push(`${shortName(p.id)} · ${p.hole.map(code).join(" ")} · ${handName(score([...p.hole, ...board]))}`);
    }
  }
  awards.forEach(({ chips, winners }, i) => {
    lines.push((i ? "Side pot " + i : "Pot") + " · " + chips + " → " + winners.map(j => shortName(players[j].id)).join(" & "));
  });
  return lines;
}

function finish(game: Journey) {
  const { stats, hand } = game;
  const { players, awards, board } = hand;
  const shown = showdown(hand);
  const observation = witnessed(hand);
  if (observation) {
    for (const p of players.slice(1)) remember(game.memories[p.id], observation, passengers[p.id].style.recall);
  }
  const nets = payouts(hand).map((amount, seat) => amount - players[seat].total);
  players.forEach((p, i) => {
    const book = i ? game.regulars[p.id] : stats;
    book.hands++;
    book.net += nets[i];
    if (p.entered) book.entered++;
    if (p.raised) book.raised++;
    if (nets[i] > 0) book.wins++;
    if (shown && !p.folded) {
      book.showdowns++;
      if (nets[i] > 0) book.shownWins++;
      if (i && !players[0].folded) {
        const foe = game.regulars[p.id];
        foe.faced++;
        if (score([...players[0].hole, ...board]) > score([...p.hole, ...board])) foe.beaten++;
      }
    }
  });
  stats.streak = nets[0] > 0 ? stats.streak + 1 : 0;
  stats.longest = Math.max(stats.longest, stats.streak);
  if (awards.some(a => a.winners.includes(0) && a.winners.length > 1)) stats.splits++;
  if (nets[0] > 0) stats.biggest = Math.max(stats.biggest, ...awards.filter(a => a.winners.includes(0)).map(a => a.chips));
  if (shown && !players[0].folded) {
    const cards = [...players[0].hole, ...board];
    stats.finishes[category(score(cards))]++;
    if (!stats.best.length || score(cards) > score(stats.best)) stats.best = bestFive(cards);
  }
  game.recent.unshift({ number: game.number, net: nets[0], result: result(hand), lines: logLines(hand) });
  game.recent.length = Math.min(game.recent.length, 30);
}

// Exactly one atomic transition per input or thinking beat. Never advance past
// the player's decision or the result, even after a suspended tab resumes.
export function step(game: Journey, seed: string, move?: Move) {
  const { hand } = game;
  if (hand.awards.length || (hand.actor === 0) !== (move !== undefined)) return false;
  if (hand.actor < 0) reveal(hand);
  else {
    const player = hand.players[hand.actor];
    const random = createRandom(seedFrom(`${seed}/choice/${game.number}/${hand.log.length}`));
    const choice = move ?? decide(observe(hand), passengers[player.id].style, random, game.memories[player.id]);
    if (!act(hand, choice)) return false;
  }
  if (hand.awards.length) finish(game);
  return true;
}
