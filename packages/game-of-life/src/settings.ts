import { pickRandom, randomSeed } from "@screenjoy/runtime";

// Four inherited colors, plus the center and edge of the background wash.
export const palettes = {
  neon:      ["#00dfef", "#ff205f", "#ff8c0a", "#7641ff", "#101b35", "#030514"],
  lagoon:    ["#3fffd0", "#18bac9", "#2f70ff", "#beff80", "#063c46", "#01191e"],
  ember:     ["#ff4a26", "#ff941b", "#ffce62", "#ef2852", "#421726", "#160a13"],
  orchid:    ["#ef75ff", "#a978ff", "#687aff", "#ffb4df", "#301c54", "#100c24"],
  meadow:    ["#c0e85e", "#56cca3", "#ff9953", "#ffe696", "#183e37", "#0b1e20"],
  sorbet:    ["#ff91a9", "#ffc483", "#ef589a", "#a68af0", "#4b2342", "#200f29"],
  polar:     ["#ecffff", "#aadfff", "#6295f8", "#749ce2", "#132b4a", "#081027"],
  porcelain: ["#1654a1", "#3299a4", "#283966", "#ed6543", "#fff8e4", "#e2d8bd"],
  poppy:     ["#cf2437", "#e97010", "#6e284a", "#218176", "#fff1ce", "#efd6b0"],
  ink:       ["#171f2c", "#445364", "#82989b", "#b78c53", "#faf8f0", "#dedbd2"],
} as const;

export const rules = {
  conway: { label: "Conway", hint: "Three neighbors give birth. Two or three keep a cell alive. Tap to launch a glider." },
  highlife: { label: "HighLife", hint: "Six neighbors can also give birth. Tap an open patch to plant a self-copying pattern." },
  maze: { label: "Maze", hint: "Three neighbors give birth. One to five keep a cell alive, building winding walls." },
  "day-night": { label: "Day & Night", hint: "Light and dark follow the same laws. Dense islands swallow their neighbors." },
  seeds: { label: "Seeds", hint: "Two neighbors spark a birth. No cell lives for more than one turn." },
  brain: { label: "Brian’s Brain", hint: "Two neighbors trigger a pulse. Each cell rests a turn before it can fire again." },
  waves: { label: "Waves", hint: "One excited neighbor starts a wave. Six turns of rest let the wave curl back on itself." },
} as const;

export const choices = {
  rule: Object.keys(rules) as (keyof typeof rules)[],
  palette: Object.keys(palettes) as (keyof typeof palettes)[],
  lens: ["microscope", "garden", "crystal", "circuit", "silk"],
  pattern: ["scatter", "mirror", "rosette", "islands", "rings"],
  scale: ["classic", "fine", "bold"],
  trails: ["long", "short", "off"],
  stats: ["on", "off"],
} as const;
export type LifeSettings = {
  [K in keyof typeof choices]: typeof choices[K][number];
};

export function lifeChoice<K extends keyof LifeSettings>(name: K, value: string | null) {
  const options: readonly (typeof choices)[K][number][] = choices[name];
  return options.find(option => option === value) ?? options[0];
}

// Avoid consecutive near-duplicates, even when the random source repeats.
// A fixed component rule should also guide density and starting geometry.
export function shuffleLife(previous: Record<string, string> = {}, fixedRule?: LifeSettings["rule"], random = Math.random) {
  const pick = <T>(options: readonly T[]) => pickRandom(options, random);
  const other = <T extends string>(options: readonly T[], last?: string) =>
    pick(options.filter(value => value !== last));
  const rule = fixedRule ?? other(choices.rule, previous.rule);
  const pattern = other(rule === "maze" ? ["rings", "islands", "rosette"] :
    rule === "seeds" ? ["rosette", "mirror", "rings"] : choices.pattern, previous.pattern);
  const lens = other(choices.lens, previous.lens);
  const palette = other(choices.palette, previous.palette);
  const scale = lens === "garden" ? pick(["classic", "bold"] as const)
    : lens === "silk" || rule === "waves" ? pick(["classic", "fine"] as const)
    : pick(choices.scale);
  const density = rule === "day-night" ? pick([0.42, 0.45, 0.48]) :
    rule === "maze" || rule === "seeds" ? pick([0.13, 0.16, 0.19]) :
    pick([0.23, 0.28, 0.32, 0.36]);
  const speed = rule === "seeds" ? pick([0.45, 0.55, 0.7]) :
    rule === "waves" || rule === "brain" ? pick([1, 1.25, 1.5, 1.75]) :
    pick([0.6, 0.8, 1, 1.2, 1.4]);
  return {
    seed: randomSeed(random), rule, pattern, lens, palette,
    scale,
    trails: rule === "seeds" ? "short" : pick(["short", "long"] as const),
    density: String(density), speed: previous.speed === "0" ? "0" : String(speed),
  };
}
