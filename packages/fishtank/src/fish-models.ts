import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type FishArchetype = "angel" | "tang" | "clown" | "butterfly" | "mint" | "ruby" | "tetra";
export type FishModel = { group: Group; tail: Group; fins: Object3D[] };
export const FISH_ARCHETYPES: FishArchetype[] = [
  "angel",
  "tang",
  "clown",
  "butterfly",
  "mint",
  "ruby",
  "tetra",
];
export const FISH_PROFILE: Record<
  FishArchetype,
  {
    scale: [number, number];
    cruiseSpeed: [number, number];
    bobAmount: number;
  }
> = {
  angel: { scale: [0.86, 0.99], cruiseSpeed: [0.32, 0.42], bobAmount: 0.02 },
  tang: { scale: [1.03, 1.13], cruiseSpeed: [0.48, 0.61], bobAmount: 0.025 },
  clown: { scale: [0.84, 0.99], cruiseSpeed: [0.38, 0.5], bobAmount: 0.035 },
  butterfly: { scale: [0.88, 1.02], cruiseSpeed: [0.35, 0.46], bobAmount: 0.02 },
  mint: { scale: [0.72, 0.84], cruiseSpeed: [0.5, 0.64], bobAmount: 0.025 },
  ruby: { scale: [0.55, 0.68], cruiseSpeed: [0.57, 0.72], bobAmount: 0.025 },
  tetra: { scale: [0.37, 0.45], cruiseSpeed: [0.63, 0.78], bobAmount: 0.02 },
};

const ink = 0x091435,
  pearl = 0xfffbeb;
const species = {
  clown: { body: 0xff5910, fin: 0xff7f09, trim: ink, height: 0.41, depth: 0.28 },
  tang: { body: 0x1555ff, fin: 0xffdf16, trim: 0x10205a, height: 0.49, depth: 0.21 },
  butterfly: { body: 0xffdc12, fin: 0xffca06, trim: 0xff8b0f, height: 0.54, depth: 0.24 },
  angel: { body: 0xfffce3, fin: 0xff9c14, trim: 0x293b6f, height: 0.56, depth: 0.2 },
  mint: { body: 0x0ad5c7, fin: 0xff682a, trim: 0x3646ae, height: 0.35, depth: 0.23 },
  ruby: { body: 0xff2772, fin: 0xfd2566, trim: 0xff9e6d, height: 0.31, depth: 0.2 },
  tetra: { body: 0x0d77df, fin: 0x58d5ff, trim: 0x167795, height: 0.23, depth: 0.16 },
};

function paint(name: string, color = 0xffffff, vertexColors = true) {
  const material = new MeshStandardMaterial({ color, roughness: 0.44, vertexColors, side: DoubleSide });
  material.name = name;
  return material;
}

/** Markings are part of the GLB, including the fallback made without a loader.
 * Ring indices follow the bent stripes, preserving crisp edges on a small mesh. */
function bodyGeometry(type: FishArchetype) {
  const { body, height, depth } = species[type];
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const rings = 64,
    sides = type === "tang" ? 40 : 24;
  const c = new Color(),
    ivory = new Color(pearl),
    gold = new Color(0xff9612),
    blue = new Color(0x1489ff);
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    for (let j = 0; j < sides; j++) {
      let angle = (j / sides) * Math.PI * 2;
      if (type === "tang") {
        const arc = Math.sin(u * Math.PI);
        angle += Math.sin(angle) * (0.31 - 0.41 * arc + 0.14 * Math.sin(u * 6.28));
      }
      const v = Math.cos(angle);
      let s = u;
      if (type === "clown") {
        s += Math.sin(u * Math.PI) * (0.042 * v + 0.052 * (1 - v * v) * Math.sin(7 * u));
      } else if (type === "angel" || type === "butterfly" || type === "mint") {
        s += Math.sin(u * Math.PI) * (0.054 * (1 - v * v) - 0.041 * v);
      }
      const x = -0.835 + 1.66 * s;
      // A slim peduncle broadens toward the gill cover, with a shorter,
      // rounder forehead on the clownfish and a long, pointed butterfly snout.
      const snout = type === "butterfly" ? 1 - 0.68 * Math.max(0, (s - 0.8) * 5) : 1;
      const radius =
        Math.sin(Math.PI * s) ** (0.83 - s * (type === "clown" ? 0.47 : 0.29)) * (0.65 + 0.58 * s) * snout +
        0.12 * (1 - s) ** 6 +
        0.06 * s ** 12;
      const y = height * v * radius,
        z = depth * Math.sin(angle) * radius;
      positions.push(x, y, z);

      c.setHex(body);
      if (type === "clown") {
        const band = Math.min(Math.abs(i - 8), Math.abs(i - 27) * 0.6, Math.abs(i - 46) * 0.82);
        if (band < 3.65) c.setHex(ink);
        if (band < 2.25) c.copy(ivory);
        if (i > 50) c.lerp(gold, 0.32);
      } else if (type === "tang") {
        const flank = Math.min(j, sides - j);
        if (flank === 5) c.setHex(0x00bafe);
        if (flank === 12) c.setHex(0x008cff);
        if (flank <= 2) c.setHex(0x111473);
        if (flank >= 6 && flank <= 10 && i < 52) {
          // A curved electric blue spot inside the dark flank markings.
          const oval = Math.hypot((i - 29) / 10, (flank - 8) / 1.85);
          if (flank === 6 || i < 43 - (flank - 8) ** 2) {
            c.setHex(ink).lerp(blue, Math.min(1, Math.max(0, (1.15 - oval) * 2.6)));
          }
        }
      } else if (type === "butterfly") {
        if (i > 41) c.copy(ivory);
        if (i >= 46 && i < 54) c.setHex(ink);
        if (i < 42 && i % 4 === 0) c.lerp(gold, 0.48);
      } else if (type === "angel") {
        if (i >= 37 && y > -0.08) c.lerp(gold, Math.min(1, 0.45 + y));
        if (i < 9 || (i >= 19 && i <= 27) || (i >= 45 && i <= 49)) c.setHex(ink);
        if (i === 28 || i === 18) c.setHex(0x419ace);
      } else if (type === "mint") {
        if (i % 9 <= 2 && i < 46) c.setHex(0x164395);
        if (i % 9 === 3) c.setHex(0xc8ff80);
        if (y > 0.17) c.lerp(gold, 0.47);
      } else if (type === "tetra") {
        if (v < -0.01) c.setHex(i < 36 ? 0xff193a : pearl);
        if (v >= -0.01 && v < 0.45) c.setHex(0x4dffff);
      } else {
        if (v > 0) c.lerp(gold, 0.87 * v);
        if (v < -0.28) c.setHex(0xfa1761);
        if (i > 39 && Math.abs(v) < 0.2) c.setHex(0xdf1556);
      }
      if (v < -0.65) c.lerp(ivory, (-v - 0.65) * 0.65);
      colors.push(c.r, c.g, c.b);
      if (i < rings) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  // Close the two small end rings at the mouth and tail.
  for (let j = 1; j < sides - 1; j++) {
    const end = rings * sides;
    indices.push(0, j + 1, j, end, end + j, end + j + 1);
  }
  const geometry = coloredGeometry(positions, colors, indices);
  geometry.name = "SculptedBody";
  return geometry;
}

function coloredGeometry(positions: number[], colors: number[], indices: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type Point = [number, number, number];

/** Sweep soft, ridged rays between a line of attachment and a curved fringe. */
function membrane(name: string, roots: Point[], tips: Point[], color: number, trim: number) {
  const base = new CatmullRomCurve3(roots.map((p) => new Vector3(...p)));
  const edge = new CatmullRomCurve3(tips.map((p) => new Vector3(...p)));
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const rays = 24;
  const bands = [0, 0.24, 0.49, 0.77, 0.83, 0.95, 1];
  const c = new Color(),
    rim = new Color(trim),
    glow = new Color(0xfff3b2);
  for (let i = 0; i <= rays; i++) {
    const root = base.getPoint(i / rays),
      tip = edge.getPoint(i / rays);
    for (let j = 0; j < bands.length; j++) {
      const t = bands[j],
        p = root.clone().lerp(tip, t);
      p.z += (tip.z < 0 ? -1 : 1) * (Math.sin(t * Math.PI) * 0.036 + (i % 2) * 0.009 * t);
      positions.push(p.x, p.y, p.z);
      c.setHex(color);
      if (j >= 4) c.copy(rim);
      if (j === 6) c.lerp(glow, 0.69);
      if (j === 0 || i % 2 === 0) c.multiplyScalar(j === 0 ? 0.42 : 0.66);
      colors.push(c.r, c.g, c.b);
      if (i < rays && j < bands.length - 1) {
        const a = i * bands.length + j,
          b = a + bands.length;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const mesh = new Mesh(coloredGeometry(positions, colors, indices), paint(name));
  mesh.name = name + "Membrane";
  return mesh;
}

function eyes(type: FishArchetype) {
  const { height, depth } = species[type];
  const parts: BufferGeometry[] = [];
  const size = type === "tetra" ? 0.078 : type === "ruby" ? 0.093 : 0.125;
  for (const side of [-1, 1]) {
    const x = 0.556,
      y = height * 0.256,
      z = depth * 0.712;
    function lens(dx: number, dy: number, dz: number, radius: number, color: number) {
      const geo = new SphereGeometry(1, radius < 0.4 ? 7 : 16, radius < 0.4 ? 4 : 7);
      geo.scale(radius * size, radius * size, radius * size * 0.46);
      geo.translate(x + dx * size, y + dy * size, side * (z + dz * size));
      const c = new Color(color),
        colors: number[] = [];
      for (let i = 0; i < geo.getAttribute("position").count; i++) colors.push(c.r, c.g, c.b);
      geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
      parts.push(geo);
    }
    lens(0, 0, 0, 1.08, ink);
    lens(0.026, 0, 0.16, 0.95, type === "tang" ? 0x91ecff : 0xffc745);
    lens(0.12, 0.054, 0.32, 0.76, 0x060c24);
    lens(0.36, 0.37, 0.66, 0.26, 0xffffff);
    if (type === "butterfly") {
      // A false eye sits high on each flank, tangent to the curved body.
      for (const [r, d, color] of [
        [0.129, 0.127, pearl],
        [0.109, 0.142, ink],
      ]) {
        const spot = new SphereGeometry(1, 18, 6);
        spot
          .scale(r, r, 0.025)
          .rotateY(-side * 0.27)
          .rotateX(-side * 0.18);
        spot.translate(-0.346, 0.145, side * d);
        const c = new Color(color),
          colors: number[] = [];
        for (let i = 0; i < spot.getAttribute("position").count; i++) colors.push(c.r, c.g, c.b);
        spot.setAttribute("color", new Float32BufferAttribute(colors, 3));
        parts.push(spot);
      }
    }
    lens(-0.19, -0.29, 0.61, 0.085, 0x9feeff);
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const mesh = new Mesh(geometry, paint("Glass"));
  mesh.name = "Eyes";
  return mesh;
}

/** The origin sits on the lip opening. The rim folds back into the snout,
 * then inward around a small recessed aperture viewed from the front. */
function mouth(type: FishArchetype) {
  const span = type === "tetra" ? 0.72 : type === "butterfly" ? 0.81 : 1;
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const rings = [
    [-0.078, 0.049, 0.076, 0x9f5e49],
    [-0.034, 0.041, 0.067, 0xf18356],
    [-0.006, 0.029, 0.057, 0xffb57c],
    [0.002, 0.019, 0.047, 0xd16e51],
    [-0.004, 0.013, 0.042, 0x511d2a],
    [-0.026, 0.0001, 0.0001, 0x281830],
  ];
  const sides = 16;
  for (const [row, [x, height, width, tint]] of rings.entries()) {
    const c = new Color(tint);
    if (row < 3)
      c.lerp(new Color(type === "butterfly" ? pearl : species[type].body), row === 2 ? 0.37 : 0.88);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * 2 * Math.PI;
      const z = Math.sin(a),
        y = Math.cos(a);
      positions.push(x - 0.017 * z * z + 0.005 * y, height * y * span, width * z * span);
      colors.push(c.r, c.g, c.b);
      if (row > 0) {
        const a = row * sides + i,
          b = row * sides + ((i + 1) % sides);
        indices.push(a - sides, b - sides, a, b - sides, b, a);
      }
    }
  }
  const lips = new Mesh(coloredGeometry(positions, colors, indices), paint("Lips"));
  lips.material.roughness = 0.94;
  lips.name = "Mouth";
  lips.position.set(0.854, -0.012, 0);
  return lips;
}

export function createFishModel(type: FishArchetype): FishModel {
  const group = new Group(),
    palette = species[type];
  group.name = "Fish_" + type;
  group.userData = {
    archetype: type,
    modelVersion: 3,
    reefVariants: true,
    forwardAxis: "+X",
    upAxis: "+Y",
    animatedParts: ["Tail", "FinDorsal", "FinVentral", "FinPectoralL", "FinPectoralR", "Mouth"],
  };
  const body = new Mesh(bodyGeometry(type), paint(type + "Scales"));
  body.name = "Body";
  group.add(body, eyes(type));

  const tail = new Group();
  tail.name = "Tail";
  tail.position.x = -0.77;
  const fork = type === "tang" || type === "tetra" || type === "mint";
  const tips: Point[] =
    type === "ruby"
      ? [
          [-0.67, 0.52, 0],
          [-0.51, 0.18, 0],
          [-0.29, 0, 0],
          [-0.51, -0.18, 0],
          [-0.67, -0.52, 0],
        ]
      : fork
        ? [
            [-0.59, 0.42, 0],
            [-0.46, 0.21, 0],
            [-0.36, 0, 0],
            [-0.46, -0.21, 0],
            [-0.59, -0.42, 0],
          ]
        : [
            [-0.39, 0.32, 0],
            [-0.55, 0.23, 0],
            [-0.61, 0, 0],
            [-0.55, -0.23, 0],
            [-0.39, -0.32, 0],
          ];
  tail.add(
    membrane(
      "Tail",
      [
        [0, 0.082, 0],
        [0, -0.082, 0],
      ],
      tips,
      palette.fin,
      palette.trim,
    ),
  );
  group.add(tail);

  const fins: Object3D[] = [];
  for (const side of [1, -1]) {
    const fin = new Group();
    fin.name = side > 0 ? "FinDorsal" : "FinVentral";
    const h = palette.height * side;
    const edge: Point[] =
      type === "angel"
        ? [
            [0.32, h * 0.82, 0],
            [-0.24, h * 1.69, 0],
            [-0.95, h * 2.03, 0],
            [-0.57, h * 1.37, 0],
            [-0.68, h * 0.28, 0],
          ]
        : type === "clown"
          ? [
              [0.37, h * 0.76, 0],
              [0.11, h * 1.29, 0],
              [-0.22, h * 1.13, 0],
              [-0.58, h * 0.99, 0],
              [-0.65, h * 0.29, 0],
            ]
          : [
              [0.38, h * 0.76, 0],
              [0.05, h * 1.26, 0],
              [-0.28, h * 1.22, 0],
              [-0.63, h * 0.82, 0],
              [-0.68, h * 0.2, 0],
            ];
    const finColor = type === "tang" ? 0x2d6fff : palette.fin;
    fin.add(
      membrane(
        fin.name,
        [
          [0.27, h * 0.64, 0],
          [-0.09, h * 0.7, 0],
          [-0.57, h * 0.14, 0],
        ],
        edge,
        finColor,
        palette.trim,
      ),
    );
    group.add(fin);
    fins.push(fin);
  }
  for (const side of [1, -1]) {
    const fin = new Group();
    fin.name = side > 0 ? "FinPectoralL" : "FinPectoralR";
    fin.position.set(0.25, -0.04, side * palette.depth * 0.96);
    fin.add(
      membrane(
        fin.name,
        [
          [0, 0, 0],
          [0, -0.09, 0],
        ],
        [
          [-0.33, 0.04, side * 0.16],
          [-0.43, -0.08, side * 0.22],
          [-0.32, -0.21, side * 0.18],
          [-0.12, -0.16, side * 0.04],
        ],
        palette.fin,
        palette.trim,
      ),
    );
    group.add(fin);
    fins.push(fin);
  }

  group.add(mouth(type));
  return { group, tail, fins };
}
