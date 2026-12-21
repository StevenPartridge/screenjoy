import { createRandom } from "@screenjoy/runtime";
import { createNoise, palettes } from "./atmosphere.js";
import { layer, type Context } from "./optics.js";
import { FOCAL_LENGTH, fromCamera, toCamera, type Scene } from "./scene.js";

function smooth(start: number, end: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** Reversible staging. Leave the local system before stretching the stars. */
export function flightPhase(warp: number) {
  return {
    departure: smooth(0, 0.54, warp),
    stream: smooth(0.54, 1, warp),
    sky: smooth(0.26, 0.74, warp),
  };
}

/** Sample a cylindrical volume of luminous gas along the same flight axis
 * as the stars. Each line of sight hits the cylinder at a particular bearing
 * and distance along the hull. This also works looking directly sideways. */
export function buildWake(scene: Scene, w: number, h: number) {
  const { detailSeed } = scene.exterior;
  const { gas, dust } = palettes[detailSeed % palettes.length];
  const noise = createNoise(detailSeed ^ 0xa227);
  const scale = Math.min(1, Math.sqrt(300000 / (w * h)));
  const ctx = layer(w * scale, h * scale);
  const { width, height } = ctx.canvas;
  const pixels = ctx.createImageData(width, height);
  const right = fromCamera({ x: 1, y: 0, z: 0 }, scene.camera);
  const up = fromCamera({ x: 0, y: 1, z: 0 }, scene.camera);
  const look = fromCamera({ x: 0, y: 0, z: 1 }, scene.camera);
  const bearing = Math.atan2(look.y, look.x);
  const cos = Math.cos(bearing), sin = Math.sin(bearing);
  const axis = toCamera({ x: 0, y: 0, z: 1 }, scene.camera);
  const focusX = w * scene.focus.x, focusY = h * scene.focus.y;
  // Bound displacement on all four sides even when the vanishing point
  // is far outside the window. No division by the heading's depth.
  const travel = 0.28 / (0.6 * Math.abs(axis.z) + FOCAL_LENGTH * Math.max(Math.abs(axis.x) * h / w, Math.abs(axis.y)));
  const dx = (focusX * axis.z + FOCAL_LENGTH * h * axis.x) * travel;
  const dy = (focusY * axis.z - FOCAL_LENGTH * h * axis.y) * travel;
  const zoom = axis.z * travel;
  const marginX = Math.max(Math.abs(dx), Math.abs(w * zoom - dx)) / (1 - Math.abs(zoom));
  const marginY = Math.max(Math.abs(dy), Math.abs(h * zoom - dy)) / (1 - Math.abs(zoom));
  const field = (a: number, along: number) => {
    const broad = noise(a * 3.5, along * 1.7, 4);
    const front = noise(a * 11 + broad * 4, along * 3.2, 5);
    const threads = noise(a * 52 + front * 2, along * 4.8, 4);
    const foam = noise(a * 120, along * 10 + broad, 3);
    const density = Math.max(0, broad * 0.68 + front * 0.67 + threads * 0.55 + foam * 0.22 - 0.84);
    const band = Math.exp(-Math.abs(Math.sin(a - 0.06) + 0.24 * (front - 0.5)) * 5);
    const light = density * density * (1.02 + 3.6 * band);
    const warm = smooth(0.34, 0.76, noise(a * 1.2 + 47, along * 0.65, 3));
    return { light, warm, broad };
  };
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const u = ((i + 0.5) * (w + 2 * marginX) / width - marginX - focusX) / (FOCAL_LENGTH * h);
    const v = (focusY + marginY - (j + 0.5) * (h + 2 * marginY) / height) / (FOCAL_LENGTH * h);
    const x = look.x + right.x*u + up.x*v;
    const y = look.y + right.y*u + up.y*v;
    const z = look.z + right.z*u + up.z*v;
    const r = Math.sqrt(x*x + y*y + 0.0001);
    const along = Math.asinh(z / r);
    // Unwrap the cylinder away from the seat. Crossfade the seam for
    // forward and aft seats that see its full circumference.
    const angle = Math.atan2(y * cos - x * sin, x * cos + y * sin);
    const color = field(angle, along);
    const seam = smooth(2.6, Math.PI, Math.abs(angle)) * 0.5;
    if (seam > 0) {
      const other = field(angle - Math.sign(angle) * 2 * Math.PI, along);
      color.light += seam * (other.light - color.light);
      color.warm += seam * (other.warm - color.warm);
      color.broad += seam * (other.broad - color.broad);
    }
    const depth = Math.abs(along);
    const core = Math.max(0, depth - 1.2) ** 2;
    const k = (j * width + i) * 4;
    const light = color.light * (0.86 + depth * 0.14);
    for (let c = 0; c < 3; c++) {
      const tint = gas[c] + (dust[c] - gas[c]) * color.warm;
      pixels.data[k+c] = 2 + c*c * (2.3 + color.broad * 4) + light * tint + light * light * 95 + core * (9 + c * 7);
    }
    pixels.data[k+3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  // Distant pinpricks share the flow of their cloud bank. Paint them
  // after enlargement so they remain sharp among the diffuse filaments.
  const random = createRandom(detailSeed ^ 0x1207);
  const spanX = w + marginX * 2, spanY = h + marginY * 2;
  const ratio = Math.min(1, Math.sqrt(2200000 / (spanX * spanY)));
  const bank = layer(spanX * ratio, spanY * ratio);
  bank.drawImage(ctx.canvas, 0, 0, bank.canvas.width, bank.canvas.height);
  bank.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6800; i++) {
    const x = random() * bank.canvas.width, y = random() * bank.canvas.height;
    const size = 0.36 + random() ** 4 * 1.12;
    bank.globalAlpha = 0.23 + random() * 0.56;
    bank.fillStyle = random() < 0.17 ? "#ffd0a3" : "#c1dfff";
    bank.fillRect(x, y, size, size);
  }
  return { image: bank.canvas, marginX, marginY, dx, dy, zoom };
}

export type Wake = ReturnType<typeof buildWake>;

/** Two successive depth slices. Hide each reset behind the other slice. */
export function drawWake(ctx: Context, wake: Wake, w: number, h: number, distance: number, opacity: number) {
  const { image, marginX, marginY, dx, dy, zoom } = wake;
  const phase = (distance * 0.027) % 1;
  const slice = (t: number, alpha: number) => {
    const scale = 1 + zoom * t;
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, -marginX * scale - dx*t, -marginY * scale - dy*t,
      (w + marginX * 2) * scale, (h + marginY * 2) * scale);
  };
  const blend = smooth(0.5, 1, phase);
  ctx.save();
  // Source-over attenuates the first layer by (1 - opacity * blend).
  // Compensate so the combined opacity stays constant during transition.
  slice(phase, opacity === 1 ? 1 : opacity * (1 - blend) / (1 - opacity * blend));
  if (blend > 0) slice(phase - 1, opacity * blend);
  ctx.restore();
}
