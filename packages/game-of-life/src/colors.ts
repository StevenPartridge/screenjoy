import { palettes, type LifeSettings } from "./settings.js";
import { TRAIL_LENGTH } from "./lineage.js";

export type Appearance = Pick<LifeSettings, "palette" | "lens" | "trails" | "stats">;

export function rgb(hex: string) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

export function mix(first: string, second: string, amount: number) {
  const target = rgb(second);
  return "#" + rgb(first).map((n, i) =>
    Math.round(n + (target[i] - n) * amount).toString(16).padStart(2, "0"),
  ).join("");
}

export function colors(key: LifeSettings["palette"]) {
  const palette = palettes[key];
  const center = palette[4];
  const edge = palette[5];
  const paper = rgb(center)[0] > 200;
  const ink = paper ? "#252537" : "#ffffff";
  return {
    center, edge, ink, paper,
    mid: key === "neon" ? "#0a0e22" : mix(center, edge, 0.53),
    dyes: palette.slice(0, 4),
  };
}

export type Colors = ReturnType<typeof colors>;

export function trailStrength(remaining: number, length: Appearance["trails"]) {
  if (length === "off" || !remaining) return 0;
  const turns = length === "long" ? TRAIL_LENGTH : 5;
  return Math.max(0, 1 - (TRAIL_LENGTH - remaining) / turns);
}

export function surface(width: number, height: number, alpha = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha });
  if (!context) throw new Error("Unable to create the Game of Life drawing surface.");
  return context;
}

export function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
}
