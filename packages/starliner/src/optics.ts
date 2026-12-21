export type Context = CanvasRenderingContext2D;

export function layer(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas.getContext("2d")!;
}

type Stops = [number, string][];
export function ramp(gradient: CanvasGradient, stops: Stops) {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

export function glow(ctx: Context, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.fillStyle = ramp(ctx.createRadialGradient(0, 0, 0, 0, 0, 1), [
    [0, color], [1, color.slice(0, 7) + "00"],
  ]);
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function flare(ctx: Context, x: number, y: number, radius: number, color: string) {
  glow(ctx, x, y, radius, radius, color + "44");
  glow(ctx, x, y, radius * 0.4, radius * 0.4, color + "99");
  glow(ctx, x, y, radius * 1.8, radius * 0.036, color);
  glow(ctx, x, y, radius * 0.038, radius * 0.95, color);
  glow(ctx, x, y, radius * 0.19, radius * 0.19, "#ffffff");
}
