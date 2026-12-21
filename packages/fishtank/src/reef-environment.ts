import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { addWater, sandHeight } from "./water.js";
import { growReef } from "./habitat.js";

export type ReefObstacle = { center: Vector3; radius: number };
export type ReefEnvironment = {
  obstacles: ReefObstacle[];
  resize(width: number): void;
  update(time: number): void;
};

function seaStar(color: number) {
  const parts: BufferGeometry[] = [new SphereGeometry(0.3, 10, 7).scale(1, 0.41, 1)];
  for (let arm = 0; arm < 5; arm++) {
    const a = (arm * Math.PI * 2) / 5;
    const spike = new CylinderGeometry(0.02, 0.21, 0.91, 8, 4);
    spike
      .rotateZ(-Math.PI / 2 - 0.05)
      .translate(0.5, 0, 0)
      .rotateY(a);
    parts.push(spike);
    for (let j = 1; j < 5; j++) {
      parts.push(new SphereGeometry(0.038, 5, 4).translate(0.12 + j * 0.15, 0.19 - j * 0.032, 0).rotateY(a));
    }
  }
  const shape = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return new Mesh(shape, new MeshStandardMaterial({ color, roughness: 0.68 }));
}

/** A feathered contact shadow, shared by the small residents of the sand. */
function shadow(width: number, depth: number) {
  const mesh = new Mesh(
    new PlaneGeometry(width, depth),
    new ShaderMaterial({
      vertexShader: `varying vec2 q; void main() {
      q = 2. * uv - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
      fragmentShader: `varying vec2 q; void main() {
      gl_FragColor = vec4(0.01,0.08,0.15,0.56 * (1. - smoothstep(0.,1.,dot(q,q))));
    }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function createReefEnvironment(scene: Scene, random: () => number): ReefEnvironment {
  const time = { value: 0 },
    width = { value: 1 };
  scene.add(new HemisphereLight(0xe4fcff, 0x6681ac, 1.64));
  const sun = new DirectionalLight(0xfff3da, 3.25);
  sun.position.set(-3, 7, 4);
  scene.add(sun);
  const rim = new DirectionalLight(0x53efff, 2.3);
  rim.position.set(3, 3, -5);
  scene.add(rim);

  addWater(scene, time, width, random);
  const obstacles = growReef(scene, time, width, random);
  const residents = new Group();
  scene.add(residents);
  const star = seaStar(0xff5921);
  star.position.set(1.33, sandHeight(1.33, 2.47) + 0.05, 2.47);
  star.scale.setScalar(0.43);
  star.rotation.set(0.12, 0.4, 0);
  const base = shadow(1.05, 0.84);
  base.position.copy(star.position);
  base.position.y -= 0.026;
  residents.add(star, base);

  // A pearl-bearing clam opens and closes on the foreground sand.
  const clam = new Group();
  clam.position.set(2.25, -2.42, 1.32);
  clam.rotation.y = -0.35;
  const shellMat = new MeshStandardMaterial({ color: 0xa65ac6, roughness: 0.55, side: DoubleSide });
  function shell() {
    const geo = new SphereGeometry(1, 56, 9, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = geo.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const theta = Math.atan2(p.getZ(i), p.getX(i));
      const ridge = 1 + Math.cos(theta * 14) * 0.045;
      p.setXYZ(
        i,
        p.getX(i) * 0.46 * ridge,
        p.getY(i) * 0.14 * (1 + 0.19 * Math.cos(theta * 14)),
        p.getZ(i) * 0.34 * ridge,
      );
    }
    geo.computeVertexNormals();
    return new Mesh(geo, shellMat);
  }
  const lower = shell();
  lower.rotation.x = Math.PI;
  const lid = new Group();
  lid.position.z = -0.25;
  const upper = shell();
  upper.position.z = 0.25;
  lid.add(upper);
  const pearl = new Mesh(
    new SphereGeometry(0.1, 20, 14),
    new MeshStandardMaterial({
      color: 0xfff1df,
      metalness: 0.28,
      roughness: 0.17,
      emissive: 0x8dcfcf,
      emissiveIntensity: 0.38,
    }),
  );
  pearl.position.y = 0.07;
  clam.add(lower, lid, pearl);
  residents.add(clam);

  // A little sand crab occasionally makes a sideways dash, then settles again.
  const crab = new Group();
  const crabMat = new MeshStandardMaterial({ color: 0xee4716, roughness: 0.49 });
  const darkMat = new MeshStandardMaterial({ color: 0x0c1127, roughness: 0.2 });
  const sphere = new SphereGeometry(1, 12, 8);
  const carapace = new Mesh(sphere, crabMat);
  carapace.scale.set(0.23, 0.12, 0.17);
  carapace.position.y = 0.16;
  crab.add(carapace);
  const legs: Group[] = [],
    pincers: Group[] = [];
  const glint = new MeshStandardMaterial({ emissive: 0xfaffff });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const leg = new Group();
      leg.position.set(side * 0.15, 0.12, (i - 1.5) * 0.075);
      const curve = new CatmullRomCurve3([
        new Vector3(),
        new Vector3(side * 0.16, 0.05, (i - 1.5) * 0.025),
        new Vector3(side * 0.24, -0.105, (i - 1.5) * 0.05),
      ]);
      leg.add(new Mesh(new TubeGeometry(curve, 5, 0.017, 5, false), crabMat));
      crab.add(leg);
      legs.push(leg);
    }
    const eyeStem = new Mesh(new CylinderGeometry(0.013, 0.019, 0.11, 6), crabMat);
    eyeStem.position.set(side * 0.09, 0.29, 0.1);
    const eye = new Mesh(sphere, darkMat);
    eye.scale.setScalar(0.046);
    eye.position.set(side * 0.09, 0.35, 0.1);
    const highlight = new Mesh(sphere, glint);
    highlight.position.copy(eye.position).add(new Vector3(-0.01, 0.021, 0.033));
    highlight.scale.setScalar(0.013);

    const claw = new Group();
    claw.position.set(side * 0.16, 0.14, 0.09);
    const wrist = new Mesh(sphere, crabMat);
    wrist.position.set(side * 0.09, 0.064, 0.051);
    wrist.scale.set(0.13, 0.034, 0.038);
    wrist.rotation.z = side * 0.68;
    const palm = new Mesh(sphere, crabMat);
    palm.position.set(side * 0.169, 0.147, 0.103);
    palm.scale.set(0.098, 0.088, 0.076);
    claw.add(wrist, palm);
    for (const dir of [-1, 1]) {
      const finger = new Mesh(sphere, crabMat);
      finger.scale.set(0.034, 0.078, 0.049);
      finger.position.set(side * (0.169 + dir * 0.059), 0.23, 0.1);
      finger.rotation.z = side * dir * 0.16;
      claw.add(finger);
    }
    pincers.push(claw);
    crab.add(eyeStem, eye, highlight, claw);
  }
  residents.add(crab);
  const underCrab = shadow(1.06, 0.64);
  underCrab.position.y = 0.014;
  crab.add(underCrab);
  const underClam = shadow(1.34, 1.08);
  underClam.position.y = -0.14;
  clam.add(underClam);
  return {
    obstacles,
    resize(factor) {
      width.value = factor;
      const residentSize = 0.42 + factor * 0.58;
      crab.scale.setScalar(residentSize);
      clam.scale.setScalar(residentSize);
      clam.position.x = 2.25 * factor;
      star.position.x = base.position.x = 1.33 * factor;
      star.scale.setScalar(0.43 * residentSize);
      base.scale.setScalar(residentSize);
      star.position.y = sandHeight(1.33 * factor, 2.47) + 0.05;
      base.position.y = star.position.y - 0.026;
      clam.position.y = sandHeight(2.25 * factor, 1.32) + 0.16 * residentSize;
    },
    update(t) {
      time.value = t;
      lid.rotation.x = -0.18 - Math.pow(0.5 + Math.cos(t * 0.38) * 0.5, 2) * 0.76;
      const cycle = t % 24;
      const progress = Math.min(1, Math.max(0, (cycle - 8) / 5));
      const travel = progress * progress * (3 - 2 * progress);
      const direction = Math.floor(t / 24) % 2 ? -1 : 1;
      const x = -0.7 + direction * (travel - 0.5) * 1.8;
      crab.position.set(x * width.value, sandHeight(x * width.value, 1.75) + 0.01, 1.75);
      crab.rotation.y = 0.15 + Math.sin(t * 0.2) * 0.08;
      const wave = Math.max(0, Math.sin(t * 0.72)) ** 5;
      pincers[0].rotation.z = 0.36 + Math.sin(t * 1.2) * 0.12;
      pincers[1].rotation.z = -0.41 + wave * (0.54 + 0.23 * Math.sin(t * 9.0));
      for (let i = 0; i < legs.length; i++) {
        legs[i].rotation.z =
          cycle > 8 && cycle < 13 ? Math.sin(t * 18 + i * 2) * 0.22 : Math.sin(t + i) * 0.025;
      }
    },
  };
}
