import { createRandom, seedFrom } from "@screenjoy/runtime";
import type { FractalMode } from "./fractal-generator.js";

type Point = [number, number];
type Color = [number, number, number];
type Palette = [Color, Color, Color];
export type Frame = {
  focus: Point;
  center: Point;
  scale: number;
  rotation: number;
  julia: Point;
  phase: number;
  palette: Palette;
};

type Dive = [x: number, y: number, scale: number];

// Keep the furthest reaches inside the detail resolved by 180 iterations.
// The camera returns to a shared view of the coast between dives.
const seahorses: Dive[] = [
  [-0.7416, 0.12845, 0.000018],
  [-0.745428, 0.113009, 0.000014],
  [-0.743643887, 0.131825904, 0.0000095],
  [-0.74565, 0.1137, 0.000006],
];
const harbors: Dive[] = [
  [-1.779, -0.026, 0.005],
  [-1.762, -0.031, 0.004],
  [-1.6986, -0.004, 0.003],
  [-1.735, -0.028, 0.0035],
];

const palettes: Record<FractalMode, Palette[]> = {
  mandelbrot: [
    [
      [0.105, 0.11, 0.48],
      [0.018, 0.86, 0.89],
      [1, 0.28, 0.052],
    ],
    [
      [0.17, 0.045, 0.47],
      [0.32, 0.55, 1],
      [1, 0.16, 0.34],
    ],
    [
      [0.018, 0.2, 0.34],
      [0.16, 0.95, 0.71],
      [1, 0.55, 0.11],
    ],
  ],
  julia: [
    [
      [0.24, 0.04, 0.51],
      [0.27, 0.63, 1],
      [1, 0.14, 0.42],
    ],
    [
      [0.18, 0.05, 0.43],
      [0.93, 0.18, 0.67],
      [1, 0.47, 0.13],
    ],
    [
      [0.08, 0.1, 0.54],
      [0.12, 0.98, 0.94],
      [0.94, 0.14, 0.53],
    ],
  ],
  "burning-ship": [
    [
      [0.21, 0.044, 0.39],
      [1, 0.165, 0.065],
      [1, 0.69, 0.12],
    ],
    [
      [0.13, 0.06, 0.43],
      [0.99, 0.13, 0.4],
      [1, 0.49, 0.06],
    ],
    [
      [0.02, 0.19, 0.4],
      [0.92, 0.26, 0.15],
      [1, 0.82, 0.22],
    ],
  ],
};

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function ease(t: number) {
  return t * t * (3 - 2 * t);
}

function tint(a: Color, b: Color, t: number): Color {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

// Follow one of the two symmetric spirals, even while c is changing.
// The root of z² - z + c = 0 closest to zero is repelling on this path.
function spiral([x, y]: Point, side: number): Point {
  const real = 1 - 4 * x;
  const root = Math.sqrt((Math.hypot(real, 4 * y) + real) / 2);
  return [(side * (1 - root)) / 2, (side * y) / root];
}

export function journey(seed: string, mode: FractalMode) {
  const random = createRandom(seedFrom(seed));
  const sites = mode === "burning-ship" ? harbors : seahorses;
  const start = Math.floor(random() * sites.length);
  const tones = palettes[mode];
  const color = Math.floor(random() * tones.length);
  const phase = random();
  const angle = (random() - 0.5) * 1.3;
  const drift = random() * 2 * Math.PI;
  const ship = mode === "burning-ship";
  const islands = mode === "julia";
  const coast: Point = islands ? [0, 0] : ship ? [-1.755, -0.027] : [-0.744, 0.122];
  const wide = islands ? 1.04 : ship ? 0.057 : 0.014;
  const duration = islands ? 53 : ship ? 48 : 86;

  return (time: number, aspect = 1): Frame => {
    const clock = time / duration + (mode === "mandelbrot" ? 0.185 : 0);
    const leg = Math.floor(clock);
    const t = clock - leg;
    const depth = Math.sin(t * Math.PI) ** 2;
    const approach = ease(
      Math.min(1, Math.min(t, 1 - t) / (islands ? 0.31 : ship ? 0.3 : 0.18)),
    );
    const index = start + leg;
    const julia: Point = [
      -0.795 + 0.018 * Math.sin(time * 0.067 + drift),
      0.157 + 0.024 * Math.sin(time * 0.083 + angle - 0.5),
    ];
    const [x, y, near]: Dive = islands
      ? [...spiral(julia, index % 2 ? -1 : 1), 0.012]
      : sites[index % sites.length];
    const center: Point = [mix(coast[0], x, approach), mix(coast[1], y, approach)];
    // Keep both Julia spirals in the frame on tall screens. For the
    // Ship, crop some sky instead of turning the waterline on its side.
    const portrait = ease(Math.min(1, Math.max(0, (1 - aspect) * 2.5)));
    const scale = wide * (near / wide) ** depth * (ship ? 1 - 0.24 * portrait : 1);
    const focus: Point = [
      0.22 * Math.sin(time * 0.087 + drift) * approach,
      0.16 * Math.sin(time * 0.107 + drift) * approach,
    ];
    const rotation = ship
      ? 0.075 * Math.sin(time * 0.1) * depth
      : angle +
        0.048 * time +
        0.28 * Math.sin(time * 0.083 + drift) +
        (islands ? (portrait * Math.PI) / 2 : -0.44);

    const hue = color + time / 44;
    const i = Math.floor(hue);
    const a = tones[i % tones.length];
    const b = tones[(i + 1) % tones.length];
    const f = ease(hue - i);
    const palette: Palette = [tint(a[0], b[0], f), tint(a[1], b[1], f), tint(a[2], b[2], f)];
    return {
      focus,
      center,
      scale,
      julia,
      rotation,
      palette,
      phase: (phase + time * 0.009 + (ship ? 0.15 : islands ? 0.21 : 0)) % 1,
    };
  };
}
