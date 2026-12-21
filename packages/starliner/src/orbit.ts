import { createRandom } from "@screenjoy/runtime";
import { createNoise, palettes } from "./atmosphere.js";
import { flare, glow, layer, ramp, type Context } from "./optics.js";
import { FOCAL_LENGTH, toCamera, type Scene } from "./scene.js";

const outerRadius = 2.55;
const innerRadius = 1.18;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Work in units of one equatorial radius. The two sides of a seat mirror
 * this whole system, keeping the silhouette clear of the nearby ship. */
export function orbitLayout(scene: Scene, w: number, h: number) {
  const { side, detailSeed } = scene.exterior;
  const random = createRandom(detailSeed ^ 0xc023);
  const tilt = -(0.17 + random() * 0.20);
  const opening = 0.16 + random() * 0.17;
  const ocean = (detailSeed >>> 8) % 5 >= 3;
  const radius = ocean ? Math.min(w * 0.49, h * (0.35 + random() * 0.079))
    : Math.min(w * 0.35, h * (0.248 + random() * 0.055));
  const portrait = clamp((1.25 - w / h) * 1.5);
  const x = w * (0.5 - side * ((ocean ? 0.265 : 0.17) - portrait * 0.088));
  const y = h * ((ocean ? 0.57 : 0.48) - portrait * (ocean ? 0.16 : 0.09));
  // Recede towards the aft vanishing point. Limit the displacement in
  // side views, where the point can be arbitrarily far off screen.
  const axis = toCamera({ x: 0, y: 0, z: 1 }, scene.camera);
  const range = Math.max(0.75, Math.abs(axis.z));
  const driftX = ((x - w * scene.focus.x) * axis.z - axis.x * h * FOCAL_LENGTH) / range;
  const driftY = ((y - h * scene.focus.y) * axis.z + axis.y * h * FOCAL_LENGTH) / range;
  return { x, y, driftX, driftY, side, tilt, opening, radius, ocean };
}

type Layout = ReturnType<typeof orbitLayout>;

// A single table of ring densities drives both the optical depth and the
// shadows on the globe. A few sharp gaps undercut broad braided ice bands.
function ringProfile(seed: number) {
  const noise = createNoise(seed);
  const samples = new Float32Array(2048);
  const bands = [
    [1.18, 1.41, 0.19], [1.424, 1.48, 0.49], [1.48, 1.76, 0.88],
    [1.78, 1.81, 0.74], [1.88, 2.08, 0.6], [2.09, 2.14, 0.48],
    [2.17, 2.18, 0.66], [2.23, 2.41, 0.13], [2.47, 2.48, 0.45],
  ];
  for (let i = 0; i < samples.length; i++) {
    const d = i * outerRadius / samples.length;
    const band = bands.find(([a, b]) => d >= a && d < b);
    if (band) samples[i] = clamp(band[2] * (0.35 + noise(d * 36, 31) + noise(d * 236, 2) * 0.45));
  }
  // Integrate over the radial footprint of each inclined pixel. Point
  // samples of the thinnest rings would shimmer as the disc moves.
  const integral = new Float32Array(samples.length + 1);
  for (let i = 0; i < samples.length; i++) integral[i + 1] = integral[i] + samples[i];
  const scale = samples.length / outerRadius;
  return (d: number, footprint: number) => {
    if (d < innerRadius - footprint || d > outerRadius) return 0;
    const start = Math.max(0, Math.floor((d - footprint / 2) * scale));
    const end = Math.min(samples.length, Math.ceil((d + footprint / 2) * scale));
    return (integral[end] - integral[start]) / (end - start);
  };
}

/** Orthographic view of a sphere and an inclined ring plane. The globe,
 * ring and both of their shadows are baked together, once per size. */
function renderGiant(scene: Scene, layout: Layout) {
  const { opening, radius } = layout;
  const { detailSeed } = scene.exterior;
  const { day, night } = palettes[detailSeed % palettes.length];
  const noise = createNoise(detailSeed ^ 0xabe);
  const density = ringProfile(detailSeed);
  const r = Math.ceil(Math.max(64, radius * 1.15));
  const halfWidth = Math.ceil(outerRadius * r), halfHeight = r + 1;
  const ctx = layer(halfWidth * 2, halfHeight * 2);
  const pixels = ctx.createImageData(halfWidth * 2, halfHeight * 2);
  const cos = Math.sqrt(1 - opening * opening);
  const lx = 0.91, ly = -0.29, lz = -0.296;
  const planeLight = ly * cos - lz * opening;
  for (let py = -halfHeight; py < halfHeight; py++) for (let px = -halfWidth; px < halfWidth; px++) {
    const x = (px + 0.5) / r, y = (py + 0.5) / r;
    const rr = x*x + y*y;
    const ringZ = y * cos / opening;
    const d = Math.sqrt(rr + ringZ * ringZ);
    const ring = density(d, (1 + Math.abs(ringZ) / Math.max(1, d) / opening) / r);
    const index = ((py + halfHeight) * halfWidth * 2 + px + halfWidth) * 4;
    let red = 0, green = 0, blue = 0, alpha = 0;
    if (rr < 1) {
      const z = Math.sqrt(1 - rr);
      const latitude = y * cos - z * opening;
      const toRing = -latitude / planeLight;
      const sx = x + lx * toRing, sy = y + ly * toRing, sz = z + lz * toRing;
      const shadow = toRing > 0 ? density(Math.sqrt(sx*sx + sy*sy + sz*sz), 3 / r) : 0;
      // Latitude follows the curved surface. Shear finer clouds along each
      // jet stream, then fold them back around a long-lived oval storm.
      const u = x + z * 0.43;
      const storm = (u - 0.55) ** 2 * 18 + (latitude + 0.37) ** 2 * 260;
      const turbulence = noise(u * 5 + 72, latitude * 12, 5) - 0.48;
      const belt = latitude + turbulence * 0.052 + Math.exp(-storm) * (u - 0.55) * 0.5;
      const gas = noise(u * 0.9, belt * 24, 5);
      const swirls = noise(u * 15 + turbulence * 3, belt * 140 + gas * 3, 4);
      const white = clamp((gas - 0.46) * 2.9 + (swirls - 0.4) * 1.6 + turbulence * 0.55);
      const key = x * lx + y * ly + z * lz;
      const twilight = clamp((key + 0.2) * 4);
      const lit = Math.sqrt(clamp(key + 0.12)) * twilight * (1 - shadow * 0.86);
      const rim = (1 - z) ** 4;
      const sky = (0.072 + 0.28 * (1 - z) + 0.48 * rim + twilight * 0.21) * (0.7 + gas * 0.5 + swirls * 0.28);
      const cloud = lit * (gas * 0.59 + swirls * 0.55 + 0.12);
      const haze = rim * (0.16 + clamp(key + 0.48));
      red = 2 + night[0] * sky + cloud * day[0] + lit * white * 164 + haze * 230;
      green = 4 + night[1] * sky + cloud * day[1] + lit * white * 102 + haze * 208;
      blue = 12 + night[2] * sky + cloud * day[2] + lit * white * 61 + haze * 180;
      alpha = clamp((1 - rr) * r * 0.5);
    }
    if (ring && (y > 0 || rr >= 1)) {
      const along = x * lx + y * ly + ringZ * lz;
      const shadow = along < 0 ? clamp((1.025 - (d*d - along*along)) * 19) : 0;
      const forward = clamp(0.5 + x / (2 * d));
      const light = (1 - shadow * 0.86) * (0.32 + forward * 0.5 + ring * 0.29);
      const tint = clamp((d - 1.3) * 1.5);
      // Composite in premultiplied space at the limb, then unpremultiply.
      alpha = ring + (1 - ring) * alpha;
      const amount = ring / alpha;
      red += (light * (238 - tint * 47) - red) * amount;
      green += (light * (178 + tint * 24) - green) * amount;
      blue += (light * (150 + tint * 103) - blue) * amount;
    }
    pixels.data[index] = red;
    pixels.data[index + 1] = green;
    pixels.data[index + 2] = blue;
    pixels.data[index + 3] = alpha * 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return { image: ctx.canvas, r };
}

/** A closer pass over a settled ocean world. Coastlines collect chains of
 * lights on the night side. The same cloud field veils both land and lights. */
function renderOcean(scene: Scene, layout: Layout) {
  const seed = scene.exterior.detailSeed;
  const noise = createNoise(seed ^ 0xff55);
  const random = createRandom(seed);
  const { gas, night } = palettes[seed % palettes.length];
  const r = Math.ceil(Math.max(64, Math.min(layout.radius * 1.1, 404)));
  const ctx = layer(2 * r, 2 * r);
  const pixels = ctx.createImageData(2 * r, 2 * r);
  for (let py = 0; py < r * 2; py++) for (let px = 0; px < r * 2; px++) {
    const x = (px + 0.5) / r - 1, y = (py + 0.5) / r - 1;
    const rr = x*x + y*y;
    if (rr >= 1) continue;
    const z = Math.sqrt(1 - rr);
    const u = x * 5 - z * 2, v = y * 5 + z;
    const terrain = noise(u,v,6);
    const coast = clamp(1 - Math.abs(terrain - 0.52) * 19);
    const land = clamp((terrain - 0.51) * 80);
    const wind = noise(u * 0.66 + 60,v * 1.32,4);
    const cloud = noise(u * 3 - wind * 5,v * 5 + wind * 6,6);
    const white = clamp((cloud + wind * 0.55 - 0.71) * 3.8);
    const key = x * 0.88 - y * 0.42 - z * 0.24;
    const day = Math.sqrt(clamp(key + 0.16)) * clamp((key + 0.25) * 3);
    const limb = (1 - z) ** 3;
    const rim = limb * clamp(key + 0.8);
    const haze = 0.095 + day * 0.3 + limb * 0.98;
    const city = coast * clamp(0.5 - key * 4) * (1 - white * 0.8) * clamp((wind - 0.28) * 4);
    const lights = city * (0.18 + 1.82 * random() ** 9);
    const sea = day * (1 - land * 0.76) * (0.46 + coast * 0.64);
    const glint = Math.max(0, x * 0.714 - y * 0.34 + z * 0.61) ** 34 * sea;
    const i = (py * 2 * r + px) * 4;
    for (let c = 0; c < 3; c++) {
      const ice = white * (day * 197 + 14) + rim * 211;
      const surface = gas[c] * sea + terrain * land * day * 78;
      pixels.data[i + c] = 3 + night[c] * haze + surface + ice + (lights + glint) * (237 - c * 89);
    }
    pixels.data[i + 3] = clamp((1 - rr) * r * 0.5) * 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return { image: ctx.canvas, r };
}

function renderMoon(seed: number, size: number) {
  const r = Math.max(20, Math.ceil(size));
  const ctx = layer(2 * r, 2 * r);
  const pixels = ctx.createImageData(2 * r, 2 * r);
  const noise = createNoise(seed);
  for (let py = 0; py < r * 2; py++) for (let px = 0; px < r * 2; px++) {
    const x = (px + 0.5) / r - 1, y = (py + 0.5) / r - 1;
    if (x*x + y*y >= 1) continue;
    const z = Math.sqrt(1 - x*x - y*y);
    const terrain = noise(x * 6, y * 6 + z * 2);
    const light = Math.sqrt(clamp(x * 0.8 - y * 0.45 - z * 0.38)) * (terrain + 0.42);
    const rim = (1 - z) ** 4;
    const i = (py * r * 2 + px) * 4;
    pixels.data[i] = 4 + light * 230 + rim * 96;
    pixels.data[i + 1] = 7 + light * 187 + rim * 106;
    pixels.data[i + 2] = 21 + light * 158 + rim * 149;
    pixels.data[i + 3] = clamp(z * z * r * 0.5) * 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

function renderPlanet(scene: Scene, layout: Layout) {
  const { image, r } = layout.ocean ? renderOcean(scene, layout) : renderGiant(scene, layout);
  // Bake the constant inclination and atmospheric halo into the same layer.
  // The outermost ellipse fits inside this rotated bounding box.
  const tilt = Math.sin(layout.tilt);
  const extent = outerRadius * Math.sqrt(tilt * tilt + layout.opening ** 2 * (1 - tilt * tilt));
  const width = layout.ocean ? 1.25 : outerRadius;
  const height = layout.ocean ? 1.25 : Math.max(1.25, extent);
  const ctx = layer(width * r * 2, height * r * 2);
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  glow(ctx, 0, 0, r * 1.25, r * 1.25, "#51b8ffaa");
  ctx.rotate(layout.tilt);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  return { image: ctx.canvas, r };
}

export function buildOrbit(scene: Scene, w: number, h: number) {
  const layout = orbitLayout(scene, w, h);
  return {
    layout,
    planet: renderPlanet(scene, layout),
    moon: renderMoon(scene.exterior.detailSeed, layout.radius * 0.19),
  };
}

export type Orbit = ReturnType<typeof buildOrbit>;

export function drawOrbit(ctx: Context, orbit: Orbit, time: number, departure = 0) {
  const { layout, planet, moon } = orbit;
  const { x, y, radius, tilt, side } = layout;
  if (departure >= 1) return 0;
  const scale = radius * (1 + 0.036 * Math.sin(time * 0.024)) * (1 - departure);
  ctx.save();
  ctx.translate(x + side * scale * 0.18 * Math.sin(time * 0.038) + layout.driftX * departure,
    y + scale * 0.11 * Math.sin(time * 0.029) + layout.driftY * departure);
  ctx.scale(side * scale, scale);
  const angle = tilt - 0.4;
  const separation = 1.11 + Math.sin(time * 0.069) * 0.37;
  const sx = Math.cos(angle) * separation, sy = Math.sin(angle) * separation;
  const exposure = clamp((separation - 0.975) * 14);

  // Positive depth is the near half of the orbit. Draw the moons on the
  // far half before the planet so they disappear behind the limb.
  const near = time * 0.052 + 0.66, far = time * 0.031 + 1.34;
  const satellites = (foreground: boolean) => {
    if ((Math.cos(near) >= 0) === foreground) {
      const r = 0.145 + 0.02 * Math.cos(near);
      ctx.drawImage(moon, Math.sin(near) * 1.66 - r, Math.cos(near) * 0.9 - r, r * 2, r * 2);
    }
    if ((Math.cos(far) >= 0) === foreground) {
      ctx.drawImage(moon, Math.sin(far) * 2.45 - 0.07, -0.97 * Math.cos(far) - 0.49 * Math.sin(far) - 0.07, 0.14, 0.14);
    }
  };
  satellites(false);
  ctx.globalCompositeOperation = "lighter";
  const corona = ramp(ctx.createRadialGradient(sx, sy, 0, sx, sy, 1.05), [
    [0, "#ffffe7"], [0.12, "#ffdd99"], [0.24, "#ffad6399"], [0.52, "#ff6e4350"], [1, "#ff502800"],
  ]);
  ctx.fillStyle = corona;
  ctx.fillRect(sx - 1.05, sy - 1.05, 2.1, 2.1);
  ctx.globalCompositeOperation = "source-over";
  const width = planet.image.width / planet.r, height = planet.image.height / planet.r;
  ctx.drawImage(planet.image, -width / 2, -height / 2, width, height);

  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.32 + exposure * 0.68;
  glow(ctx, sx, sy, 0.54, 0.54, "#ff754558");
  ctx.globalAlpha = exposure;
  glow(ctx, sx, sy, 2.3, 0.011, "#ff8c4799");
  glow(ctx, sx, sy, 1.2, 0.045, "#ff967155");
  flare(ctx, sx, sy, 0.33, "#ffbf6c");
  ctx.save();
  ctx.translate(sx, sy); ctx.rotate(0.74);
  glow(ctx, 0, 0, 0.29, 0.009, "#fff8ca");
  glow(ctx, 0, 0, 0.009, 0.42, "#fff8ca");
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  satellites(true);
  ctx.restore();
  return exposure * (1 - departure);
}
