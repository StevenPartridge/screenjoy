import { createRandom } from "@screenjoy/runtime";

export type Ink = string | CanvasGradient;
export const gilt = ["#38152a", "#a24f2c", "#ffce72", "#fff4af", "#d3873a", "#8c4024", "#471c26"];
export const wood = ["#170e21", "#692833", "#a14d30", "#67312f", "#331327"];
export const stone = ["#090e28", "#285078", "#73a1ab", "#344366", "#312346", "#130e29"];
export const teal = ["#01152c", "#045368", "#01978d", "#6fe6c3", "#0a626b", "#152544"];
export const tau = 2 * Math.PI;

export class Paint {
  readonly c: CanvasRenderingContext2D;
  readonly random: () => number;
  constructor(readonly width: number, readonly height: number, seed = 1996) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    this.c = canvas.getContext("2d", { willReadFrequently: true })!;
    this.random = createRandom(seed);
  }
  band(x: number, y: number, w: number, h: number, colors: string[], across = w < h) {
    const g = this.c.createLinearGradient(x, y, x + (across ? w : 0), y + (across ? 0 : h));
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    this.box(x, y, w, h, g);
  }
  box(x: number, y: number, w: number, h: number, ink: Ink) {
    this.c.fillStyle = ink;
    this.c.fillRect(x, y, w, h);
  }
  path(d: string, ink: Ink, width = 0) {
    const path = new Path2D(d);
    if (width) {
      this.c.strokeStyle = ink;
      this.c.lineWidth = width;
      this.c.stroke(path);
    } else {
      this.c.fillStyle = ink;
      this.c.fill(path);
    }
  }
  oval(x: number, y: number, rx: number, ry: number, ink: Ink, line = 0, angle = 0) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, tau);
    if (line) {
      c.strokeStyle = ink;
      c.lineWidth = line;
      c.stroke();
    } else {
      c.fillStyle = ink;
      c.fill();
    }
  }
  glow(x: number, y: number, r: number, color: string) {
    const g = this.c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    this.box(x - r, y - r, 2 * r, 2 * r, g);
  }
  star(x: number, y: number, r: number, ink: Ink, points = 4, inset = 0.27, angle = 0) {
    this.c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = angle + i * Math.PI / points, radius = i % 2 ? r * inset : r;
      this.c.lineTo(x + Math.sin(a) * radius, y - Math.cos(a) * radius);
    }
    this.c.fillStyle = ink;
    this.c.fill();
  }
  // The finest stipple is baked once, then filtered with the surface as it recedes.
  image(grain = 14) {
    const image = this.c.getImageData(0, 0, this.width, this.height);
    const data = image.data;
    for (let k = 0; k < data.length; k += 4) {
      const noise = (this.random() - 0.5) * grain;
      data[k] += noise; data[k + 1] += noise; data[k + 2] += noise;
    }
    return image;
  }
}
