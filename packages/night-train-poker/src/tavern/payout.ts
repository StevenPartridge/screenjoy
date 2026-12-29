import { createRandom } from "@screenjoy/runtime";
import { payouts, type Hand } from "../holdem.js";
import { goldPiece } from "./art.js";
import type { TavernSounds } from "./sound.js";

// Show every coin in small pots. Keep large showers bounded, with at least
// one flight for each winner even when their share is tiny.
export function showerPlan(hand: Hand) {
  const shares = payouts(hand);
  const total = shares.reduce((sum, gp) => sum + gp, 0);
  const intensity = Math.min(1, Math.log10(1 + total / 3) / 3);
  const count = Math.min(total, 3 + 27 * intensity);
  const flights = shares.map(gp => gp > 0 ? Math.max(1, Math.round(count * gp / total)) : 0);
  return { total, intensity, flights, shares };
}

function center(element: Element, root: DOMRect) {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2 - root.left, y: box.top + box.height / 2 - root.top };
}

export function shower(field: HTMLElement, hand: Hand, speed: number, delay: number, sounds: TavernSounds) {
  const pot = field.querySelector<HTMLElement>(".pot .coins");
  const root = field.getBoundingClientRect();
  if (!pot || !root.width || !root.height) return;
  const { total, intensity, flights, shares } = showerPlan(hand);
  const rate = Math.max(speed, .6);
  const spread = 110 + intensity * 400;
  const random = createRandom(total + hand.dealer);
  const size = Math.min(root.width, root.height);

  // Settled hands normally show just the pot total. Restore the heap only
  // for this transition, so loading a save can't pay out the same hand twice.
  pot.style.display = "inline-block";
  const start = center(pot, root);
  const targets = flights.map((count, seat) => {
    if (!count) return;
    const pile = field.querySelector(`[data-seat="${seat}"] .coins`);
    if (pile) return { pile, end: center(pile, root) };
  });
  const empty = pot.animate([
    { transform: "scale(1)" },
    { transform: "scale(1.12)", offset: .16 },
    { transform: "scale(.3)", opacity: 0, offset: .78, width: "2.34em", marginRight: "-.13em" },
    { transform: "scale(.3)", opacity: 0, width: "0", marginRight: "-.29em" },
  ], { delay: delay / rate, duration: (spread + 160) / rate, easing: "ease-in" });
  empty.onfinish = () => pot.style.removeProperty("display");

  let sounded = false;
  targets.forEach((target, seat) => {
    if (!target) return;
    const { pile, end } = target;
    const count = flights[seat];
    let first = Infinity, last = 0;
    for (let i = 0; i < count; i++) {
      const coin = document.createElement("span");
      coin.className = intensity > .4 && i % 4 === 1 ? "payout shine" : "payout";
      coin.setAttribute("aria-hidden", "true");
      coin.innerHTML = goldPiece;
      field.append(coin);

      const launch = delay + spread * i / Math.max(1, count - 1);
      const duration = 370 + intensity * 170 + random() * 90;
      const lift = size * (.07 + (.045 + intensity * .13) * random());
      const fan = size * (.05 + intensity * .22) * (random() - .5);
      const spin = (random() - .5) * 240;
      const phase = random() * Math.PI;
      // A shared takeoff and landing, with independent arcs and tumbling rims.
      // Container units keep the paths aligned in scaled gallery embeds.
      const frames = Array.from({ length: 17 }, (_, frame) => {
        const t = frame / 16, arc = 4 * t * (1 - t);
        const x = start.x + t * (end.x - start.x) + arc * fan;
        const y = start.y + t * (end.y - start.y) - arc * lift;
        const flip = .24 + Math.abs(Math.cos(phase + 2 * Math.PI * t));
        return {
          transform: `translate(${100 * x / root.width}cqw,${100 * y / root.height}cqh) rotate(${t * spin}deg) scaleY(${flip})`,
          opacity: frame === 16 ? 0 : 1,
        };
      });
      const flight = coin.animate(frames, { delay: launch / rate, duration: duration / rate });
      flight.onfinish = () => {
        if (!sounded && coin.isConnected) {
          sounded = true;
          sounds.play("gold", total);
        }
        coin.remove();
      };
      first = Math.min(first, launch + duration);
      last = Math.max(last, launch + duration);
    }
    // The numeric stack is already settled. Grow only the artwork, from
    // an empty spot for an all-in winner to a small bump for a big stack.
    const stack = hand.players[seat].stack;
    const scale = Math.sqrt(Math.max(0, stack - shares[seat]) / stack);
    pile.animate([
      { transform: `scale(${scale})` },
      { transform: "translateY(-12%) scale(1.12)", filter: "brightness(1.45) drop-shadow(0 0 4px #ffd451)", offset: .72 },
      { transform: "scale(1)" },
    ], { delay: (first - 60) / rate, duration: (last - first + 250) / rate, fill: "backwards" });
  });
}
