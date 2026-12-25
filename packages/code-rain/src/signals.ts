import { clamp } from "@screenjoy/runtime";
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

export type Signal = {
  kind: Reveal;
  message: string;
  age: number;
  strength: number;
  seed: number;
};

export function signalAt(
  seed: number, elapsed: number, { signals, interval }: RainSettings, message: string,
  preview?: { start: number; index: number; kind?: Reveal },
): Signal | undefined {
  // Each interval gets one jittered start. Even at 15 s the eight-second
  // transmission finishes before the next one. No timers or queued events.
  let index = Math.floor(elapsed / interval);
  const jitter = (interval - 8) * 0.4 * mix(seed + index) / 4294967296;
  let start = (index + 0.25) * interval + jitter;
  let kind: Reveal | undefined;
  if (preview && elapsed - preview.start < 8) {
    ({ index, start, kind } = preview);
  } else if (signals === "off" || (preview && start < preview.start + 8)) {
    return;
  }
  const age = elapsed - start;
  if (age <= 0 || age >= 8) return;
  const both = signals === "both";
  const sequence = both ? Math.floor(index / 2) : index;
  const picture = pictures[(seed + sequence) % pictures.length];
  const text = message.trim() || messages[(seed + sequence) % messages.length];
  const fade = clamp(Math.min(age, 8 - age) / 3.6, 0, 1);
  return {
    kind: kind ?? (signals === "messages" || (both && index % 2) ? "message" : picture),
    message: text, age, seed: mix(seed + index), strength: fade * fade * (3 - 2 * fade),
  };
}

// Text hides on a single row at the scale and color of the surrounding code.
// Ease the letters in separately so the line never flashes on as a title.
export function drawMessage(
  ctx: CanvasRenderingContext2D, signal: Signal, width: number, height: number,
  pitch: number, ink: string, brightness: number,
) {
  const text = Array.from(signal.message);
  const step = Math.min(pitch, width * 0.86 / text.length);
  const x = (width - step * text.length) * (0.22 + 0.56 * (signal.seed & 255) / 255);
  const y = Math.round(height * (0.28 + 0.44 * ((signal.seed >>> 8) & 255) / 255) / pitch) * pitch;
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 " + Math.min(pitch, step * 1.35) + "px monospace";
  text.forEach((char, index) => {
    const delay = (mix(index + signal.seed) & 255) / 780;
    ctx.globalAlpha = Math.min(1, clamp((signal.strength - delay) / (1 - delay), 0, 1) * brightness);
    ctx.fillText(char, x + (index + 0.5) * step, y, step);
  });
}
