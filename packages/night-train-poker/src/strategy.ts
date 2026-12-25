import { tendencies, type Memory } from "./memory.js";
import { deck, score } from "./cards.js";
import { type Hand, type Move, options, pot } from "./holdem.js";

export type Style = {
  caution: number;
  aggression: number;
  bluff: number;
  sizing: number;
  trap: number;
  recall: number; // weight retained after another shared hand
  challenge: number; // willingness to widen a calling range
  steal: number; // willingness to attack frequent folds
};

// Keep the deal and all other hole cards out of the decision model.
export function observe(hand: Hand) {
  const { actor, players, board, target, dealer } = hand;
  const p = players[actor];
  const rivals = players.filter(other => other !== p && !other.folded);
  const legal = options(hand);
  const cap = p.total + legal.call;
  const eligible = players.reduce((sum, r) => sum + Math.min(cap, r.total), 0);
  const committed = rivals.filter(r => !r.stack || r.bet >= target).length;
  const facingHuman = hand.aggressor === 0 || (hand.aggressor === undefined &&
    players[0].bet === target && hand.tells?.lastBet === board.length && target > 0);
  return {
    ...legal, target, board, hole: p.hole, pot: pot(hand), eligible, committed,
    humanLive: !players[0].folded, facingHuman,
    allIn: legal.call > 0 && (legal.call === p.stack || rivals.some(r => !r.stack && r.bet === target)),
    rivals: rivals.length, button: actor === dealer, reraised: p.actedAt !== null,
    contestable: rivals.reduce((n, r) => n + Math.min(p.stack, r.stack), 0),
    risk: Math.max(...rivals.map(r => Math.min(r.stack + r.bet, p.stack + p.bet))) - p.bet,
    pressure: players.filter(r => !r.folded && r.raised && r !== p).length,
  };
}

type View = ReturnType<typeof observe>;

// Sample possible boards and opponent holdings from the unseen deck, splitting
// ties fractionally. The simulation has its own random stream, separate from play.
function equity({ board, hole, rivals }: View, random: () => number) {
  const pool = deck.filter(c => !board.includes(c) && !hole.includes(c));
  const trials = 144;
  let share = 0;
  for (let t = 0; t < trials; t++) {
    const needed = 5 - board.length;
    for (let i = 0; i < needed + rivals * 2; i++) {
      const j = i + Math.floor(random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const river = [...board, ...pool.slice(0, needed)];
    const own = score([...hole, ...river]);
    let tied = 1;
    for (let i = 0; i < rivals; i++) {
      const index = needed + 2 * i;
      const other = score([...river, pool[index], pool[index + 1]]);
      if (other > own) { tied = 0; break; }
      if (other === own) tied++;
    }
    if (tied) share += 1 / tied;
  }
  return share / trials;
}

export function decide(v: View, style: Style, random: () => number, memory?: Memory): Move {
  const opening = !v.board.length;
  const cheap = opening && v.target <= 2;
  const odds = v.call / (v.eligible + v.call);
  const big = v.allIn || odds > .35;
  // Don't price the call against three opponents when only one has put
  // the money in. A player still to act adds some risk of an overcall.
  const rivals = big ? Math.max(1, v.committed) : v.rivals;
  const chance = equity({ ...v, rivals }, random);
  const fair = 1 / (rivals + 1);
  const read = tendencies(v.humanLive ? memory : undefined);
  const suspicious = Math.min(1, read.reckless + read.bluffs * .75 + read.pressure * .3);
  const discount = v.facingHuman ? suspicious * style.challenge : 0;
  const tight = v.facingHuman ? read.quiet : 0;
  const respect = v.call ? Math.min(.32, .38 * odds + (v.reraised ? .10 : 0) +
    (v.call > 24 ? .09 : 0) + (v.pressure && opening ? .04 : 0)) : 0;
  const strength = chance - style.caution + (v.button ? .035 : 0);
  let weak: boolean;
  if (big) {
    // The sample uses random holdings. Allow for a stronger betting range
    // once, scaled down when the bettor has been pushing with anything.
    const behind = (v.rivals - rivals) * .018;
    const premium = (opening ? .135 : .095) + style.caution * .42 + (v.reraised ? .03 : 0);
    const defend = odds + behind + Math.max(0, premium * (1 - discount) + tight * .04) / rivals;
    weak = chance < defend;
  } else {
    const defend = cheap ? fair * .8 : Math.max(odds + respect, fair * .66);
    weak = strength < defend + tight * .05 - discount * .12;
  }
  if (opening && v.hole.every(c => c % 13 === 12)) weak = false;
  const steal = read.givesUp * style.steal;
  const bluffRate = (style.bluff + steal * .28) * (1 - .85 * read.sticky);
  const bluff = !big && !v.reraised && v.contestable > v.pot && odds < .33 &&
    random() < (bluffRate * (v.button ? 1.6 : 1)) / v.rivals;
  if (weak && v.call && !bluff) return "fold";
  const edge = strength - fair - (cheap ? 0 : respect);
  const trap = chance > .77 && v.board.length < 5 && random() < style.trap * (1 + read.pressure);
  const attack = edge > .035 && random() < style.aggression + edge * .95 + steal * .2 + read.sticky * .12;
  if (v.canRaise && !trap && (attack || (bluff && edge < 0))) {
    const fraction = style.sizing * (.75 + .5 * random()) * (1 + read.sticky * .32);
    const bet = v.target + Math.round((v.pot + v.call) * fraction);
    if (v.risk <= v.pot * .8 && chance > .68) return v.max;
    return Math.min(v.max, Math.max(v.min, bet));
  }
  return weak && v.call ? "fold" : "call";
}
