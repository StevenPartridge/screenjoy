import {
  pickRandom,
  randomSeed,
  normalizeSpeed,
  SaverElement,
  clamp,
  createRandom,
  seedFrom,
} from "@screenjoy/runtime";
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Fog,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Object3D,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import {
  chooseStep,
  DIRECTIONS,
  EXTENT,
  keyFor,
  openSteps,
  type Point,
} from "./routing.js";
import { FIRST_REACH, planCircuit, type Circuit } from "./connections.js";
import { studio } from "./studio.js";

type PipeSegment = {
  from: Point;
  to: Point;
  color: number;
  bend?: boolean;
  progress: number;
  frame?: Matrix4;
};
type PipeJoint = {
  band: number;
  lens: number;
};
export type PipesMode = "classic" | "single";
export type PipesSeedChangeDetail = { seed: number };

const TAG_NAME = "pipes-saver";
const DEFAULT_SEGMENT_LIMIT = 400;
const MAX_SEGMENTS = 500;
const END_HOLD_SECONDS = 1.25;
const CELEBRATION_HOLD_SECONDS = 4;
const STEPS_PER_SECOND = 1.75;
const FINAL_WAVE_SECONDS = 5;
const JOIN_PAUSE_SECONDS = 1.2;
const COLORS = [0xff3158, 0x00eac4, 0x167cff, 0xff5c0a, 0xffb914, 0x9453ff];
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const instanceHelper = new Object3D();
const instanceColor = new Color();

function orbit(position: Vector3, seconds: number) {
  const azimuth = -1.99 - seconds * 0.036;
  const elevation = 0.32 + 0.15 * Math.sin(seconds * 0.05);
  return position.applyAxisAngle(X_AXIS, -elevation).applyAxisAngle(Y_AXIS, azimuth);
}

function place(mesh: InstancedMesh, index: number, matrix: Matrix4, color: number) {
  mesh.setMatrixAt(index, matrix);
  mesh.instanceMatrix.addUpdateRange?.(index * 16, 16);
  mesh.instanceMatrix.needsUpdate = true;
  // A moving terminal keeps its finish until the next scene.
  if (index < mesh.count) return;
  mesh.setColorAt(index, instanceColor.setHex(COLORS[color]));
  if (mesh.instanceColor) {
    mesh.instanceColor.addUpdateRange?.(index * 3, 3);
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.count = index + 1;
}

export class PipesSaverElement extends SaverElement {
  static observedAttributes = [
    ...SaverElement.gpuAttributes,
    "seed",
    "speed",
    "density",
    "mode",
  ];

  private random = createRandom(95);
  private segments: PipeSegment[] = [];
  private joints: PipeJoint[] = [];
  private occupied = new Set<string>();
  private currentPosition: Point = { x: 0, y: 0, z: 0 };
  private currentDirection = 0;
  private currentColor = 0;
  private activeSegment?: PipeSegment;
  private resetCountdown = -1;
  private fade = 0;
  private complete = false;
  private advancingSeed = false;
  private celebration?: HTMLDivElement;
  private celebrationDetail?: HTMLSpanElement;

  private renderer?: WebGLRenderer;
  private scene?: Scene;
  private camera?: PerspectiveCamera;
  private segmentMesh?: InstancedMesh;
  private jointMesh?: InstancedMesh;
  private segmentGeometry?: CylinderGeometry;
  private jointGeometry?: SphereGeometry;
  private segmentMaterial?: ShaderMaterial;
  private jointMaterial?: ShaderMaterial;
  private bandMesh?: InstancedMesh<LatheGeometry, ShaderMaterial>;
  private circuit?: Circuit;
  private joinIndex = 0;
  private filled = 0;
  private joinPause = 0;
  private run?: InstancedBufferAttribute;
  private lighting?: ReturnType<typeof studio>;
  private travel = 0;
  private view?: Vector3;
  private viewTime = 0;

  constructor() {
    super();

    const shadow = this.shadowRoot;
    if (!shadow) return;

    const style = document.createElement("style");
    style.textContent = `
      :host {
        position: relative;
        container-type: size;
        background: #050711;
      }
      .pipes-celebration {
        position: absolute;
        inset: 0;
        display: grid;
        align-content: center;
        justify-items: center;
        gap: 3cqmin;
        padding: 5cqmin;
        background: radial-gradient(ellipse, #020411ed, #070c23aa 46%, #02031238);
        color: #fff;
        font-family: system-ui, sans-serif;
        text-align: center;
        pointer-events: none;
        overflow-wrap: anywhere;
      }
      .pipes-celebration[hidden] {
        display: none;
      }
      .pipes-celebration::before {
        content: "";
        width: 6cqmin;
        aspect-ratio: 1;
        border-radius: 50%;
        border: .65cqmin solid #ffb752;
        background: radial-gradient(circle, #ffedbe 22%, transparent 28%);
        box-shadow: 0 0 3cqmin #ff610a96, inset 0 0 1.4cqmin #ff610a9c;
      }
      .pipes-celebration strong {
        font-size: min(7.5cqw, 11cqh, 84px);
        font-weight: 900;
        letter-spacing: -.035em;
        word-spacing: .07em;
        line-height: .94;
      }
      .pipes-celebration span {
        color: #9cfff0;
        font: 700 min(3.6cqmin, 20px) ui-monospace, monospace;
        letter-spacing: .1em;
        text-transform: uppercase;
      }
    `;

    const celebration = document.createElement("div");
    celebration.className = "pipes-celebration";
    celebration.hidden = true;
    celebration.setAttribute("role", "status");
    celebration.setAttribute("aria-live", "polite");

    const title = document.createElement("strong");
    title.textContent = "COOLEST SEED FOUND!";
    const detail = document.createElement("span");
    celebration.append(title, detail);
    shadow.append(style, celebration);

    this.celebration = celebration;
    this.celebrationDetail = detail;
  }

  protected get defaultSeed() { return "95"; }

  protected randomSettings(random: () => number) {
    return {
      seed: randomSeed(random),
      speed: pickRandom([0.6, 0.85, 1, 1.35, 1.7], random),
      mode: pickRandom(["classic", "single"], random),
      density: pickRandom([0.6, 0.8, 1, 1.2, 1.4], random),
    };
  }

  get speed(): number {
    return normalizeSpeed(this.getAttribute("speed"), 1);
  }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1)));
  }
  protected get animationStopped() {
    return this.speed === 0;
  }

  get density(): number {
    return clamp(Number(this.getAttribute("density") ?? 1) || 1, 0.5, 1.5);
  }

  set density(value: number | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("density");
      return;
    }
    this.setAttribute("density", String(clamp(Number(value) || 1, 0.5, 1.5)));
  }

  get mode(): PipesMode {
    return this.getAttribute("mode") === "single" ? "single" : "classic";
  }

  set mode(value: PipesMode | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("mode");
      return;
    }
    this.setAttribute("mode", value === "single" ? "single" : "classic");
  }

  regenerate(seed?: string | number) {
    if (seed !== undefined) {
      this.setAttribute("seed", String(seed));
    } else {
      this.setAttribute("seed", String(Math.floor(Math.random() * 99999)));
    }
  }

  protected get resolutionScale() {
    return 1;
  }

  protected get maxCanvasWidth() {
    return 720;
  }

  protected get maxCanvasHeight() {
    return 420;
  }

  private contextLost = (event: Event) => this.unavailable(event);

  protected elementDidConnect() {
    try { this.initializeRenderer(); }
    catch (error) { return this.unavailable(error); }
    this.canvas.addEventListener("webglcontextlost", this.contextLost);
    this.canvasDidResize();
  }

  protected resetScene() {
    const seed = seedFrom(this.seed);
    this.random = createRandom(seed);
    this.segments = [];
    this.joints = [];
    this.occupied = new Set();
    this.activeSegment = undefined;
    this.resetCountdown = -1;
    this.fade = 0;
    this.complete = false;
    this.canvas.style.opacity = "1";
    if (this.celebration) {
      this.celebration.hidden = true;
      this.celebration.style.opacity = "1";
    }
    this.view = undefined;
    this.travel = 0;
    this.viewTime = 0;
    this.currentColor = -1;
    this.circuit = undefined;
    this.joinIndex = 0;
    this.filled = 0;
    this.joinPause = 0;
    if (this.lighting) {
      this.lighting.field.clear();
      this.lighting.setLockAge(-10);
      this.lighting.circuitLength.value = 0;
      this.lighting.front.value = 0;
      this.lighting.light.value.setScalar(0);
      this.lighting.lightB.value.setScalar(0);
      this.lighting.wave.value.set(0, 0, 0, 0);
    }
    if (this.segmentMesh) this.segmentMesh.count = 0;
    if (this.jointMesh) this.jointMesh.count = 0;
    if (this.bandMesh) this.bandMesh.count = 0;
    if (this.mode === "single") {
      this.startPipe();
      this.grow(65.55);
    } else {
      this.startCircuit();
    }
    this.setAnimationSettled(false);
  }

  protected attributeDidChange(name: string) {
    if (name === "seed" && this.advancingSeed) return;
    if (name === "seed" || name === "density" || name === "mode") {
      this.resetScene();
    }
  }

  protected canvasDidResize() {
    if (!this.renderer || !this.camera) return;
    this.renderer.setSize(this.canvasWidth, this.canvasHeight, false);
    this.camera.aspect = this.canvasWidth / this.canvasHeight;
    this.view = undefined;
    const aspect = this.camera.aspect;
    // Keep the ellipse's tightest bend wider than the tube radius.
    const width = Math.min(1.7, Math.pow(Math.max(aspect, 1 / aspect), 0.71));
    this.lighting?.pitch.value.set(width, 1, width);
    if (this.circuit) {
      // Reapply world-space collar offsets after a change in grid spacing.
      for (let k = 0; k <= this.joinIndex; k++) this.positionEnds(this.circuit, k);
    } else {
      this.syncActiveSegment();
    }
  }

  protected elementDidDisconnect() {
    this.canvas.removeEventListener("webglcontextlost", this.contextLost);
    this.segments = [];
    this.joints = [];
    this.occupied.clear();
    this.activeSegment = undefined;
    this.scene?.clear();
    this.segmentMesh?.dispose();
    this.jointMesh?.dispose();
    this.bandMesh?.dispose();
    this.bandMesh?.geometry.dispose();
    this.bandMesh?.material.dispose();
    this.circuit = undefined;
    if (this.lighting) {
      const { field, backdrop, glow, sparks, flash } = this.lighting;
      field.texture.dispose();
      sparks.dispose();
      glow.dispose();
      for (const plane of [backdrop, glow, sparks, flash]) {
        plane.geometry.dispose();
        plane.material.dispose();
      }
    }
    this.lighting = undefined;
    this.bandMesh = undefined;
    this.run = undefined;
    this.segmentGeometry?.dispose();
    this.jointGeometry?.dispose();
    this.segmentMaterial?.dispose();
    this.jointMaterial?.dispose();
    this.renderer?.dispose();
    this.renderer = undefined;
    this.scene = undefined;
    this.camera = undefined;
    this.segmentMesh = undefined;
    this.jointMesh = undefined;
    this.segmentGeometry = undefined;
    this.jointGeometry = undefined;
    this.segmentMaterial = undefined;
    this.jointMaterial = undefined;
    this.canvas.style.opacity = "1";
    if (this.celebration) this.celebration.hidden = true;
  }

  protected updateFrame(deltaSeconds: number) {
    const elapsed = deltaSeconds * this.speed;
    if (elapsed === 0) return;
    if (this.lighting && this.joinIndex > 0) {
      this.lighting.setLockAge(this.lighting.lockAge.value + elapsed);
    }
    if (this.fade < 0) {
      this.fade = Math.min(0, this.fade + deltaSeconds * 1.8);
      this.canvas.style.opacity = String(1 + this.fade);
    }
    if (this.resetCountdown >= 0) {
      if (this.resetCountdown > 0) {
        this.resetCountdown = Math.max(
          0,
          this.resetCountdown - (this.circuit ? elapsed : deltaSeconds),
        );
      } else {
        this.fade += deltaSeconds * 1.35;
        const opacity = String(clamp(1 - this.fade, 0, 1));
        this.canvas.style.opacity = opacity;
        if (this.celebration && !this.celebration.hidden) {
          this.celebration.style.opacity = opacity;
        }
        if (this.fade >= 1) this.advanceSeed();
      }
      return;
    }

    this.travel += elapsed;
    if (this.circuit) this.growCircuit(this.circuit, elapsed * STEPS_PER_SECOND);
    else this.grow(elapsed * STEPS_PER_SECOND);
  }

  private grow(growth: number) {
    while (growth > 0 && this.resetCountdown < 0) {
      if (!this.activeSegment) {
        this.queueNextSegment();
        if (!this.activeSegment) return;
      }

      const remaining = 1 - this.activeSegment.progress;
      if (growth < remaining) {
        this.activeSegment.progress += growth;
        this.syncActiveSegment();
        return;
      }

      this.activeSegment.progress = 1;
      this.syncActiveSegment();
      growth -= remaining;
      this.currentPosition = { ...this.activeSegment.to };
      this.occupied.add(keyFor(this.currentPosition));
      this.activeSegment = undefined;

      if (this.segments.length >= this.segmentLimit) {
        this.completeScene();
        return;
      }
    }
  }

  protected drawFrame() {
    if (!this.renderer || !this.scene || !this.camera || !this.lighting) return;
    this.frameSculpture(this.camera, this.lighting.pitch.value);
    try { this.renderer.render(this.scene, this.camera); }
    catch (error) { this.unavailable(error); }
  }

  private frameSculpture(camera: PerspectiveCamera, pitch: Vector3) {
    camera.position.set(0, 0, 16);
    orbit(camera.position, this.travel);
    camera.lookAt(0, 0, 0);
    // Keep the long axis of the piece along the long edge of the display.
    if (camera.aspect < 1) camera.rotateZ(Math.PI / 2);
    camera.updateMatrixWorld();

    // Project the occupied nodes onto a plane one unit from the lens. Track
    // their silhouette as the camera orbits, easing past new pipe starts.
    let left = Infinity,
      right = -Infinity,
      top = -Infinity,
      bottom = Infinity;
    const p = new Vector3();
    for (const { from, progress } of this.segments) {
      if (progress === 0) continue;
      p.copy(from).multiply(pitch).applyMatrix4(camera.matrixWorldInverse);
      const margin = 0.58 / -p.z;
      const x = p.x / -p.z;
      const y = p.y / -p.z;
      left = Math.min(left, x - margin);
      right = Math.max(right, x + margin);
      bottom = Math.min(bottom, y - margin);
      top = Math.max(top, y + margin);
    }
    const target = new Vector3(
      (left + right) / 2,
      (top + bottom) / 2,
      Math.max(top - bottom, (right - left) / camera.aspect) * 1.06,
    );
    if (!this.view) this.view = target;
    else this.view.lerp(target, 1 - Math.exp(-2.4 * (this.travel - this.viewTime)));
    this.viewTime = this.travel;
    const { x, y, z: height } = this.view;
    const width = height * camera.aspect;
    camera.fov = (360 / Math.PI) * Math.atan(height * 0.5);
    camera.setViewOffset(width, height, x, -y, width, height);
  }

  private get segmentLimit() {
    return Math.min(MAX_SEGMENTS, Math.round(DEFAULT_SEGMENT_LIMIT * this.density));
  }

  private initializeRenderer() {
    if (this.renderer) return;

    const renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: this.powerPreference,
    });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    this.renderer = renderer;
    this.initializeSculpture();
  }

  private initializeSculpture() {
    const scene = new Scene();
    scene.background = new Color(0x030303);
    scene.fog = new Fog(0x030303, 16, 36);

    const camera = new PerspectiveCamera(
      43,
      this.canvasWidth / this.canvasHeight,
      0.1,
      50,
    );

    scene.add(new AmbientLight(0xffffff, 0.45));
    const lighting = studio();
    const segmentGeometry = new CylinderGeometry(0.283, 0.283, 1, 20, 8, true);
    // Elbow, stripe offset, visible start and end along the centerline.
    const run = new InstancedBufferAttribute(new Float32Array(MAX_SEGMENTS * 4), 4);
    run.setUsage(DynamicDrawUsage);
    segmentGeometry.setAttribute("run", run);
    const jointGeometry = new SphereGeometry(
      0.285,
      20,
      5,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    const bandGeometry = new LatheGeometry(
      [
        [0.19, -0.09],
        [0.236, -0.09],
        [0.254, -0.075],
        [0.254, -0.055],
        [0.248, -0.04],
        [0.248, 0.04],
        [0.254, 0.055],
        [0.254, 0.075],
        [0.236, 0.09],
        [0.19, 0.09],
      ].map(([r, h]) => new Vector2(r, h)),
      20,
    );
    const segmentMaterial = lighting.surface("TUBE");
    const jointMaterial = lighting.surface("LENS");
    const segmentMesh = new InstancedMesh(segmentGeometry, segmentMaterial, MAX_SEGMENTS);
    // Classic starts with a pair of terminals per color, Single just one pair.
    const jointMesh = new InstancedMesh(jointGeometry, jointMaterial, 2 * COLORS.length);
    const bandMesh = new InstancedMesh(
      bandGeometry,
      lighting.surface("BAND"),
      2 * COLORS.length + Math.ceil(MAX_SEGMENTS / 4),
    );
    for (const mesh of [segmentMesh, jointMesh, bandMesh]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(mesh);
    }
    scene.add(lighting.backdrop, lighting.glow, lighting.sparks, lighting.flash);
    this.lighting = lighting;
    this.bandMesh = bandMesh;
    this.run = run;
    this.scene = scene;
    this.camera = camera;
    this.segmentMesh = segmentMesh;
    this.jointMesh = jointMesh;
    this.segmentGeometry = segmentGeometry;
    this.jointGeometry = jointGeometry;
    this.segmentMaterial = segmentMaterial;
    this.jointMaterial = jointMaterial;
  }

  private startPipe() {
    const coordinate = () => Math.floor(this.random() * (EXTENT * 2 + 1)) - EXTENT;
    this.currentPosition = { x: coordinate(), y: coordinate(), z: coordinate() };
    this.currentDirection = Math.floor(this.random() * DIRECTIONS.length);
    this.currentColor = Math.floor(this.random() * COLORS.length);
    this.occupied.add(keyFor(this.currentPosition));
  }

  private queueNextSegment() {
    if (this.resetCountdown >= 0) return;

    const candidates = openSteps(
      this.currentPosition,
      this.occupied,
      this.currentDirection ^ 1,
    );
    if (!candidates.length) {
      this.beginEndState(END_HOLD_SECONDS);
      return;
    }
    const choice = chooseStep(
      candidates,
      this.occupied,
      this.currentDirection,
      this.random,
    );
    this.currentDirection = choice.direction;
    const segment: PipeSegment = {
      from: { ...this.currentPosition },
      to: choice.target,
      color: this.currentColor,
      progress: 0,
    };
    this.segments.push(segment);
    this.activeSegment = segment;
  }

  private syncActiveSegment() {
    const segment = this.activeSegment;
    if (!segment || !this.segmentMesh) return;
    const { from, color, progress } = segment;
    const index = this.segments.length - 1;
    const first = index === 0;
    if (!segment.frame) {
      const previous = first ? undefined : this.segments[index - 1];
      const incoming = this.prepareSegment(index, previous, index);
      if (first) {
        const band = this.bandMesh?.count ?? 0;
        const lens = this.joints.length;
        this.joints.push({ band, lens }, { band: band + 1, lens: lens + 1 });
      } else if (index % 4 === 0 && this.bandMesh) {
        // Leave a compression ring behind the travelling cutter.
        const seam = new Vector3().copy(from).addScaledVector(incoming, -0.5);
        this.fitJoint({ band: this.bandMesh.count, lens: -1 }, seam, incoming, color);
      }
    }

    const lighting = this.lighting;
    if (!lighting) return;
    if (progress === 1) this.shadeSegment(segment, first);
    const t = progress - 0.035 * Math.sin(progress * Math.PI * 2);
    lighting.front.value = index + t;
    const tip = this.pointAt(segment, t, first, lighting.tip.value);
    const direction = this.tangent(segment, t);
    const launch = first ? Math.min(1, t * 1.75) : 1;
    if (first) {
      const start = this.joints[this.joints.length - 2];
      this.fitJoint(
        start,
        new Vector3().copy(from),
        direction.clone().negate(),
        color,
        launch,
      );
    }
    this.fitJoint(this.joints[this.joints.length - 1], tip, direction, color, launch);
    instanceColor.setHex(COLORS[color]);
    lighting.light.value
      .set(instanceColor.r, instanceColor.g, instanceColor.b)
      .addScalar(0.32)
      .multiplyScalar(launch);
  }

  // Local +Y enters the node. For elbows, +X leaves it. The sweep starts
  // and ends at edge midpoints, so neighboring pieces share a tangent.
  private prepareSegment(
    index: number,
    previous: PipeSegment | undefined,
    offset: number,
  ) {
    const segment = this.segments[index];
    const { from, to, color, progress } = segment;
    const outgoing = new Vector3().subVectors(to, from);
    const incoming = previous ? new Vector3().subVectors(from, previous.from) : outgoing;
    segment.bend = !incoming.equals(outgoing);
    const frame = new Matrix4();
    if (segment.bend) {
      frame.makeBasis(outgoing, incoming, new Vector3().crossVectors(outgoing, incoming));
    } else {
      frame.makeRotationFromQuaternion(
        instanceHelper.quaternion.setFromUnitVectors(Y_AXIS, outgoing),
      );
    }
    frame.setPosition(from.x, from.y, from.z);
    segment.frame = frame;
    if (this.run) {
      this.run.setXYZW(index, Number(segment.bend), offset, 0, progress);
      this.run.addUpdateRange(index * 4, 4);
      this.run.needsUpdate = true;
    }
    if (this.segmentMesh) place(this.segmentMesh, index, frame, color);
    return incoming;
  }

  private pointAt(
    segment: PipeSegment,
    t: number,
    first = false,
    position = new Vector3(),
  ) {
    if (segment.bend) {
      const a = (t * Math.PI) / 2;
      position.set(0.5 - 0.5 * Math.cos(a), -0.5 + 0.5 * Math.sin(a), 0);
    } else {
      position.set(0, first ? t * 0.5 : t - 0.5, 0);
    }
    return position.applyMatrix4(segment.frame!);
  }

  private tangent(segment: PipeSegment, t: number) {
    const angle = segment.bend ? (t * Math.PI) / 2 : 0;
    return new Vector3(Math.sin(angle), Math.cos(angle), 0)
      .transformDirection(segment.frame!)
      .multiply(this.lighting!.pitch.value)
      .normalize();
  }

  private shadeSegment(segment: PipeSegment, first = false) {
    const field = this.lighting?.field;
    field?.add(this.pointAt(segment, 0.25, first));
    field?.add(this.pointAt(segment, 0.75, first));
  }

  private startCircuit() {
    const eye = orbit(new Vector3(0, 0, 1), FIRST_REACH / STEPS_PER_SECOND);
    const circuit = planCircuit(this.segmentLimit, this.random, eye, COLORS.length);
    this.circuit = circuit;
    const { path, joins } = circuit;
    // Alternate warm and cool enamel so each seam has a clear color change.
    const palettes = [
      [0, 3, 4],
      [1, 2, 5],
    ];
    if (this.random() < 0.5) palettes.reverse();
    if (this.lighting) this.lighting.circuitLength.value = path.length;
    for (const [k, join] of joins.entries()) {
      const palette = palettes[k % 2];
      const [color] = palette.splice(Math.floor(this.random() * palette.length), 1);
      const next = joins[(k + 1) % joins.length];
      const end = next.index || path.length;
      for (let i = join.index; i < end; i++) {
        const visible = i >= join.index + join.reach && i < end - next.reach;
        this.segments.push({
          from: path[i],
          to: path[(i + 1) % path.length],
          color,
          progress: Number(visible),
        });
      }
      // Consume pairs from the end of the lens buffer as the gaps close.
      const slot = 2 * k;
      this.joints.push({ band: slot, lens: slot }, { band: slot + 1, lens: slot + 1 });
    }
    for (const i of this.segments.keys()) {
      this.prepareSegment(i, this.segments.at(i - 1), i + 4);
    }
    for (let k = joins.length - 1; k >= 0; k--) this.positionEnds(circuit, k);
    for (const [i, segment] of this.segments.entries()) {
      if (segment.progress) this.finishCell(i, true);
    }
  }

  private finishCell(index: number, opening = false) {
    const segment = this.segments[index];
    this.shadeSegment(segment);
    if (!this.bandMesh) return;
    // Add a ring only once both neighbors are present.
    for (const i of [index, (index + 1) % this.segments.length]) {
      const before = this.segments.at(i - 1)!;
      const after = this.segments[i];
      if (i % 4 || before.color !== after.color || !before.progress || !after.progress)
        continue;
      if (opening && i !== index) continue;
      this.fitJoint(
        { band: this.bandMesh.count, lens: -1 },
        this.pointAt(after, 0),
        this.tangent(after, 0),
        after.color,
      );
    }
  }

  private growCircuit(circuit: Circuit, growth: number) {
    const { joins, path } = circuit;
    const n = path.length;
    while (growth > 0 && this.joinIndex < joins.length) {
      if (this.joinPause > 0) {
        const wait = Math.min(this.joinPause, growth);
        this.joinPause -= wait;
        growth -= wait;
        if (!growth) break;
      }
      const { index, reach } = joins[this.joinIndex];
      const step = Math.floor(this.filled);
      const used = Math.min(growth, step + 1 - this.filled);
      this.filled += used;
      growth -= used;
      const t = this.filled - step;
      const left = (index - reach + step + n) % n;
      const right = index + reach - step - 1;
      for (const i of [left, right]) {
        this.segments[i].progress = t;
        if (this.run) {
          this.run.setZ(i, i === left ? 0 : 1 - t);
          this.run.setW(i, i === left ? t : 1);
          this.run.addUpdateRange(i * 4 + 2, 2);
          this.run.needsUpdate = true;
        }
        if (t === 1) this.finishCell(i);
      }
      if (this.filled < reach) continue;

      this.positionEnds(circuit);
      if (this.jointMesh) this.jointMesh.count -= 2;
      this.joinIndex++;
      this.filled = 0;
      const done = this.joinIndex === joins.length;
      if (this.lighting) {
        const light = this.lighting;
        light.setLockAge(growth / STEPS_PER_SECOND);
        light.lockPoint.value.copy(light.tip.value);
        // Joined colors form one arc across index zero. Bound each wave
        // at the next open end until the last connection closes the loop.
        const last = joins[joins.length - 1];
        const next = joins[this.joinIndex];
        const left = done ? n / 2 : index + n - last.index - last.reach;
        const right = done ? n / 2 : next.index - next.reach - index;
        light.wave.value.set(
          index,
          left,
          right,
          done ? n / (2 * FINAL_WAVE_SECONDS) : 10,
        );
        light.light.value.setScalar(0);
        light.lightB.value.setScalar(0);
      }
      if (done) this.beginEndState(FINAL_WAVE_SECONDS + 1);
      else this.joinPause = JOIN_PAUSE_SECONDS * STEPS_PER_SECOND;
    }
    if (this.lighting) this.lighting.front.value = this.travel * STEPS_PER_SECOND;
    this.positionEnds(circuit);
  }

  private positionEnds(circuit: Circuit, k = this.joinIndex) {
    const { lighting } = this;
    const join = circuit.joins[k];
    const active = k === this.joinIndex;
    if (!lighting || !join || (active && this.joinPause > 0)) return;
    const filled = k < this.joinIndex ? join.reach : active ? this.filled : 0;
    const step = Math.min(Math.floor(filled), join.reach - 1);
    const t = filled - step;
    const gap = join.reach - step;
    const slot = 2 * (circuit.joins.length - 1 - k);
    const dock = clamp(1 - (join.reach - filled) * 3, 0, 1);
    for (const side of [0, 1]) {
      const i = side ? join.index + gap - 1 : join.index - gap;
      const segment = this.segments.at(i)!;
      const u = side ? 1 - t : t;
      const tip = this.pointAt(segment, u);
      const axis = this.tangent(segment, u);
      if (side) axis.negate();
      if (active) {
        (side ? lighting.tipB : lighting.tip).value.copy(tip);
        instanceColor.setHex(COLORS[segment.color]);
        (side ? lighting.lightB : lighting.light).value
          .set(instanceColor.r, instanceColor.g, instanceColor.b)
          .addScalar(0.32)
          .multiplyScalar(k === 0 ? 1 : Math.min(1, filled * 2));
      }
      // Slide the collars back onto their own enamel as the faces touch.
      tip.addScaledVector(axis.clone().divide(lighting.pitch.value), -0.138 * dock);
      this.fitJoint(this.joints[slot + side], tip, axis, segment.color, 1, dock);
    }
  }

  private fitJoint(
    joint: PipeJoint,
    point: Vector3,
    axis: Vector3,
    color: number,
    launch = 1,
    dock = 0,
  ) {
    const helper = instanceHelper;
    helper.quaternion.setFromUnitVectors(Y_AXIS, axis);
    helper.position.copy(point);
    helper.scale.set(1.3, joint.lens < 0 ? 0.84 : 1.53, 1.3).multiplyScalar(launch);
    helper.updateMatrix();
    if (this.bandMesh) place(this.bandMesh, joint.band, helper.matrix, color);
    if (joint.lens < 0 || dock === 1 || !this.jointMesh) return;
    helper.scale.set(1, 0.32 - 0.12 * dock, 1).multiplyScalar(launch);
    helper.updateMatrix();
    place(this.jointMesh, joint.lens, helper.matrix, color);
  }

  private completeScene() {
    this.activeSegment = undefined;
    this.complete = true;
    this.resetCountdown = CELEBRATION_HOLD_SECONDS;
    this.fade = 0;
    if (this.celebration) {
      this.celebration.hidden = false;
      this.celebration.style.opacity = "1";
    }
    if (this.celebrationDetail) {
      const seed = this.seed;
      this.celebrationDetail.textContent = `Seed ${seed} went the distance`;
    }
    this.setAnimationSettled(false);
  }

  private beginEndState(holdSeconds: number) {
    this.activeSegment = undefined;
    this.complete = false;
    this.resetCountdown = holdSeconds;
    this.fade = 0;
    this.setAnimationSettled(false);
  }

  private advanceSeed() {
    const currentValue = this.seed;
    const numericSeed = Number(currentValue);
    const nextSeed =
      (Number.isFinite(numericSeed) ? Math.trunc(numericSeed) : seedFrom(currentValue)) +
      1;

    this.advancingSeed = true;
    try {
      this.setAttribute("seed", String(nextSeed));
    } finally {
      this.advancingSeed = false;
    }

    this.resetScene();
    // Only auto-advances fade in. Fresh, paused and reduced-motion mounts
    // display the complete opening frame immediately.
    this.fade = -1;
    this.canvas.style.opacity = "0";
    if (typeof CustomEvent !== "undefined" && typeof this.dispatchEvent === "function") {
      this.dispatchEvent(
        new CustomEvent<PipesSeedChangeDetail>("seedchange", {
          bubbles: true,
          composed: true,
          detail: { seed: nextSeed },
        }),
      );
    }
  }
}

export function registerPipesSaver() {
  if (
    typeof window === "undefined" ||
    typeof customElements === "undefined" ||
    customElements.get(TAG_NAME)
  ) {
    return;
  }
  customElements.define(TAG_NAME, PipesSaverElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "pipes-saver": PipesSaverElement;
  }
}
