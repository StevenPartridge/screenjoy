import { mix, rgb, surface, type Colors } from "./colors.js";

// One tile spans the square between four cell centers. Each corner has
// five states (empty or one of four dyes), so all possible junctions fit
// in one 25 x 25 atlas, including diagonal bridges and mixed colors.
const TILE = 32;
const neon = [
  { rim: [49, 255, 227], body: [0, 142, 200], light: "#b9fff2", glow: "#00dfef" },
  { rim: [255, 112, 144], body: [219, 20, 106], light: "#ffe3bd", glow: "#ff205f" },
  { rim: [255, 217, 85], body: [248, 86, 23], light: "#fffdd1", glow: "#ff8c0a" },
  { rim: [182, 153, 255], body: [85, 60, 237], light: "#ffe1ff", glow: "#7641ff" },
];

export function stains(colors: Colors) {
  if (colors.dyes[0] === neon[0].glow) return neon;
  return colors.dyes.map(glow => ({
    glow,
    light: mix(glow, "#ffffff", 0.78),
    rim: rgb(mix(glow, "#ffffff", 0.25)),
    body: rgb(mix(glow, "#090620", 0.28)),
  }));
}

// Render the skin as a level set of overlapping radial fields. Distance
// to the surface controls its thickness. The gradient catches light from
// the upper left. This work happens once, never in the animation loop.
function buildMembranes(stains: typeof neon) {
  const side = TILE * 25;
  const context = surface(side, side);
  const image = context.createImageData(side, side);
  const pixels = image.data;
  const falloff = Array.from({ length: TILE }, (_, i) =>
    Math.exp(-4.6 * ((i + 0.5) / TILE) ** 2),
  );
  // All junctions with the same live corners share a surface.
  const junctions: { start: number; colors: number[] }[][] =
    Array.from({ length: 16 }, () => []);
  for (let tile = 1; tile < 625; tile += 1) {
    // The base-five digits point at RGB triples in the palette below.
    // Triple zero stays black for empty corners.
    const colors = [1, 5, 25, 125].map((place) =>
      (Math.floor(tile / place) % 5) * 3,
    );
    const mask = colors.reduce((bits, color, i) => color ? bits | (1 << i) : bits, 0);
    const start = (Math.floor(tile / 25) * side + tile % 25) * TILE * 4;
    junctions[mask].push({ start, colors });
  }

  for (let mask = 1; mask < 16; mask += 1) {
    const tiles = junctions[mask];
    const paint = new Float64Array(5 * 3);
    for (let y = 0; y < TILE; y += 1) {
      const north = falloff[y];
      const south = falloff[TILE - 1 - y];
      for (let x = 0; x < TILE; x += 1) {
        const west = falloff[x];
        const east = falloff[TILE - 1 - x];
        const a = mask & 1 ? north * west : 0;
        const b = mask & 2 ? north * east : 0;
        const c = mask & 4 ? south * west : 0;
        const d = mask & 8 ? south * east : 0;
        const density = a + b + c + d;
        if (density < 0.1) continue;
        const nx = (x + 0.5) / TILE - (b + d) / density;
        const ny = (y + 0.5) / TILE - (c + d) / density;
        const light = Math.max(0, 0.56 - nx * 0.63 - ny * 0.86);
        const edge = Math.exp(-(((density - 0.179) / 0.038) ** 2));
        const inner = Math.exp(-(((density - 0.29) / 0.16) ** 2));
        const rim = edge * (0.56 + light * 0.65) + 0.18 * inner;
        const body = 0.32 + 0.46 * inner + 0.22 * light;
        const offset = (y * side + x) * 4;
        const shine = light ** 4 * edge * 54;
        const alpha = Math.min(248, (density - 0.1) * 3200);

        for (let i = 0; i < stains.length; i += 1) {
          const { rim: edgeColor, body: tint } = stains[i];
          for (let channel = 0; channel < 3; channel += 1) {
            paint[(i + 1) * 3 + channel] = (edgeColor[channel] * rim + tint[channel] * body) / density;
          }
        }
        for (const { start, colors } of tiles) {
          const dst = start + offset;
          for (let k = 0; k < 3; k += 1) {
            pixels[dst + k] = shine +
              a * paint[colors[0] + k] + b * paint[colors[1] + k] +
              c * paint[colors[2] + k] + d * paint[colors[3] + k];
          }
          pixels[dst + 3] = alpha;
        }
      }
    }
  }
  context.putImageData(image, 0, 0);
  return context.canvas;
}

// Cache only the last full-size atlas. Each viewer keeps its scaled copy.
let atlas: { key: string; canvas: HTMLCanvasElement } | undefined;
export function membranes(stains: typeof neon) {
  const key = stains.map(row => row.glow).join();
  if (atlas?.key !== key) atlas = { key, canvas: buildMembranes(stains) };
  return atlas.canvas;
}
