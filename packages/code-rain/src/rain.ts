import { clamp, createRandom } from "@screenjoy/runtime";
import { alphabets, glyph, light, type Atlas } from "./glyphs.js";
import { lightField } from "./artwork.js";
import { drawMessage, mix, type Signal } from "./signals.js";
import { palettes, modeColors, type RainSettings } from "./settings.js";

// Letters hold their places as the leading edge writes down each column.
// Each lane has its own repeat distance, independent of the screen edges.
export class Stream {
  constructor(
    readonly x: number, readonly pitch: number, readonly depth: number,
    readonly speed: number, readonly phase: number, readonly length: number,
    readonly gap: number, readonly seed: number,
  ) {}
}

function glyphPitch(width: number, height: number, size: number) {
  return clamp(Math.min(height / 29, width / 23), 10, 20) * size;
}

export function makeStreams(
  width: number, height: number, { density, size, mode }: RainSettings, seed: number,
) {
  const random = createRandom(seed);
  const unit = glyphPitch(width, height, size);
  const streams: Stream[] = [];
  for (const layer of [0.47, 0.72, 1]) {
    const pitch = Math.max(5, unit * layer);
    const spacing = pitch * (layer === 1 ? 0.88 : 1.1);
    const span = mode === "anime" ? width + height * 0.48 : width;
    const count = clamp(Math.round(span * density / spacing), 3, 175);
    for (let i = 0; i < count; i++) {
      const depth = layer * (0.74 + 0.26 * random());
      const length = (0.25 + random() * 0.56) * height / pitch;
      const gap = (0.25 + random() * 0.8) * height / pitch;
      streams.push(new Stream(
        span * (i + 0.5) / count - (span - width) / 2, pitch, depth, 4 + random() * 10,
        random(), length, gap, random() * 0xffffffff >>> 0,
      ));
    }
  }
  return streams;
}

type Frame = Pick<RainSettings, "mode" | "flow" | "glow" | "trail" | "mutation" | "brightness"> & {
  alphabet: number[];
  field?: ReturnType<typeof lightField>;
  contrast: number;
  persistence: number;
  aspect: number;
  width: number;
  height: number;
  time: number;
  scale: number;
};

function drawStream(
  ctx: CanvasRenderingContext2D, haze: CanvasRenderingContext2D, atlas: Atlas,
  stream: Stream, frame: Frame,
) {
  const { depth, seed, speed, phase, gap } = stream;
  const { mode, time, width, height, scale, alphabet, flow, glow, trail, mutation } = frame;
  let { pitch, x } = stream;
  let strength = Math.min(1, depth ** 2.8 * 1.44);
  let slope = 0;
  let center = height / 2 + (depth > 0.73 ? 0 : pitch * (phase - 0.5));
  let accent = (seed & 7) === 0;

  if (mode === "dive") {
    // Project whole lanes towards the viewer. Fade at both clipping planes
    // so the lane can wrap back to the vanishing point without a cut.
    const distance = ((seed >>> 0) / 4294967296 + time * 0.084) % 1;
    const zoom = 1 / (2.75 - distance * 2.45);
    x = width / 2 + ((x - width / 2) * 2.55 + width * 0.09 * Math.sin(time * 0.37)) * zoom;
    pitch *= zoom * 1.4;
    if (x < -pitch || x > width + pitch || pitch < 2) return;
    center += height * 0.12 * zoom * Math.cos(time * 0.24);
    strength = Math.min(1, zoom ** 1.35 * (0.45 + depth), distance * 2, (1 - distance) * 9);
  } else if (mode === "anime") {
    // Two planes of cels cut across one another. Short horizontal dislocations
    // ride a slow scan line without flickering the whole screen.
    accent = depth > 0.73;
    slope = accent ? -0.43 : 0.17;
    strength = Math.min(1, strength * 1.48);
  } else if (mode === "ambient") {
    x += pitch * 0.52 * Math.sin(phase * Math.PI * 2 + time * 0.19);
  }
  // A lit fragment still fades with its lane at the camera's clip planes.
  const retention = frame.brightness * (mode === "dive" ? Math.min(1, strength * 6) : 1);
  strength *= frame.brightness;
  const direction = flow === "up" || (flow === "mixed" && (seed & 256)) ? -1 : 1;
  const length = Math.max(2, stream.length * trail);
  const period = gap + length;
  const head = phase * period + time * speed;
  const pixels = pitch * scale;
  const letters = pixels < 12 ? atlas.small : pixels < 24 ? atlas.medium : atlas.sheet;
  const half = height * 0.5 / pitch;
  const offset = (height * 0.5 - center) / pitch * direction;
  const top = offset - half - 0.5;
  const bottom = offset + half + 0.5;
  // Let a few letters persist after the normal tail has passed, only where
  // the stencil catches light. Never reach into the following passage.
  const hold = frame.field ? Math.min(gap, frame.persistence * speed) : 0;
  for (let cycle = Math.floor((head - top) / period); ; cycle--) {
    const tip = head - cycle * period;
    if (tip - length - hold > bottom) break;
    const code = mix(seed + cycle);
    const start = Math.ceil(Math.max(top, tip - length - hold));
    const end = Math.floor(Math.min(tip, bottom));
    const y = center + (tip - 0.5) * pitch * direction;
    const lead = x + slope * (y - center);
    const color = accent ? 6 : 2;
    if (glow > 0 && tip - length <= bottom) {
      light(haze, atlas.sheet, color, lead, y, pitch * 3.4, pitch * 4.5, glow * strength * 0.45);
      if (mode === "anime") {
        light(ctx, atlas.sheet, color, lead, y, pitch * 6, pitch * 0.14, glow * strength * 0.88);
      } else {
        light(haze, atlas.sheet, color, x, y - length * pitch * direction * 0.33,
          pitch * 4.4, length * pitch, glow * strength * 0.22);
      }
    }
    for (let row = start; row <= end; row++) {
      const py = center + row * pitch * direction;
      let px = x + slope * (py - center);
      if (mode === "anime") {
        const scan = Math.abs(py / height - ((time * 0.14) % 1.2 - 0.1));
        if (scan < 0.034) px += (0.034 - scan) * width * (scan > 0.012 ? -0.6 : 1);
      }
      const behind = tip - row;
      const exposure = frame.field ? frame.field(px, py) * frame.contrast : 0;
      if (behind >= length && exposure <= 0) continue;
      const hash = mix(code ^ Math.imul(row, 0x9e3779b1));
      const focus = clamp(2 - behind, 0, 1);
      const life = Math.max(0, 1 - behind / length);
      const gain = (hash & 15) === 0 ? 0.09 : 0.68 + (hash & 255) / 420;
      let power = strength * life ** 0.84 * (gain + focus * 0.84);
      let clock = time;
      if (exposure < 0) {
        power *= 1 + exposure;
      } else if (exposure > 0) {
        const linger = clamp((length + hold - behind) / Math.min(5, gap), 0, 1);
        const trace = exposure * linger * retention * (0.55 + 0.22 * depth + exposure * 0.34);
        power += trace * Math.max(0, 1 - power);
        // Freeze the actual character from this lane as it fades. Its clock
        // is reconstructed from the row's age, so skipped frames agree.
        if (behind > length * 0.65 && (hash & 255) / 255 < exposure) {
          clock -= Math.min(frame.persistence, (behind - length * 0.65) / speed);
        }
      }
      power = Math.min(1, power) * Math.min(1, behind * 3);
      if (power < 0.025) continue;
      const shift = Math.floor(clock * mutation * (0.25 + (hash & 7) * 0.16) + (hash >>> 16) / 65536);
      const index = alphabet[mix(hash + shift) % alphabet.length];
      const ink = focus > 0.52 && mode !== "ambient" ? 8 : accent
        ? behind < 3 ? 7 : life < 0.52 ? 5 : 6
        : behind < 3 ? 4 : life < 0.52 ? 1 : 3;
      const size = pitch * 0.94 * (1 + 0.18 * exposure);
      glyph(ctx, letters, index, ink, px, py, size, power, frame.aspect);
    }
  }
}

export function drawRain(
  ctx: CanvasRenderingContext2D, haze: CanvasRenderingContext2D, atlas: Atlas,
  streams: Stream[], elapsed: number, width: number, height: number, settings: RainSettings, signal?: Signal,
) {
  const { mode, glyphs, flow, trail, mutation, glow } = settings;
  const contrast = settings.contrast * (signal?.peak ?? 0);
  const brightness = settings.brightness * (mode === "ambient" ? 0.43 : 1);
  const rate = mode === "ambient" ? 0.38 : mode === "anime" ? 1.42 : 1;
  const time = elapsed * rate;
  const field = signal && contrast && signal.kind !== "message"
    ? lightField(signal.kind, signal, width, height) : undefined;
  const frame: Frame = {
    mode, flow, trail, mutation, glow, time, width, height,
    brightness, field, contrast: contrast * (signal?.strength ?? 0),
    persistence: (signal?.age ?? 0) * rate,
    // Condense the type as the user packs more lanes into the same width.
    aspect: Math.min(0.96, 1.04 / settings.density),
    scale: ctx.canvas.width / width, alphabet: alphabets[glyphs],
  };
  for (const stream of streams) drawStream(ctx, haze, atlas, stream, frame);
  if (signal?.kind === "message" && contrast) {
    const palette = settings.palette === "auto" ? modeColors[mode] : settings.palette;
    const pitch = glyphPitch(width, height, settings.size);
    drawMessage(ctx, signal, width, height, pitch, palettes[palette][4],
      brightness * contrast);
  }
}
