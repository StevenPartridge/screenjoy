import { districtAt, ease, journey, pace, stop, type Journey } from "./journey.js";
import { question, type Question } from "./questions.js";

export class Expedition {
  route: Journey;
  challenge: Question;
  phase: "walking" | "asking" | "solved" = "walking";
  previous: number;
  // Retain the outgoing scene until we pass through its door.
  crossing?: Journey;
  travel = 0.06;
  opening = 1;
  time = 0;
  private distance = this.travel;

  constructor(readonly seed: string, public index = 0, readonly legacy = 0) {
    this.route = journey(seed, index);
    this.challenge = question(seed, index, legacy);
    this.previous = districtAt(seed, Math.max(0, index - 1));
  }

  get door() { return ease(this.opening); }

  step(seconds: number) {
    this.time += seconds;
    if (this.opening < 1) {
      this.opening = Math.min(1, this.opening + seconds / 1.56);
      return;
    }
    if (this.phase !== "walking") return;
    const target = this.route.length - stop;
    this.distance += seconds * pace;
    if (this.distance >= target + 0.3) return this.arrive();
    // Brake to a standstill over the final third of a tile.
    const left = target + 0.3 - this.distance;
    this.travel = left < 0.6 ? target - left * left / 1.2 : this.distance;
  }

  arrive() {
    if (this.phase !== "walking") return;
    this.opening = 1;
    this.travel = this.route.length - stop;
    this.crossing = undefined;
    this.phase = "asking";
  }

  answer(i: number) {
    if (this.phase !== "asking" || this.challenge.correct !== i) return false;
    this.phase = "solved";
    const next = journey(this.seed, ++this.index);
    this.previous = this.route.district;
    if (this.route.kind !== next.kind || this.route.kind === "train") this.crossing = this.route;
    this.route = next;
    this.travel = this.distance = -stop;
    this.opening = 0;
    return true;
  }

  proceed() {
    if (this.phase !== "solved") return;
    this.phase = "walking";
    this.challenge = question(this.seed, this.index, this.legacy);
  }
}
