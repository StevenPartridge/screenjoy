import { clamp, createRandom, seedFrom } from "@screenjoy/runtime";

const archive = [
  { name: "The Celestial Library", bays: ["shelves", "rail", "folios", "window"], exhibit: "orrery", light: "gold" },
  { name: "The Hanging Gardens", bays: ["bower", "rail", "bower", "oriel"], exhibit: "tree", light: "aqua" },
  { name: "The Violet Observatory", bays: ["chart", "window", "rail", "oriel"], exhibit: "orrery", light: "violet" },
  { name: "The Sunken Palace", bays: ["reef", "oriel", "reef", "rail"], exhibit: "reef", light: "aqua" },
  { name: "The Ember Spires", bays: ["rail", "mosaic", "rail", "oriel"], exhibit: "brazier", light: "gold" },
  { name: "The Aurora Cloister", bays: ["pine", "rail", "pine", "window"], exhibit: "crystal", light: "aqua" },
] as const;

export const pulse = archive.length;
export const express = pulse + 1;
export const post = express + 1;
export const comic = post + 1;
export const lcars = comic + 1;
export const districts = [...archive,
  { name: "Pulse Circuit" }, { name: "Midnight Express" }, { name: "Cloud Post" }, { name: "Panel Break" }, { name: "LCARS" },
];
// Append new districts to existing presets so their first lap keeps
// the same gates, including the return to the Library at gate 11.
const presets = new Map([
  ["1982", [pulse, ...archive.keys(), post, comic, express, lcars]],
  ["1930", [express, ...archive.keys(), pulse, post, comic, lcars]],
  ["1992", [post, ...archive.keys(), pulse, comic, express, lcars]],
  ["1964", [comic, ...archive.keys(), pulse, express, post, lcars]],
  ["2364", [lcars, ...archive.keys(), pulse, express, post, comic]],
]);
export const stations = [
  { name: "Ship systems", action: "Power up", ready: "Decks online" },
  { name: "Orbital plot", action: "Break orbit", ready: "Burn calculated" },
  { name: "Signal analysis", action: "Decode signal", ready: "Signal locked" },
  { name: "Fusion core", action: "Engage drive", ready: "Core stable" },
  { name: "Star chart", action: "Fly course", ready: "Course plotted" },
  { name: "Relay array", action: "Send pulse", ready: "Array aligned" },
  { name: "Surface scan", action: "Map oceans", ready: "Water detected" },
  { name: "Debris field", action: "Clear debris", ready: "Deflectors armed" },
  { name: "Library approach", action: "Dock ship", ready: "Berth assigned" },
  { name: "Archive uplink", action: "Transmit log", ready: "Link established" },
] as const;
export const panels = [
  "Alley Cut", "Hot Pursuit", "Chimney Row", "Lipstick Alley", "High Water",
  "Clock Tower", "Suspension Span", "Vertigo", "The Vise", "Special Delivery",
] as const;
export const deliveries = [
  "Bellflower Cape", "Sunflower Mill", "Gale Ridge", "Ribbon Falls", "Cloudsea Clipper",
  "Needle Pass", "Stormwatch", "Blossom Hill", "Amber Harbour", "First Light",
] as const;
export const cars = [
  "Sleeper", "Dining Car", "Greenhouse", "Aquarium", "Mail Van",
  "Cinema", "Ballroom", "Clockmaker’s Workshop", "Observation Dome", "Engine",
] as const;

export function districtAt(seed: string, index: number) {
  const leg = Math.floor(index / 10) % districts.length;
  const preset = presets.get(seed);
  if (preset) return preset[leg];
  const start = seed === "1996" ? 0 : seedFrom(seed) % archive.length;
  return (start + leg) % districts.length;
}

export type Picture = "shelves" | "folios" | "window" | "rail" | "arch" | "pillar" |
  "oriel" | "banner" | "vines" | "lamp" | "dais" | "orrery" | "crystal" | "tree" |
  "bower" | "chart" | "reef" | "brazier" | "pine" |
  "frame" | "left" | "right" | "mosaic" | "alcove";

export type Point = { x: number; z: number };
export type Face = Point & { dx: number; dz: number; art: Picture; base: number; height: number };
export type Flame = Point & { y: number; color: "gold" | "aqua" | "violet"; size: number };
type Tile = Point & { heading: number; turn: number };
export type Archive = {
  kind: "archive";
  district: number; tiles: Tile[]; faces: Face[]; lights: Flame[]; length: number;
};
export type Circuit = { kind: "pulse"; district: number; length: number };
export type Train = { kind: "train"; district: number; length: number; car: number };
export type Flight = { kind: "post"; district: number; length: number; delivery: number };
export type Strip = { kind: "comic"; district: number; length: number; panel: number };
export type Bridge = { kind: "lcars"; district: number; length: number; station: number };
export type Journey = Archive | Circuit | Train | Flight | Strip | Bridge;

const direction = (heading: number) => ({
  x: Math.round(Math.sin(heading * Math.PI / 2)), z: Math.round(Math.cos(heading * Math.PI / 2)),
});

export function offset(p: Point, heading: number, across: number, forward: number) {
  const { x, z } = direction(heading);
  return { x: p.x + across * z + forward * x, z: p.z - across * x + forward * z };
}

export function panel(p: Point, heading: number, art: Picture, width = 1, height = 1.25, base = 0): Face {
  const a = offset(p, heading, -width / 2, 0);
  const b = offset(p, heading, width / 2, 0);
  return { ...a, art, dx: b.x - a.x, dz: b.z - a.z, height, base };
}

// Every archive passage has an identical vestibule on the near side of its entrance.
// We can exchange worlds while the doors are still shut, without a camera cut.
export const stop = 0.93;
export const pace = 0.59;
export function journey(seed: string, index: number): Journey {
  const district = districtAt(seed, index);
  if (district === pulse) return { kind: "pulse", district, length: 4.5 };
  if (district === express) return { kind: "train", district, length: 3.45, car: index % cars.length };
  if (district === post) return { kind: "post", district, length: 3.38, delivery: index % deliveries.length };
  if (district === comic) return { kind: "comic", district, length: 2.22, panel: index % panels.length };
  if (district === lcars) return { kind: "lcars", district, length: stop, station: index % stations.length };
  const random = createRandom(seedFrom(`route:${seed}:${index}`));
  const { bays, exhibit, light } = archive[district];
  const faces: Face[] = [], lights: Flame[] = [], tiles: Tile[] = [];
  let p: Point = { x: 0, z: 0.5 }, heading = 0;
  const runs = index === 0 ? [4, 3] :
    Array.from({ length: 2 + Math.floor(random() * 3) }, () => 3 + Math.floor(random() * 3));

  function bay(origin: Point, facing: number, art: Picture, lamp = false) {
    const at = (x: number, z: number) => offset(origin, facing, x, z);
    if (art === "pine" || art === "reef" || art === "bower") {
      faces.push(panel(at(0, 0.5), facing, "rail"));
      faces.push(panel(at(0, art === "bower" ? 0.48 : 0.59), facing, art));
    } else faces.push(panel(at(0, 0.5), facing, art));
    if (art === "window" || art === "oriel") {
      for (const side of [-1, 1]) {
        const column = at(side * 0.459, 0.46);
        for (const face of [facing, facing + side, facing - side]) {
          faces.push(panel(offset(column, face, 0, -0.038), face, "pillar", 0.077));
        }
      }
    }
    if (art === "rail" || art === "window" || art === "oriel") {
      if (district === 1 || (district === 0 && random() < 0.25)) {
        faces.push(panel(at(0, 0.486), facing, "vines"));
      }
    }
    if (lamp) {
      faces.push(panel(at(0, 0.418), facing, "lamp", 0.155, 0.37, 0.285));
      lights.push({ ...at(0, 0.397), y: 0.462, color: "gold", size: 0.15 });
    }
  }
  function colonnade(tile: Tile, arch: boolean) {
    const post = offset(tile, heading, 0, 0.5);
    if (arch) faces.push(panel(post, heading, "arch"));
    for (const side of [-1, 1]) {
      const center = offset(post, heading, side * 0.452, 0);
      for (let i = 0; i < 4; i++) {
        faces.push(panel(offset(center, i, 0, 0.05), i, "pillar", 0.101, arch ? 1.25 : 0.27));
      }
      if (!arch) {
        faces.push(panel(offset(center, heading, 0, -0.02), heading, "lamp", 0.118, 0.282, 0.25));
        lights.push({ ...offset(center, heading, 0, -0.04), y: 0.385, color: "gold", size: 0.134 });
      }
    }
  }
  for (let i = 0; i < runs.length; i++) {
    const last = i === runs.length - 1;
    const start = index === 0 ? i : Math.floor(random() * bays.length);
    for (let j = 0; j < runs[i]; j++) {
      const turn = !last && j === runs[i] - 1 ? (heading ? -heading : random() < 0.5 ? -1 : 1) : 0;
      const tile = { ...p, heading, turn };
      tiles.push(tile);
      if (turn) {
        // A deep exhibition niche at each bend.
        const side = bays[(start + j) % bays.length];
        bay(tile, heading - turn, side, side === "shelves" || side === "folios");
        bay(tile, heading, district === 0 || district === 2 ? "oriel" : "rail");
        const center = offset(p, heading, 0, 0.32);
        faces.push(panel(center, heading, "dais", 0.43, 0.2));
        faces.push(panel(offset(center, heading, 0, -0.015), heading, exhibit, 0.61, 0.61, 0.18));
        lights.push({ ...offset(center, heading, 0, -0.04), y: 0.485, size: 0.22, color: light });
      } else if (!(last && j === runs[i] - 1)) {
        const art = bays[(start + j) % bays.length];
        const solid = art === "shelves" || art === "folios" || art === "mosaic";
        for (const side of [-1, 1]) {
          bay(tile, heading + side, art, solid);
          if (art === "window" && random() < 0.5) {
            faces.push(panel(offset(tile, heading + side, 0, 0.47), heading + side, "banner", 0.25, 0.63, 0.55));
          }
        }
        colonnade(tile, solid || art === "window" || art === "chart");
      }
      heading += turn;
      p = offset(p, heading, 0, 1);
    }
  }
  return { kind: "archive", district, tiles, faces, lights, length: tiles.length };
}

export function portal(route: Archive, entrance: boolean, open: number) {
  const end = route.tiles[route.tiles.length - 1];
  const heading = entrance ? 0 : end.heading;
  const origin = entrance ? { x: 0, z: 0 } : offset(end, heading, 0, 0.5);
  const at = (x: number, z: number) => offset(origin, heading, x, z);
  const faces = [panel(at(0, -0.025), heading, "frame", 1.002)];
  const lights: Flame[] = [];
  for (const side of [-1, 1]) {
    faces.push(panel(at(side * 0.5, -0.5), heading + side, "alcove"));
    faces.push(panel(at(side * 0.421, -0.19), heading, "lamp", 0.118, 0.285, 0.238));
    lights.push({ ...at(side * 0.421, -0.216), y: 0.375, color: "gold", size: 0.17 });
    const angle = open * Math.PI * 0.49;
    const hinge = at(side * 0.335, 0);
    const tip = at(side * 0.335 * (1 - Math.cos(angle)), 0.335 * Math.sin(angle));
    const [a, b] = side < 0 ? [hinge, tip] : [tip, hinge];
    faces.push({ ...a, dx: b.x - a.x, dz: b.z - a.z, art: side < 0 ? "left" : "right", height: 0.96, base: 0 });
  }
  lights.push({ ...at(0, -0.03), y: 0.411, color: "aqua", size: 0.156 * (1 - open) });
  return { faces, lights };
}

export const ease = (t: number) => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));

export function camera(route: Archive, travel: number) {
  const tile = route.tiles[Math.max(0, Math.floor(travel))];
  const u = travel < 0 ? travel - 0.5 : travel % 1 - 0.5;
  const { heading, turn } = tile;
  const position = turn
    ? offset(tile, heading, turn * 0.5 * (u + 0.5) ** 2, -0.5 * (u - 0.5) ** 2)
    : offset(tile, heading, 0, u);
  const arrival = ease((travel - route.length + stop + 1.1) / 1.1);
  const pose = travel < 0 ? 1 - ease((travel + stop) / stop) : arrival;
  return {
    ...position, pose,
    angle: (heading + turn * ease(u + 0.5)) * Math.PI / 2,
    eye: 0.36 + (1 - pose) * 0.007 * Math.sin(travel * Math.PI * 4),
  };
}
