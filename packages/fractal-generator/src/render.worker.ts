import type { FractalMode } from "./fractal-generator.js";
import type { Frame } from "./journey.js";
import { paintPixels } from "./orbit.js";

type Request = { width: number; height: number; mode: FractalMode; frame: Frame };

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { width, height, mode, frame } = data;
  const image = new ImageData(width, height);
  paintPixels(image, mode, frame);
  self.postMessage(image, { transfer: [image.data.buffer] });
};
