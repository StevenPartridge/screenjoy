import { createRandom } from "@screenjoy/runtime";

const TAU = Math.PI * 2;
export const SKY_WIDTH = 3072;
export const SKY_SCALE = SKY_WIDTH / TAU;
export const SKY_HEIGHT = 672;
export const CITY_DEPTH = 240;

// Cylindrical panorama. Place the seam a quarter turn away from the sunside
// so the two observatories line up with the east and west processional ways.
export function paintSky() {
  const canvas = document.createElement("canvas");
  canvas.width = SKY_WIDTH;
  canvas.height = SKY_HEIGHT + CITY_DEPTH;
  const c = canvas.getContext("2d")!;
  const random = createRandom(673);
  const east = SKY_WIDTH / 4, west = east * 3;
  c.translate(0, SKY_HEIGHT);
  const sky = c.createLinearGradient(0, 0, 0, -470);
  sky.addColorStop(0, "#ffbb8a");
  sky.addColorStop(0.18, "#fb7881");
  sky.addColorStop(0.31, "#bc62a3");
  sky.addColorStop(0.54, "#573e92");
  sky.addColorStop(0.79, "#282967");
  sky.addColorStop(1, "#111843");
  c.fillStyle = sky;
  c.fillRect(0, -SKY_HEIGHT, SKY_WIDTH, SKY_HEIGHT);
  const night = c.createRadialGradient(west, -110, 30, west, -110, east);
  night.addColorStop(0, "#255a96");
  night.addColorStop(0.38, "#282977ce");
  night.addColorStop(1, "#28297700");
  c.fillStyle = night;
  c.fillRect(0, -SKY_HEIGHT, SKY_WIDTH, SKY_HEIGHT);

  for (let i = 0; i < 3500; i++) {
    const x = random() * SKY_WIDTH, y = -40 - random() * SKY_HEIGHT;
    c.fillStyle = random() > 0.9 ? "#ffedbb" : "#ffefff80";
    c.fillRect(x, y, 1.4, 1.4);
    if (random() < 0.025) {
      c.fillRect(x - 2, y, 5, 1);
      c.fillRect(x, y - 3, 1, 7);
    }
  }

  function orb(x: number, moon: boolean) {
    c.save();
    c.translate(x, -115);
    const halo = c.createRadialGradient(0, 0, 42, 0, 0, 280);
    halo.addColorStop(0, moon ? "#a9fffc" : "#fff798");
    halo.addColorStop(0.22, moon ? "#67c5fa8c" : "#ffbb469e");
    halo.addColorStop(1, moon ? "#60d8ff00" : "#ff994200");
    c.fillStyle = halo;
    c.fillRect(-280, -280, 560, 560);

    c.strokeStyle = moon ? "#bafaffaa" : "#fffbb4bf";
    for (const radius of [69, 74, 92]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, TAU);
      c.stroke();
    }
    c.fillStyle = moon ? "#e4ffff" : "#ffffd2";
    for (let i = 0; i < 72; i++) {
      c.rotate(TAU / 72);
      c.fillRect(74, -0.6, i % 9 ? 5 : 32, 1.2);
      if (!(i % 9)) {
        c.beginPath();
        c.arc(92, 0, 3, 0, TAU);
        c.fill();
      }
    }
    c.beginPath();
    c.arc(0, 0, 56, 0, TAU);
    c.fill();
    if (moon) {
      c.fillStyle = "#497bb0";
      c.beginPath();
      c.arc(-14, -10, 47, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  orb(east, false);
  orb(west, true);

  // Sunlit ribbons of cloud and successive ridgelines.
  for (let i = 0; i < 220; i++) {
    const x = random() * SKY_WIDTH, y = -(random() ** 2) * 230 - 25;
    const length = random() * 140 + 15;
    if (Math.abs(x - east) < 110 && y < -70) continue;
    c.fillStyle = x > SKY_WIDTH / 2 ? "#c4eeff45" : "#ffe19669";
    for (let k = 0; k < 8; k++) {
      c.fillRect(x + random() * length - length / 2, y - random() * 8,
        length * random() * 0.6, 0.7 + random() * 2);
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    c.fillStyle = ["#99508466", "#7545818a", "#5132739c"][layer];
    c.beginPath();
    c.moveTo(0, 0);
    for (let x = 0; x <= SKY_WIDTH; x += 6) {
      const a = x / SKY_SCALE;
      const ridge = 55 + 36 * Math.cos(a * 10) + 14 * Math.sin(a * 22 + layer);
      c.lineTo(x, -(ridge + random() * 9) * (1 - layer * 0.24));
    }
    c.lineTo(SKY_WIDTH, 0);
    c.fill();
  }

  function tower(x: number, height: number, radius: number, color: string) {
    c.save();
    c.translate(x, -height);
    c.scale(radius, radius);
    c.fillStyle = color;
    c.fillRect(-0.87, 0, 1.74, (height + 46) / radius);
    c.fillRect(-1.08, 0.52, 2.16, 0.17);
    c.fillRect(-1.02, -0.06, 2.04, 0.18);
    c.beginPath();
    c.moveTo(-0.88, 0);
    c.bezierCurveTo(-1.2, -0.8, -0.27, -0.85, 0, -1.55);
    c.bezierCurveTo(0.27, -0.85, 1.2, -0.8, 0.88, 0);
    c.fill();
    c.fillRect(-0.045, -2.1, 0.09, 1);
    c.beginPath();
    c.arc(0, -1.65, 0.13, 0, TAU);
    c.fill();
    c.fillStyle = "#ffbd79";
    for (let i = -2; i <= 2; i++) c.fillRect(i * 0.32 - 0.05, 0.24, 0.11, 0.24);
    c.restore();
  }
  // At a balustrade the eye can see down into the city below the skyline.
  const valley = c.createLinearGradient(0, -1, 0, CITY_DEPTH);
  valley.addColorStop(0, "#592f61");
  valley.addColorStop(1, "#171838");
  c.fillStyle = valley;
  c.fillRect(0, 0, SKY_WIDTH, CITY_DEPTH);
  for (let i = 0; i < 280; i++) {
    tower(random() * SKY_WIDTH, 8 + random() * 45, 2 + random() * 9, "#693d73");
  }
  for (let i = 0; i < 35; i++) {
    const x = random() * SKY_WIDTH;
    if (Math.abs(x - east) < 155 || Math.abs(x - west) < 155) continue;
    tower(x, random() * 80 + 25, 7 + random() * 23, "#3c2b5b");
  }
  for (const x of [east, west]) {
    for (const side of [-1, 1]) {
      tower(x + side * 129, 76, 10, "#492956");
      tower(x + side * 177, 87, 27, "#492956");
      tower(x + side * 211, 110, 9, "#492956");
    }
  }
  for (let i = 0; i < 280; i++) {
    tower(random() * SKY_WIDTH, random() * 23 - 15, 4 + random() * 12, "#412153");
  }
  for (let i = 0; i < 550; i++) {
    const x = random() * SKY_WIDTH;
    const y = random() * CITY_DEPTH + 10;
    c.fillStyle = "#412153";
    c.fillRect(x, y, 24, 32);
    c.fillStyle = "#ffb660";
    c.fillRect(x + 3, y + 4, 2, 3);
    c.fillRect(x + 11, y + 4, 2, 3);
  }
  const mist = c.createLinearGradient(0, -60, 0, 74);
  mist.addColorStop(0, "#ff8e9f00");
  mist.addColorStop(0.65, "#fd779644");
  mist.addColorStop(1, "#e551aa00");
  c.fillStyle = mist;
  c.fillRect(0, -60, SKY_WIDTH, 134);
  return c.getImageData(0, 0, SKY_WIDTH, canvas.height).data;
}
