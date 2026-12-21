// Single-stroke lettering on a 14 × 16 grid. The breaks in the strokes leave
// small windows of negative space even when two layers of type cross.
const letters = {
  ア: "M1 2H13V4L9 8M6 6V10L2 15",
  イ: "M12 1L5 8H1M8 6V15",
  ウ: "M7 1V4M1 8V4H13V9L7 15H4",
  エ: "M2 3H12M7 3V13M1 13H13",
  オ: "M1 5H13M9 1V15H6M6 8L1 13",
  カ: "M1 5H13L12 15H9M6 1V8L2 15",
  キ: "M2 5L12 3M1 11L13 9M5 1L9 15",
  ク: "M6 1L1 7M5 3H13V6L9 12L4 15",
  ケ: "M5 1L1 7M4 4H13M9 4V10L5 15",
  コ: "M2 3H12V13H2",
  サ: "M1 5H13M4 1V9M10 1V10L5 15",
  シ: "M2 2L5 4M1 7L4 9M2 15H5L11 9L13 4",
  ス: "M2 2H12V4L6 12L1 15M9 10L13 15",
  セ: "M1 6L13 4L10 9M5 1V13L7 15H12",
  ソ: "M1 2L4 6M12 2V6L8 12L3 15",
  タ: "M6 1L1 7M5 3H13V6L9 12L4 15M5 7L9 10",
  チ: "M3 3L11 1M1 8H13M8 3V11L4 15",
  ツ: "M1 4L3 7M5 2L7 5M13 3L11 10L5 15",
  テ: "M3 2H11M1 7H13M8 7V11L4 15",
  ト: "M4 1V15M5 6L12 10",
  ナ: "M1 5H13M8 1V10L3 15",
  ニ: "M3 4H11M1 12H13",
  ヌ: "M2 2H12V5L6 12L1 15M4 7L12 14",
  ネ: "M6 1L8 3M2 5H12L6 11L1 13M7 10V15M10 10L13 13",
  ノ: "M11 1L9 8L3 15",
  ハ: "M5 4L3 11L1 14M9 3L13 13",
  ヒ: "M3 1V13L5 15H12M4 7L12 4",
  フ: "M1 2H13L11 9L5 15",
  ヘ: "M1 9L6 4L13 12",
  ホ: "M1 5H13M7 1V15H5M3 9L1 13M11 9L13 13",
  マ: "M1 3H13L8 11M4 8L10 15",
  ミ: "M3 1L11 4M4 7L10 9M2 12L12 15",
  ム: "M8 1L1 14L12 12M9 8L13 15",
  メ: "M11 1L8 9L2 15M3 5L12 13",
  モ: "M2 2H12M1 8H13M6 2V13L8 15H12",
  ヤ: "M1 6L13 4L10 9M4 1L8 15",
  ユ: "M3 4H11L10 13M1 13H13",
  ヨ: "M2 2H12V14H2M4 8H12",
  ラ: "M3 1H11M1 6H13L10 12L5 15",
  リ: "M3 1V9M11 1V10L6 15",
  ル: "M4 3V10L1 15M8 1V15L13 10",
  レ: "M3 1V15L9 12L13 7",
  ロ: "M2 3H12V13H2Z",
  ワ: "M2 8V2H12V8L5 15",
  ヲ: "M1 2H13L11 9L5 15M2 7H11",
  ン: "M2 2L6 5M2 15L8 12L13 5",
  "0": "M3 4L6 1H11V12L8 15H3ZM4 11L10 5",
  "1": "M3 5L8 1V15M4 15H11",
  "2": "M3 4V1H10L12 3V6L3 13V15H12",
  "3": "M3 1H11V3L6 8H10L12 10V12L9 15H3",
  "4": "M7 1L2 9V11H13M10 6V15",
  "5": "M11 1H3V7H10L12 9V12L9 15H3",
  "6": "M10 1H8L3 7V13L5 15H10L12 13V8H4",
  "7": "M2 4V1H12V3L6 11V15",
  "8": "M3 6V3L5 1H11V6L3 10V15H9L11 13V10Z",
  "9": "M4 15H6L11 9V3L9 1H4L2 3V8H10",
  A: "M2 15V6L7 1L12 6V15M3 10H9",
  E: "M11 1H3V15H11M4 8H9",
  F: "M11 1H3V15M4 8H9",
  H: "M2 1V15M12 1V15M2 8H12",
  K: "M3 1V15M11 1L5 8L12 15",
  N: "M2 15V1L12 15V1",
  R: "M3 15V1H10L12 3V6L9 9H4M8 10L12 15",
  X: "M2 1L12 15M12 1L2 15",
  "+": "M7 3V13M2 8H12",
  "#": "M6 2L3 14M11 2L8 14M2 6H13M1 10H12",
  "%": "M2 15L12 1M2 2H5V5H2ZM9 11H12V14H9Z",
  "≠": "M2 5H12M2 11H12M4 15L10 1",
  "⟩": "M2 2L8 8L2 14M12 6V10",
  "∴": "M6 3H8V5H6ZM2 11H4V13H2ZM10 11H12V13H10Z",
  "⟐": "M1 8L7 1L13 8L7 15ZM7 7V9",
  "⌬": "M2 5L7 1L12 5V11L7 15L2 11ZM5 7L7 5L9 7",
};

const paths = Object.values(letters);
export const inks = [
  "#315bff", "#00a4ff", "#00f5ff", "#00ffb5", "#4cff63",
  "#caff68", "#ff6c18", "#ffcc4a", "#f1fff9",
];

// One block per ink, with a reusable soft light in the last cell. Keep the
// sheet small enough for mobile and avoid per-glyph blur or font fallback.
const side = 9;
const tile = 48;
const block = side * tile;

function halfSize(source: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = source.width / 2;
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export type Atlas = ReturnType<typeof createKatakanaAtlas>;

export function createKatakanaAtlas() {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 3 * block;
  const pen = sheet.getContext("2d")!;
  const outlines = paths.map(path => new Path2D(path));

  pen.lineWidth = 1.85;
  pen.lineCap = "square";
  pen.lineJoin = "bevel";
  inks.forEach((ink, index) => {
    const x = (index % 3) * block;
    const y = Math.floor(index / 3) * block;
    pen.strokeStyle = ink;
    outlines.forEach((path, i) => {
      const left = x + (i % side) * tile;
      const top = y + Math.floor(i / side) * tile;
      pen.setTransform(tile / 20, 0, 0, tile / 20, left + tile * 0.15, top + tile * 0.1);
      pen.stroke(path);
    });

    pen.resetTransform();
    const cx = x + block - tile * 0.5;
    const cy = y + block - tile * 0.5;
    const halo = pen.createRadialGradient(cx, cy, 0, cx, cy, tile / 2);
    halo.addColorStop(0, ink);
    halo.addColorStop(0.2, ink + "96");
    halo.addColorStop(0.5, ink + "32");
    halo.addColorStop(1, ink + "00");
    pen.fillStyle = halo;
    pen.fillRect(cx - tile / 2, cy - tile / 2, tile, tile);
  });
  // Filtering down by two at a time keeps thin strokes from shimmering
  // when a distant letter is only a few pixels tall.
  const medium = halfSize(sheet);
  const small = halfSize(medium);
  return { sheet, medium, small };
}

export function light(
  ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, ink: number,
  x: number, y: number, width: number, height: number, power: number,
) {
  ctx.globalAlpha = power;
  ctx.drawImage(
    sheet, (ink % 3 + 1) * block - tile, (Math.floor(ink / 3) + 1) * block - tile,
    tile, tile, x - width / 2, y - height / 2, width, height,
  );
}

export function glyph(
  ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, hash: number, ink: number,
  x: number, y: number, size: number, power: number, surface = 0, time = 0,
) {
  const block = sheet.width / 3;
  const tile = block / side;
  const i = hash % paths.length;
  const sx = (ink % 3) * block + (i % side) * tile;
  const sy = Math.floor(ink / 3) * block + Math.floor(i / side) * tile;
  ctx.globalAlpha = power;
  ctx.drawImage(sheet, sx, sy, tile, tile, x - size / 2, y - size / 2, size, size);

  // Reflect horizontal slices in reverse order, displacing them with two
  // crossing waves. Sample the atlas directly, without reading back pixels.
  const offset = surface - y;
  if (!surface || offset < 0 || power < 0.08) return;
  const band = size * 0.115;
  const reach = Math.min(1, offset / (size * 3));
  for (let i = 0; i < 6; i++) {
    const level = surface + offset * 0.69 + (i - 3) * band;
    const wave = Math.sin(level * 0.74 + time * 2.3) + Math.sin(level * 1.4 - time * 3.2 + x);
    const dx = size * wave * (0.05 + reach * 0.18);
    const w = size * (1.1 + 0.3 * wave);
    ctx.globalAlpha = power * (0.42 - 0.23 * reach + 0.09 * wave);
    ctx.drawImage(sheet, sx, sy + (5 - i) * tile / 6, tile, tile / 6,
      x + dx - w / 2, level, w, band * 0.86);
  }
}
