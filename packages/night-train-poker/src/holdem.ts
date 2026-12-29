import type { Tells } from "./memory.js";
import { code, deck, score, shuffle } from "./cards.js";

export const buyIn = 200;
export const bigBlind = 2;
export type Seat = { id: number; stack: number; stay: number };
export type Player = Seat & {
  hole: number[];
  bet: number;
  total: number;
  folded: boolean;
  actedAt: number | null;
  action: string;
  entered: boolean;
  raised: boolean;
};
export type Move = "fold" | "call" | number; // A number is the new street total.
export type Award = { chips: number; winners: number[] };
export type Hand = {
  players: Player[];
  tells?: Tells;
  aggressor?: number;
  dealer: number;
  board: number[];
  runout: number[];
  target: number;
  lastRaise: number;
  actor: number; // -1 while running out the board or after settlement
  awards: Award[];
  log: { seat: number; text: string }[];
};
export const pot = (hand: Hand) => hand.players.reduce((total, p) => total + p.total, 0);
export const street = (hand: Hand) => ["Pre-flop", "", "", "Flop", "Turn", "River"][hand.board.length];
export const showdown = (hand: Hand) => hand.players.filter(p => !p.folded).length > 1 && hand.awards.length > 0;

function invest(hand: Hand, index: number, amount: number, action: string) {
  const p = hand.players[index];
  p.stack -= amount;
  p.bet += amount;
  p.total += amount;
  p.action = action;
  hand.log.push({ seat: index, text: action + (!p.stack && !p.folded ? " · All in" : "") });
}

export function deal(seats: Seat[], dealer: number, random: () => number): Hand {
  const cards = shuffle([...deck], random);
  const hand: Hand = {
    players: seats.map(s => ({
      ...s, hole: cards.splice(0, 2), bet: 0, total: 0, actedAt: null,
      folded: false, action: "", entered: false, raised: false,
    })),
    board: [], runout: cards.slice(0, 5), dealer, actor: -1, target: bigBlind,
    lastRaise: bigBlind, awards: [], log: [{ seat: -1, text: "Pre-flop" }],
  };
  const small = seats.length === 2 ? dealer : (dealer + 1) % seats.length;
  const big = (small + 1) % seats.length;
  invest(hand, small, 1, "Small blind 1");
  const amount = Math.min(seats[big].stack, bigBlind);
  invest(hand, big, amount, "Big blind " + amount);
  nextActor(hand, big);
  return hand;
}

function nextActor(hand: Hand, after: number) {
  const live = hand.players.filter(p => !p.folded);
  hand.actor = -1;
  if (live.length === 1) return settle(hand);
  const canBet = live.filter(p => p.stack > 0);
  // No betting into an empty side pot. A lone stack may still owe a call.
  if (canBet.length < 2) hand.target = Math.max(...live.map(p => p.bet));
  for (let i = 1; i <= hand.players.length; i++) {
    const seat = (after + i) % hand.players.length;
    const p = hand.players[seat];
    if (p.folded || !p.stack) continue;
    if (p.bet < hand.target || (canBet.length > 1 && p.actedAt === null)) {
      hand.actor = seat;
      return;
    }
  }
  if (hand.board.length === 5) settle(hand);
  else refund(hand);
}

// Advancing a street is a separate step so an all-in board is dealt in order.
export function reveal(hand: Hand) {
  if (hand.actor !== -1 || hand.awards.length) return false;
  const cards = hand.runout.splice(0, hand.board.length ? 1 : 3);
  hand.board.push(...cards);
  hand.log.push({ seat: -1, text: street(hand) + " · " + cards.map(code).join(" ") });
  hand.target = 0;
  delete hand.aggressor;
  hand.lastRaise = bigBlind;
  for (const p of hand.players) {
    p.bet = 0;
    p.actedAt = null;
    if (!p.folded) p.action = "";
  }
  nextActor(hand, hand.dealer);
  return true;
}

export function options(hand: Hand) {
  const p = hand.players[hand.actor];
  const call = Math.min(p.stack, hand.target - p.bet);
  const max = p.bet + p.stack;
  const min = Math.min(max, hand.target + hand.lastRaise);
  // One or several short all-ins must add up to a full raise to reopen action.
  const canRaise = max > hand.target &&
    (p.actedAt === null || hand.target - p.actedAt >= hand.lastRaise) &&
    hand.players.some(other => other !== p && !other.folded && other.stack > 0);
  return { call, canRaise, min, max };
}

export function act(hand: Hand, move: Move) {
  const seat = hand.actor;
  if (seat < 0) return false;
  const p = hand.players[seat];
  const { call, canRaise, min, max } = options(hand);
  const oldTarget = hand.target;
  const before = pot(hand);
  if (move === "fold") {
    p.folded = true;
    invest(hand, seat, 0, "Fold");
  } else if (move === "call") {
    invest(hand, seat, call, call ? "Call " + call : "Check");
  } else {
    if (!canRaise || !Number.isInteger(move) || move < min || move > max) return false;
    invest(hand, seat, move - p.bet, (hand.target ? "Raise to " : "Bet ") + move);
    hand.lastRaise = Math.max(hand.lastRaise, move - hand.target);
    hand.target = move;
    hand.aggressor = seat;
    if (!hand.board.length) p.raised = true;
  }
  if (p.id === -1) {
    const tells = hand.tells ??= {};
    if (call > 0) tells.faced = true;
    if (move === "call" && call > 0) tells.called = true;
    if (typeof move === "number") {
      tells.lastBet = hand.board.length;
      if (move === max) tells.shoved = true;
      if (move - oldTarget > before + call) tells.overbet = true;
    }
  }
  if (!hand.board.length && (p.raised || (move === "call" && call))) p.entered = true;
  p.actedAt = hand.target;
  nextActor(hand, seat);
  return true;
}

function refund(hand: Hand) {
  const { players } = hand;
  const amounts = players.map(p => p.total).sort((a, b) => b - a);
  const excess = amounts[0] - amounts[1];
  if (excess) {
    const seat = players.findIndex(p => p.total === amounts[0]);
    players[seat].stack += excess;
    players[seat].total -= excess;
    players[seat].bet -= excess;
    hand.log.push({ seat, text: "Uncalled · " + excess + " returned" });
  }
}

function settle(hand: Hand) {
  refund(hand);
  const { players, board, dealer } = hand;
  const scores = players.map(p => p.folded ? -1 : score([...p.hole, ...board]));
  // Only live stack caps create different eligibility. Folded chips stay in.
  const caps = [...new Set(players.filter(p => !p.folded).map(p => p.total))].sort((a, b) => a - b);
  let previous = 0;
  for (const cap of caps) {
    const chips = players.reduce((n, p) => n + Math.max(0, Math.min(p.total, cap) - previous), 0);
    previous = cap;
    if (!chips) continue;
    const eligible = scores.map((s, i) => players[i].total >= cap ? s : -1);
    const high = Math.max(...eligible);
    // Odd chips go clockwise from the button.
    const winners: number[] = [];
    for (let i = 1; i <= players.length; i++) {
      const seat = (dealer + i) % players.length;
      if (eligible[seat] === high) winners.push(seat);
    }
    hand.awards.push({ chips, winners });
  }
  payouts(hand).forEach((amount, seat) => { players[seat].stack += amount; });
}

// Gross winnings per seat. The winner order within each pot decides odd chips.
export function payouts({ players, awards }: Hand) {
  const amounts = players.map(() => 0);
  for (const { chips, winners } of awards) {
    winners.forEach((seat, i) => {
      amounts[seat] += Math.floor(chips / winners.length) + Number(i < chips % winners.length);
    });
  }
  return amounts;
}
