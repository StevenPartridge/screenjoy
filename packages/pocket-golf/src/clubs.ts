import type { Surface } from './course.js';

// Still-air carry in yards. Hang time determines exposure to wind, while
// the landing speed determines how far a shot runs out on each surface.
export const bag = [
  { name: 'Driver', carry: 255, hang: 1.42, roll: 37, tip: 'Long carry, long roll' },
  { name: '3 wood', carry: 215, hang: 1.07, roll: 32, tip: 'Skips water at 75%+' },
  { name: '5 iron', carry: 180, hang: 1.31, roll: 24, tip: 'Low, steady approach' },
  { name: '8 iron', carry: 145, hang: 1.52, roll: 18, tip: 'Soft landing' },
  { name: 'Pitching wedge', carry: 105, hang: 1.4, roll: 12, tip: 'High, short approach' },
  { name: 'Sand wedge', carry: 70, hang: 1.22, roll: 7, tip: 'Bunker escape' },
] as const;

export type Club = typeof bag[number];
export type ClubName = Club['name'] | 'Putter';

export function carryYards(club: Club, lie: Surface) {
  if (lie === 'water' || lie === 'outside' || lie === 'green') return 0;
  if (lie === 'sand') {
    if (club.name === 'Sand wedge') return 64;
    return Math.round(club.carry * (club.name === 'Pitching wedge' ? .53 : .19));
  }
  if (lie === 'rough') return Math.round(club.carry * (club.carry > 180 ? .62 : .83));
  return club.carry;
}

export function recommend(lie: Surface, yards: number): Club {
  if (lie === 'sand') return bag[5];
  // Prefer the softest club with some room for a headwind. In long rough
  // the 5 iron gives almost driver distance with much less rollout.
  if (lie === 'rough' && yards > 140) return bag[2];
  for (let i = bag.length - 1; i > 0; i--) if (carryYards(bag[i], lie) >= yards * 1.04) return bag[i];
  return bag[0];
}
