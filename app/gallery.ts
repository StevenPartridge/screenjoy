import { sceneForGallery } from "./scene-config";

export const order = [
  "life",
  "tank",
  "starliner",
  "pipes",
  "ski",
  "rain",
  "fractal",
  "maze",
  "golf",
  "quest",
] as const;
export const sceneKeys = "1234567890";
export type SaverName = (typeof order)[number];
export type Settings = Record<string, string>;

export const descriptions: Record<SaverName, string> = {
  quest: "Unlock a new district every ten gates. You can retry or ask for a hint. With the game focused, use A–D to answer and H for a hint. Your browser remembers cleared gates for each seed.",
  life: "Tap to launch a glider or drag to paint cells in Conway’s Game of Life. Three neighbors bring a cell to life. Two or three keep it alive.",
  tank: "Tap anywhere in the water to feed the fish. Change the seed to see a new mix of species, colors and swimming patterns.",
  starliner:
    "Each seed gives you a different window seat. Settle into orbit for a quiet view of the planet, or jump to warp and watch the stars streak past.",
  pipes: "Watch six colors join end to end in Classic mode. Choose Single to follow one long pipe.",
  ski: "Tap or press Space on the slope to jump. Press again during the gold bar for a double spin, or just before landing to queue the next jump. Steer with the arrow keys or drag. R restarts the run.",
  rain: "Watch a shower of glowing glyphs. Turn up the density to pack the streams closer together.",
  fractal: "Dive into a repeating landscape. Switch families to explore a different equation.",
  maze: "Follow a wandering path through a brick labyrinth. Set a negative speed to look back along the route.",
  golf: "Drag the amber target to aim. Tap Swing, then gold for power and green for accuracy. On the green, adjust pace and tap Putt. Open Scorecard to play 9 or 18 holes and replay your best rounds.",
};

export function galleryFields(name: SaverName) {
  return sceneForGallery(name).fields.filter((field) =>
    ["seed", "speed", "density", "population", "mode"].includes(field.name),
  );
}

// Use the same limits as browser sources, but recover individual invalid
// gallery settings so a bad share link never strands someone on an error page.
export function gallerySettings(name: SaverName, params = new URLSearchParams()): Settings {
  const values: Settings = {};
  for (const field of galleryFields(name)) {
    const input = params.get(field.name);
    let value = field.default;
    if (input && name !== "golf") {
      if (field.name === "seed" && /^\d{1,6}$/.test(input)) value = String(Number(input));
      if (field.options?.includes(input)) value = input;
      if (field.type === "number" && input.trim() && Number.isFinite(Number(input))) {
        const step = field.step ?? 1;
        const bounded = Math.max(field.min!, Math.min(Number(input), field.max!));
        value = String(Number((Math.round(bounded / step) * step).toFixed(2)));
      }
    }
    values[field.name] = value;
  }
  return values;
}

export function gallerySelection(params: URLSearchParams) {
  const requested = params.get("saver") ?? "starliner";
  const name = order.find((item) => item === requested) ?? order[0];
  return { name, settings: gallerySettings(name, params) };
}

export function galleryPath(name: SaverName, settings: Settings = {}) {
  return "/?" + new URLSearchParams({ saver: name, ...settings });
}
