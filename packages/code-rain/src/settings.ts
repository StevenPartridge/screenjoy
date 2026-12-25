import { pickRandom, randomSeed } from "@screenjoy/runtime";

// The element and both URL editors use the same choices and numeric limits.
// First choice is the default. Palettes carry a main ramp, an accent and white.
export const choices = {
  mode: ["classic", "dive", "anime", "ambient"],
  palette: ["auto", "green", "ice", "neon", "amber", "crimson", "mono"],
  glyphs: ["cipher", "katakana", "binary", "hex", "symbols"],
  flow: ["down", "up", "mixed"],
  signals: ["both", "art", "messages", "off"],
} as const;

export const ranges = {
  density: { min: 0.45, max: 1.6, step: 0.05, default: 1 },
  size: { min: 0.6, max: 2, step: 0.05, default: 1 },
  trail: { min: 0.25, max: 2, step: 0.05, default: 1 },
  mutation: { min: 0, max: 4, step: 0.1, default: 1 },
  glow: { min: 0, max: 2, step: 0.05, default: 1 },
  contrast: { min: 0, max: 1, step: 0.05, default: 0.6 },
  interval: { min: 15, max: 300, step: 5, default: 90 },
  brightness: { min: 0.1, max: 1.5, step: 0.05, default: 1 },
};

export type RainSettings = {
  [Key in keyof typeof choices]: typeof choices[Key][number];
} & Record<keyof typeof ranges, number>;

export const modeColors = { classic: "green", dive: "ice", anime: "neon", ambient: "green" } as const;

export const palettes = {
  green:   ["#086136", "#009a40", "#0eda54", "#36ff78", "#91ffa8", "#00a65a", "#30ea83", "#a1ffb8", "#ebfff1"],
  ice:     ["#104f99", "#0674db", "#009fff", "#17ebff", "#92ffff", "#474ddd", "#898cff", "#cbcaff", "#f3ffff"],
  neon:    ["#20448c", "#326bfa", "#04b5ff", "#28faff", "#82fff2", "#b31260", "#ff166b", "#ff9279", "#fff4d8"],
  amber:   ["#883007", "#c15a03", "#ff9907", "#ffbd28", "#ffe391", "#b53017", "#ff6226", "#ffbea4", "#fffbe9"],
  crimson: ["#720432", "#af0d31", "#ff1826", "#ff3733", "#ff8778", "#9a0f45", "#ff3568", "#ff97bc", "#fff3f0"],
  mono:    ["#484b52", "#87878c", "#c8cccd", "#dddeda", "#f8f8f4", "#797b84", "#c1c7ce", "#f3f4f6", "#ffffff"],
};

export const messageLimit = 32;

function different<T extends string>(options: readonly T[], current?: string) {
  return pickRandom(options.filter(option => option !== current));
}

// Shuffle look leaves playback rate, brightness and signals alone.
export function shuffleRain(previous: Record<string, string> = {}) {
  const seed = randomSeed();
  return {
    seed: seed === previous.seed ? String((Number(seed) + 1) % 1_000_000) : seed,
    mode: different(choices.mode, previous.mode),
    palette: different(choices.palette, previous.palette),
    glyphs: different(choices.glyphs, previous.glyphs),
    flow: different(choices.flow, previous.flow),
    size: different(["0.75", "0.9", "1", "1.15", "1.35", "1.5"], previous.size),
    density: different(["0.55", "0.7", "0.85", "1", "1.15"], previous.density),
    trail: different(["0.45", "0.75", "1", "1.25", "1.65"], previous.trail),
    glow: different(["0", "0.5", "0.85", "1", "1.3", "1.6"], previous.glow),
    mutation: different(["0", "0.5", "1", "1.5", "2", "3"], previous.mutation),
  };
}

// The demo and the element's randomize attribute share the same ranges.
// Keep the actual values for editing and sharing. Custom text is user content.
export function shuffleRainScene(previous: Record<string, string> = {}) {
  return {
    ...shuffleRain(previous),
    speed: different(["0.55", "0.75", "1", "1.25", "1.5"], previous.speed),
    brightness: different(["0.7", "0.9", "1", "1.15"], previous.brightness),
    signals: different(choices.signals, previous.signals),
    contrast: different(["0.45", "0.6", "0.75", "0.9"], previous.contrast),
    interval: different(["30", "60", "90", "120"], previous.interval),
  };
}
