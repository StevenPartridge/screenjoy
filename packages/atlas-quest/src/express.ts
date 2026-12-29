import { cars, ease, stop, type Train } from "./journey.js";
import type { Expedition } from "./expedition.js";
import { atmosphere } from "./carriages.js";

type Canvas = CanvasRenderingContext2D;
type Exit = { canvas: HTMLCanvasElement; x: number; y: number };
const width = 1672, height = 941;

// The timetable doubles as a cover on a cold load (including a paused
// or motion-free start). A late illustration never blocks a question.
function timetable(c: Canvas, car: number, wide: boolean) {
  const { width: w, height: h } = c.canvas;
  c.save();
  c.translate(w * (wide ? 0.29 : 0.5), h * (wide ? 0.5 : 0.18));
  const unit = Math.min(w * (wide ? 0.45 : 0.86), h * 0.94);
  c.scale(unit / 500, unit / 500);
  c.fillStyle = "#ecc582";
  c.textAlign = "center";
  c.font = "bold 21px Georgia,serif";
  c.fillText("M I D N I G H T   E X P R E S S", 0, -34);
  c.fillRect(-205, -8, 410, 1);
  c.font = "40px Georgia,serif";
  c.fillText(cars[car], 0, 48, 435);
  c.restore();
}

// Measurements in the original camera frame. The brass rim belongs to the
// sliding leaf, the jambs to the car. Peek at the next car's hero object.
const rooms = [
  { url: new URL("../assets/01-sleeper.webp", import.meta.url).href, door: [881, 185, 1077, 630], glass: [980, 316, 48], peek: [450, 540] },
  { url: new URL("../assets/02-dining.webp", import.meta.url).href, door: [679, 193, 998, 741], glass: [838, 348, 81], peek: [324, 637] },
  { url: new URL("../assets/03-greenhouse.webp", import.meta.url).href, door: [738, 275, 931, 675], glass: [835, 399, 40], peek: [475, 412] },
  { url: new URL("../assets/04-aquarium.webp", import.meta.url).href, door: [768, 353, 967, 734], glass: [868, 458, 40], peek: [272, 333] },
  { url: new URL("../assets/05-mail.webp", import.meta.url).href, door: [817, 245, 984, 663], glass: [900, 348, 38], peek: [310, 414] },
  { url: new URL("../assets/06-cinema.webp", import.meta.url).href, door: [894, 216, 1112, 693], glass: [1003, 354, 45], peek: [389, 333] },
  { url: new URL("../assets/07-ballroom.webp", import.meta.url).href, door: [759, 268, 919, 601], glass: [839, 367, 33], peek: [352, 429] },
  { url: new URL("../assets/08-clockmaker.webp", import.meta.url).href, door: [739, 186, 949, 691], glass: [843, 318, 46], peek: [346, 262] },
  { url: new URL("../assets/09-dome.webp", import.meta.url).href, door: [763, 332, 926, 664], glass: [844, 414, 33], peek: [389, 280] },
  { url: new URL("../assets/10-engine.webp", import.meta.url).href, door: [779, 144, 1072, 733], glass: [925, 302, 59], peek: [300, 608] },
];

function camera(c: Canvas, car: number, progress: number, time: number, wide: boolean) {
  const { width: w, height: h } = c.canvas;
  const [l, t, r, b] = rooms[car].door;
  const x = (l + r) / 2, y = (t + b) / 2;
  const pose = ease(progress);
  const sway = Math.sin(2.3 * time) + 0.32 * Math.sin(5.1 * time);
  const step = Math.sin(15 * progress) * Math.sin(Math.PI * progress);
  // Look up from the aisle and make room for the ticket. Keep the
  // doorway and the near (left) side in frame, even in a tall embed.
  const start = Math.min(w / width, h / height * 1.3) * 1.014;
  const end = wide
    ? Math.max(Math.min(w / width * 1.075, h / height * 1.32), h / height * 1.024)
    : Math.max(w / width * 1.06, Math.min(h * 0.59, w * 0.83) / height);
  const scale = start / (1 - pose * (1 - start / end));
  const left = (w - width * scale) * 0.5;
  const tx = wide ? Math.min(left, w * 0.59 - r * scale) :
    Math.max(-w * 0.075, Math.min(left * 0.42, w * 0.904 - r * scale));
  const offset = left + (tx - left) * pose;
  const area = w < h ? (w / h > 0.68 ? 0.38 : 0.51) : 0.62;
  const top = (h * (wide ? 1 : 1 - (1 - area) * pose) - height * scale) / 2;
  const bob = (1.7 * Math.sin(4.6 * time) + 0.7 * Math.sin(16 * time) + 6 * step) * scale;
  c.translate(offset + (x + 3 * sway + step * 9) * scale, top + y * scale + bob);
  c.rotate(0.003 * sway);
  c.scale(scale, scale);
  c.translate(-x, -y);
}

// A real view into the following carriage, inset behind the glass. It
// travels with the leaf as it disappears into the pocket in the left jamb.
function porthole(c: Canvas, car: number, next: HTMLImageElement | Exit, time: number) {
  const [x, y, r] = rooms[car].glass;
  const image = "canvas" in next ? next.canvas : next;
  const [u, v] = "canvas" in next ? [image.width * next.x, image.height * next.y] : rooms[car + 1].peek;
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  const size = "canvas" in next ? Math.min(image.width, image.height) * 0.45 : 0.41 * height;
  c.drawImage(image, u - size / 2 + Math.sin(time * 1.7) * size * 0.023, v - size / 2, size, size, x - r, y - r, r * 2, r * 2);
  const glass = c.createRadialGradient(x, y, r * 0.3, x, y, r);
  glass.addColorStop(0, "#ffdd9f12");
  glass.addColorStop(0.85, "#673f300a");
  glass.addColorStop(1, "#0e0803bd");
  c.fillStyle = glass;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = "#fff7c935";
  c.beginPath();
  c.ellipse(x - r * 0.33, y - r * 0.53, r * 0.46, r * 0.1, -0.59, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export class Express {
  private art = new Map<number, HTMLImageElement>();
  private frame = new Image();
  private alps = new Image();

  constructor(private redraw: () => void) {
    this.frame.onload = this.alps.onload = redraw;
    this.frame.src = new URL("../assets/vestibule.webp", import.meta.url).href;
    this.alps.src = new URL("../assets/alps.webp", import.meta.url).href;
  }

  // A near plane independent of the back wall. The camera passes the
  // vestibule long before it comes to a stop at the opposite door.
  private vestibule(c: Canvas, car: number, progress: number, time: number) {
    if (progress > 0.48 || !this.frame.naturalWidth) return;
    const distance = 1 - 0.5 * ease((progress - 0.12) / 0.36);
    c.save();
    c.translate(width / 2 + 7 * Math.sin(time * 2.3), height / 2);
    c.scale(1 / distance, 1 / distance);
    c.translate(-width / 2, -height / 2);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.roundRect(197, 103, 1278, 778, [79, 79, 0, 0]);
    c.clip("evenodd");
    c.drawImage(this.frame, 0, 0, width, height);
    c.fillStyle = "#ffdd93";
    c.textAlign = "center";
    c.font = "bold 35px Georgia,serif";
    c.letterSpacing = "4px";
    c.fillText(`${String(car + 1).padStart(2, "0")}   ✦   ${cars[car].toUpperCase()}`, width / 2, 58, 848);
    c.restore();
  }

  private picture(car: number) {
    if (car >= rooms.length) return;
    let image = this.art.get(car);
    if (!image) {
      image = new Image();
      this.art.set(car, image);
      image.onload = this.redraw;
      image.src = rooms[car].url;
    }
    return image.complete && image.naturalWidth ? image : undefined;
  }

  private surround(c: Canvas, car: number) {
    const { width: w, height: h } = c.canvas;
    if (this.frame.naturalWidth) c.drawImage(this.frame, 74, 680, 83, 140, 0, 0, w, h);
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "#08020391");
    shade.addColorStop(0.5, "#5a210626");
    shade.addColorStop(1, "#080203be");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    c.lineWidth = 1;
    c.strokeStyle = "#f9b9518c";
    for (const margin of [0.012, 0.018]) {
      const d = Math.min(w, h) * margin;
      c.strokeRect(d, d, w - 2 * d, h - 2 * d);
    }
    // On portrait screens the walnut above the ticket carries a brass
    // route strip. It is exposed as the camera rises to the window.
    if (w < h * 0.68) {
      c.save();
      c.translate(w / 2, h * 0.505);
      c.scale(w / 450, w / 450);
      c.fillStyle = "#e8b96d";
      c.fillRect(-181, -1, 362, 2);
      for (let i = 0; i < cars.length; i++) {
        c.beginPath();
        c.arc(36 * (i - 4.5), 0, i === car ? 9 : 5, 0, Math.PI * 2);
        c.fillStyle = i < car ? "#e8b96d" : i === car ? "#fff1ad" : "#181510";
        c.fill();
        c.strokeStyle = "#edb566";
        c.lineWidth = 2;
        c.stroke();
      }
      c.restore();
    }
  }

  private interior(c: Canvas, car: number, image: HTMLImageElement, time: number, progress: number, preview?: Exit) {
    // Gilt returns at the edges of the opening, visible on tall screens.
    if (this.frame.naturalWidth) {
      for (const x of [-198, width]) c.drawImage(this.frame, 0, 0, 198, height, x, 0, 198, height);
      for (const y of [-22, height]) c.drawImage(this.frame, 204, 881, 1262, 22, 0, y, width, 22);
    }
    c.save();
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    c.drawImage(image, 0, 0, width, height);
    atmosphere(c, car, image, this.alps, time, progress);
    const next = this.picture(car + 1) ?? preview;
    if (next) porthole(c, car, next, time);
    this.vestibule(c, car, progress, time);
    c.restore();
  }

  draw(c: Canvas, game: Expedition, route: Train, wide: boolean, exit?: Exit) {
    const { time, travel, crossing } = game;
    const leaving = route === crossing;
    const { car } = route;
    const progress = leaving ? 1 : Math.max(0, travel / (route.length - stop));
    const through = leaving ? ease(1 + travel / stop) : 0;
    const open = leaving ? game.door : 0;
    const preview = game.route.kind === "post" || game.route.kind === "train" || game.route.kind === "lcars" ? exit : undefined;
    const { width: w, height: h } = c.canvas;
    for (const key of this.art.keys()) {
      if (key < car || key > car + 2) this.art.delete(key);
    }
    const image = this.picture(car), next = this.picture(car + 1);
    const [l, t, r, b] = rooms[car].door;
    const x = (l + r) / 2, y = (t + b) / 2;
    const dw = r - l, dh = b - t;
    c.save();
    c.fillStyle = "#0b151a";
    c.fillRect(0, 0, w, h);
    this.surround(c, car);
    if (!image) {
      timetable(c, car, wide);
      c.restore();
      return;
    }
    camera(c, car, progress, time, wide);
    if (!open) {
      this.interior(c, car, image, time, progress, preview);
      c.restore();
      return;
    }
    // Project the moving doorway around its own centre. The near plane
    // expands to the edges long before the following car reaches the eye.
    const pose = c.getTransform();
    const distance = Math.max(0.01, 1 - through);
    const cx = pose.a * x + pose.c * y + pose.e;
    const cy = pose.b * x + pose.d * y + pose.f;
    c.resetTransform();
    c.translate(cx + (w / 2 - cx) * through, cy + (h / 2 - cy) * through);
    c.scale(1 / distance, 1 / distance);
    c.translate(-cx, -cy);
    c.transform(pose.a, pose.b, pose.c, pose.d, pose.e, pose.f);
    this.interior(c, car, image, time, 1);
    c.beginPath();
    c.roundRect(l, t, dw, dh, [car === 9 ? 34 : 4, car === 9 ? 34 : 4, 0, 0]);
    c.clip();
    c.save();
    c.resetTransform();
    if (next) {
      this.surround(c, car + 1);
      camera(c, car + 1, 0, time, wide);
      const entry = c.getTransform();
      const [u] = rooms[car + 1].peek;
      // Start looking across the next car, then straighten in the aisle.
      // The threshold stays outside the visible opening at rest.
      const lens = Math.max(dh * pose.a * 1.53 / height, entry.a * 0.82);
      const peek = Math.max(u, 265 + dw * pose.a * 0.5 / lens);
      const focus = 1 - ease((through - 0.24) / 0.76);
      const scale = entry.a + (lens - entry.a) * focus;
      const dx = (cx - peek * lens - entry.e) * focus;
      const dy = (cy - height * 0.5 * lens - entry.f) * focus;
      c.setTransform(scale, entry.b, entry.c, scale, entry.e + dx, entry.f + dy);
      this.interior(c, car + 1, next, time, 0);
    } else if (exit) {
      // The archive camera is offset to clear its own question panel.
      // Centre that vanishing point in the aperture as we change views.
      const pulse = game.route.kind === "pulse";
      const eye = pulse ? h * exit.y : Math.max(h * exit.y, dh * pose.a * 0.55);
      c.fillStyle = "#000304";
      c.fillRect(0, 0, w, h);
      c.drawImage(exit.canvas, (cx - w * exit.x) * distance, (cy - eye) * distance, w, h);
    } else {
      this.surround(c, car + 1);
      c.translate((cx - w * 0.29) * distance, (cy - h * 0.5) * distance);
      timetable(c, car + 1, true);
    }
    c.restore();
    const shadow = c.createLinearGradient(l, t, r, t);
    shadow.addColorStop(0, "#120902cc");
    shadow.addColorStop(0.1, "#12090200");
    shadow.addColorStop(0.9, "#12090200");
    shadow.addColorStop(1, "#120902cc");
    c.fillStyle = shadow;
    c.fillRect(l, t, dw, dh);
    if (open < 1) {
      c.translate(-open * dw, 0);
      c.drawImage(image, l, t, dw, dh, l, t, dw, dh);
      const view = next ?? preview;
      if (view) porthole(c, car, view, time);
      c.fillStyle = "#bc813e";
      c.fillRect(r - 4, t, 4, dh);
    }
    c.restore();
  }
}
