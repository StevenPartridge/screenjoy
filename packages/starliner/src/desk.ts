import { glow, ramp, type Context } from "./optics.js";

// Coordinates in thousandths of the short edge. The stack sits on the
// wider end of the sill, on the side away from the ship's machinery.
function place(ctx: Context, w: number, h: number, side: number) {
  const unit = Math.min(w, h);
  const scale = unit / 1000;
  ctx.translate(w * (0.5 - side * 0.35), h - unit * 0.061);
  ctx.scale(side * scale, scale);
}

function ellipse(ctx: Context, x: number, y: number, rx: number, ry: number, paint: string | CanvasGradient) {
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function journal(ctx: Context, cover: string, highlight: string, depth: number) {
  const board = (y: number) => {
    ctx.fillStyle = cover;
    ctx.beginPath();
    ctx.roundRect(-207, y, 385, 6, 3);
    ctx.fill();
    ctx.fillStyle = highlight;
    ctx.fillRect(-203, y, 379, 1);
  };
  board(depth);
  ctx.fillStyle = ramp(ctx.createLinearGradient(-200, 0, 176, 0), [
    [0, "#211616"], [0.21, "#754937"], [0.55, "#aa7250"], [0.96, "#56352e"], [1, "#955e3c"],
  ]);
  ctx.fillRect(-200, 2, 372, depth - 2);
  for (let i = 4; i < depth; i += 2) {
    ctx.fillStyle = i % 6 === 0 ? "#0f0b1788" : "#ffdfaa4a";
    ctx.fillRect(-200, i, 372, 0.7);
  }
  board(0);
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, -54, 0, 1), [
    [0, "#715c52"], [0.14, highlight], [0.6, cover], [1, "#130f14"],
  ]);
  ctx.beginPath();
  ctx.moveTo(-207, 1); ctx.lineTo(-145, -51); ctx.lineTo(136, -51); ctx.lineTo(178, 1);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1.2; ctx.strokeStyle = highlight; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-184, -4); ctx.lineTo(-135, -47); ctx.lineTo(129, -47); ctx.lineTo(163, -4);
  ctx.closePath(); ctx.strokeStyle = "#eab275a3"; ctx.stroke();
  ctx.fillStyle = "#281a20ab"; ctx.fillRect(-200, 5, 372, 4);
}

function cup(ctx: Context) {
  // A rolled ceramic handle, with the back edge in shadow.
  const handle = new Path2D("M-53 -129 C-129 -151 -126 -49 -51 -46");
  ctx.strokeStyle = "#0b1015"; ctx.lineWidth = 19; ctx.stroke(handle);
  ctx.strokeStyle = ramp(ctx.createLinearGradient(-110, 0, -61, 0), [
    [0, "#ffc580"], [0.2, "#67422f"], [0.39, "#231c20"], [1, "#100f14"],
  ]);
  ctx.lineWidth = 14; ctx.stroke(handle);
  ctx.save(); ctx.translate(0, -6);
  ctx.strokeStyle = "#ffd4989c"; ctx.lineWidth = 1.3; ctx.stroke(handle); ctx.restore();

  const shell = new Path2D("M-71 -155 Q-70 -67 -60 -38 C-54 -19 53 -19 60 -38 Q70 -67 71 -155 Z");
  ctx.fillStyle = ramp(ctx.createLinearGradient(-71, 0, 71, 0), [
    [0, "#ffcb8b"], [0.038, "#af6740"], [0.12, "#413238"], [0.25, "#1b2430"],
    [0.55, "#0a121d"], [0.8, "#142838"], [0.94, "#365061"], [1, "#94c5de"],
  ]);
  ctx.fill(shell);
  ctx.save(); ctx.clip(shell);
  glow(ctx, -48, -126, 45, 94, "#ef9b5152");
  glow(ctx, 42, -147, 42, 60, "#bde8ff38");
  glow(ctx, 0, -26, 97, 37, "#000009ba");
  glow(ctx, -58, -130, 3.7, 110, "#ffda9b98");
  for (const y of [-144, -139, -49]) {
    ctx.beginPath(); ctx.ellipse(0, y, 73, 13, 0, 0, Math.PI);
    ctx.lineWidth = y === -139 ? 0.9 : 2.3; ctx.strokeStyle = "#efc17d92"; ctx.stroke();
  }
  // Fired gold crescent and stars under the glaze.
  ctx.fillStyle = "#eab374"; ctx.beginPath();
  ctx.arc(6, -88, 16, 0.86, 4.23);
  ctx.arc(13, -92, 16, 3.86, 1.41, true); ctx.fill();
  for (const [x, y, r] of [[16,-98,4],[24,-87,2],[-18,-101,1.6],[13,-83,1.4]]) {
    ellipse(ctx, x,y,r,r*0.26,"#ffdda6"); ellipse(ctx, x,y,r*0.26,r,"#ffdda6");
  }
  ctx.restore();
  const glaze = ramp(ctx.createLinearGradient(-70,0,70,0), [
    [0, "#f1ad69"], [0.3, "#61402f"], [0.75, "#f5d2aa"], [1, "#9cb7ce"],
  ]);
  ellipse(ctx, 0,-155,71,14,glaze);
  ellipse(ctx, 0,-155,66,11,"#38241e");
  ellipse(ctx, 0,-153,64,8.5,"#170e11");
  glow(ctx, -41, -152, 15, 5, "#eb873856");
  glow(ctx, 17, -158, 39, 3, "#faac58a6");
  glow(ctx, -22, -168, 42, 2, "#fff8cbeb");
}

export function drawDesk(ctx: Context, w: number, h: number, side: number) {
  ctx.save();
  place(ctx,w,h,side);
  glow(ctx, -16, 1, 270, 63, "#010208ed");
  ctx.save(); ctx.translate(-12, 39); ctx.rotate(0.06);
  journal(ctx, "#351b1b", "#a15b36", 35);
  ctx.restore();
  ctx.save(); ctx.rotate(-0.039);
  journal(ctx, "#11202a", "#51707b", 26);
  ctx.fillStyle = "#963421"; ctx.beginPath(); ctx.moveTo(90, 15);
  ctx.lineTo(111, 15); ctx.lineTo(104, 64); ctx.lineTo(95, 54); ctx.lineTo(83, 64); ctx.fill();
  ctx.restore();
  glow(ctx, -18, -23, 145, 33, "#08050dee");
  ellipse(ctx, 0,-30,66,10,"#05060bcc");
  cup(ctx);
  ctx.restore();
}

/** Thin plumes advect upwards, bending in the same slow current. */
export function drawSteam(ctx: Context, w: number, h: number, side: number, time: number, warp: number) {
  ctx.save();
  place(ctx,w,h,side);
  ctx.globalCompositeOperation = "lighter";
  const reflection = 0.5 + 0.5 * Math.sin(time * 1.68);
  ctx.globalAlpha = warp * (0.32 + reflection * 0.52);
  glow(ctx, 42 + reflection * 7, -88, 14, 61, "#85beff4b");
  glow(ctx, 25, -159, 39, 3.4, "#77d3ffb9");
  const veil = ramp(ctx.createLinearGradient(0,-153,0,-305), [
    [0,"#fff2da00"], [0.22,"#f9e1c01e"], [0.58,"#ccdef816"], [1,"#b9daff00"],
  ]);
  ctx.strokeStyle = veil;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let j = 0; j <= 30; j++) {
      const t = j / 30;
      const phase = 6 * t - time * 1.22 + i * 1.58;
      const x = 13 * (i - 1) + (6 + 11*t) * Math.sin(phase) + 7 * Math.cos(phase * 1.6 + i) + 21 * t * t;
      ctx.lineTo(x, -154 - 151*t);
    }
    for (let k = 1; k <= 4; k++) {
      ctx.lineWidth = k * 5.2;
      ctx.globalAlpha = 0.39 - k * 0.07;
      ctx.stroke();
    }
  }
  ctx.restore();
}
