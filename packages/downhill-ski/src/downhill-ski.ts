import { pickRandom, randomSeed, normalizeSpeed, CanvasSaverElement, clamp, createRandom, seedFrom } from "@screenjoy/runtime";

import { gondolas, panorama, piste, rush, Slope } from "./alpine.js";
import { hud, results } from "./hud.js";
import { gold, line, noise, oval, poly } from "./paint.js";
import * as sprites from "./sprites.js";

export type SkiMode = "free-ride" | "slalom" | "freestyle" | "tree-slalom";

type ObstacleType =
  "tree" | "bare-tree" | "rock" | "stump" | "mogul" | "ramp" | "skier" | "dog" | "gate-left" | "gate-right";

type Obstacle = {
  type: ObstacleType;
  x: number;
  y: number;
  radius: number;
  phase: number;
  passed?: boolean;
  contactAt?: number;
  pair?: number;
};

const TAG_NAME = "downhill-ski";
const BASE_DOWNHILL_SPEED = 23;
const THROTTLE_SPEED_RANGE = 7;
const JUMP_GRAVITY = 18;
const MANUAL_JUMP_VELOCITY = 14.5;
const RAMP_JUMP_VELOCITY = 18;
const MOGUL_JUMP_VELOCITY = 10.5;
const TURN = 2 * Math.PI;
const TRICK_WINDOW_END = 0.65;
const LANDING_SETTLE = 0.12;
const TAKEOFF_ASSIST = 0.5;
const LANDING_GRACE = 0.18;
const MANUAL_CLEARANCE = 0.75;
const CONTACT_GRACE = 0.16;
const CONTACT_LIMIT = 1.4;
const SKIER_SPEED = 7.5;
const DOG_SPEED = 4.5;
const AUTO_RESTART_DELAY = 10;
const COURSE_LOOKAHEAD = 124;
const MODES: SkiMode[] = ["free-ride", "slalom", "freestyle", "tree-slalom"];
const MODE_LABELS: Record<SkiMode, string> = {
  "free-ride": "Free ride",
  slalom: "Slalom",
  freestyle: "Freestyle",
  "tree-slalom": "Tree slalom",
};

export class DownhillSkiElement extends CanvasSaverElement {
  static observedAttributes = [...CanvasSaverElement.observedAttributes, "seed", "speed", "mode"];

  private random = createRandom(1);
  private obstacles: Obstacle[] = [];
  private woods: { y: number; left: number; right: number }[] = [];
  private view!: Slope;
  private pine?: HTMLCanvasElement;
  private skyline?: HTMLCanvasElement;
  private impact = 0;
  private message = "";
  private messageTime = 0;
  private penalty = false;
  private nextKicker = 30;
  private courseX = 0;
  private generatedTo = 0;
  private nextGateAt = 34;
  private gatePair = 0;
  private nextGateSide = -1;
  private keys = new Set<string>();
  private playerX = 0;
  private distance = 0;
  private heading = 0;
  private targetHeading = 0;
  private throttle = 0;
  private runSeconds = 0;
  private score = 0;
  private gates = 0;
  private missedGates = 0;
  private jumpHeight = 0;
  private jumpVelocity = 0;
  private spin = 0;
  private targetSpin = 0;
  private takeoffAt = -Infinity;
  private landedAt = -Infinity;
  private jumpQueued = false;
  private jumpControl = "SPACE";
  private crashTimer = 0;
  private invulnerableTimer = 0;
  private introTimer = 4.8;
  private gameOver = false;
  private yetiActive = false;
  private yetiX = 0;
  private yetiY = 0;
  private pointerActive = false;
  private pointerControlEnabled = false;
  private lastInputAt = -10;
  private restartCountdown = 0;
  private best = 0;
  private sessionBests?: Map<SkiMode, number>;
  private tracks: { x: number; y: number; angle: number; start: boolean }[] = [];
  private nextTrackAt = 0;
  private trackStart = true;

  constructor() {
    super();
    this.canvas.style.touchAction = "none";
  }

  protected randomSettings() {
    return {
      seed: randomSeed(),
      speed: pickRandom([0.8, 0.9, 1, 1.1, 1.2]),
      mode: pickRandom(MODES),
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

  get mode(): SkiMode {
    const value = this.getAttribute("mode") as SkiMode | null;
    return value && MODES.includes(value) ? value : "free-ride";
  }

  set mode(value: SkiMode | string | null | undefined) {
    if (!value || !MODES.includes(value as SkiMode)) {
      this.removeAttribute("mode");
      return;
    }
    this.setAttribute("mode", value);
  }

  restart(seed?: string | number) {
    if (seed !== undefined) this.setAttribute("seed", String(seed));
    this.resetScene();
    this.requestDraw();
  }

  protected get resolutionScale() {
    return 1.5;
  }

  protected get maxCanvasWidth() {
    return 1440;
  }

  protected get maxCanvasHeight() {
    return 900;
  }

  protected elementDidConnect() {
    this.removeAttribute("aria-hidden");
    this.setAttribute("role", "application");
    this.setAttribute(
      "aria-label",
      "Powder Run autoplays by default. Click or tap to take control. Use arrow keys, mouse, or touch to steer. Press Space to jump, again to double, or just before landing to jump again. R restarts.",
    );
    if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    this.addEventListener("blur", this.releaseControls);
    this.addEventListener("keydown", this.handleKeyDown);
    this.addEventListener("keyup", this.handleKeyUp);
    this.addEventListener("pointerdown", this.handlePointerDown);
    this.addEventListener("pointermove", this.handlePointerMove);
    this.addEventListener("pointerup", this.handlePointerUp);
    this.addEventListener("pointercancel", this.handlePointerUp);
    this.addEventListener("contextmenu", this.preventContextMenu);
  }

  protected elementDidDisconnect() {
    this.removeEventListener("blur", this.releaseControls);
    this.removeEventListener("keydown", this.handleKeyDown);
    this.removeEventListener("keyup", this.handleKeyUp);
    this.removeEventListener("pointerdown", this.handlePointerDown);
    this.removeEventListener("pointermove", this.handlePointerMove);
    this.removeEventListener("pointerup", this.handlePointerUp);
    this.removeEventListener("pointercancel", this.handlePointerUp);
    this.removeEventListener("contextmenu", this.preventContextMenu);
    this.releaseControls();
    this.pine = undefined;
    this.skyline = undefined;
  }

  private releaseControls = () => {
    this.keys.clear();
    this.jumpQueued = false;
    this.pointerActive = false;
    this.pointerControlEnabled = false;
  };

  protected attributeDidChange(name: string) {
    if (name === "mode") this.skyline = undefined;
    if (name === "seed" || name === "mode") this.resetScene();
  }

  protected canvasDidResize() {
    this.skyline = undefined;
  }

  protected resetScene() {
    this.random = createRandom(seedFrom(`${this.getAttribute("seed") ?? "1991"}:${this.mode}`));
    this.obstacles = [];
    this.woods = [];
    this.keys.clear();
    // A run starts already moving, including on the reduced-motion frame.
    this.tracks = [];
    for (let y = -11; y <= 0; y++) {
      this.tracks.push({ x: y * y * 0.034, y, angle: Math.atan(y * 0.068), start: y === -11 });
    }
    this.nextTrackAt = 0;
    this.trackStart = false;
    this.impact = 0;
    this.messageTime = 0;
    this.nextKicker = 30;
    this.courseX = 0;
    this.generatedTo = 0;
    this.nextGateAt = 34;
    this.gatePair = 0;
    this.nextGateSide = -1;
    this.playerX = 0;
    this.distance = 0;
    this.heading = 0;
    this.targetHeading = 0;
    this.throttle = 0;
    this.runSeconds = 0;
    this.score = 0;
    this.gates = 0;
    this.missedGates = 0;
    this.jumpHeight = 0;
    this.jumpVelocity = 0;
    this.spin = 0;
    this.targetSpin = 0;
    this.takeoffAt = -Infinity;
    this.landedAt = -Infinity;
    this.jumpQueued = false;
    this.jumpControl = "SPACE";
    this.crashTimer = 0;
    this.invulnerableTimer = 0;
    this.introTimer = 4.8;
    this.gameOver = false;
    this.yetiActive = false;
    this.yetiX = 0;
    this.yetiY = 0;
    this.pointerActive = false;
    this.pointerControlEnabled = false;
    this.lastInputAt = -10;
    this.restartCountdown = 0;
    this.updateBest(0);
    this.addObstacle("tree", -18, -3, 2.6);
    this.addObstacle("tree", 23, 2, 2.6);
    this.addObstacle("tree", -36, -6, 2.6);
    this.addObstacle("tree", 35, -7, 2.6);
    this.addObstacle("tree", -27, 1, 2.6);
    this.generateCourse(COURSE_LOOKAHEAD);
  }

  private updateBest(score: number) {
    const mode = this.mode;
    const key = `screenjoy:powder-run:${mode}`;
    const records = this.sessionBests ??= new Map();
    this.best = Math.max(records.get(mode) ?? 0, score);
    try {
      // A second tab can raise the record while this run is in progress.
      const raw = localStorage.getItem(key);
      const stored = raw && /^\d+$/.test(raw) ? Number(raw) : 0;
      const previous = Number.isSafeInteger(stored) ? stored : 0;
      this.best = Math.max(this.best, previous);
      if (score > previous) localStorage.setItem(key, String(this.best));
    } catch {
      // The element keeps its records across restarts even if storage is blocked.
    }
    records.set(mode, this.best);
  }

  private saveBest() {
    const score = Math.floor(this.score);
    if (Number.isSafeInteger(score) && score > this.best) this.updateBest(score);
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (
      !["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s", " ", "r", "enter"].includes(
        key,
      )
    )
      return;
    event.preventDefault();
    if (key === "r" || (this.gameOver && (key === "enter" || key === " "))) {
      this.restart();
      return;
    }
    this.jumpControl = "SPACE";
    if (this.autoplaying) this.targetHeading = 0;
    if (key === " " && !event.repeat) this.tryJump();
    this.keys.add(key);
    this.noteInput();
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (!this.keys.delete(key)) return;
    this.noteInput();
    if (["a", "d", "arrowleft", "arrowright"].includes(key)) this.targetHeading = 0;
  };

  private handlePointerDown = (event: PointerEvent) => {
    event.preventDefault();
    this.focus({ preventScroll: true });
    if (this.gameOver) {
      this.restart();
      return;
    }
    this.pointerControlEnabled = true;
    this.pointerActive = true;
    this.setPointerCapture?.(event.pointerId);
    this.updatePointerControl(event);
    this.tryJump();
  };

  private handlePointerMove = (event: PointerEvent) => {
    if (!this.shouldAcceptPointerMove(event.pointerType)) return;
    this.updatePointerControl(event);
  };

  private handlePointerUp = (event: PointerEvent) => {
    if (this.pointerActive) this.noteInput();
    this.pointerActive = false;
    if (event.pointerType === "touch") this.targetHeading = 0;
    if (this.hasPointerCapture?.(event.pointerId)) {
      this.releasePointerCapture(event.pointerId);
    }
  };

  private preventContextMenu = (event: Event) => {
    event.preventDefault();
  };

  private shouldAcceptPointerMove(pointerType: string) {
    return this.pointerControlEnabled && (pointerType !== "touch" || this.pointerActive);
  }

  private updatePointerControl(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const horizontal = (event.clientX - rect.left) / rect.width;
    const vertical = (event.clientY - rect.top) / rect.height;
    this.jumpControl = "TAP";
    this.targetHeading = clamp((horizontal - 0.5) * 2.2, -1.08, 1.08);
    this.throttle = clamp((vertical - 0.48) * 2.4, -1, 1);
    this.noteInput();
  }

  private noteInput() {
    this.lastInputAt = this.runSeconds;
    this.introTimer = 0;
  }

  private get airborne() {
    return this.jumpHeight > 0 || this.jumpVelocity > 0;
  }

  // Positive root of h + vt - gt²/2 = 0, in simulation seconds. The hint
  // and the input handler share this clock, even if the frame rate changes.
  private get timeToLand() {
    const v = this.jumpVelocity;
    return (v + Math.sqrt(v * v + 2 * JUMP_GRAVITY * this.jumpHeight)) / JUMP_GRAVITY;
  }

  private tryJump() {
    if (this.gameOver) return;
    if (this.crashTimer > 0) {
      if (this.crashTimer <= 0.35) this.jumpQueued = true;
      return;
    }
    if (this.airborne && this.timeToLand < TRICK_WINDOW_END) {
      this.jumpQueued = true;
      return;
    }
    if (!this.airborne) {
      this.jumpVelocity = MANUAL_JUMP_VELOCITY;
      this.takeoffAt = this.runSeconds;
      this.jumpQueued = false;
    }
    // Steering in the opposite direction shouldn't undo a committed trick.
    if (this.targetSpin) {
      this.targetSpin = Math.sign(this.targetSpin) * 2 * TURN;
    } else {
      const left = this.keys.has("arrowleft") || this.keys.has("a");
      const right = this.keys.has("arrowright") || this.keys.has("d");
      this.targetSpin = left || (!right && (this.targetHeading || this.heading) < 0) ? -TURN : TURN;
    }
  }

  private addObstacle(type: ObstacleType, x: number, y: number, radius: number, pair?: number) {
    this.obstacles.push({
      type,
      x,
      y,
      radius,
      phase: this.random() * Math.PI * 2,
      pair,
    });
  }

  private get gateHalfWidth() {
    return this.mode === "tree-slalom" ? 6.2 : 7.5;
  }

  private generateGate(y: number) {
    this.gatePair += 1;
    const openingCenter = this.courseX + this.nextGateSide * (9 + this.random() * 5);
    const openingHalfWidth = this.gateHalfWidth;
    this.addObstacle("gate-left", openingCenter - openingHalfWidth, y, 1.1, this.gatePair);
    this.addObstacle("gate-right", openingCenter + openingHalfWidth, y, 1.1, this.gatePair);
    this.nextGateSide *= -1;
    this.nextGateAt += this.mode === "tree-slalom" ? 24 : 29;
  }

  private generateCourse(targetDistance: number) {
    const mode = this.mode;
    const race = mode === "slalom" || mode === "tree-slalom";
    while (this.generatedTo < targetDistance) {
      this.generatedTo += 7 + this.random() * 4;
      const y = this.generatedTo;
      // Let the corridor follow long traverses without moving gates once visible.
      // Bound lateral lag too, so an uninterrupted traverse never grows an
      // ever-wider strip of forest between the player and newly seeded rows.
      const lag = (this.playerX - this.courseX) * 0.91;
      this.courseX = this.playerX - clamp(lag, -45, 45);
      this.woods.push({ y, left: this.courseX - 94, right: this.courseX + 94 });
      for (const side of [-1, 1]) {
        const edge = mode === "tree-slalom" ? 21 : 23;
        const x = this.courseX + side * (edge + this.random() * 19);
        this.addObstacle("tree", x, y, 2.6);
        this.addObstacle("tree", x + side * (8 + this.random() * 23), y + 4, 2.6);
        if (this.random() < 0.65) {
          this.addObstacle("tree", x + side * (23 + this.random() * 32), y + 2, 2.6);
        }
      }
      if (race && y >= this.nextGateAt) {
        this.generateGate(y);
        continue;
      }
      if (!race && y >= this.nextKicker) {
        this.addObstacle("ramp", this.courseX + this.nextGateSide * (7 + this.random() * 8), y, 3.5);
        this.nextGateSide *= -1;
        this.nextKicker += mode === "freestyle" ? 55 + this.random() * 12 : 115 + this.random() * 75;
        continue;
      }
      if (race) {
        // Keep the inside of each S-turn open.
        if (mode === "tree-slalom" || this.random() < 0.35) {
          this.addObstacle("tree", this.courseX - this.nextGateSide * (15 + this.random() * 8), y, 2.6);
        }
        continue;
      }
      if (y < 18 || this.nextKicker - y < 12 || this.random() > (mode === "freestyle" ? 0.42 : 0.77))
        continue;
      const x = this.courseX + (this.random() - 0.5) * 44;
      const roll = this.random();
      if (mode === "freestyle" && Math.abs(x - this.courseX) < 9) this.addObstacle("mogul", x, y, 2.3);
      else if (roll < 0.31) this.addObstacle("tree", x, y, 2.6);
      else if (roll < 0.41) this.addObstacle("bare-tree", x, y, 2.4);
      else if (roll < 0.6) this.addObstacle("rock", x, y, 2.1);
      else if (roll < 0.7) this.addObstacle("stump", x, y, 1.8);
      else if (roll < 0.8) this.addObstacle("mogul", x, y, 2.3);
      else if (roll < 0.9) this.addObstacle("skier", x, y, 2);
      else this.addObstacle("dog", x, y, 1.7);
    }
    this.extendWoods();
  }

  // Fill in the backcountry if the skier traverses beyond the marked run.
  // Sampling by position keeps it independent of the seeded course sequence.
  private extendWoods() {
    while (this.woods.length && this.woods[0].y < this.distance - 16) this.woods.shift();
    for (const row of this.woods) {
      while (row.left > this.playerX - 76) {
        this.addPine(row.left, row.y);
        row.left -= 26;
      }
      while (row.right < this.playerX + 76) {
        this.addPine(row.right, row.y);
        row.right += 26;
      }
    }
  }

  private addPine(edge: number, y: number) {
    const phase = noise(edge, y) * Math.PI * 2;
    const x = edge + 9 * Math.sin(phase);
    this.obstacles.push({ type: "tree", x, y, radius: 2.6, phase });
  }

  private get autoplaying() {
    return !this.pointerActive && !this.keys.size && this.runSeconds - this.lastInputAt >= 4.5;
  }

  private updateAutopilot() {
    if (!this.autoplaying) return;
    const race = this.mode === "slalom" || this.mode === "tree-slalom";
    const target = this.obstacles.find(
      (o) => !o.passed && o.y > this.distance && o.type === (race ? "gate-left" : "ramp"),
    );
    let dx = 13 * Math.sin((this.distance + 14) / 20) - this.playerX;
    let ahead = 14;
    if (target && target.y - this.distance < 48) {
      dx = target.x - this.playerX + (race ? this.gateHalfWidth : 0);
      ahead = Math.max(6, target.y - this.distance - 4);
    }
    const slope = clamp(dx / ahead, -1.25, 1.25);
    this.targetHeading = Math.atan(slope / 1.25);
    this.throttle = 0.14 + Math.cos(this.distance / 19) * 0.26;
    if (race || this.jumpHeight || this.jumpVelocity) return;
    // Vault obstacles that cut across our line. Never jump a takeoff.
    for (const o of this.obstacles) {
      if (o.passed || o.type.startsWith("gate") || o.type === "ramp" || o.type === "mogul") continue;
      const dy = o.y - this.distance;
      if (dy < 4 || dy > 12 * Math.min(2, this.speed)) continue;
      if (Math.abs(o.x - this.playerX - slope * dy) < o.radius + 2.5) {
        this.tryJump();
        break;
      }
    }
  }

  private announce(message: string, penalty = false) {
    this.message = message;
    this.messageTime = 1.05;
    this.penalty = penalty;
  }

  private checkGates() {
    const passedPairs = new Set<number>();
    for (const obstacle of this.obstacles) {
      if (obstacle.pair === undefined || obstacle.passed || obstacle.y > this.distance) {
        continue;
      }
      passedPairs.add(obstacle.pair);
    }

    for (const pair of passedPairs) {
      const posts = this.obstacles.filter((obstacle) => obstacle.pair === pair);
      if (posts.some((post) => post.passed)) continue;
      const left = posts.find((post) => post.type === "gate-left");
      const right = posts.find((post) => post.type === "gate-right");
      if (!left || !right) continue;
      const madeGate = this.playerX > left.x && this.playerX < right.x;
      if (madeGate) {
        this.gates += 1;
        const points = 250 + this.gates * 15;
        this.score += points;
        this.announce(`GATE  ${pair}   +${points}`);
      } else {
        this.missedGates += 1;
        this.announce("MISSED   −100", true);
        this.score = Math.max(0, this.score - 100);
      }
      left.passed = true;
      right.passed = true;
    }
  }

  private crash(obstacle?: Obstacle) {
    if (this.invulnerableTimer > 0 || this.crashTimer > 0 || this.gameOver) {
      return;
    }
    this.crashTimer = 1.35;
    this.impact = 1;
    this.announce("WIPEOUT   −125", true);
    this.invulnerableTimer = 2.2;
    this.jumpHeight = 0;
    this.jumpVelocity = 0;
    this.spin = 0;
    this.targetSpin = 0;
    this.jumpQueued = false;
    this.score = Math.max(0, this.score - 125);
    if (obstacle) obstacle.passed = true;
  }

  private advanceJump(dt: number) {
    // Spend the remaining arc on the rotations the player requested, leaving
    // a short upright glide before contact. Integrate the same parabola used
    // by timeToLand so a low-fps frame cannot turn a double into a wipeout.
    if (dt <= 0) return;
    const remaining = this.timeToLand;
    const fraction = dt / Math.max(dt, remaining - LANDING_SETTLE);
    this.spin += (this.targetSpin - this.spin) * fraction;
    this.jumpHeight += (this.jumpVelocity - (JUMP_GRAVITY * dt) / 2) * dt;
    this.jumpVelocity -= JUMP_GRAVITY * dt;
    if (this.jumpHeight > 0) return;

    this.impact = 1;
    this.landedAt = this.runSeconds;
    const turns = Math.round(Math.abs(this.spin) / TURN);
    this.score += turns ? turns * 400 : 25;
    this.announce(turns ? `${360 * turns}°   +${400 * turns}` : "LANDED   +25");
    this.jumpHeight = 0;
    this.jumpVelocity = 0;
    this.spin = 0;
    this.targetSpin = 0;
  }

  private checkCollisions() {
    if (this.crashTimer > 0) return;
    const manual = !this.autoplaying;
    const rising = this.jumpVelocity > 0 && this.runSeconds - this.takeoffAt <= TAKEOFF_ASSIST;
    if (this.airborne && !(manual && rising)) return;

    for (const obstacle of this.obstacles) {
      if (obstacle.passed || obstacle.type.startsWith("gate")) continue;
      const dy = obstacle.y - this.distance;
      if (Math.abs(dy) > obstacle.radius + 1.7) continue;
      const dx = Math.abs(obstacle.x - this.playerX);
      const ramp = obstacle.type === "ramp";
      if (ramp || obstacle.type === "mogul") {
        if (dx > obstacle.radius + (manual ? 2.5 : 1.45)) continue;
        if (this.airborne && !ramp) continue;
        obstacle.passed = true;
        // Catch an early jump on the lip without resetting height or spin.
        if (!this.airborne) this.takeoffAt = this.runSeconds;
        const launch = ramp ? RAMP_JUMP_VELOCITY : MOGUL_JUMP_VELOCITY;
        this.jumpVelocity = Math.sqrt(launch * launch - 2 * JUMP_GRAVITY * this.jumpHeight);
        this.jumpHeight = Math.max(this.jumpHeight, 0.05);
        this.score += ramp ? 50 : 10;
        this.announce(ramp ? "BIG AIR   +50" : "POP   +10");
        if (ramp && !manual) {
          this.targetSpin = (this.heading < 0 ? -TURN : TURN) * (this.mode === "freestyle" ? 2 : 1);
        }
        return;
      }

      if (this.airborne || dx > obstacle.radius + (manual ? MANUAL_CLEARANCE : 1.45)) continue;
      if (manual) {
        // Let the boots reach the obstacle before calling a hit. Cap the
        // reaction window by both time and distance, including at 8x speed.
        if (dy > 1.5) continue;
        if (this.runSeconds - this.landedAt < LANDING_GRACE) {
          if (dy <= 0) obstacle.passed = true;
          continue;
        }
        obstacle.contactAt ??= this.runSeconds;
        if (dy > -CONTACT_LIMIT && this.runSeconds - obstacle.contactAt < CONTACT_GRACE) continue;
      }
      this.crash(obstacle);
      return;
    }
  }

  private updateMovingObstacles(deltaSeconds: number) {
    for (const obstacle of this.obstacles) {
      if (obstacle.type === "skier") {
        obstacle.x += Math.sin(this.runSeconds * 1.4 + obstacle.phase) * deltaSeconds * 7;
        obstacle.y += deltaSeconds * SKIER_SPEED;
      } else if (obstacle.type === "dog") {
        obstacle.x += Math.sin(this.runSeconds * 2.2 + obstacle.phase) * deltaSeconds * 12;
        obstacle.y += deltaSeconds * DOG_SPEED;
      }
    }
  }

  private updateYeti(deltaSeconds: number) {
    if (!this.yetiActive && this.distance >= 2000) {
      this.yetiActive = true;
      this.yetiX = this.playerX + (this.random() - 0.5) * 36;
      this.yetiY = this.distance - 25;
      this.announce("YETI  /  TUCK!", true);
    }
    if (!this.yetiActive) return;

    const chaseSpeed = 23.5 * this.speed;
    this.yetiY += chaseSpeed * deltaSeconds;
    this.yetiX += clamp(this.playerX - this.yetiX, -1, 1) * chaseSpeed * 0.72 * deltaSeconds;
    if (this.yetiY > this.distance - 1.5 && Math.abs(this.yetiX - this.playerX) < 4.5) {
      this.gameOver = true;
      this.restartCountdown = AUTO_RESTART_DELAY;
      this.saveBest();
    }
  }

  protected updateFrame(deltaSeconds: number) {
    this.introTimer = Math.max(0, this.introTimer - deltaSeconds);
    if (this.gameOver) {
      this.restartCountdown = Math.max(0, this.restartCountdown - deltaSeconds);
      if (this.restartCountdown <= 0) this.restart();
      return;
    }

    // At high playback rates, keep each collision sample within a ski length.
    const speed = this.speed;
    const steps = Math.max(1, Math.ceil(speed * deltaSeconds * 12));
    for (let i = 0; i < steps && !this.gameOver; i++) this.advance(deltaSeconds / steps, speed);
    this.saveBest();
  }

  private advance(deltaSeconds: number, speed: number) {
    this.runSeconds += deltaSeconds;
    this.impact = Math.max(0, this.impact - deltaSeconds * 2.7);
    this.messageTime = Math.max(0, this.messageTime - deltaSeconds);
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - deltaSeconds);
    this.updateAutopilot();

    const left = this.keys.has("arrowleft") || this.keys.has("a");
    const right = this.keys.has("arrowright") || this.keys.has("d");
    const brake = this.keys.has("arrowup") || this.keys.has("w");
    const tuck = this.keys.has("arrowdown") || this.keys.has("s");
    if (left || right) {
      this.targetHeading = right ? 1.12 : -1.12;
    }
    if (brake) this.throttle = -1;
    else if (tuck) this.throttle = 1;
    else if (!this.pointerActive && !this.autoplaying) this.throttle *= Math.pow(0.9, deltaSeconds * 60);

    const headingEase = 1 - Math.exp(-deltaSeconds * 7.5 * (this.autoplaying ? Math.max(1, speed) : 1));
    this.heading += (this.targetHeading - this.heading) * headingEase;

    if (this.crashTimer > 0) {
      this.crashTimer = Math.max(0, this.crashTimer - deltaSeconds);
      this.heading *= Math.max(0, 1 - deltaSeconds * 4);
      this.targetHeading = this.heading;
      if (this.crashTimer === 0) this.score += 5;
    } else {
      const baseSpeed = (BASE_DOWNHILL_SPEED + this.throttle * THROTTLE_SPEED_RANGE) * speed;
      const downhillSpeed = Math.cos(this.heading) * baseSpeed;
      this.distance += downhillSpeed * deltaSeconds;
      this.playerX += Math.sin(this.heading) * baseSpeed * 1.25 * deltaSeconds;
      this.score += downhillSpeed * deltaSeconds * 0.7;
    }

    if (this.airborne) this.advanceJump(deltaSeconds);
    if (this.jumpQueued && !this.airborne && !this.crashTimer) this.tryJump();

    this.updateMovingObstacles(deltaSeconds);
    this.generateCourse(this.distance + COURSE_LOOKAHEAD);
    this.checkGates();
    this.checkCollisions();
    this.updateYeti(deltaSeconds);
    this.recordTracks();
    this.obstacles = this.obstacles.filter(
      (obstacle) => obstacle.y > this.distance - 16 && obstacle.y < this.distance + COURSE_LOOKAHEAD + 18,
    );
  }

  private recordTracks() {
    if (this.airborne || this.crashTimer > 0 || this.gameOver) {
      this.trackStart = true;
      return;
    }
    if (this.runSeconds < this.nextTrackAt) return;
    this.nextTrackAt = this.runSeconds + 0.06;
    this.tracks.push({
      x: this.playerX,
      y: this.distance,
      angle: Math.atan2(Math.sin(this.heading) * 1.25, Math.cos(this.heading)),
      start: this.trackStart,
    });
    this.trackStart = false;
    this.tracks = this.tracks.filter((point) => point.y > this.distance - 45).slice(-180);
  }

  private drawSnow() {
    const c = this.context;
    const w = this.canvasWidth,
      h = this.canvasHeight;
    const view = (this.view = new Slope(w, h, this.playerX, this.distance, this.heading));
    this.skyline ??= panorama(this.canvas, this.mode);
    c.drawImage(this.skyline, -w * 0.06 + view.pan, 0, 1.12 * w, h * 0.41);
    gondolas(c, w, h, view.pan, this.runSeconds);
    piste(c, view, this.runSeconds, this.mode === "tree-slalom");
    c.save();
    c.lineCap = "round";
    for (const side of [-1, 1]) {
      c.beginPath();
      for (const point of this.tracks) {
        if (point.y < this.distance - 11) continue;
        const p = view.project(
          point.x + side * Math.cos(point.angle) * 1.125,
          point.y - side * Math.sin(point.angle) * 1.125,
        );
        if (point.start) c.moveTo(p.x, p.y);
        else c.lineTo(p.x, p.y);
      }
      c.strokeStyle = "#ffffffae";
      c.lineWidth = view.unit * 0.67;
      c.stroke();
      c.strokeStyle = "#5c8ed294";
      c.lineWidth = view.unit * 0.32;
      c.stroke();
    }
    c.restore();
  }

  private drawSkier(x: number, y: number, scale: number, heading: number, spin: number, crashed: boolean) {
    const c = this.context;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    sprites.skier(
      c,
      heading,
      spin,
      crashed,
      this.runSeconds,
      Math.max(0, this.throttle, this.impact, Math.min(1, this.jumpHeight * 0.22)),
      false,
    );
    c.restore();
  }

  private drawPlayer() {
    const { x, y, scale } = this.view.project(this.playerX, this.distance);
    const c = this.context;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    sprites.shadow(c, 7);
    if (this.jumpHeight > 0) {
      oval(c, "#1d468d4f", 0, 1, 10, 3);
    } else {
      sprites.spray(c, this.runSeconds, this.heading, this.impact);
    }
    c.restore();
    c.save();
    if (this.invulnerableTimer > 0 && !this.crashTimer) {
      c.globalAlpha = 0.76 + 0.22 * Math.sin(this.runSeconds * 20);
    }
    this.drawSkier(
      x,
      y - scale * this.jumpHeight * 5.8,
      scale,
      this.view.direction(this.heading),
      this.spin,
      this.crashTimer > 0,
    );
    c.restore();
  }

  private drawYeti() {
    const { x, y, scale } = this.view.project(this.yetiX, this.yetiY);
    if (this.yetiY < this.distance - 15) return;
    const c = this.context;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    sprites.shadow(c, 12);
    sprites.yeti(c, this.runSeconds);
    c.restore();
  }

  private drawObstacle(o: Obstacle) {
    const { x, y, scale } = this.view.project(o.x, o.y);
    const dy = o.y - this.distance;
    if (x < -scale * 55 || x > this.canvasWidth + scale * 55 || dy < -14) return;
    const c = this.context;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    // Dissolve at the crest and as objects pass the camera. Keep the rider
    // legible when jumping over a tree or recovering from an impact.
    c.globalAlpha = clamp((COURSE_LOOKAHEAD - dy) / 48, 0, 1) * clamp((dy + 14) / 6, 0, 1);
    if (dy < 0 && Math.abs(o.x - this.playerX) < 6) c.globalAlpha *= 0.27;
    sprites.shadow(c, o.radius * 2.5);
    const t = this.runSeconds;
    switch (o.type) {
      case "tree": {
        this.pine ??= sprites.pine();
        const height = 0.92 + Math.sin(o.phase) * 0.2;
        c.scale(0.79 + height * 0.31, height);
        c.drawImage(this.pine, -16, -54, 32, 56);
        break;
      }
      case "bare-tree":
        sprites.bareTree(c);
        break;
      case "rock":
        sprites.boulder(c);
        break;
      case "stump":
        sprites.stump(c);
        break;
      case "mogul":
      case "ramp":
        sprites.kicker(c, o.type === "mogul");
        break;
      case "gate-left":
      case "gate-right": {
        const left = o.type === "gate-left";
        if (left && !o.passed) {
          const gap = this.gateHalfWidth * 8;
          line(c, "#299ddc70", 1, 0, 0, gap, 0);
          poly(c, gold, gap / 2 - 5, 0, gap / 2, -4, gap / 2 + 5, 0, gap / 2, 4);
        }
        sprites.gate(c, left, o.pair!, t, Boolean(o.passed));
        break;
      }
      case "skier":
        sprites.skier(c, 0.63 * Math.sin(t * 1.4 + o.phase), 0, false, t, 0.12, true);
        break;
      case "dog":
        if (Math.sin(t * 2.2 + o.phase) < 0) c.scale(-1, 1);
        sprites.dog(c, t + o.phase);
        break;
    }
    c.restore();
  }

  private jumpCue() {
    if (this.autoplaying || this.gameOver) return;
    if (this.jumpQueued) return { text: "JUMP QUEUED" };
    if (this.crashTimer > 0) return;
    if (this.airborne) {
      const available = this.timeToLand - TRICK_WINDOW_END;
      if (available < 0) return { text: this.jumpControl + " / NEXT JUMP" };
      if (Math.abs(this.targetSpin) >= 2 * TURN) return { text: "720° LOCKED" };
      const trick = this.targetSpin ? "720°" : "360°";
      return {
        text: this.jumpControl + " / " + trick,
        fraction: available / (available + this.runSeconds - this.takeoffAt),
      };
    }

    // Cue only hazards along the current line, early enough to clear them
    // with a single jump. Never ask the player to jump over a gate or ramp.
    const pace = (BASE_DOWNHILL_SPEED + this.throttle * THROTTLE_SPEED_RANGE) * this.speed;
    const forward = pace * Math.cos(this.heading);
    for (const o of this.obstacles) {
      if (o.passed || o.type.startsWith("gate") || o.type === "ramp" || o.type === "mogul") continue;
      const closing = forward - (o.type === "skier" ? SKIER_SPEED : o.type === "dog" ? DOG_SPEED : 0);
      const dy = o.y - this.distance;
      if (closing <= 0 || dy < -CONTACT_LIMIT || dy > closing * 1.2) continue;
      const x = this.playerX + (Math.sin(this.heading) * pace * 1.25 * dy) / closing;
      if (Math.abs(o.x - x) <= o.radius + MANUAL_CLEARANCE) return { text: this.jumpControl + " / JUMP" };
    }
  }

  private drawHud() {
    const mode = this.mode;
    const stats = {
      mode: MODE_LABELS[mode].toUpperCase(),
      score: this.score,
      best: this.best,
      meters: this.distance,
      pace: this.crashTimer
        ? 0
        : Math.round(3.6 * (BASE_DOWNHILL_SPEED + this.throttle * THROTTLE_SPEED_RANGE)),
      gateCount:
        mode === "slalom" || mode === "tree-slalom"
          ? `${this.gates} ${this.gates === 1 ? "GATE" : "GATES"}   ${this.missedGates} MISSED`
          : "",
      auto: this.autoplaying,
      pursuit: this.yetiActive ? Math.max(0, Math.round(this.distance - this.yetiY)) : null,
      prompt: this.introTimer,
      cue: this.jumpCue(),
      message: this.message,
      lifetime: this.messageTime,
      penalty: this.penalty,
    };
    const intensity = Math.max(this.throttle, this.jumpHeight * 0.11, this.impact);
    if (!this.crashTimer) rush(this.context, this.view, this.runSeconds, intensity);
    if (this.gameOver)
      results(this.context, this.canvasWidth, this.canvasHeight, stats, this.restartCountdown);
    else hud(this.context, this.canvasWidth, this.canvasHeight, stats);
  }

  protected drawFrame() {
    this.drawSnow();
    // Looking downhill, the farthest row has the greatest course distance.
    const sorted = this.obstacles.map((obstacle) => ({
      y: obstacle.y,
      draw: () => this.drawObstacle(obstacle),
    }));
    sorted.push({ y: this.distance, draw: () => this.drawPlayer() });
    if (this.yetiActive) sorted.push({ y: this.yetiY, draw: () => this.drawYeti() });
    sorted.sort((a, b) => b.y - a.y);
    for (const sprite of sorted) sprite.draw();
    this.drawHud();
  }
}

export function registerDownhillSki() {
  if (typeof customElements !== "undefined" && !customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, DownhillSkiElement);
  }
}
