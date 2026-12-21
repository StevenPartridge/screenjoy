import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector3,
} from "three";
import { caustics, sandHeight, type Tide } from "./water.js";

const circle = Math.PI * 2;
const goldenAngle = 2.399963;
const { cos, sin, sqrt } = Math;

type Point = [number, number, number];

/** Grow directly into one indexed mesh. Every cross-section has a pigment,
 * a bending weight (zero at the root) and an amount of transmitted light. */
class Colony {
  private positions: number[] = [];
  private pigments: number[] = [];
  private weights: number[] = [];
  private indices: number[] = [];
  private tint = new Color();

  ring(
    sides: number,
    join: boolean,
    color: number,
    shade: number,
    sway: number,
    glow: number,
    point: (angle: number, index: number) => Point,
  ) {
    const first = this.positions.length / 3;
    const c = this.tint.setHex(color).convertLinearToSRGB().multiplyScalar(shade);
    for (let i = 0; i < sides; i++) {
      this.positions.push(...point((circle * i) / sides, i));
      this.pigments.push(c.r, c.g, c.b);
      this.weights.push(sway, glow);
      if (join) {
        const a = first + i,
          b = first + ((i + 1) % sides);
        // A two-vertex cross-section is a single, double-sided ribbon.
        if (sides > 2 || i === 0) this.indices.push(a - sides, a, b, a - sides, b, b - sides);
      }
    }
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("pigment", new Float32BufferAttribute(this.pigments, 3));
    geometry.setAttribute("weight", new Float32BufferAttribute(this.weights, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

function reefMaterial(time: Tide, width: Tide) {
  return new ShaderMaterial({
    uniforms: { time, width },
    side: DoubleSide,
    vertexShader: `
      uniform float time;
      uniform float width;
      attribute vec2 weight;
      attribute vec3 pigment;
      varying vec3 p, n, dye;
      varying float glow;
      void main() {
        p = position;
        p.x *= width;
        p.y -= max(0.,1. - width) * 0.22 * (p.y + 2.65);
        float phase = time * 0.81 + position.x * 0.83 + p.y * 1.32 + p.z;
        p.x += weight.x * (sin(phase) + 0.25*cos(phase*1.27 - time));
        p.z += weight.x * 0.56 * cos(phase * 0.77 + time*0.31);
        n = normal / vec3(width,1.,1.);
        dye = pigment;
        glow = weight.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float width;
      varying vec3 p, n, dye;
      varying float glow;
      ${caustics}
      void main() {
        vec3 norm = normalize(n) * (gl_FrontFacing ? 1. : -1.);
        vec3 eye = normalize(cameraPosition - p);
        float top = max(0., dot(norm, vec3(-0.39,0.87,0.31)));
        float edge = pow(1. - abs(clamp(dot(eye,norm),-1.,1.)), 3.);
        float light = caustic(p,time) * 0.66;
        float x = p.x / width;
        float pool = 1. - 0.46 * smoothstep(3.9,8.4,abs(x));
        float shade = 0.61 + 0.39 * smoothstep(-2.8,-0.5,p.y);
        vec3 ambient = vec3(0.46,0.57,0.71) + norm.y * 0.13;
        vec3 color = dye * (ambient + top * vec3(0.65,0.58,0.44));
        color += (dye + vec3(0.18,0.22,0.23)) * (top * 0.47 + 0.08) * light;
        color += edge * vec3(0.055,0.15,0.19) * max(0.,norm.y+0.38);
        color *= pool * shade;
        color += glow * dye * (0.7 + 0.25*light);
        color += vec3(0.008,0.019,0.06);
        // The far shelves lose red first, then dissolve into scattered blue.
        float distanceFog = smoothstep(1.8, 8., -p.z);
        float haze = smoothstep(6., 19., -p.z);
        vec3 blue = mix(vec3(0.005,0.14,0.276),vec3(0.006,0.32,0.51),
                        smoothstep(-3.,4.,p.y) * 0.72 + haze * 0.22);
        color = mix(color, blue * (0.76 + dye.g * 0.18 + top * 0.16 + haze * 0.25), distanceFog);
        float shaft = (x + 3.6 + p.y*0.62) / (1.0 - min(0.5,p.y * 0.045));
        float lightBands = sin(shaft*3.1+time*0.31) + 0.58*sin(shaft*5.7+time*0.22) + 0.42*cos(shaft*15.-time*0.42);
        color += vec3(0.003,0.061,0.080) * (1. + 0.45*lightBands) * distanceFog;
        float near = smoothstep(2.1,5.5,p.z);
        gl_FragColor = vec4(mix(color, color*vec3(0.20,0.42,0.59), near),1.);
      }`,
  });
}

export function growReef(scene: Scene, time: Tide, width: Tide, random: () => number) {
  const reef = new Colony();
  const scatter = () => random() - 0.5;

  function stone(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    rough = true,
  ) {
    const phase = random() * circle;
    const distant = z < -5;
    const sides = !rough ? 5 : distant ? 7 : 10,
      rows = !rough ? 3 : distant ? 4 : 5;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        r = sin(Math.PI * t) ** (rough ? 0.64 : 1);
      const py = y - h * cos(Math.PI * t);
      reef.ring(sides, j > 0, color, 0.45 + t * 0.6, 0, 0, (a) => {
        const f = r * (1 + 0.11 * cos(a * 4 + phase) + scatter() * 0.18);
        return [x + w * f * cos(a), py + h * r * scatter() * 0.19, z + d * f * sin(a)];
      });
    }
  }

  function grass(x: number, y: number, z: number, height: number, count: number, tint: number) {
    for (let i = 0; i < count; i++) {
      const h = height * (0.45 + 0.67 * random());
      const a = i * goldenAngle + x;
      const dx = cos(a),
        dz = sin(a),
        arc = 0.16 + random() * 0.32;
      const w = Math.min(0.21, height * (0.04 + random() * 0.055));
      const rows = h > 1.4 ? 10 : 5;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        const r = w * (0.028 + sin(t * Math.PI) ** 0.72);
        const sweep = h * (0.083 + t * arc + sin(t * 5 + a) * 0.06);
        const twist = a + t * 2.4;
        const px = x + dx * sweep + sin(t * 4 + z) * h * 0.09;
        reef.ring(
          z < -3 ? 2 : 4,
          j > 0,
          tint,
          0.35 + 0.83 * t,
          t * t * Math.min(h, 3) * 0.06,
          t * 0.15,
          (b) => [
            px + r * (cos(twist) * cos(b) - 0.18 * sin(twist) * sin(b)),
            y + t * h + r * sin(t * 13) * cos(b) * 0.36,
            z + dz * sweep + r * (sin(twist) * cos(b) + 0.18 * cos(twist) * sin(b)),
          ],
        );
      }
    }
  }

  // Each antler forks from the curving parent, tapering to a luminous polyp.
  function coral(x: number, y: number, z: number, h: number, color: number, tip: number, fan = false) {
    const sides = fan ? 4 : 5;
    function limb(
      px: number,
      py: number,
      pz: number,
      length: number,
      angle: number,
      depth: number,
      level: number,
    ) {
      const radius = h * (fan ? 0.011 : 0.041) * (0.48 + level * 0.27);
      const bend = scatter() * 1.13;
      const dx = length * sin(angle),
        dy = length * cos(angle);
      const rows = level === 0 ? 3 : 5;
      for (let j = 0; j <= rows; j++) {
        const t = j === rows ? 1 : (j / (rows - 1)) * (1 - (0.6 * radius) / length);
        const cx = px + dx * t + length * bend * t * (1 - t);
        const cy = py + dy * t;
        const cz = pz + depth * t;
        const r = radius * (1 - t * 0.33) * (j === rows ? 0.01 : 1);
        const polyp = j === rows || (j === rows - 1 && !fan && level === 0);
        const k = (cy - y) / h;
        reef.ring(
          sides,
          j > 0,
          polyp ? tip : color,
          0.74 + k * 0.53,
          fan ? k * k * 0.07 : 0,
          j === rows ? 0.48 : 0.29 * k,
          (a) => [cx + cos(a) * r, cy - sin(angle) * cos(a) * r, cz + sin(a) * r],
        );
      }
      // Finish this strip before sprouting children. Indices always join
      // adjacent rings, so interleaving forks would stitch unrelated limbs.
      if (level > 0) {
        for (let j = 2; j <= 4; j += fan ? 1 : 2) {
          const t = j / 5;
          const cx = px + dx * t + length * bend * t * (1 - t);
          const cy = py + dy * t,
            cz = pz + depth * t;
          const dir = j === 2 || (j === 3 && angle < 0) ? -1 : 1;
          limb(
            cx,
            cy,
            cz,
            length * (0.38 + random() * 0.31),
            angle * 0.74 + dir * (0.23 + random() * 0.54),
            length * scatter() * (fan ? 0.15 : 0.6),
            level - 1,
          );
        }
      }
    }
    const count = fan ? 10 : 7;
    for (let i = 0; i < count; i++) {
      const a = (i / (count - 1) - 0.5) * (fan ? 2.28 : 1.94);
      limb(x, y, z, h * (0.53 + random() * 0.26), a, h * scatter() * (fan ? 0.13 : 0.68), 2);
    }
  }

  // Lettuce coral grows overlapping saucers with a scalloped pale lip.
  function plates(x: number, y: number, z: number, size: number, color: number, rim: number) {
    for (let i = 0; i < 8; i++) {
      const theta = i * goldenAngle,
        r = size * (0.36 + random() * 0.26);
      const cx = x + cos(theta) * size * 0.49,
        cz = z + sin(theta) * size * 0.42;
      for (const t of [0, 0.46, 0.89, 1, 0.95, 0.001]) {
        const bottom = t === 0.95 || t === 0.001;
        reef.ring(
          24,
          t !== 0,
          t === 1 ? rim : color,
          bottom ? 0.54 : 0.55 + 0.47 * t,
          0,
          t === 1 ? 0.23 : 0.09,
          (a) => {
            const ripple = sin(4 * a + theta) + 0.4 * cos(7 * a + i);
            const w = r * t * (1 + 0.09 * ripple);
            return [
              cx + w * cos(a),
              y +
                i * size * 0.086 +
                w * (0.29 + 0.078 * ripple + 0.21 * sin(a + theta)) -
                (bottom ? 0.1 * r : 0),
              cz + w * sin(a),
            ];
          },
        );
      }
    }
  }

  function sponges(x: number, y: number, z: number, size: number, color: number) {
    for (let i = 0; i < 9; i++) {
      const a = i * goldenAngle,
        h = size * (0.5 + random() * 0.57),
        radius = size * (0.085 + random() * 0.08);
      for (const [t, r, shade] of [
        [0, 0.64, 0.34],
        [0.55, 0.81, 0.95],
        [0.94, 1, 1],
        [1, 1.07, 1.3],
        [1, 0.78, 1.24],
        [0.95, 0.72, 0.48],
        [0.54, 0, 0.09],
      ]) {
        const spread = (0.14 + t * t * 0.22) * size;
        reef.ring(10, t !== 0, t === 1 ? 0xffc437 : color, shade, 0, t === 1 ? 0.24 : 0.18, (b) => [
          x + cos(a) * spread + cos(b) * radius * r,
          y + t * h + r * radius * (sin(3 * b + a) * 0.09 - sin(b) * 0.32),
          z + sin(a) * spread + sin(b) * radius * r,
        ]);
      }
    }
  }

  function anemone(x: number, y: number, z: number, size: number, color: number, tip: number) {
    for (let i = 0; i < 38; i++) {
      const a = i * goldenAngle,
        radius = sqrt(i / 38) * 0.56,
        h = size * (0.35 + random() * 0.3);
      for (let j = 0; j <= 7; j++) {
        const t = Math.min(1, j / 6),
          w = size * (j === 7 ? 0 : j >= 5 ? 0.055 : 0.041);
        const spread = size * radius * (0.73 + 0.6 * t * t);
        reef.ring(
          5,
          j > 0,
          j >= 5 ? tip : color,
          0.5 + t * 0.52,
          t * t * 0.095,
          j >= 5 ? 0.49 : 0.13,
          (b) => [
            x + cos(a) * spread + w * cos(b) + size * 0.056 * sin(t * 4 + a),
            y + h * t + (j === 7 ? size * 0.04 : 0),
            z + sin(a) * spread + w * sin(b),
          ],
        );
      }
    }
  }

  for (const side of [-1, 1]) {
    // Step the distant walls down toward the channel, leaving a gap to open water.
    for (let j = 0; j < 3; j++) {
      const z = -17 + j * 4.9;
      for (let i = 0; i < 11; i++) {
        const x = 0.8 + i * 1.78 + j * 1.8 + scatter() * 1.38;
        const h = (0.82 + Math.min(4.8, x * 0.31) * (0.6 + random() * 0.76)) * (1.18 - j * 0.19);
        stone(side * x, -3, z, 2.4, h, 1.75, 0x316675);
        stone(side * x - 1, -3, z + 0.65, 1.63, h * 0.7, 1.2, 0x254759);
        if (i < 9) grass(side * x, -3 + h * 0.61, z + 0.93, h * (0.34 + random() * 0.48), 7, 0x319783);
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = side * (6.6 + i * 1.1),
        h = 2.1 + random() * 1.79;
      stone(x, -2.55, -3.1, 1.6, h * 0.72, 1.48, 0x29435c);
      grass(x, -1.6, -3.7, h, 8, 0x1a907e);
      grass(x, -2.8, 0.8, h * 0.57, 9, 0x21b79a);
    }
    for (let i = 0; i < 28; i++) {
      const a = i * goldenAngle;
      const offset = sqrt(i / 28);
      const x = side * (5.15 + cos(a) * offset * 2.36);
      const z = -1.35 + sin(a) * offset * 2.12;
      const h = (side < 0 ? 2.22 : 1.75) * (1.05 - offset * 0.71) * (0.82 + random() * 0.46);
      stone(x, -2.62, z, 0.6 + random() * 0.65, h, 0.7 + random() * 0.39, i % 2 ? 0x386277 : 0x364365);
      if (i % 4 === 0) grass(x, -2.65 + h * 0.76, z, 0.65, 7, 0x48cba6);
    }
    for (let i = 0; i < 13; i++) {
      const x = side * (2.45 + random() * 5.5),
        z = 1.1 + random() * 3.6;
      const size = Math.min(1.35, (Math.abs(x) - 1.8) * 0.23 + (z - 1.1) * 0.13);
      stone(x, -2.85, z, size, size * 0.68, size * 0.9, 0x254261);
      grass(x, -2.79, z, size * (0.64 + random()), 7, i % 2 ? 0x169d95 : 0x65c789);
    }
    grass(side * 5.9, -2.7, 1.32, 2.9, 13, 0x3bbf87);
    grass(side * 3.3, -2.72, -4.64, 1.93, 12, 0x2fc5aa);
  }

  coral(-5.51, -1.27, -2.3, 3.37, 0xef326e, 0xffac79, true);
  coral(-4.09, -1.46, -0.98, 1.88, 0xff502d, 0xffdc92);
  coral(-6.39, -1.92, -0.31, 1.56, 0xad59fd, 0xffc3ed);
  plates(-5.33, -1.48, -0.06, 1.14, 0x00ada2, 0x99ffe1);
  sponges(-3.77, -2.12, 0.5, 1.05, 0xff8a15);
  anemone(-2.8, -2.64, 0.64, 1.04, 0x9a48cf, 0xffacfe);
  plates(-4.42, -2.62, 1.04, 0.9, 0x8243aa, 0xe19dff);
  coral(-4.3, -2.65, 2.45, 1.2, 0xf5335d, 0xff8654);

  coral(5.82, -1.47, -2.73, 2.56, 0x9a49e3, 0xff9ade, true);
  coral(4.5, -1.83, -1.27, 2.27, 0xff4b68, 0xffdda8);
  sponges(5.62, -1.8, -0.49, 1.4, 0xff7f23);
  plates(3.96, -2.07, -0.02, 1.07, 0x8150d1, 0xffacfb);
  anemone(4.91, -2.41, 1.18, 1.17, 0x008ba6, 0x8affdf);
  coral(6.21, -2.24, 0.72, 1.37, 0xff7645, 0xffce84);
  plates(3.89, -2.78, 2.2, 0.85, 0x199797, 0x86ffdb);
  coral(4.99, -2.8, 2.6, 1.53, 0xe84891, 0xffae82);
  grass(2.62, -2.69, 0.11, 0.85, 9, 0x81d366);
  grass(-2.29, -2.73, -0.62, 1.16, 9, 0x35c594);

  // Frond clusters in front of the channel give the sand a near edge.
  for (const side of [-1, 1]) {
    grass(side * 3.54, -2.66, 3.38, 1.27, 16, 0x2cce9c);
    grass(side * 4.62, -2.7, 3.15, 1.79, 12, 0x27b9ae);
    grass(side * 2.42, -2.74, 2.84, 0.61, 9, 0x2cafa5);
  }
  for (let i = 0; i < 100; i++) {
    const x = scatter() * 14,
      z = -5 + random() * 10,
      size = 0.014 + random() ** 3 * 0.13;
    stone(
      x,
      sandHeight(x, z) - 0.014,
      z,
      size * 1.35,
      size * 0.55,
      size,
      [0xb0ada2, 0x937e85, 0xe6c697, 0xde9f96][i % 4],
      false,
    );
  }

  // Low fans and tufts break up the bare rock at the coral roots.
  grass(-4.81, -2.4, 0.86, 1.32, 10, 0x4de1a9);
  grass(-3.24, -2.53, 0.76, 0.91, 9, 0x5dca70);
  grass(3.65, -2.58, 0.42, 1.18, 11, 0x32bf92);
  grass(5.04, -2.42, 0.36, 1.26, 9, 0x76db83);
  grass(-3.56, -2.28, -1.57, 1.82, 7, 0x02ccc2);
  grass(3.92, -2.37, -1.9, 1.95, 7, 0x36b494);
  anemone(-3.03, -2.62, 2.18, 0.87, 0x2356bd, 0x68eaff);
  anemone(3.28, -2.63, 1.22, 0.91, 0xeb3561, 0xffad54);

  scene.add(new Mesh(reef.geometry(), reefMaterial(time, width)));
  return [
    { center: new Vector3(-4.95, -1.45, -1.35), radius: 1.97 },
    { center: new Vector3(4.95, -1.55, -1.35), radius: 1.84 },
  ];
}
