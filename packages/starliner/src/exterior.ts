import { createRandom } from "@screenjoy/runtime";
import { flare, glow, type Context } from "./optics.js";
import { FOCAL_LENGTH, fromCamera, toCamera, type Scene, type Vec3 } from "./scene.js";

type Face = { vertices: Vec3[]; color: string; light?: boolean; rock?: boolean; normals?: Vec3[]; panel?: boolean; plating?: boolean; trim?: "ports" | "vents" | "shell" };
export type ExteriorModel = Face[];
const point = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** Small ship meshes share the flight axis, so oblique seats reveal different silhouettes. */
export function buildExterior(scene: Scene): ExteriorModel {
  const faces: Face[] = [];
  const { kind, hue, detailSeed } = scene.exterior;
  const random = createRandom(detailSeed);
  const metal = "#77858c", dark = "#303d49", pale = "#a1a9a9";
  const light = `hsl(${hue}, 52%, 72%)`;
  const face = (vertices: Vec3[], color: string, luminous = false, rock = false) => {
    faces.push({ vertices, color, light: luminous, rock });
  };
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, luminous = false) => {
    const v = [point(x-sx,y-sy,z-sz),point(x+sx,y-sy,z-sz),point(x+sx,y+sy,z-sz),point(x-sx,y+sy,z-sz),
      point(x-sx,y-sy,z+sz),point(x+sx,y-sy,z+sz),point(x+sx,y+sy,z+sz),point(x-sx,y+sy,z+sz)];
    for (const indices of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]]) {
      face(indices.map(i => v[i]), color, luminous);
      faces[faces.length - 1].plating = !luminous && Math.max(sx, sy, sz) > 0.6;
    }
  };
  const tube = (x: number, y: number, rings: Array<[number, number]>, color: string) => {
    const count = 22;
    const vertices = rings.map(([z, radius]) => Array.from({ length: count }, (_, i) => {
      const angle = i / count * Math.PI * 2;
      return point(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z);
    }));
    for (let ring = 1; ring < vertices.length; ring++) for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      face([vertices[ring-1][i], vertices[ring-1][next], vertices[ring][next], vertices[ring][i]], color);
      const slope = (rings[ring-1][1] - rings[ring][1]) / (rings[ring][0] - rings[ring-1][0]);
      faces[faces.length - 1].normals = [i, next].map(index => ({
        x: Math.cos(index / count * Math.PI * 2), y: Math.sin(index / count * Math.PI * 2), z: slope,
      }));
      faces[faces.length - 1].panel = ring === 2;
      if (ring === 2 && (i === 0 || i === 10)) faces[faces.length - 1].trim = "ports";
    }
    face(vertices[0].slice().reverse(), light, true);
    face(vertices[vertices.length - 1], color);
  };
  const engine = (x: number, y: number, size: number, length: number) => {
    tube(x, y, [[-length, size * 0.7], [-length * 0.85, size], [length * 0.7, size], [length, size * 0.25]], metal);
    // Emissive ribs on both sides remain visible from either side of the ship.
    for (const side of [-1, 1]) {
      box(x + side * size * 0.97, y, -length * 0.04, 0.015, size * 0.08, length * 0.72, light, true);
      for (let i = 0; i < 5; i++) box(x + side * size, y - size * 0.25, -length * 0.65 + i * length * 0.3, 0.02, size * 0.1, 0.016, dark);
    }
    tube(x, y, [[-length * 0.83, size * 1.025], [-length * 0.78, size * 1.025]], dark);
    box(x, y, -length - 0.008, size * 0.36, size * 0.36, 0.015, light, true);
  };
  if (kind === "nacelle") {
    // Loft the armoured engine bell, ceramic heat shield and collector.
    // Narrow emissive belts sit inside grooves between successive shells.
    const copper = "#f1a463", ceramic = "#efe3d8", carbon = "#233246";
    const plasma = "#91edff";
    const profile: [number, number, string][] = [
      [-3.14, 0.23, plasma], [-3.06, 0.33, carbon], [-3.02, 0.34, plasma],
      [-2.9, 0.36, dark], [-2.85, 0.37, plasma], [-2.72, 0.4, carbon],
      [-2.69, 0.45, copper], [-2.52, 0.46, dark], [-2.48, 0.46, copper],
      [-2.15, 0.49, ceramic], [-1.97, 0.5, carbon], [-1.94, 0.5, copper],
      [-0.3, 0.5, ceramic], [0.96, 0.49, ceramic], [1.22, 0.475, dark],
      [1.28, 0.473, copper], [1.64, 0.45, ceramic], [1.71, 0.44, carbon],
      [1.77, 0.44, plasma], [1.92, 0.435, dark], [2.02, 0.438, plasma],
      [2.12, 0.435, carbon], [2.38, 0.395, ceramic], [2.42, 0.38, copper],
      [2.67, 0.29, carbon], [2.75, 0.235, plasma], [2.89, 0.12, dark],
      [2.93, 0.07, plasma],
    ];
    const segments = 20;
    const section = (i: number, radius = 1, z = 0) => {
      const angle = i / segments * 2 * Math.PI;
      return point(radius * Math.cos(angle), radius * Math.sin(angle), z);
    };
    const rings = profile.map(([z, r]) => Array.from({ length: segments }, (_, i) => section(i, r, z)));
    for (let j = 1; j < profile.length; j++) {
      const [z, r, finish] = profile[j];
      const [prevZ, prevR] = profile[j - 1];
      const slope = (prevR - r) / (z - prevZ);
      for (let i = 0; i < segments; i++) {
        const k = (i + 1) % segments;
        const latitude = Math.min(i, 19 - i, Math.abs(9 - i), Math.abs(10 - i));
        const belt = j >= 9 && j <= 16;
        let color = finish;
        if (belt && latitude === 0) color = carbon;
        if (belt && (i === 18 || i === 11)) color = copper;
        if (i >= 12 && i <= 17 && color === ceramic) color = metal;
        const length = z - prevZ;
        faces.push({
          vertices: [rings[j-1][i], rings[j-1][k], rings[j][k], rings[j][i]],
          color, light: color === plasma,
          normals: [section(i, 1, slope), section(k, 1, slope)],
          trim: length > 0.1 ? (belt && latitude === 0 ? "ports" : color === dark ? "vents" : "shell") : undefined,
        });
      }
    }
    face(rings[0].slice().reverse(), plasma, true);
    face(rings[rings.length - 1], plasma, true);
    // Swept, flared root disappearing below the passenger deck.
    const wing = (side: number, height: number, end: number) =>
      point(side * (0.12 - height * 0.17), height, -0.18 + height * 0.27 + end * (0.56 - height * 0.47));
    for (let i = 0; i < 5; i++) {
      const y = -0.27 - i * 0.43;
      for (const side of [-1, 1]) {
        face([wing(side, y, -1), wing(side, y - 0.43, -1), wing(side, y - 0.43, 1), wing(side, y, 1)], i === 1 ? carbon : metal);
        faces[faces.length - 1].trim = i === 1 ? "ports" : "shell";
        face([wing(-1, y, side), wing(1, y, side), wing(1, y - 0.43, side), wing(-1, y - 0.43, side)], carbon);
      }
    }
  } else if (kind === "hull") {
    // Split each terrace into short sections so neighboring decks occlude
    // one another correctly even looking along the entire length of the ship.
    for (let deck = 0; deck < 4; deck++) {
      const width = 1.7 - deck * 0.33;
      const length = 3.3 - deck * 0.26;
      const y = -0.66 + deck * 0.22;
      const corner = (row: number, col: number, top: boolean) => {
        const z = (row / 5 - 1) * length;
        const x = (col / 2 - 1) * width * (row === 0 || row === 10 ? 0.59 : 1);
        return point(x, y + (top ? 0.22 : 0), z);
      };
      const windows = (a: Vec3, b: Vec3) => {
        const top = (v: Vec3) => point(v.x, v.y + 0.22, v.z);
        faces.push({ vertices: [a, top(a), top(b), b], color: "#273651", trim: "ports" });
      };
      for (let row = 0; row < 10; row++) {
        for (const col of [0, 4]) windows(corner(row, col, false), corner(row+1, col, false));
        for (let col = 0; col < 4; col++) {
          if (row === 0 || row === 9) {
            const end = row ? 10 : 0;
            windows(corner(end, col, false), corner(end, col+1, false));
          }
          const top = deck > 0 || scene.camera.pitch <= 0;
          const outer = col === 0 || col === 3;
          // Only the exposed lip needs plating between floors.
          if (deck !== 3 && deck !== 0 && !outer && row !== 0 && row !== 9) continue;
          const color = deck === 3 ? (outer ? metal : dark) : "#40363a";
          const vertices = [corner(row,col,top),corner(row,col+1,top),corner(row+1,col+1,top),corner(row+1,col,top)];
          faces.push({
            vertices: top ? vertices.reverse() : vertices,
            color, trim: outer || row % 4 ? "shell" : "vents",
          });
        }
      }
    }
    for (const side of [-1, 1]) {
      box(side * 0.34, 0.29, -0.6, 0.1, 0.08, 1.17, dark);
      box(side * 0.34, 0.38, -0.6, 0.025, 0.015, 1.12, light, true);
      box(side * 0.5, 0.53, -1.3, 0.014, 0.32, 0.014, pale);
      box(side * 0.5, 0.86, -1.3, 0.022, 0.012, 0.022, "#ff815d", true);
    }
  } else if (kind === "convoy") {
    tube(0, 0, [[-1.85, 0.27], [-1.25, 0.46], [0.7, 0.38], [1.8, 0.035]], pale);
    box(0, -0.06, -0.65, 1.1, 0.045, 0.33, dark);
    engine(-1.05, -0.06, 0.18, 1.25);
    engine(1.05, -0.06, 0.18, 1.25);
    box(0, 0.35, 0.45, 0.2, 0.1, 0.4, metal);
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      box(side * 0.405, 0.1, -1.05 + i * 0.23, 0.018, 0.026, 0.045, "#ffe0aa", true);
    }
    box(0, 0.43, 0.58, 0.16, 0.025, 0.12, light, true);
  } else if (kind === "tow") {
    const rings = 7, segments = 11;
    const vertices = Array.from({ length: rings + 1 }, (_, row) => {
      const latitude = row / rings * Math.PI;
      return Array.from({ length: segments }, (_, col) => {
        const longitude = col / segments * Math.PI * 2;
        const radius = 0.8 + random() * 0.25;
        return point(Math.sin(latitude) * Math.cos(longitude) * radius,
          Math.cos(latitude) * radius * 0.83, Math.sin(latitude) * Math.sin(longitude) * radius * 1.2);
      });
    });
    for (let row = 1; row <= rings; row++) for (let col = 0; col < segments; col++) {
      const next = (col + 1) % segments;
      const color = `hsl(${25 + random() * 15}, ${8 + random() * 10}%, ${28 + random() * 18}%)`;
      face([vertices[row-1][col], vertices[row-1][next], vertices[row][col]], color, false, true);
      face([vertices[row-1][next], vertices[row][next], vertices[row][col]], color, false, true);
    }
    // Two little tugs explain why this rock can keep pace even in FTL.
    for (const side of [-1, 1]) {
      tube(side * 1.3, -0.05, [[0.8, 0.08], [1, 0.18], [1.65, 0.12]], metal);
      box(side * 1.3, -0.05, 0.8, 0.08, 0.08, 0.02, light, true);
    }
  }
  return faces;
}

/** Fixed hulls stay locked to the cabin; companion motion is bounded and very slow. */
export function exteriorPose(scene: Scene, elapsed: number) {
  const { kind, side, phase, scale } = scene.exterior;
  const attached = kind === "nacelle" || kind === "hull";
  return {
    x: attached ? 0.5 + side * (kind === "hull" ? 0.17 : 0.241) : 0.5 + side * 0.182 + Math.sin(elapsed * 0.025 + phase) * 0.045,
    y: attached ? (kind === "hull" ? 0.76 : 0.661) : 0.55 + Math.sin(elapsed * 0.018 + phase) * 0.025,
    depth: attached ? 5.8 : 8.8,
    scale,
    rockAngle: kind === "tow" ? elapsed * 0.035 + phase : 0,
  };
}

function projection(scene: Scene, width: number, height: number, elapsed: number) {
  const pose = exteriorPose(scene, elapsed);
  const aspect = width / height;
  // Keep the same perspective in portrait without losing the near flank.
  const compact = Math.max(0, Math.min(1, 1.2 - aspect));
  pose.scale *= scene.exterior.kind === "nacelle"
    ? Math.min(1, aspect * 1.15 + 0.08)
    : Math.min(1, aspect * 1.04 + 0.23);
  pose.x -= compact * scene.exterior.side * 0.102;
  pose.y += compact * 0.092;
  const anchor = fromCamera({
    x: (pose.x - scene.focus.x) * pose.depth * aspect / FOCAL_LENGTH,
    y: -(pose.y - scene.focus.y) * pose.depth / FOCAL_LENGTH,
    z: pose.depth,
  }, scene.camera);
  const project = (vertex: Vec3, rock = false) => {
    const angle = rock ? pose.rockAngle : 0;
    const x = vertex.x * Math.cos(angle) + vertex.z * Math.sin(angle);
    const z = -vertex.x * Math.sin(angle) + vertex.z * Math.cos(angle);
    const camera = toCamera({ x: anchor.x + x * pose.scale,
      y: anchor.y + vertex.y * pose.scale, z: anchor.z + z * pose.scale }, scene.camera);
    return { x: (scene.focus.x + camera.x / camera.z / aspect * FOCAL_LENGTH) * width,
      y: (scene.focus.y - camera.y / camera.z * FOCAL_LENGTH) * height, z: camera.z };
  };
  return { project, pose };
}

export function drawExterior(ctx: CanvasRenderingContext2D, scene: Scene, model: ExteriorModel,
  width: number, height: number, elapsed: number, warp: number) {
  if (scene.exterior.kind === "clear") return;
  const { project, pose } = projection(scene, width, height, elapsed);
  const projected = model.map(face => {
    const vertices = face.vertices.map(v => project(v, face.rock));
    return { face, vertices, depth: vertices.reduce((sum, v) => sum + v.z, 0) / vertices.length };
  }).sort((a, b) => b.depth - a.depth);
  ctx.save(); ctx.lineJoin = "round";
  for (const { face, vertices } of projected) {
    if (vertices.some(v => v.z < 0.3)) continue;
    if (face.normals) {
      const [a, b, c] = vertices;
      if ((b.x-a.x)*(c.y-a.y) < (b.y-a.y)*(c.x-a.x)) continue;
    }
    ctx.beginPath(); ctx.moveTo(vertices[0].x, vertices[0].y);
    for (const vertex of vertices.slice(1)) ctx.lineTo(vertex.x, vertex.y);
    ctx.closePath();
    ctx.fillStyle = face.color;
    if (face.light) {
      // Moving lights get a shared bloom pass at their projected source.
      if (scene.exterior.kind === "nacelle" || scene.exterior.kind === "hull") {
        ctx.shadowColor = face.color; ctx.shadowBlur = Math.max(1, height * 0.011);
      }
      ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(225, 241, 255, ${0.1 + warp * 0.16})`; ctx.fill();
      continue;
    }
    ctx.fill();
    const [a, b, c] = face.vertices;
    const ux = b.x-a.x, uy = b.y-a.y, uz = b.z-a.z;
    const vx = c.x-a.x, vy = c.y-a.y, vz = c.z-a.z;
    const normal = { x: uy*vz-uz*vy, y: uz*vx-ux*vz, z: ux*vy-uy*vx };
    const shade = (n: Vec3) => {
      const angle = face.rock ? pose.rockAngle : 0;
      const nx = n.x * Math.cos(angle) + n.z * Math.sin(angle);
      const nz = -n.x * Math.sin(angle) + n.z * Math.cos(angle);
      const diffuse = Math.max(0, (-nx * 0.25 + n.y * 0.91 + nz * 0.27) / (Math.hypot(nx, n.y, nz) || 1));
      return face.rock ? 0.78 - diffuse * 0.68 : 0.91 - diffuse ** 1.6 * 0.84;
    };
    if (face.normals) {
      const lighting = ctx.createLinearGradient(vertices[0].x, vertices[0].y, vertices[1].x + 0.001, vertices[1].y);
      lighting.addColorStop(0, `rgba(2, 6, 13, ${shade(face.normals[0])})`);
      lighting.addColorStop(1, `rgba(2, 6, 13, ${shade(face.normals[1])})`);
      ctx.fillStyle = lighting;
    } else ctx.fillStyle = `rgba(2, 6, 13, ${shade(normal)})`;
    ctx.fill();
    if (face.rock || face.normals) {
      ctx.strokeStyle = face.rock ? "#171319bc" : "#06102450"; ctx.lineWidth = 0.65; ctx.stroke();
    }
    if (face.trim) drawTrim(ctx, vertices, face.trim, height);
    // Recessed service panels give broad deck faces a manufactured scale.
    if (face.plating && vertices.length === 4) {
      const [a, b, , d] = vertices;
      const area = Math.abs((b.x-a.x) * (d.y-a.y) - (b.y-a.y) * (d.x-a.x));
      if (area > 100) {
        const [va, vb, vc, vd] = face.vertices;
        const surface = (u: number, v: number) => project({
          x: (va.x * (1-u) + vb.x * u) * (1-v) + (vd.x * (1-u) + vc.x * u) * v,
          y: (va.y * (1-u) + vb.y * u) * (1-v) + (vd.y * (1-u) + vc.y * u) * v,
          z: (va.z * (1-u) + vb.z * u) * (1-v) + (vd.z * (1-u) + vc.z * u) * v,
        });
        const columns = Math.hypot(va.x-vb.x, va.y-vb.y, va.z-vb.z) > 3 ? 10 : 4;
        const rows = Math.hypot(va.x-vd.x, va.y-vd.y, va.z-vd.z) > 3 ? 10 : 3;
        for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
          const corners = [surface((col+0.025)/columns, (row+0.035)/rows),
            surface((col+0.975)/columns, (row+0.035)/rows),
            surface((col+0.975)/columns, (row+0.965)/rows),
            surface((col+0.025)/columns, (row+0.965)/rows)];
          ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y);
          for (const corner of corners.slice(1)) ctx.lineTo(corner.x, corner.y);
          ctx.closePath();
          ctx.fillStyle = (row * 17 + col * 7) % 13 < 3 ? "#02071012" : "#b5c8d204"; ctx.fill();
          ctx.strokeStyle = "#050b1618"; ctx.lineWidth = Math.max(0.3, height * 0.00045); ctx.stroke();
        }
      }
    }
    // Fine transverse seams break up long manufactured surfaces without polygon outlines.
    if (face.panel) {
      ctx.strokeStyle = "#03091155"; ctx.lineWidth = Math.max(0.35, height * 0.00055);
      for (const t of [0.15, 0.38, 0.62, 0.85]) {
        const a = vertices[0], b = vertices[1], c = vertices[2], d = vertices[3];
        ctx.beginPath(); ctx.moveTo(a.x + (d.x-a.x) * t, a.y + (d.y-a.y) * t);
        ctx.lineTo(b.x + (c.x-b.x) * t, b.y + (c.y-b.y) * t); ctx.stroke();
      }
    }
  }
  // Tethers sit ahead of the cargo without crossing its opaque silhouette.
  if (scene.exterior.kind === "tow") {
    for (const side of [-1, 1]) {
      const a = project(point(side * 0.75, -0.05, 0.6));
      const b = project(point(side * 1.3, -0.05, 1.25));
      ctx.strokeStyle = `hsla(${scene.exterior.hue}, 70%, 70%, ${0.14 + warp * 0.12})`;
      ctx.lineWidth = Math.max(0.5, height / 900); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTrim(ctx: CanvasRenderingContext2D, vertices: Vec3[], trim: Face["trim"], height: number) {
  const [a,b,c,d] = vertices;
  const at = (u: number, v: number) => ({
    x: (a.x + (b.x - a.x) * u) * (1 - v) + (d.x + (c.x - d.x) * u) * v,
    y: (a.y + (b.y - a.y) * u) * (1 - v) + (d.y + (c.y - d.y) * u) * v,
  });
  const line = (u: number, v: number, endU: number, endV: number, color: string, width: number) => {
    const p = at(u,v), q = at(endU,endV);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.3, height * width);
    ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke();
  };
  if (trim === "ports") {
    line(0.18,0,0.18,1,"#ffbf77",0.0012);
    line(0.78,0,0.78,1,"#66dfff",0.002);
    const count = Math.ceil(Math.hypot(d.x-a.x, d.y-a.y) / (height * 0.009));
    for (let i = 0; i < count; i++) {
      line(0.5,i/count,0.5,(i+0.56)/count,i % 5 === 3 ? "#466384" : "#fff2cf",0.003);
    }
  } else {
    const count = trim === "vents" ? 7 : 2;
    for (let i = 0; i < count; i++) {
      line(0, i / count, 1, i / count, "#00061988", trim === "vents" ? 0.0022 : 0.0008);
    }
    if (trim === "shell" && Math.hypot(d.x-a.x, d.y-a.y) > height * 0.045) {
      line(0.24, 0.06, 0.24, 0.17, "#141726cc", 0.002);
      line(0.36, 0.06, 0.36, 0.17, "#141726cc", 0.002);
    }
    line(0.06,0,0.06,1,"#11152c88",0.0007);
    line(0.11,0,0.11,1,"#ffe7c344",0.0009);
  }
}

/** Running lights are projected from the same hardpoints as the mesh. This
 * pass can breathe with the drive even when the structure itself is cached. */
export function drawRunningLights(ctx: Context, scene: Scene, w: number, h: number, time: number, warp: number) {
  const { kind, phase } = scene.exterior;
  if (kind === "clear") return;
  const { project, pose } = projection(scene, w, h, time);
  const size = h * FOCAL_LENGTH * pose.scale / pose.depth;
  const beat = (0.5 + 0.5 * Math.cos(time * 2.1 + phase)) ** 9;
  const running = (p: Vec3, body: number) => {
    const { x, y } = project(p);
    const r = body * size;
    ctx.globalAlpha = 0.12 + warp * (0.66 + 0.12 * Math.sin(phase + time * 3.5));
    glow(ctx, x, y, r * 1.48, r * 1.48, "#196bff99");
    glow(ctx, x, y, r * 0.6, r * 0.6, "#23dfffdf");
    glow(ctx, x, y, r * 1.8, r * 0.049, "#94fbffb0");
  };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (kind === "nacelle") {
    const front = project(point(0,0,2.94)), rear = project(point(0,0,-3.15));
    const top = project(point(0,0.5,0.85));
    if (front.z < pose.depth) running(point(0,0,2.94), 0.64);
    if (rear.z < pose.depth) running(point(0,0,-3.15), 0.91);
    ctx.globalAlpha = 0.42 + beat * 0.52;
    flare(ctx, top.x, top.y, size * 0.29, "#ff5525");
    ctx.globalAlpha = 0.58 * (1 - warp);
    glow(ctx, top.x, top.y, size * 1.76, size * 0.41, "#ffab6244");
    // The curved housing catches passing blue light from the bow.
    const glint = project(point(0, 0.48, 2.5 * Math.sin(time * 0.93 + phase)));
    ctx.globalAlpha = warp * 0.64;
    ctx.translate(glint.x, glint.y);
    ctx.rotate(Math.atan2(front.y - rear.y, front.x - rear.x));
    glow(ctx, 0, 0, size * 1.9, size * 0.53, "#5faeff56");
    glow(ctx, 0, 0, size * 0.72, size * 0.09, "#acdeff73");
  } else if (kind === "hull") {
    for (const side of [-1, 1]) {
      const p = project(point(side * 0.5, 0.86, -1.3));
      ctx.globalAlpha = 0.26 + beat * 0.74;
      flare(ctx, p.x, p.y, size * 0.24, "#ff6440");
    }
  } else {
    for (const side of [-1, 1]) {
      if (kind === "convoy") running(point(side * 1.05,-0.06,-1.25),0.47);
      else running(point(side * 1.3,-0.05,0.8),0.32);
    }
  }
  ctx.restore();
}
