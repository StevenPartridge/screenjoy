import { category, score } from "./cards.js";
import { showdown, type Hand } from "./holdem.js";

// One observation per shared hand. A player can bet several streets or
// call and then fold without turning one deal into several samples.
export type Tells = {
  faced?: boolean;
  called?: boolean;
  lastBet?: number;
  shoved?: boolean;
  overbet?: boolean;
};

export type Memory = ReturnType<typeof emptyMemory>;
export function emptyMemory() {
  return {
    hands: 0, shoves: 0,
    weight: 0, pushed: 0, large: 0, aggressive: 0, faced: 0, folded: 0,
    called: 0, shown: 0, light: 0,
  };
}

export function validMemory(memory: Memory) {
  return memory && Number.isSafeInteger(memory.hands) && Number.isSafeInteger(memory.shoves) &&
    memory.shoves <= memory.hands && Object.keys(emptyMemory()).every(key => {
      const value = memory[key as keyof Memory];
      return Number.isFinite(value) && value >= 0 && value <= memory.hands;
    });
}

// Only evaluate a shown hand, and only on the street where the wager was
// made. Catching a pair on the river doesn't turn a flop bluff into value.
function shownLight(hand: Hand, street: number) {
  const hole = hand.players[0].hole;
  if (!street) return hole[0] % 13 !== hole[1] % 13 && hole.every(c => c % 13 < 9);
  const board = hand.board.slice(0, street);
  return category(score([...hole, ...board])) <= category(score(board));
}

export type Observation = Tells & { folded?: boolean; light?: boolean };

export function witnessed(hand: Hand): Observation | undefined {
  const hero = hand.players[0], t = hand.tells;
  if (!t) return;
  const light = t.lastBet !== undefined && !hero.folded && showdown(hand)
    ? shownLight(hand, t.lastBet) : undefined;
  return { ...t, folded: hero.folded, light };
}

export function remember(m: Memory, t: Observation, recall: number) {
  m.hands++;
  if (t.shoved) m.shoves++;
  m.weight = m.weight * recall + 1;
  m.pushed = m.pushed * recall + Number(!!t.shoved);
  m.large = m.large * recall + Number(!!t.overbet);
  m.aggressive = m.aggressive * recall + Number(t.lastBet !== undefined);
  m.faced = m.faced * recall + Number(!!t.faced);
  m.folded = m.folded * recall + Number(!!t.faced && !!t.folded);
  m.called = m.called * recall + Number(!!t.called);
  m.shown = m.shown * recall + Number(t.light !== undefined);
  m.light = m.light * recall + Number(t.light === true);
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

// Shrink small samples toward neutral play. Forgetting is measured in
// shared hands, so time away from the table can't change a passenger's read.
export function tendencies(m?: Memory) {
  const { weight, aggressive, pushed, large, faced, folded, called, shown, light } = m ?? emptyMemory();
  return {
    reckless: clamp((2 * pushed + large - .24 * weight) / (weight + 8)),
    pressure: clamp((aggressive - .35 * weight) / (.45 * weight + 3)),
    quiet: clamp((.25 * weight - aggressive) / (.25 * weight + 2)),
    bluffs: clamp((light - .18 * shown) / (.55 * shown + 1.5)),
    givesUp: clamp((folded - .45 * faced) / (.5 * faced + 2)),
    sticky: clamp((called - .42 * faced) / (.5 * faced + 2)),
  };
}

// The first version saved a text log. Recover public actions only. Never
// read a hole-card line, assume that a call was a shove, or infer a bluff.
export function legacyActions(lines: string[]): Observation | undefined {
  const result: Observation = {};
  let street = 0;
  let acted = false;
  for (const line of lines) {
    if (line.startsWith("Flop · ")) street = 3;
    if (line.startsWith("Turn · ")) street = 4;
    if (line.startsWith("River · ")) street = 5;
    if (!line.startsWith("You · ")) continue;
    const action = line.slice(6);
    if (action === "Fold") result.folded = result.faced = true;
    else if (/^Call [0-9]+/.test(action)) result.called = result.faced = true;
    else if (/^(Raise to|Bet) [0-9]+/.test(action)) {
      result.lastBet = street;
      if (action.endsWith(" · All in")) result.shoved = true;
    } else if (action !== "Check") continue;
    acted = true;
  }
  return acted ? result : undefined;
}
