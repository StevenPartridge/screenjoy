import { clamp } from "@screenjoy/runtime";
import { gold, line, navy, poly, type Pen } from "./paint.js";

type Stats = {
  mode: string;
  score: number;
  best: number;
  meters: number;
  pace: number;
  gateCount: string;
  auto: boolean;
  pursuit: number | null;
  prompt: number;
  cue?: { text: string; fraction?: number };
  message: string;
  lifetime: number;
  penalty: boolean;
};

function label(c: Pen, text: string, x: number, y: number, size: number, color: string, italic = false) {
  c.fillStyle = color;
  c.font = (italic ? "italic 900 " : "700 ") + size + 'px "Arial Black", Arial, sans-serif';
  c.fillText(text, x, y);
  return c.measureText(text).width;
}

function summit(c: Pen, x: number, y: number) {
  poly(c, gold, x, y, x + 22, y - 25, x + 33, y, x + 25, y, x + 20, y - 12, x + 9, y);
  poly(c, "#fff", x + 29, y - 15, x + 36, y - 23, x + 46, y, x + 38, y, x + 34, y - 11, x + 32, y - 9);
  poly(c, "#fff", x + 13, y, x + 19, y - 7, x + 22, y);
}

function banner(c: Pen, text: string, x: number, y: number, size: number, color = navy) {
  c.textAlign = "center";
  c.font = "italic 900 " + size + 'px "Arial Black", Arial, sans-serif';
  const half = c.measureText(text).width * 0.5 + size;
  poly(
    c,
    color,
    x - half + 5,
    y - size,
    x + half + 5,
    y - size,
    x + half - 5,
    y + size,
    x - half - 5,
    y + size,
  );
  poly(
    c,
    gold,
    x - half + 5,
    y - size,
    x - half + 10,
    y - size,
    x - half,
    y + size,
    x - half - 5,
    y + size,
  );
  c.fillStyle = "#fff";
  c.fillText(text, x, y + size * 0.36);
}

export function hud(c: Pen, width: number, height: number, stats: Stats) {
  const unit = Math.min(Math.max(height / 590, Math.min(width / 570, 0.84)), width / 460, height / 290);
  const w = width / unit,
    h = height / unit;
  const margin = Math.min(h * 0.045, 25);
  const compact = w < 630 || h < 370;
  c.save();
  c.scale(unit, unit);
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  const shade = c.createLinearGradient(0, 0, 0, margin + 58);
  shade.addColorStop(0, "#0c133a9e");
  shade.addColorStop(1, "#0c133a00");
  c.fillStyle = shade;
  c.fillRect(0, 0, w, margin + 58);
  summit(c, margin, margin + 24);
  label(c, stats.mode, margin + 55, margin + 23, 23, "white", true);
  c.textAlign = "right";
  const digits = label(
    c,
    String(Math.floor(stats.score)).padStart(6, "0"),
    w - margin,
    margin + 24,
    31,
    "white",
    true,
  );
  if (!compact) label(c, "PTS", w - margin - digits - 9, margin + 23, 13, gold, true);

  c.textAlign = "left";
  const base = h - margin;
  const glow = c.createLinearGradient(0, h, 0, base - 80);
  glow.addColorStop(0, "#d0e9ffed");
  glow.addColorStop(0.55, "#d0e9ffab");
  glow.addColorStop(1, "#d0e9ff00");
  c.fillStyle = glow;
  c.fillRect(0, base - 80, w, 80 + margin);
  const meter = clamp((stats.pace - 30) / 80, 0.08, 1);
  for (let i = 0; i < 12; i++) {
    const x = margin + i * 8;
    const color = i < meter * 12 ? (i < 8 ? navy : "#ff4929") : "#26457e40";
    poly(c, color, x, base, x + 3, base - 8, x + 9, base - 8, x + 6, base);
  }
  const speedWidth = label(c, String(stats.pace), margin, base - 15, 36, navy, true);
  label(c, "KM/H", margin + speedWidth + 5, base - 15, 13, navy, true);
  c.textAlign = "right";
  label(c, Math.floor(stats.meters) + " M", w - margin, base - 20, 24, navy, true);
  label(
    c,
    stats.gateCount || "BEST  " + Math.floor(stats.best),
    w - margin,
    base,
    compact ? 11 : 14,
    navy,
    true,
  );
  const mode = stats.auto ? "AUTO" : "LIVE";
  const center = w / 2;
  if (stats.pursuit !== null) {
    banner(
      c,
      "YETI   " + stats.pursuit + " M",
      center,
      margin + (compact ? 51 : 17),
      compact ? 13 : 16,
      "#b12043",
    );
  }
  if (stats.cue) {
    const size = compact ? 13 : 18;
    banner(c, stats.cue.text, center, base - 17, size, "#133d66");
    if (stats.cue.fraction !== undefined) {
      const span = size * 7;
      const y = base - 17 + size;
      line(c, "#466698", 3, center - span / 2, y, center + span / 2, y);
      line(c, gold, 3, center - span / 2, y, center + span * (stats.cue.fraction - 0.5), y);
    }
    // The next prompt can appear immediately on landing. Keep the award
    // visible by the score instead of covering up the next input window.
    if (stats.lifetime > 0) {
      c.globalAlpha = clamp(stats.lifetime * 4, 0, 1);
      c.textAlign = "right";
      c.shadowColor = navy;
      c.shadowBlur = 4;
      label(c, stats.message, w - margin, margin + 44, 15, gold, true);
    }
  } else if (stats.lifetime > 0) {
    const alpha = clamp(stats.lifetime * 4, 0, 1);
    c.globalAlpha = alpha;
    banner(
      c,
      stats.message,
      center,
      base - 17 - (1 - alpha) * 12,
      compact ? 13 : 18,
      stats.penalty ? "#bc2743" : navy,
    );
  } else if (stats.prompt > 0 && stats.auto) {
    c.globalAlpha = clamp(stats.prompt * 2, 0, 1);
    banner(
      c,
      compact ? "TAP TO STEER" : "AUTO   /   TAP TO STEER",
      center,
      base - 17,
      compact ? 12 : 15,
      "#172152e6",
    );
    c.globalAlpha = 1;
  } else {
    c.textAlign = "center";
    label(c, mode, center, base, 13, navy, true);
    line(c, navy, 2, center - 36, base - 5, center - 27, base - 5);
    line(c, navy, 2, center + 27, base - 5, center + 36, base - 5);
  }
  c.restore();
}

export function results(c: Pen, width: number, height: number, stats: Stats, countdown: number) {
  c.save();
  c.fillStyle = "#0a113999";
  c.fillRect(0, 0, width, height);
  c.translate(width / 2, height / 2);
  const scale = Math.min(width / 448, height / 365);
  c.scale(scale, scale);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  poly(c, navy, -180, -120, 200, -120, 171, 125, -209, 125);
  poly(c, gold, -180, -120, 200, -120, 199, -113, -181, -113);
  label(c, stats.mode + "   /   " + Math.floor(stats.meters) + " M", 0, -79, 16, gold, true);
  label(c, "YETI SNACK!", 0, -23, 43, "#fff", true);
  label(c, Math.floor(stats.score) + " PTS", 0, 23, 31, gold, true);
  label(c, stats.gateCount || "BEST  " + Math.floor(stats.best), 0, 50, 16, "#c0d9ff");
  label(c, "NEXT RUN IN " + Math.ceil(countdown) + "   /   TAP TO RESTART", 0, 94, 15, "white", true);
  c.restore();
}
