import { hoop, inbox, letter, scarf } from "./airmail.js";
import { ease } from "./journey.js";
import { landfall, rotor, weather } from "./landfalls.js";

type Canvas = CanvasRenderingContext2D;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const shared = {
  pilot: new URL("../assets/post-pilot.webp", import.meta.url).href,
  smile: new URL("../assets/post-smile.webp", import.meta.url).href,
  bank: new URL("../assets/post-bank.webp", import.meta.url).href,
  cloud: new URL("../assets/post-cloud.webp", import.meta.url).href,
  ledge: new URL("../assets/post-ledge.webp", import.meta.url).href,
};

// The separate destinations travel much faster than their horizons.
// Course sets the direction of the approach, altitude the final climb.
const stops = [
  { sky: new URL("../assets/post-cape.webp", import.meta.url).href,
    island: new URL("../assets/post-town.webp", import.meta.url).href,
    course: 0.85, altitude: 0.22, span: 0.34,
    pilotX: 0.269, pilotY: 0.294, tilt: -0.02, size: 1, landX: 0.517, landY: 0.29 },
  { sky: new URL("../assets/post-fields.webp", import.meta.url).href,
    island: new URL("../assets/post-mill.webp", import.meta.url).href,
    course: -0.66, altitude: -0.32, span: 0.39,
    pilotX: 0.217, pilotY: 0.246, tilt: 0.093, size: 0.84, landX: 0.415, landY: 0.752 },
  { sky: new URL("../assets/post-wind.webp", import.meta.url).href,
    island: new URL("../assets/post-ridge.webp", import.meta.url).href,
    course: 1.2, altitude: 0.16, span: 0.38,
    pilotX: 0.265, pilotY: 0.444, tilt: -0.18, size: 1.06, landX: 0.52, landY: 0.31 },
  { sky: new URL("../assets/post-falls.webp", import.meta.url).href,
    island: new URL("../assets/post-bridge.webp", import.meta.url).href,
    course: -1, altitude: -0.17, span: 0.46,
    pilotX: 0.21, pilotY: 0.53, tilt: -0.096, size: 0.96, landX: 0.462, landY: 0.253 },
  { sky: new URL("../assets/post-sea.webp", import.meta.url).href,
    island: new URL("../assets/post-clipper.webp", import.meta.url).href,
    course: 0.5, altitude: 0.41, span: 0.43,
    pilotX: 0.247, pilotY: 0.51, tilt: -0.19, size: 0.97, landX: 0.455, landY: 0.203 },
  { sky: new URL("../assets/post-pass.webp", import.meta.url).href,
    island: new URL("../assets/post-peak.webp", import.meta.url).href,
    course: -0.82, altitude: 0.24, span: 0.51,
    pilotX: 0.241, pilotY: 0.236, tilt: 0.074, size: 0.84, landX: 0.373, landY: 0.809 },
  { sky: new URL("../assets/post-squall.webp", import.meta.url).href,
    island: new URL("../assets/post-radar.webp", import.meta.url).href,
    course: 1.05, altitude: -0.13, span: 0.43,
    pilotX: 0.231, pilotY: 0.366, tilt: 0.155, size: 1, landX: 0.546, landY: 0.226 },
  { sky: new URL("../assets/post-rays.webp", import.meta.url).href,
    island: new URL("../assets/post-shrine.webp", import.meta.url).href,
    course: -0.69, altitude: 0.38, span: 0.45,
    pilotX: 0.234, pilotY: 0.486, tilt: -0.12, size: 1.04, landX: 0.49, landY: 0.245 },
  { sky: new URL("../assets/post-port.webp", import.meta.url).href,
    island: new URL("../assets/post-ship.webp", import.meta.url).href,
    course: 0.6, altitude: -0.26, span: 0.43,
    pilotX: 0.222, pilotY: 0.256, tilt: -0.05, size: 0.86, landX: 0.411, landY: 0.732 },
  { sky: new URL("../assets/post-dusk.webp", import.meta.url).href,
    island: new URL("../assets/post-light.webp", import.meta.url).href,
    course: -0.52, altitude: 0.11, span: 0.55,
    pilotX: 0.213, pilotY: 0.435, tilt: 0.081, size: 1, landX: 0.515, landY: 0.294 },
];

function backdrop(c: Canvas, sky: HTMLImageElement | undefined, course: number, climb: number, roll: number) {
  const { width: w, height: h } = c.canvas;
  if (!sky) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#07599c");
    g.addColorStop(0.58, "#a4daff");
    g.addColorStop(1, "#0b839b");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    return;
  }
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(roll);
  // Cover the rotated viewport, including portrait and ultrawide corners.
  const aw = w + h * Math.abs(roll), ah = h + w * Math.abs(roll);
  const scale = 1.16 * Math.max(aw / sky.naturalWidth, ah / sky.naturalHeight);
  const sw = sky.naturalWidth * scale, sh = sky.naturalHeight * scale;
  c.drawImage(sky, -sw / 2 + w * course * 0.05, -sh / 2 + h * climb * 0.13, sw, sh);
  c.restore();
}

function glider(c: Canvas, image: HTMLImageElement, x: number, y: number, span: number,
  roll: number, time: number, wind: number, behind: boolean, smile: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(roll);
  c.scale(span / 1310, span / 1310);
  const neck = behind ? 0.5 : smile ? 0.34 : 0.374;
  const height = 1310 * image.naturalHeight / image.naturalWidth;
  c.drawImage(image, -neck * 1310, -height * 0.246, 1310, height);
  scarf(c, time, wind, behind ? 0.69 + roll * 1.4 : 0.04);
  c.restore();
}

function postLetter(c: Canvas, drop: number, x: number, y: number, box: number, stage: number) {
  const { width: w, height: h } = c.canvas;
  const release = ease((drop - 0.36) / 0.31);
  const insert = ease((drop - 0.65) / 0.08);
  // Keep the base below the viewport even when the flight is much
  // taller than it is wide. The letter and slot share this anchor.
  const slot = Math.max(h * 0.66, h - box * 1.51);
  const size = box * (0.12 + release * 0.44 + Math.sin(release * Math.PI) * 0.88);
  const flutter = Math.sin(release * Math.PI);
  const arc = (stage % 2 ? -0.09 : 0.12) * w * flutter;
  const px = mix(x - box * 0.14, w * 0.72, release) - arc;
  const py = mix(y + box * 0.17, slot - box * 0.24, release) - h * 0.19 * flutter + box * insert * 0.45;
  inbox(c, w * 0.72, slot + h * (1 - ease((drop - 0.44) / 0.18)), box,
    (drop - 0.72) / 0.055, () => {
      if (drop < 0.73) letter(c, px, py, size, -0.48 * Math.sin(7 * release) * flutter, 0.72 + 0.22 * Math.sin(release * 11));
    });
}

export class CloudPost {
  private art = new Map<string, HTMLImageElement>();

  constructor(private redraw: () => void) {}

  private picture(url: string) {
    let image = this.art.get(url);
    if (!image) {
      image = new Image();
      this.art.set(url, image);
      image.onload = this.redraw;
      image.src = url;
    }
    return image.complete && image.naturalWidth ? image : undefined;
  }

  private wisp(c: Canvas, x: number, y: number, width: number, height: number, alpha: number) {
    const image = this.picture(shared.cloud);
    if (!image || alpha <= 0) return;
    c.save();
    c.globalAlpha = alpha;
    c.drawImage(image, x - width / 2, y - height / 2, width, height);
    c.restore();
  }

  // Pass into shadow beneath a cloud, exchanging skies at full coverage.
  cloudBank(c: Canvas, drop: number, night: boolean) {
    const { width: w, height: h } = c.canvas;
    const f = ease((drop - 0.8) / 0.2);
    const cover = ease(1 - Math.abs(1 - 2 * f));
    c.save();
    c.globalAlpha = cover;
    c.fillStyle = night ? "#1e294b" : "#99c9ed";
    c.fillRect(0, 0, w, h);
    c.restore();
    this.wisp(c, w * (1.7 - 2.4 * f), h * 0.54, 2.1 * w, 2.3 * h, cover * (night ? 0.14 : 0.94));
  }

  draw(c: Canvas, stage: number, approach: number, time: number, wide: boolean, lift = 0, drop = 0) {
    const { width: w, height: h } = c.canvas;
    const { course, altitude, span, sky, island, pilotX, pilotY, tilt, size, landX, landY } = stops[stage];
    const pilot = this.picture(shared.pilot);
    const horizon = this.picture(sky), destination = this.picture(island);
    const cliff = stage === 0 && this.picture(shared.ledge);
    // Decode the next pair only once the player has reached this stop.
    // Drop old scenery so mobile browsers need very few decoded textures.
    const next = stops[stage + 1];
    for (const url of this.art.keys()) {
      if (url !== sky && url !== island && url !== next?.sky && url !== next?.island &&
        !Object.values(shared).includes(url)) this.art.delete(url);
    }
    if (approach > 0.6) {
      this.picture(shared.smile);
      this.picture(shared.bank);
      if (approach === 1 && next) {
        this.picture(next.sky);
        this.picture(next.island);
      }
    }

    const ahead = 1 - approach;
    const gust = Math.sin(approach * Math.PI);
    const bank = Math.sin(ease(drop / 0.5) * Math.PI);
    const zoom = ease((drop - 0.22) / 0.49);
    const push = ease(drop / 0.37);
    const roll = (course * gust * 0.057 - bank * 0.082) * Math.min(1, h * 2 / w, w * 2 / h);
    const wind = lift + (1 - lift) * ease(ahead * 4);
    const drift = approach * 0.86 + drop * 1.9;
    const unit = Math.min(h, w * 0.73);
    const headroom = wide ? h : h * mix(0.36, 0.51, ease((h / w - 1.22) / 0.8));
    const frame = mix(headroom, h, ease(ahead * 1.36) + push);
    const scale = Math.min(frame, w * 0.71);
    const sweep = Math.sin(approach * Math.PI * 2);
    const breeze = Math.sin(2.2 * time);
    const driftY = unit * (breeze * 0.009 + 0.003 * Math.sin(4 * time));
    c.save();
    backdrop(c, horizon, course * ahead - zoom, altitude * ahead - 0.33 * zoom, roll);
    const clouds = stage >= 8 ? 0.12 : stage === 6 ? 0.22 : 0.76;
    // The camera climbs through three ranges of clouds at different speeds.
    for (let i = 0; i < 4; i++) {
      const f = (i * 0.29 + 0.36 + drift * (0.35 + 0.07 * i) + time * 0.004) % 1;
      const dy = 0.63 + 0.13 * Math.sin(4 * i + stage) - altitude * ahead;
      this.wisp(c, w * (1.34 - f * 1.68), h * dy, unit * (0.28 + 0.12 * i), unit * 0.16, clouds);
    }

    const high = landY < 0.5;
    const tall = wide ? 0 : ease((h / w - 1.25) / 0.65);
    const targetX = w * ((wide ? landX : 0.534 - 0.055 * tall) + course * ahead * (high ? 0.084 : 0.21));
    const elevation = wide ? landY : high ? 0.262 : 0.275 + 0.61 * tall;
    const targetY = frame * elevation + unit * (0.07 * ahead - altitude * gust);
    const dx = mix(targetX, w * (stage === 9 ? 0.54 : 0.59), zoom);
    const dy = mix(targetY, h * (stage === 9 ? 0.55 : 0.52), zoom) + driftY * 0.64;
    const ds = mix(scale * span * (1 - 0.4 * ahead), unit * (stage === 9 ? 0.86 : 1.02), zoom);
    if (destination) landfall(c, destination, stage, dx, dy, ds, time, drop);
    if (stage === 2 && approach < 0.8) {
      const r = unit * (0.12 + approach * 0.22);
      rotor(c, w * (0.76 - approach * 1.7), h * 0.46, r, time * 1.31);
    }
    weather(c, stage, time, drift, drop);
    if (cliff) {
      const size = Math.min(w * 0.53, h * 0.89);
      c.drawImage(cliff, -size * (0.13 + 0.25 * approach + push), h - size * (0.68 - 0.055 * approach), size, size);
    }

    // Project the hoop towards the camera. The aircraft clears it at
    // .316, then we see the near side pass the camera itself at .46.
    const through = ease(drop / 0.365);
    const hx = mix(w * (0.82 - 0.025 * ahead + sweep * 0.067 * course), w / 2, through);
    const hy = mix(frame * (wide ? 0.215 : 0.31) + scale * (0.074 * ahead - 0.23 * altitude * gust), h * 0.455, through);
    const radius = Math.min(scale * (wide ? 0.148 : 0.2), w * 0.111) * (1 - (stage ? 0.4 : 0.16) * ahead);
    const ring = () => {
      if (drop < 0.46) hoop(c, hx, hy, radius / Math.max(0.012, 1 - (drop / 0.46) ** 1.6),
        time, 0.36 + 0.64 * wind, roll + breeze * 0.02, lift);
    };
    if (drop < 0.316) ring();
    const turn = ease((drop - 0.34) / 0.45);
    const startX = w * ((wide ? pilotX : 0.258) + 0.035 * gust + course * sweep * 0.052);
    const startY = frame * (wide ? pilotY : 0.422) + driftY + scale * (0.023 * ahead + 0.068 * gust + altitude * sweep * 0.34);
    const align = ease(drop / 0.30);
    const px = mix(startX, hx, align) - w * (0.61 * turn + 0.048 * bank);
    const py = mix(startY, hy, align) - scale * (0.074 * bank + 0.24 * turn + lift * 0.022 * (1 - align));
    const body = Math.min(w * (wide ? 0.83 * size : 0.92), scale * 1.43 * size);
    const wings = mix(body * (1 - gust * 0.24), radius * 2.13, align) * (1 - turn * 0.7);
    const look = lift > 0.25 && drop < 0.047 && this.picture(shared.smile);
    const back = drop > 0.161 && this.picture(shared.bank);
    const image = back || look || pilot;
    const angle = (1 - align) * (wide ? tilt : tilt * 0.57) + 0.012 * breeze + 0.19 * sweep * course
      + bank * mix(-0.31, 0.33, ease((drop - 0.155) / 0.1)) - turn * 0.47;

    for (let i = 0; i < 9 && drop < 0.4; i++) {
      const f = (i * 0.117 + drift * 0.67 + 0.02) % 1;
      const a = 2.7 * i + time * 1.7;
      const x = px + wings * (0.17 - f * 0.56);
      const y = py + wings * (0.243 + 0.188 * Math.sin(9 * i) + 0.018 * Math.cos(a));
      letter(c, x, y, wings * (0.026 + f * f * 0.068) * ease(f * 8) * ease((1 - f) * 7) *
        (1 - ease((drop - 0.23) / 0.17)), Math.sin(a) * 0.48, 0.83 + Math.sin(a * 1.34) * 0.28);
    }
    if (image) glider(c, image, px, py, wings, angle, time, wind, !!back, !!look);
    if (drop >= 0.316) ring();
    if (drop >= 0.36) postLetter(c, drop, px, py, Math.min(w * 0.22, h * 0.258), stage);
    if (stage >= 6) {
      c.fillStyle = ["#203a7036", "#ffd9890c", "#fa651a23", "#31256746"][stage - 6];
      c.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 3; i++) {
      const f = (drift * 1.27 + 0.38 * i + 0.2) % 1;
      this.wisp(c, w * (1.53 - 2 * f), h * (0.81 + 0.09 * Math.sin(4 * f + i)),
        w * 0.85, unit * 0.31, clouds * (0.38 * gust + 0.53 * bank));
    }
    c.restore();
    return { x: px / w, y: py / h };
  }
}
