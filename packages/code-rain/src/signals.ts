import { clamp, createRandom } from "@screenjoy/runtime";
import type { RainSettings } from "./settings.js";

export function mix(value: number) {
  let mixed = value | 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

const pictures = ["figure", "eye", "fox", "moth", "rabbit", "face"] as const;
const messages = [
  "LOOK CLOSER", "SIGNAL FOUND", "HELLO HUMAN", "STILL THERE?",
  "GHOST IN RAM", "NO CARRIER", "TRACE LOST", "DEJA VU",
];
export type Reveal = typeof pictures[number] | "message";

// Reconstruct a window directly from its index. Skipping frames, resizing or
// pausing never rolls new values for an appearance already in progress.
export function signalWindow(seed: number, index: number, interval: number) {
  const id = mix(seed ^ Math.imul(index + 1, 0x9e3779b1));
  const random = createRandom(id);
  const duration = 3 + 7 * random() ** 1.5;
  // Leave at least a second of clear code on both sides, even at 15 s.
  const start = index * interval + 1 + random() * (interval - duration - 2);
  return {
    seed: id, index, start, duration,
    scale: 0.52 + 0.48 * random(),
    x: 0.04 + 0.92 * random(),
    y: 0.04 + 0.92 * random(),
    // Only the occasional signal approaches the selected contrast.
    peak: 0.4 + 0.6 * random() ** 2,
  };
}

export type Preview = ReturnType<typeof signalWindow> & { kind?: Reveal };
export type Signal = Preview & {
  kind: Reveal;
  message: string;
  age: number;
  strength: number;
};

export function signalAt(
  seed: number, elapsed: number, { signals, interval }: RainSettings, message: string,
  preview?: Preview,
): Signal | undefined {
  let event = preview;
  if (!event || elapsed >= event.start + event.duration) {
    if (signals === "off") return;
    event = signalWindow(seed, Math.floor(elapsed / interval), interval);
    // Never jump into the middle of an automatic reveal after a preview.
    if (preview && event.start < preview.start + preview.duration) return;
  }
  const { start, duration, index, kind } = event;
  const age = elapsed - start;
  if (age <= 0 || age >= duration) return;
  const both = signals === "both";
  const sequence = both ? Math.floor(index / 2) : index;
  const picture = pictures[(seed + sequence) % pictures.length];
  const text = message.trim() || messages[(seed + sequence) % messages.length];
  const fade = Math.min(age, duration - age) * 2 / duration;
  return {
    ...event,
    kind: kind ?? (signals === "messages" || (both && index % 2) ? "message" : picture),
    message: text, age, strength: fade * fade * (3 - 2 * fade),
  };
}

// Text hides on a single row at the scale and color of the surrounding code.
// Ease the letters in separately so the line never flashes on as a title.
export function drawMessage(
  ctx: CanvasRenderingContext2D, signal: Signal, width: number, height: number,
  pitch: number, ink: string, brightness: number,
) {
  const text = Array.from(signal.message);
  const step = Math.min(pitch, width * 0.86 / text.length, height * 0.8) * (0.5 + 0.5 * signal.scale);
  const x = (width - step * text.length) * signal.x;
  const rows = Math.floor(height / pitch);
  const y = rows < 2 ? height / 2 : pitch * (1 + Math.round((rows - 2) * signal.y));
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 " + step + "px monospace";
  text.forEach((char, index) => {
    const delay = (mix(index + signal.seed) & 255) / 780;
    ctx.globalAlpha = Math.min(1, clamp((signal.strength - delay) / (1 - delay), 0, 1) * brightness);
    ctx.fillText(char, x + (index + 0.5) * step, y, step);
  });
}
