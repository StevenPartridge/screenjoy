import { glow, layer, ramp, type Context } from "./optics.js";
import { projectStar, type Scene } from "./scene.js";

export function buildLights() {
  const ctx = layer(48, 48);
  glow(ctx, 24, 24, 24, 24, "#60baff40");
  glow(ctx, 24, 24, 10, 10, "#cbefffaa");
  glow(ctx, 24, 24, 6, 6, "#ffffff");
  const ray = new Path2D();
  ray.moveTo(0, -0.08); ray.lineTo(1, -0.55);
  ray.lineTo(1, 0.55); ray.lineTo(0, 0.08); ray.closePath();
  return {
    ray, star: ctx.canvas,
    trails: ["#ff8339", "#5296ff", "#81e6ff", "#ab8bff"].map(color =>
      ramp(ctx.createLinearGradient(0, 0, 1, 0), [
        [0, color + "00"], [0.5, color + "99"], [0.88, color], [1, "#e7ffff"],
      ])),
  };
}

export function drawFlight(ctx: Context, scene: Scene, lights: ReturnType<typeof buildLights>,
  w: number, h: number, distance: number, warp: number, time: number) {
  const wave = (0.5 + Math.sin(time * 0.53) * 0.5) ** 5;
  const exposure = warp * (1.98 + wave * 0.86);
  const unit = Math.max(0.6, Math.min(h, w) / 700);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // Dimmer stars well beyond the bright streaks. Batch the hairlines in
  // one path, with a depth offset to avoid doubling the foreground stars.
  ctx.lineWidth = Math.max(0.72, unit);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#92bcff";
  ctx.globalAlpha = 0.38 * warp;
  ctx.beginPath();
  for (const star of scene.stars) {
    const rate = 0.05 + star.tint * 0.095;
    const p = projectStar(star, scene, distance * rate + 11, rate * exposure, w / h);
    if (p.brightness < 0.05 || p.x < -0.1 || p.x > 1.1 || p.y < -0.1 || p.y > 1.1) continue;
    ctx.moveTo(p.x*w,p.y*h);
    ctx.lineTo(p.tailX*w,p.tailY*h);
  }
  ctx.stroke();
  for (const star of scene.stars) {
    // More distant shells span proportionally more space, so the near
    // stars sweep past a field of finer, shorter and slower streaks.
    const rate = 0.11 + star.size ** 2 * 0.83;
    const trail = exposure * rate * (0.42 + star.phase * 0.19);
    const p = projectStar(star, scene, distance * rate, trail, w / h);
    if (p.brightness < 0.01 || Math.max(p.x, p.tailX) < 0 || Math.min(p.x, p.tailX) > 1 ||
      Math.max(p.y, p.tailY) < 0 || Math.min(p.y, p.tailY) > 1) continue;
    const x = p.x * w, y = p.y * h;
    const size = star.size * p.scale * unit;
    const tint = star.tint < 0.09 ? 0 : star.tint < 0.45 ? 1 : star.tint < 0.88 ? 2 : 3;
    const alpha = p.brightness * (0.88 + 0.12 * Math.sin(time * 1.4 + star.phase));
    if (warp > 0.01) {
      const tx = p.tailX * w, ty = p.tailY * h;
      const dx = x - tx, dy = y - ty;
      const length = Math.sqrt(dx*dx + dy*dy);
      if (length > 1) {
        const thickness = Math.max(0.87, size * 1.75);
        ctx.save();
        // Map a unit wedge onto the projected ray. The same gradient can
        // shade every angle and length without undersampling a bitmap.
        ctx.transform(dx, dy, -dy / length * thickness, dx / length * thickness, tx, ty);
        ctx.fillStyle = lights.trails[tint];
        ctx.globalAlpha = Math.min(1, alpha * (1.28 + wave * 0.45)) * warp;
        ctx.fill(lights.ray);
        ctx.globalAlpha *= 0.17;
        ctx.scale(1, 3); ctx.fill(lights.ray);
        if (size > 0.9) {
          ctx.globalAlpha *= 0.34;
          ctx.scale(1, 2.75); ctx.fill(lights.ray);
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = Math.min(1, alpha * 1.5 * Math.sqrt(warp));
    const r = Math.max(0.62, size);
    if (star.size > 0.94) ctx.drawImage(lights.star, x - r * 7, y - r * 7, r * 14, r * 14);
    ctx.fillStyle = tint ? "#d9f6ff" : "#ffdb98";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
