import { createRandom } from "@screenjoy/runtime";
import { glow, layer, ramp, type Context } from "./optics.js";
import type { Scene } from "./scene.js";

type Finish = string | CanvasGradient;

/** All reveals share one glass edge. Ease out the shoulders of an oval to
 * keep the horizon visible on wide screens without squaring off the sides. */
export function portal(ctx: Context, scene: Scene, w: number, h: number, offset = 0) {
  const u = Math.min(w, h);
  const x = w * 0.018 + u * 0.069 - offset;
  const y = h * 0.025 + u * 0.074 - offset;
  const bottom = h * 0.96 - u * 0.102 + offset;
  const right = w - x;
  const a = w / 2 - x, b = (bottom - y) / 2;
  const mid = y + b;
  ctx.beginPath();
  if (scene.shape === "oval") {
    const dx = a * 0.76, dy = b * 0.72;
    ctx.moveTo(w / 2, y);
    ctx.bezierCurveTo(w / 2 + dx, y, right, mid - dy, right, mid);
    ctx.bezierCurveTo(right, mid + dy, w / 2 + dx, bottom, w / 2, bottom);
    ctx.bezierCurveTo(w / 2 - dx, bottom, x, mid + dy, x, mid);
    ctx.bezierCurveTo(x, mid - dy, w / 2 - dx, y, w / 2, y);
  } else if (scene.shape === "chamfered") {
    const c = u * 0.15 + offset * 0.6;
    ctx.moveTo(x + c, y); ctx.lineTo(right - c, y); ctx.lineTo(right, y + c);
    ctx.lineTo(right, bottom - c); ctx.lineTo(right - c, bottom);
    ctx.lineTo(x + c, bottom); ctx.lineTo(x, bottom - c); ctx.lineTo(x, y + c);
  } else {
    ctx.roundRect(x, y, 2 * a, 2 * b, u * 0.095 + offset);
  }
  ctx.closePath();
}

function finish(ctx: Context, y: number, height: number, colors: string[]) {
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

function innerFrame(ctx: Context, scene: Scene, w: number, h: number) {
  const u = Math.min(w, h);
  const { material } = scene;
  const profile = (offset: number, paint: Finish) => {
    portal(ctx, scene, w, h, offset * u);
    ctx.fillStyle = paint; ctx.fill();
  };
  const contour = (offset: number, thickness: number, paint: Finish) => {
    portal(ctx, scene, w, h, offset * u);
    ctx.strokeStyle = paint; ctx.lineWidth = thickness * u; ctx.stroke();
  };
  const chrome = ramp(ctx.createLinearGradient(0, 0, w, h * 0.21), [
    [0, "#261b1d"], [0.08, "#ad7862"], [0.19, "#fdd4a5"], [0.25, "#895941"],
    [0.4, "#50342c"], [0.51, "#f9d9a8"], [0.62, "#533426"], [0.73, "#a36644"],
    [0.84, "#ffdda4"], [0.97, "#654339"], [1, "#201b21"],
  ]);
  ctx.lineJoin = "round";
  ctx.shadowColor = "#000000"; ctx.shadowBlur = u * 0.035;
  ctx.shadowOffsetY = u * 0.012;
  profile(0.081, "#020308");
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  profile(0.078, finish(ctx, 0, h, [material.light, "#11121a", material.wall, "#080916"]));
  contour(0.073, 0.001, "#02030b");
  profile(0.069, "#04060b");
  profile(0.063, chrome);
  profile(0.061, "#03040a");
  profile(0.054, finish(ctx, 0, h, ["#0d101a", material.wall, material.light, material.wall, "#181926"]));
  contour(0.049, 0.002, "#060911");
  contour(0.047, 0.001, "#ffe7cc66");
  // Curved coves frame each shoulder. Slot dividers break up the brightest
  // parts of the tube and cast shadows into the recess.
  ctx.save();
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const edge = side > 0 ? w : 0;
    const sign = -side;
    ctx.moveTo(edge + sign * w * 0.025, h * 0.035);
    ctx.lineTo(edge + sign * w * 0.32, 0);
    ctx.lineTo(edge + sign * w * 0.16, h * 0.29);
    ctx.lineTo(edge, h * 0.36);
    ctx.closePath();
    ctx.rect(edge + sign * w * 0.042, h * 0.69, sign * w * 0.12, h * 0.28);
  }
  ctx.clip();
  ctx.shadowColor = "#ff942e"; ctx.shadowBlur = u * 0.034;
  contour(0.058, 0.008, "#ff9638");
  ctx.shadowBlur = u * 0.011;
  contour(0.058, 0.0045, "#fff2c9");
  ctx.shadowBlur = 0;
  ctx.setLineDash([u * 0.002, u * 0.108]);
  contour(0.058, 0.01, "#201419cc");
  ctx.restore();

  profile(0.043, finish(ctx, 0, h, ["#00010a", "#070c15", material.wall, "#595e6a", material.rim]));
  ctx.save(); ctx.clip();
  for (const edge of [0, w]) {
    glow(ctx, edge, h * 0.25, u * 0.33, h * 0.26, "#ff9e5866");
    glow(ctx, edge, h * 0.68, u * 0.24, h * 0.29, "#518bff5c");
  }
  glow(ctx, w * 0.45, h * 0.85, w * 0.3, h * 0.2, "#ffad6299");
  // Bevel seams radiate out from the glass, following the slope of the wall.
  for (const fraction of [0.11, 0.24, 0.39, 0.61, 0.76, 0.89]) {
    for (const offset of [0, 0.002]) {
      ctx.strokeStyle = offset ? "#060911c0" : "#edf5ff44"; ctx.lineWidth = u * 0.0018;
      ctx.beginPath(); ctx.moveTo(w * (fraction + offset), 0);
      ctx.lineTo(w * (0.5 + (fraction - 0.5) * 0.74 + offset), h * 0.49);
      ctx.lineTo(w * (fraction + offset), h); ctx.stroke();
    }
  }
  ctx.restore();
  profile(0.022, finish(ctx, 0, h, [material.rim, "#524342", "#0a0c14", "#282736", "#040509"]));
  profile(0.019, "#02040c");
  contour(0.014, 0.003, "#161b29");
  contour(0.008, 0.0016, chrome);
  contour(0.003, 0.0016, material.lamp + "55");
}

/** The handrail has a curved walnut cap and an inlaid brass wing motif. */
function handrail(ctx: Context, w: number, h: number, random: () => number) {
  const u = Math.min(w, h), top = h - u * 0.087;
  const rail = (height: number, paint: Finish) => {
    const y = top + height * u;
    ctx.beginPath();
    ctx.moveTo(0, y - u * 0.053);
    ctx.bezierCurveTo(w * 0.2, y + u * 0.018, w * 0.8, y + u * 0.018, w, y - u * 0.053);
    ctx.lineTo(w, h + u * 0.1); ctx.lineTo(0, h + u * 0.1); ctx.closePath();
    ctx.fillStyle = paint; ctx.fill();
  };
  ctx.shadowColor = "#000109"; ctx.shadowBlur = 0.026 * u;
  rail(0, "#050608"); ctx.shadowBlur = 0;
  rail(0.004, finish(ctx, top - 0.044 * u, u * 0.086, ["#3c2625", "#ab7154", "#573028", "#1c0e16"]));
  ctx.save(); ctx.clip();
  for (let i = 0; i < 130; i++) {
    const y = top + u * (random() - 0.5) * 0.1;
    const offset = u * 0.012 * random();
    ctx.beginPath(); ctx.moveTo(0, y - offset);
    ctx.bezierCurveTo(w * 0.3, y + offset, w * 0.6, y + offset, w, y - offset);
    ctx.lineWidth = u * 0.001;
    ctx.strokeStyle = random() < 0.5 ? "#ffe2af14" : "#11030b33"; ctx.stroke();
  }
  glow(ctx, w * 0.43, top, w * 0.38, u * 0.066, "#ffb87883");
  glow(ctx, w * 0.84, top, w * 0.24, u * 0.072, "#729ce699");
  ctx.restore();
  rail(0.031, "#e2ae7f");
  rail(0.033, "#241b21");
  rail(0.038, finish(ctx, top, u * 0.086, ["#0a0a11", "#191925", "#02030a"]));

  ctx.save();
  ctx.translate(w / 2, h - u * 0.045);
  ctx.scale(u, u);
  const inlay = new Path2D();
  inlay.moveTo(-0.174, 0.05); inlay.lineTo(-0.131, -0.027);
  inlay.quadraticCurveTo(-0.123, -0.04, -0.11, -0.04);
  inlay.lineTo(0.11, -0.04);
  inlay.quadraticCurveTo(0.123, -0.04, 0.131, -0.027);
  inlay.lineTo(0.174, 0.05);
  ctx.fillStyle = "#987458"; ctx.fill(inlay);
  ctx.translate(0, 0.003);
  ctx.fillStyle = finish(ctx, -0.04, 0.09, ["#27303a", "#0b0e16", "#04060c"]);
  ctx.fill(inlay);
  ctx.fillStyle = finish(ctx, -0.028, 0.044, ["#fff1c9", "#e6b477", "#805037"]);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-0.006, -0.006); ctx.lineTo(0, -0.029);
    ctx.lineTo(0.006, -0.006); ctx.lineTo(0, -0.002); ctx.fill();
  }
  for (const sign of [-1, 1]) {
    ctx.save(); ctx.scale(sign, 1);
    for (let i = 0; i < 3; i++) {
      const y = -0.009 + i * 0.007;
      ctx.beginPath(); ctx.moveTo(0.028, y); ctx.lineTo(0.104 - 0.02 * i, y);
      ctx.lineTo(0.081 - 0.02 * i, y + 0.003); ctx.lineTo(0.028, y + 0.003); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function buildCabin(scene: Scene, w: number, h: number, pixelWidth: number, pixelHeight: number) {
  const ctx = layer(pixelWidth, pixelHeight);
  ctx.scale(pixelWidth / w, pixelHeight / h);
  const u = Math.min(w, h);
  const { material } = scene;
  const random = createRandom(scene.exterior.detailSeed ^ 0xca81);
  ctx.fillStyle = finish(ctx, 0, h, [material.wall, "#111421", "#060a12", material.wall, "#040609"]);
  ctx.fillRect(0, 0, w, h);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side < 0 ? 0 : w, 0); ctx.scale(-side, 1);
    glow(ctx, w * 0.13, h * 0.08, w * 0.31, h * 0.3, "#ea935351");
    // Recessed ventilation slots on the outer coaming.
    for (let i = 0; i < 9; i++) {
      const x = u * (0.006 + 0.015 * i);
      const length = u * (0.094 - 0.007 * i);
      ctx.fillStyle = "#ffd2a333"; ctx.fillRect(x, 0, u * 0.008, length + u * 0.002);
      ctx.fillStyle = "#07070ddd"; ctx.fillRect(x, 0, u * 0.008, length);
    }
    ctx.restore();
  }
  innerFrame(ctx, scene, w, h);
  handrail(ctx, w, h, random);

  const grain = layer(192, 192);
  const pixels = grain.createImageData(192, 192);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = random() > 0.5 ? 235 : 8;
    pixels.data[i] = value; pixels.data[i + 1] = value; pixels.data[i + 2] = value;
    pixels.data[i + 3] = random() * 10;
  }
  grain.putImageData(pixels, 0, 0);
  ctx.fillStyle = ctx.createPattern(grain.canvas, "repeat")!;
  ctx.fillRect(0, 0, w, h);
  portal(ctx, scene, w, h, 0);
  ctx.fillStyle = "#000";
  ctx.globalCompositeOperation = "destination-out"; ctx.fill(); ctx.globalCompositeOperation = "source-over";
  // Capture the glass shadows and the twin reflections in the static layer.
  ctx.save(); ctx.clip();
  ctx.strokeStyle = "#020411aa"; ctx.lineWidth = u * 0.006;
  ctx.shadowBlur = u * 0.033; ctx.shadowColor = "#020411";
  ctx.stroke(); ctx.shadowBlur = 0;
  contourReflection(ctx, scene, w, h, u);
  ctx.restore();
  return ctx.canvas;
}

function contourReflection(ctx: Context, scene: Scene, w: number, h: number, u: number) {
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, 0, w, h * 0.5), [
    [0, "#d2e5ff19"], [0.24, "#d2e5ff00"], [0.73, "#d2e5ff00"], [1, "#c4dcff12"],
  ]);
  ctx.fillRect(0, 0, w, h);
  ctx.beginPath();
  ctx.rect(0, 0, w * 0.24, h * 0.37); ctx.rect(w * 0.76, 0, w * 0.24, h * 0.37); ctx.clip();
  portal(ctx, scene, w, h, -0.029 * u);
  ctx.strokeStyle = "#ffe4b918"; ctx.lineWidth = u * 0.003; ctx.stroke();
}
