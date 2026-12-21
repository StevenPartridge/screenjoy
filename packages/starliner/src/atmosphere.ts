import { createRandom } from "@screenjoy/runtime";
import { flare, layer } from "./optics.js";
import type { Scene } from "./scene.js";

export function createNoise(seed: number) {
  const random = createRandom(seed);
  const field = new Float32Array(256 * 256);
  for (let i = 0; i < field.length; i++) field[i] = random();
  return (x: number, y: number, octaves = 5) => {
    let sum = 0, amplitude = 0.5;
    for (let i = 0; i < octaves; i++) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = ix & 255, b = (ix + 1) & 255, c = (iy & 255) << 8, d = ((iy + 1) & 255) << 8;
      const top = field[a + c] * (1 - sx) + field[b + c] * sx;
      const bottom = field[a + d] * (1 - sx) + field[b + d] * sx;
      sum += (top * (1 - sy) + bottom * sy) * amplitude;
      x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; amplitude *= 0.5;
    }
    return sum;
  };
}

// Cold reflected light, ionised gas, incandescent dust, cloud tops.
export const palettes = [
  { night: [23, 32, 100], gas: [156, 67, 210], dust: [255, 122, 139], day: [255, 147, 85] },
  { night: [20, 42, 125], gas: [17, 161, 237], dust: [255, 93, 66], day: [77, 189, 255] },
  { night: [20, 45, 91], gas: [19, 193, 175], dust: [251, 158, 66], day: [96, 232, 213] },
  { night: [37, 29, 115], gas: [86, 109, 248], dust: [240, 88, 134], day: [155, 135, 255] },
];

export function buildSky(scene: Scene, w: number, h: number) {
  const { detailSeed, side } = scene.exterior;
  const { night, gas, dust } = palettes[detailSeed % palettes.length];
  const random = createRandom(detailSeed ^ 0x51a7);
  const noise = createNoise(detailSeed);
  const width = w, height = h;
  const ctx = layer(width, height);
  const resolution = Math.min(1, Math.sqrt(460000 / (width * height)));
  const texture = layer(width * resolution, height * resolution);
  const tw = texture.canvas.width, th = texture.canvas.height;
  const pixels = texture.createImageData(tw, th);
  const aspect = tw / th;
  const slope = 0.38 + random() * 0.18;
  // Turbulent fronts on either side of a dark dust lane. Warp at two different
  // wavelengths so even a straight section breaks up into curls and knots.
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const u = (x / tw - 0.5) * side, v = y / th;
    const nx = u * aspect * 4, ny = v * 4;
    const broad = noise(nx, ny, 4);
    const eddy = noise(nx * 1.7 + broad * 2, ny * 1.7 - broad, 4);
    const fine = noise(nx * 6 + eddy * 6, ny * 6 + broad * 4, 6);
    const lane = (v - 0.51 + u * slope + (broad - 0.46) * 0.41 + (eddy - 0.45) * 0.28 + (fine - 0.48) * 0.12);
    const mist = 1 / (1 + lane * lane * 13);
    const front = Math.exp(-Math.abs(lane + 0.06) * 11);
    const light = Math.max(0, 0.23 + (fine - 0.48) * 1.4 + (eddy - 0.44) * 1.7);
    const dustLane = Math.min(1, Math.abs(lane * 17) + 0.08);
    const glow = light * (mist * 0.32 + front * 0.86) * dustLane;
    const warm = Math.max(0, 1 - Math.abs(u - 0.07 + (broad - 0.48) * 0.48) * 3.4 - Math.abs(lane) * 1.55);
    const base = mist * (0.13 + broad * 0.43) * dustLane;
    const spark = glow * glow * 53;
    const i = (y * tw + x) * 4;
    for (let c = 0; c < 3; c++) {
      const color = gas[c] + (dust[c] - gas[c]) * warm;
      pixels.data[i + c] = 3 + c * c * 2 + night[c] * base + glow * color + spark;
    }
    pixels.data[i + 3] = 255;
  }
  texture.putImageData(pixels, 0, 0);
  ctx.drawImage(texture.canvas, 0, 0, width, height);

  const scale = Math.max(0.58, Math.min(w, h) / 780);
  const count = Math.min(18000, Math.max(3000, w * h / 80));
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < count; i++) {
    const u = random() - 0.5;
    const v = i % 2 ? random() : 0.47 - u * slope + (random() + random() - 1) * 0.25;
    const x = (0.5 + u * side) * width, y = v * height;
    const size = (0.38 + random() ** 8 * 1.65) * scale;
    const color = random() > 0.8 ? "#ffd7ad" : "#b2ddff";
    ctx.globalAlpha = 0.22 + random() * 0.64;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
    if (i % 320 === 0) flare(ctx, x, y, (3 + random() * 11) * scale, color);
  }
  return ctx.canvas;
}
