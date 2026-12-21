// Coordinates in the sprite drawings are relative to their contact with the snow.
export type Pen = CanvasRenderingContext2D;
export const navy = "#151d48";
export const gold = "#ffdc4e";

export function poly(c: Pen, color: string, ...points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

export function line(c: Pen, color: string, width: number, ...points: number[]) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.stroke();
}

export function oval(c: Pen, color: string, x: number, y: number, rx: number, ry = rx, tilt = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  c.fill();
}

export function glint(c: Pen, x: number, y: number, r: number) {
  poly(
    c,
    "#fff",
    x,
    y - r,
    x + r * 0.16,
    y - r * 0.14,
    x + r * 0.7,
    y,
    x + r * 0.16,
    y + r * 0.14,
    x,
    y + r,
    x - r * 0.16,
    y + r * 0.14,
    x - r * 0.7,
    y,
    x - r * 0.16,
    y - r * 0.14,
  );
}

export function noise(x: number, y: number) {
  const n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  const m = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((m ^ (m >>> 16)) >>> 0) / 4294967296;
}
