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
    this.time += seconds * (this.phase === "asking" && this.route.kind === "post" ? 0.47 : 1);
    if (this.opening < 1) {
      const duration = this.crossing?.kind === "comic" ? 0.54
        : this.crossing?.kind === "post" || this.crossing?.kind === "lcars" ? 0.64 : 1.56;
      this.opening = Math.min(1, this.opening + seconds / duration);
      return;
    }
    if (this.phase !== "walking") return;
    // Keep the live instrument in view until its command completes.
    if (this.crossing?.kind === "lcars" && this.distance < 0) {
      const duration = this.crossing.station === 9 ? 4.6 : 2.45;
      this.travel = this.distance = Math.min(0, this.distance + seconds * stop / duration);
      if (this.distance === 0 && this.route.kind === "lcars") this.arrive();
      return;
    }
    // The border cracks on solve. Only the explicit jump action starts
    // the flight, landing and page turn, including the last jump out.
    if (this.crossing?.kind === "comic" && this.distance < 0) {
      const secondsToJump = this.crossing.panel === 9 ? 3.8 : 2.52;
      this.travel = this.distance = Math.min(0, this.distance + seconds * stop / secondsToJump);
      return;
    }
    // The first stretch after clearance is the outbound delivery. Keep
    // travel negative until the glider and the camera have both crossed.
    if (this.crossing?.kind === "post" && this.distance < 0) {
      const duration = 4.15;
      const linger = this.crossing.delivery === 9 ? 1.45 : 0;
      this.distance = Math.min(0, this.distance + seconds * stop / (duration + linger));
      const elapsed = (1 + this.distance / stop) * (duration + linger);
      // Hold on the keeper's beam and the first star before banking away.
      const hold = Math.min(linger, Math.max(0, elapsed - duration * 0.8));
      this.travel = this.distance === 0 ? 0 : stop * ((elapsed - hold) / duration - 1);
      return;
    }
    const target = this.route.length - stop;
    this.distance += seconds * pace;
    if (this.distance >= target + (this.route.kind === "lcars" ? 0 : 0.3)) return this.arrive();
    // Brake to a standstill over the final third of a tile.
    const left = target + 0.3 - this.distance;
    this.travel = this.route.kind !== "lcars" && left < 0.6 ? target - left * left / 1.2 : this.distance;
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
    if (this.route.kind !== next.kind || (this.route.kind !== "archive" && this.route.kind !== "pulse")) {
      this.crossing = this.route;
    }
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
