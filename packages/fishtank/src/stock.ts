import { createRandom, seedFrom } from "@screenjoy/runtime";
import { Color, Mesh, Vector3 } from "three";
import { FISH_PROFILE, type FishArchetype } from "./fish-models.js";

// Each row is a body, a fin and an accent pigment. A fourth option keeps
// the artist's original GLB colors. Eyes, pale bands and ink stay intact.
const morphs = {
  clown: [
    [0xf03524, 0xff6b32, 0xffca2a],
    [0x542140, 0xf0532b, 0xffbe66],
    [0xffac10, 0xff6323, 0xfffba1],
  ],
  tang: [
    [0x04b4c6, 0xff8c10, 0x75ffe2],
    [0x6c35ff, 0xffb018, 0x31dcff],
    [0x1257bb, 0xf1faff, 0x67f9ff],
  ],
  angel: [
    [0x75defb, 0x325eff, 0xffd850],
    [0xffc654, 0xff663c, 0xf6ffab],
    [0xf6b9d7, 0xc54197, 0xffdf85],
  ],
  butterfly: [
    [0xf5812a, 0xff4a18, 0xffdc58],
    [0xff6f90, 0xf83f63, 0xffc45f],
    [0x9fde49, 0xffc426, 0x53fcfa],
  ],
  mint: [
    [0xffc348, 0xd84c28, 0x24efda],
    [0x6a6af7, 0xff756a, 0x45faff],
    [0x40df88, 0x0ebcbb, 0xffed47],
  ],
  ruby: [
    [0x9554f8, 0xdd4aaf, 0xffbd4e],
    [0xff7139, 0xff3c27, 0xffee5b],
    [0xfc457d, 0xae296c, 0xfed7a5],
  ],
  tetra: [
    [0x18b1af, 0x97ffdb, 0xffab1a],
    [0x6550f5, 0xbc89ff, 0xff578c],
    [0x31bcff, 0x2cb3ff, 0xf47348],
  ],
};

export type Stock = {
  type: FishArchetype;
  size: number;
  position: Vector3;
  direction: number;
  morph: number;
  markings: number;
  school?: { phase: number; offset: Vector3 };
};

export function colorFish(mesh: Mesh, fish: Stock) {
  const colors = mesh.geometry.getAttribute("color");
  const body = mesh.name === "Body";
  const lips = mesh.name === "Mouth";
  if (!colors || (!body && !lips && !mesh.name.endsWith("Membrane")) || !fish.morph) return;
  const [base, fin, accent] = morphs[fish.type][fish.morph - 1].map((rgb) => new Color(rgb));
  const point = mesh.geometry.getAttribute("position"),
    c = new Color(),
    ink = new Color(0x071333);
  const type = fish.type;
  for (let i = 0; i < colors.count; i++) {
    c.fromBufferAttribute(colors, i);
    const value = Math.max(c.r, c.g, c.b);
    if (value < 0.09) continue;
    const pale = Math.min(c.r, c.g, c.b) / value > 0.65;
    if (pale && (!body || type !== "angel")) continue;
    const y = point.getY(i);
    if (lips) {
      if (point.getX(i) < -0.012 && type !== "butterfly") {
        c.lerp(base, 0.77);
        colors.setXYZ(i, c.r, c.g, c.b);
      }
      continue;
    }
    if (!body) {
      const dorsal = mesh.name === "FinDorsalMembrane" || mesh.name === "FinVentralMembrane";
      c.copy(dorsal && type === "tang" ? base : fin);
      if (value < 0.36) c.lerp(ink, 0.67);
    } else if (type === "tetra") {
      if (Math.abs(y) < 0.05 && c.g > 0.7) continue;
      c.copy(y < 0 ? accent : base);
    } else if (type === "mint" && c.b > c.g) {
      c.setHex(0x272265);
    } else {
      c.copy(base).lerp(accent, Math.min(1, Math.max(0, y * 2.7)) ** 2 * 0.83);
    }
    c.multiplyScalar(value);
    colors.setXYZ(i, c.r, c.g, c.b);
  }
}

function clearance(a: Stock, b: Stock) {
  // Estimate screen-space silhouettes in the camera's focal plane. Allow
  // for the longer tails, tall angelfish sails and narrower portrait framing.
  const ap = 12.4 / (12.4 - a.position.z),
    bp = 12.4 / (12.4 - b.position.z);
  const dx =
    (a.position.x - a.direction * a.size * 0.22) * ap - (b.position.x - b.direction * b.size * 0.22) * bp;
  const dy = (a.position.y - 1.35) * ap - (b.position.y - 1.35) * bp;
  const radius = (fish: Stock) => (fish.type === "angel" ? 1.05 : fish.type === "tetra" ? 0.35 : 0.61);
  return Math.hypot(
    dx / (1.8 * (a.size * ap + b.size * bp)),
    dy / (a.size * ap * radius(a) + b.size * bp * radius(b) + 0.14),
  );
}

/** A seed owns the whole opening, independent of model download timing,
 * frame rate, viewport and the number of random draws used to grow the reef. */
export function stockTank(seed: string, population: number) {
  const random = createRandom(seedFrom("fish/" + seed));
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  const cast: Stock[] = [];
  const large: FishArchetype[] = ["clown", "tang", "angel", "butterfly"];
  const small: FishArchetype[] = ["ruby", "mint"];
  const shoal = population < 7 ? 0 : Math.min(5, 2 + Math.floor(random() * (population / 3)));
  const sharedType = pick<FishArchetype>(["tetra", "tetra", "ruby", "mint"]);
  const schoolMorph = Math.floor(random() * 4);
  const schoolMarkings = Math.floor(random() * 4);
  const variants = new Map<FishArchetype, number>();

  function specimen(type: FishArchetype, index: number, schooling: boolean): Stock {
    const [lo, hi] = FISH_PROFILE[type].scale;
    const size =
      (lo + random() * (hi - lo)) *
      (schooling && type !== "tetra" ? 0.7 : index === 0 ? 1.11 : 0.78 + random() * 0.39);
    const previous = variants.get(type);
    // Avoid identical siblings, except where the group is meant to match.
    const morph = schooling
      ? schoolMorph
      : previous === undefined
        ? Math.floor(random() * 4)
        : (previous + 1 + Math.floor(random() * 3)) % 4;
    variants.set(type, morph);
    return {
      type,
      size,
      position: new Vector3(),
      direction: 1,
      morph,
      markings: schooling ? schoolMarkings : Math.floor(random() * 4),
    };
  }

  function place(group: Stock[]) {
    const index = cast.length;
    const school = group.length > 1;
    let best = -Infinity;
    const winner = new Vector3();
    let heading = 1;
    for (let trial = 0; trial < 72; trial++) {
      const x = (random() - 0.5) * (index === 0 ? 6 : school ? 7.5 : 10.2);
      const y = (school ? 0.18 : -1.48) + random() * (school ? 2.22 : 4.34);
      const z =
        index === 0 ? 0.65 + random() * 1.1 : school ? -2.8 + random() * 2.6 : -2.15 + random() * 3.65;
      const direction = Math.abs(x) > 3.55 ? -Math.sign(x) : random() < 0.5 ? 1 : -1;
      let score = 1.34;
      for (const fish of group) {
        const offset = fish.school?.offset;
        fish.direction = direction;
        fish.position.set(x + (offset?.x ?? 0) * direction, y + (offset?.y ?? 0), z + (offset?.z ?? 0));
        const p = fish.position;
        if (
          Math.abs(p.x) + 2.6 * fish.size > 6.72 * (1 - p.z / 12.4) ||
          Math.abs(p.x) > 5.36 ||
          p.y > 2.97 ||
          (Math.abs(p.x) > 2.86 && p.y < 0.44 && p.z < 0.85) ||
          (p.y < -0.85 && Math.abs(p.x) > 2.1) ||
          (p.y > 2.25 && fish.type === "angel")
        ) {
          score -= 3;
        }
        for (const other of cast) score = Math.min(score, clearance(fish, other));
      }
      if (score > best) {
        best = score;
        winner.set(x, y, z);
        heading = direction;
      }
      if (score > 1.09) break;
    }
    for (const fish of group) {
      fish.position.copy(winner);
      fish.direction = heading;
      if (fish.school) {
        fish.school.offset.x *= heading;
        fish.school.phase = (heading > 0 ? 0 : Math.PI) + heading * Math.asin(winner.x / 4.3);
        fish.position.add(fish.school.offset);
      }
      cast.push(fish);
    }
  }

  // Start with three different focal fish. Larger populations can include a
  // darting wedge of juveniles and pairs of the same species in different dress.
  for (let i = 0; i < 3; i++)
    place([specimen(large.splice(Math.floor(random() * large.length), 1)[0], i, false)]);
  if (shoal) {
    const school: Stock[] = [];
    for (let i = 0; i < shoal; i++) {
      const fish = specimen(sharedType, i, true);
      const row = Math.ceil(i / 2);
      fish.school = {
        phase: 0,
        offset: new Vector3(
          (0.8 - row) * 0.94 + random() * 0.14,
          (i % 2 ? 1 : -1) * row * 0.26,
          random() * 0.42 - 0.21,
        ),
      };
      school.push(fish);
    }
    place(school);
  }
  const pool: FishArchetype[] = [...large, ...small, "clown", "tang", "butterfly", "angel", "mint", "ruby"];
  while (cast.length < population) {
    const type =
      cast.length === 3 + shoal ? pick(small) : pool.splice(Math.floor(random() * pool.length), 1)[0];
    if (!pool.length) pool.push(...small);
    place([specimen(type, cast.length, false)]);
  }
  return cast;
}
