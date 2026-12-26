import { pickRandom, randomSeed, CanvasSaverElement, clamp } from '@screenjoy/runtime';
import { LAYOUTS, HAZARDS, generateHole, holeAddress, normalizeSettings, settingsFromAddress, DEFAULT_SETTINGS } from './generator.js';
import { BestRounds, courseHole, coursePars, relative, roundFinished, roundSnapshot, sum, type Round, type RoundLength, type RoundSnapshot } from './round.js';
import { Scorecard } from './scorecard.js';
import { scorecardStyles } from './scorecard-styles.js';
import { GolfProgress, type SavedHole } from './progress.js';
import { GolfScores, holeResult, type GolfTotals } from './scores.js';
import type { HoleSettings } from './course.js';
import { bag, recommend, type Club, type ClubName } from './clubs.js';
import { Caddie } from './caddie.js';
import { controls, pinIcon, trophyIcon } from './controls.js';
import { courseView, duckPond, ducks, paintIsland, toWorld } from './island.js';
import { animateLandmark, islandFor } from './illustration.js';
import { confetti, golfBall, guide, impact, pin, route, trail } from './playfield.js';
import { PRACTICE_HOLE, surfaceAt, aimAt, rangeAt, distance, simulateShot, accuracyAngle, meterPosition, powerAtMeter, meterAtPower, METER_RATE, ACCURACY_CENTER, ACCURACY_HALF_WIDTH, type Point, type Shot, type Hole } from './course.js';

export { generateHole, holeAddress, settingsFromAddress, normalizeSettings, DEFAULT_SETTINGS, LAYOUTS, HAZARDS } from './generator.js';
export type { RoundLength, RoundSnapshot } from './round.js';
export type { ClubName } from './clubs.js';
export type { Hole, HoleSettings, Layout, Hazards, Surface } from './course.js';

export type HoleSnapshot = { holeId: string; ball: Point; strokes: number; view: 'hole' | 'green'; phase: string; lastShot: { club?: ClubName; start: Point; target: Point; power: number; angle: number; end: Point; outcome: string } | null };

type Phase = 'aim' | 'power' | 'accuracy' | 'travel' | 'fade' | 'complete';
const courseFields = ['seed', 'hole-index', 'version', 'layout', 'hazards'];

function label(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

export class PocketGolfElement extends CanvasSaverElement {
  static observedAttributes = [...CanvasSaverElement.observedAttributes, ...courseFields, 'review', 'show-route'];
  private hole: Hole = PRACTICE_HOLE;
  private lastShot: HoleSnapshot['lastShot'] = null;
  private ball: Point = { ...this.hole.tee };
  private target: Point = aimAt(this.hole.tee, this.hole.cup, this.hole);
  private club: Club = bag[0];
  private aimPoint = this.target;
  private readonly caddie: Caddie;
  private phase: Phase = 'aim';
  private strokes = 0;
  private round?: Round;
  private pars: number[] = [];
  private readonly progress = new GolfProgress(() => this.storage);
  private readonly lifetimeScores = new GolfScores(() => this.storage);
  private readonly bestRounds = new BestRounds(() => this.storage);
  private readonly book: Scorecard;
  private total = 0;
  private holes = 0;
  private green = false;
  private meterTime = 0;
  private lockedPower = 0;
  private accuracyStart = 1;
  private elapsed = 0;
  private shot?: Shot;
  private sampleIndex = 0;
  private height = 0;
  private pointer?: number;
  private perfect = false;
  private result = '';
  private hoverScore = false;
  private refocusSwing = false;
  private nextGreen = false;
  private nextHole = false;
  private fadeApplied = false;
  private terrain?: HTMLCanvasElement;
  private building?: Point;
  private pond?: Point;
  private motionPreference?: MediaQueryList;
  private readonly hud: HTMLDivElement;
  private readonly score: HTMLButtonElement;
  private readonly status: HTMLDivElement;
  private readonly swing: HTMLButtonElement;
  private readonly meter: HTMLDivElement;
  private readonly fill: HTMLDivElement;
  private readonly targetTick: HTMLDivElement;
  private readonly powerTick: HTMLDivElement;
  private readonly feedback: HTMLDivElement;
  private readonly readout: HTMLDivElement;
  private readonly nameplate: HTMLDivElement;
  private readonly details: HTMLDivElement;
  private readonly scoreText: HTMLSpanElement;
  private readonly needle: HTMLDivElement;
  private breeze = 0;
  private impactAge = 0;
  private prediction?: Shot;
  private grip?: Point;
  private touchStart?: Point;
  private initialized = false;
  private generated = false;
  private preserveOnConnect = false;
  private connectedAttributes?: string;
  private celebrationTimer?: ReturnType<typeof setInterval>;

  constructor() {
    super();
    const style = document.createElement('style');
    style.textContent = controls + scorecardStyles;
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = pinIcon;
    const heading = document.createElement('div');
    this.nameplate = document.createElement('div'); this.nameplate.className = 'name';
    this.details = document.createElement('div'); this.details.className = 'details';
    heading.append(this.nameplate, this.details); card.append(heading);
    this.score = document.createElement('button');
    this.score.type = 'button'; this.score.className = 'score';
    this.score.title = 'Scorecard and rounds';
    this.score.setAttribute('aria-haspopup', 'dialog');
    this.score.addEventListener('click', () => this.showScorecard());
    this.score.innerHTML = trophyIcon;
    this.scoreText = document.createElement('span'); this.score.append(this.scoreText);
    this.caddie = new Caddie(club => {
      this.selectClub(club.name);
      this.swing.focus({ preventScroll: true });
    }, power => {
      if (!this.canInput || !this.putting || this.phase !== 'aim') return;
      const length = rangeAt(this.ball, this.hole) * power;
      const angle = Math.atan2(this.target.y - this.ball.y, this.target.x - this.ball.x);
      this.aim({ x: this.ball.x + Math.cos(angle) * length, y: this.ball.y + Math.sin(angle) * length });
    }, step => {
      if (!this.canInput || !this.putting || this.phase !== 'aim') return;
      const length = distance(this.ball, this.target);
      const angle = Math.atan2(this.target.y - this.ball.y, this.target.x - this.ball.x) + step * Math.PI / 180;
      this.aim({ x: this.ball.x + Math.cos(angle) * length, y: this.ball.y + Math.sin(angle) * length });
    });
    const corner = document.createElement('div'); corner.className = 'corner';
    corner.append(this.caddie.weather, this.score);
    this.hud = document.createElement('div'); this.hud.className = 'hud';
    this.status = document.createElement('div'); this.status.className = 'status';
    this.status.setAttribute('role', 'status');
    this.meter = document.createElement('div'); this.meter.className = 'meter';
    this.meter.setAttribute('aria-hidden', 'true');
    const zone = document.createElement('div'); zone.className = 'zone';
    this.fill = document.createElement('div'); this.fill.className = 'fill';
    this.targetTick = document.createElement('div'); this.targetTick.className = 'target';
    this.powerTick = document.createElement('div'); this.powerTick.className = 'power';
    this.needle = document.createElement('div'); this.needle.className = 'needle';
    this.meter.append(zone, this.fill, this.targetTick, this.powerTick, this.needle);
    this.readout = document.createElement('div'); this.readout.className = 'readout';
    this.swing = document.createElement('button'); this.swing.type = 'button'; this.swing.className = 'swing';
    this.swing.addEventListener('keydown', event => this.adjustAim(event));
    this.swing.addEventListener('click', () => this.clickSwing());
    this.swing.title = 'Arrow keys aim. Hold Shift for larger steps. C cycles clubs.';
    this.score.addEventListener('mouseenter', () => { this.hoverScore = true; this.syncUI(); });
    this.score.addEventListener('mouseleave', () => { this.hoverScore = false; this.syncUI(); });
    this.score.addEventListener('focus', () => { this.hoverScore = true; this.syncUI(); });
    this.score.addEventListener('blur', () => { this.hoverScore = false; this.syncUI(); });
    this.feedback = document.createElement('div'); this.feedback.className = 'feedback';
    this.feedback.setAttribute('role', 'status');
    const labels = document.createElement('div'); labels.className = 'labels';
    labels.append(this.status, this.readout);
    const info = document.createElement('div'); info.className = 'info';
    info.append(labels, this.meter, this.caddie.pace);
    this.hud.append(this.caddie.club, this.caddie.list, this.caddie.left, info, this.caddie.right, this.swing);
    this.book = new Scorecard(
      this.bestRounds, () => this.storage.messages?.rounds ?? "Course records",
      () => this.closeScorecard(),
      (address, length) => this.startRound(length, settingsFromAddress(address)!),
      () => this.startCourse(this.phase === 'complete' ? this.nextSettings() : this.hole.settings),
    );
    this.shadowRoot!.append(style, card, corner, this.hud, this.feedback, this.book.overlay);
  }

  protected get resolutionScale() { return clamp(window.devicePixelRatio || 1, 1, 2); }
  protected get maxCanvasWidth() { return 1920; }
  protected get maxCanvasHeight() { return 1440; }
  protected canvasDidResize() { this.terrain = undefined; }
  private get reducedMotion() { return !!this.motionPreference?.matches && this.getAttribute('motion') !== 'allow'; }
  private get putting() { return this.green && !!this.hole.conditions; }
  private get targetPower() { return clamp(distance(this.ball, this.target) / (rangeAt(this.ball, this.hole, this.club) || 1), 0.01, 1); }
  private get canInput() { return !this.paused && !this.book?.open && document.visibilityState !== 'hidden'; }
  protected randomSettings(random: () => number) {
    return {
      seed: randomSeed(random), layout: pickRandom(LAYOUTS, random), hazards: pickRandom(HAZARDS, random),
    };
  }

  get seed(): string { return this.initialized ? this.hole.settings.seed : this.getAttribute('seed') ?? this.hole.settings.seed; }
  set seed(value: string | number | null | undefined) { super.seed = value; }
  get holeIndex(): number { return this.initialized ? this.hole.settings.index : Number(this.getAttribute('hole-index') ?? this.hole.settings.index); }
  set holeIndex(value: number) { this.setAttribute('hole-index', String(value)); }

  protected elementDidConnect() {
    this.preserveOnConnect = this.initialized || this.hole !== PRACTICE_HOLE;
    const attributes = this.courseAttributes();
    if (this.initialized && attributes !== this.connectedAttributes) {
      this.preserveOnConnect = false;
      this.startCourse(this.attributeSettings());
    }
    this.connectedAttributes = attributes;
    if (!this.initialized) {
      this.initialized = true;
      if (this.hasAttribute('review') && this.hole === PRACTICE_HOLE) {
        this.hole = generateHole(this.attributeSettings());
      } else if (!this.hasAttribute('review')) {
        const totals = this.lifetimeScores.read(); this.total = totals.score; this.holes = totals.holes;
        if (this.hole === PRACTICE_HOLE) {
          const settings = this.attributeSettings();
          const explicit = courseFields.some(field => this.hasAttribute(field));
          const saved = this.progress.read(explicit ? holeAddress(settings) : undefined);
          this.generated = true;
          this.hole = saved?.hole ?? generateHole(settings);
          if (saved) {
            this.setRound(saved.round);
            this.resetScene(saved);
            this.preserveOnConnect = true;
          }
        }
      }
    }
    this.setAttribute('aria-hidden', 'false');
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.cancelInput);
    this.canvas.addEventListener('lostpointercapture', this.onCaptureLost);
    window.addEventListener('blur', this.cancelInput);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.motionPreference.addEventListener('change', this.onMotion);
    if (roundFinished(this.round) && this.elapsed >= 2.2) this.showScorecard();
    else this.scheduleCelebration();
    this.notifyHole();
  }
  protected elementDidDisconnect() {
    this.clearCelebration();
    this.cancelInput();
    this.terrain = undefined;
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.cancelInput);
    this.canvas.removeEventListener('lostpointercapture', this.onCaptureLost);
    window.removeEventListener('blur', this.cancelInput);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.motionPreference?.removeEventListener('change', this.onMotion);
  }
  protected attributeDidChange(name: string) {
    if (courseFields.includes(name)) {
      this.connectedAttributes = this.courseAttributes();
      this.startCourse(this.attributeSettings());
    }
    if (name === 'paused') this.cancelInput();
    if (name === 'motion') this.onMotion();
    this.syncUI();
  }
  private courseAttributes() { return JSON.stringify(courseFields.map(field => this.getAttribute(field))); }
  private attributeSettings(): HoleSettings {
    return normalizeSettings({
      seed: this.getAttribute('seed') ?? DEFAULT_SETTINGS.seed,
      index: Number(this.getAttribute('hole-index') ?? 0),
      version: this.getAttribute('version') as HoleSettings['version'],
      layout: this.getAttribute('layout') as HoleSettings['layout'],
      hazards: this.getAttribute('hazards') as HoleSettings['hazards'],
    });
  }
  protected resetScene(saved?: SavedHole) {
    if (this.preserveOnConnect) {
      this.preserveOnConnect = false;
      this.syncUI(); return;
    }
    this.clearCelebration();
    this.ball = saved?.ball ?? { ...this.hole.tee };
    if (this.green) this.terrain = undefined;
    this.prediction = undefined; this.breeze = 0; this.impactAge = 0;
    this.strokes = saved?.strokes ?? 0; this.green = surfaceAt(this.ball, this.hole) === 'green';
    this.prepareAim();
    this.phase = 'aim'; this.lastShot = null;
    this.height = 0; this.shot = undefined; this.result = '';
    this.elapsed = 0; this.nextHole = false; this.fadeApplied = false;
    if (this.round && roundFinished(this.round)) {
      // A saved final card describes a finished hole, never another live tee.
      this.strokes = this.round.scores[this.round.length - 1];
      this.ball = { ...this.hole.cup };
      this.phase = 'complete'; this.elapsed = 2.2;
      this.result = holeResult(this.strokes, this.hole.par);
    }
    this.setAnimationSettled(this.reducedMotion || roundFinished(this.round)); this.syncUI();
  }
  /** Load custom geometry without overwriting a saved round. */
  loadHole(hole: Hole) {
    this.generated = false;
    this.showHole(structuredClone(hole));
  }
  private setRound(round?: Round) {
    this.round = round;
    this.pars = round ? coursePars(round) : [];
  }
  private showHole(hole: Hole, saved?: SavedHole, round = saved?.round) {
    this.cancelInput();
    this.hideBook();
    this.setRound(round);
    this.hole = hole;
    this.terrain = undefined;
    this.resetScene(saved);
    this.requestDraw();
    this.notifyHole();
    if (this.initialized && roundFinished(round)) this.showScorecard();
  }
  /** Begin a replayable sequence. Only completed holes contribute to the score. */
  startCourse(settings: Partial<HoleSettings> = {}) {
    this.generated = true;
    this.showHole(generateHole(settings));
    // Preconfigured browser sources should not replace an active game on mount.
    if (this.initialized) this.saveProgress();
  }
  /** Count consecutive holes from this exact tee, including any non-default course settings. */
  startRound(length: RoundLength, settings?: Partial<HoleSettings>): boolean {
    if (this.hasAttribute('review') || (length !== 9 && length !== 18)) return false;
    const first = generateHole(settings ?? (this.hole === PRACTICE_HOLE ? this.attributeSettings() : this.hole.settings));
    this.generated = true;
    this.showHole(first, undefined, { start: first.id, length, scores: [] });
    if (this.initialized) this.saveProgress();
    return true;
  }

  getRound(): RoundSnapshot | null {
    return this.round ? roundSnapshot(this.round, this.pars, this.bestRounds) : null;
  }

  replayRound(): boolean {
    if (!this.round) return false;
    return this.startRound(this.round.length, settingsFromAddress(this.round.start)!);
  }

  showScorecard(length?: RoundLength): boolean {
    if (length !== undefined && length !== 9 && length !== 18) return false;
    if (!this.generated || this.hasAttribute('review') || this.phase === 'travel' || this.phase === 'fade') return false;
    this.cancelInput();
    this.clearCelebration();
    this.setAnimationSettled(true);
    this.hud.inert = this.score.inert = true;
    this.book.show({
      address: this.hole.id, round: this.getRound(), totals: this.getTotals(),
      strokes: this.phase === 'complete' ? 0 : this.strokes, saved: this.scoreSaved && this.progressSaved,
    }, length);
    return true;
  }

  private hideBook() {
    if (!this.book?.open) return;
    this.book.hide();
    this.hud.inert = this.score.inert = false;
  }

  private closeScorecard() {
    this.hideBook();
    if (!roundFinished(this.round)) {
      this.setAnimationSettled(this.reducedMotion);
      this.scheduleCelebration();
    }
    this.score.focus?.({ preventScroll: true });
    this.syncUI();
  }

  /** Open an exact link or resume the latest round. A bad link leaves the game untouched. */
  resumeCourse(fallback: Partial<HoleSettings> = {}, address?: string | null): boolean {
    const settings = address == null ? fallback : settingsFromAddress(address);
    if (!settings) return false;
    const expected = address ? holeAddress(normalizeSettings(settings)) : undefined;
    const saved = this.hasAttribute('review') ? null : this.progress.read(expected);
    this.generated = true;
    this.showHole(saved?.hole ?? generateHole(settings), saved ?? undefined);
    if (!saved) this.saveProgress();
    return true;
  }
  private saveProgress(address = this.hole.id, strokes = this.strokes) {
    if (!this.generated || this.hasAttribute('review')) return;
    this.progress.write(address, strokes, this.ball, this.round);
    this.dispatchEvent(new CustomEvent('progresschange', { detail: { address, saved: this.progress.saved }, bubbles: true, composed: true }));
  }
  private nextSettings() { return courseHole(this.hole.settings, 1); }
  get holeAddress() { return this.hole.id; }
  getTotals(): GolfTotals { return { version: 1, score: this.total, holes: this.holes }; }
  get scoreSaved() { return !this.hasAttribute('review') && this.lifetimeScores.saved && (!this.round || this.bestRounds.saved); }
  get progressSaved() { return !this.hasAttribute('review') && this.generated && this.progress.saved; }
  private notifyHole() {
    this.dispatchEvent(new CustomEvent('holechange', { detail: { address: this.hole.id, settings: { ...this.hole.settings } }, bubbles: true, composed: true }));
  }
  getSnapshot(): HoleSnapshot {
    return structuredClone({ holeId: this.hole.id, ball: this.ball, strokes: this.strokes,
      view: this.green ? 'green' : 'hole', phase: this.phase, lastShot: this.lastShot });
  }
  /** A scored attempt always restarts at its first tee. */
  restart() {
    if (this.round) { this.replayRound(); return; }
    this.hideBook(); this.cancelInput(); this.resetScene(); this.saveProgress(); this.requestDraw();
  }

  private onVisibility = () => { if (document.visibilityState === 'hidden') this.cancelInput(); };
  private onMotion = () => {
    this.cancelInput();
    if (this.reducedMotion && this.phase === 'travel') this.finishShot();
    if (this.reducedMotion && this.phase === 'fade') this.finishFade();
    if (this.reducedMotion && this.phase === 'aim') {
      this.impactAge = 2;
      this.setAnimationSettled(true);
    }
    if (this.phase === 'complete') this.setAnimationSettled(this.reducedMotion || this.hasAttribute('review') ||
      this.book?.open || (roundFinished(this.round) && this.elapsed >= 2.2));
    this.scheduleCelebration();
    this.syncUI(); this.requestDraw();
  };
  private clearCelebration() { clearInterval(this.celebrationTimer); this.celebrationTimer = undefined; }
  private scheduleCelebration() {
    this.clearCelebration();
    // The shared runtime deliberately stops animation for reduced motion.
    // Keep the result readable, then advance without animating the transition.
    if (this.phase === 'complete' && this.reducedMotion && !this.hasAttribute('review') && !this.book?.open && this.elapsed < 2.2) {
      this.celebrationTimer = setInterval(() => {
        if (this.isConnected && this.canInput) this.updateFrame(0.1);
      }, 100);
    }
  }
  private cancelInput = () => {
    this.caddie.close();
    const pointer = this.pointer; this.pointer = undefined;
    this.grip = undefined; this.touchStart = undefined;
    if (pointer !== undefined && this.canvas.hasPointerCapture(pointer)) this.canvas.releasePointerCapture(pointer);
    if (this.phase === 'power' || this.phase === 'accuracy') {
      this.phase = 'aim'; this.setAnimationSettled(true);
    }
    this.syncUI(); this.requestDraw();
  };
  private camera() { return courseView(this.canvasWidth, this.canvasHeight, this.hole, this.green); }
  private pointerPoint(event: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return toWorld({
      x: (event.clientX - rect.left) * this.canvasWidth / rect.width,
      y: (event.clientY - rect.top) * this.canvasHeight / rect.height,
    }, this.camera());
  }
  private adjustAim(event: KeyboardEvent) {
    if (!this.canInput) return;
    if (event.key === 'Escape') { this.cancelInput(); return; }
    if (this.phase !== 'aim') return;
    if (event.key.toLowerCase() === 'c' && !event.metaKey && !event.ctrlKey) {
      this.selectClub(bag[(bag.indexOf(this.club) + 1) % bag.length].name);
      return;
    }
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (!dx && !dy) return;
    event.preventDefault();
    const step = (this.putting ? .2 : this.green ? .5 : 1) * (event.shiftKey ? 5 : 1);
    this.aim({x:this.target.x + dx*step, y:this.target.y + dy*step});
  }
  private onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || !this.canInput) return;
    event.preventDefault();
    if (!this.caddie.list.hidden) { this.caddie.close(); return; }
    if (this.phase === 'power' || this.phase === 'accuracy') { this.clickSwing(); return; }
    if (this.phase !== 'aim') return;
    this.pointer = event.pointerId; this.canvas.setPointerCapture(event.pointerId);
    const point = this.pointerPoint(event);
    const radius = 20 * this.canvasWidth / this.canvas.getBoundingClientRect().width / this.camera().scale;
    // Grab anywhere on the touch handle without snapping its center under a thumb.
    this.grip = event.pointerType === 'touch' && distance(this.target,point) < radius
      ? { x: this.target.x-point.x, y: this.target.y-point.y } : undefined;
    this.touchStart = this.grip ? {x:event.clientX, y:event.clientY} : undefined;
    this.moveTarget(event);
  };
  private onPointerMove = (event: PointerEvent) => { if (this.pointer === event.pointerId) this.moveTarget(event); };
  private onCaptureLost = (event: PointerEvent) => {
    // A touchscreen implicitly captures even a tap used to lock power.
    // Only an interrupted aiming drag should cancel the input.
    if (this.pointer === event.pointerId) this.cancelInput();
  };
  private onPointerUp = (event: PointerEvent) => {
    if (this.pointer !== event.pointerId) return;
    if (this.touchStart && distance(this.touchStart,{x:event.clientX,y:event.clientY}) < 4) this.grip = undefined;
    this.touchStart = undefined;
    this.pointer = undefined; this.moveTarget(event); this.grip = undefined;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
  };
  private moveTarget(event: PointerEvent) {
    if (!this.canInput || this.phase !== 'aim') return;
    const p = this.pointerPoint(event);
    this.aim(this.grip ? { x:p.x+this.grip.x, y:p.y+this.grip.y } : p);
  }
  get selectedClub(): ClubName | null {
    if (!this.hole.conditions) return null;
    return this.green ? 'Putter' : this.club.name;
  }

  selectClub(name: ClubName): boolean {
    const club = bag.find(item => item.name === name);
    if (!club || !this.hole.conditions || this.green || !this.canInput || this.phase !== 'aim') return false;
    this.club = club;
    this.aim(this.aimPoint);
    return true;
  }

  private prepareAim() {
    const { conditions, cup, route } = this.hole;
    const lie = surfaceAt(this.ball, this.hole);
    this.prediction = undefined;
    this.aimPoint = cup;
    this.club = bag[0];
    if (conditions && lie !== 'green') {
      const remaining = distance(this.ball, cup);
      this.club = recommend(lie, remaining * conditions.yardsPerUnit);
      const range = rangeAt(this.ball, this.hole, this.club);
      if (remaining > range) {
        // Suggest a forward landing area on a bend. Keep the player's
        // unclamped point so switching back to a longer club restores it.
        const pocket = [...route].reverse().find(p =>
          distance(p, cup) < remaining - 15 && distance(this.ball, p) <= range + 3 && distance(this.ball, p) > range * .46);
        if (pocket) this.aimPoint = pocket;
      }
    }
    this.target = aimAt(this.ball, this.aimPoint, this.hole, this.club);
  }

  private aim(point: Point) {
    this.result = ''; this.prediction = undefined;
    this.aimPoint = point;
    this.target = aimAt(this.ball, point, this.hole, this.club);
    this.syncUI(); this.requestDraw();
  }
  private preview() {
    return this.prediction ??= simulateShot(this.ball, this.target, undefined, 0, this.hole, this.club);
  }
  private aimHint() {
    const shot = this.preview();
    const surface = shot.outcome === 'cup' ? 'Cup' : surfaceAt(shot.end, this.hole);
    if (surface === 'outside') return 'Out of bounds';
    if (surface === 'water') return 'Water · +1';
    if (shot.outcome === 'cup') return this.putting ? 'On line!' : 'In the cup!';
    if (shot.skip) return 'Water skip!';
    if (shot.boosted) return 'Fast turf!';
    return `Aim · ${surface[0].toUpperCase() + surface.slice(1)}`;
  }
  private clickSwing() {
    if (!this.canInput) return;
    if (this.phase === 'complete') {
      if (roundFinished(this.round)) this.showScorecard();
      else this.beginFade(false, true);
      return;
    }
    if (this.phase === 'aim') {
      this.caddie?.close();
      if (this.reducedMotion || this.putting) {
        this.launch(this.targetPower, 0);
        this.syncUI(); this.requestDraw(); return;
      }
      this.meterTime = ACCURACY_CENTER; this.phase = 'power'; this.result = '';
      this.setAnimationSettled(false);
    } else if (this.phase === 'power') {
      const power = powerAtMeter(meterPosition(this.meterTime));
      if (power <= 0) return;
      this.lockedPower = clamp(power, 0.01, 1);
      this.accuracyStart = Math.floor(this.meterTime / 2) * 2 + 1;
      // Keep the motion continuous and allow two tolerance widths to prepare.
      const latestLock = this.accuracyStart + 1 - ACCURACY_CENTER - ACCURACY_HALF_WIDTH * 2;
      if (this.meterTime > latestLock) this.accuracyStart += 2;
      this.phase = 'accuracy';
    } else if (this.phase === 'accuracy' && this.meterTime >= this.accuracyStart) {
      this.launch(this.lockedPower, accuracyAngle(meterPosition(this.meterTime)));
    }
    this.syncUI(); this.requestDraw();
  }
  private launch(power: number, angle: number) {
    this.refocusSwing = !!this.swing && this.shadowRoot?.activeElement === this.swing;
    this.shot = simulateShot(this.ball, this.target, power, angle, this.hole, this.club);
    this.prediction = undefined;
    this.lastShot = { club: this.selectedClub ?? undefined, start: { ...this.ball }, target: { ...this.target }, power, angle, end: { ...this.shot.end }, outcome: this.shot.outcome };
    this.strokes++; this.elapsed = 0; this.sampleIndex = 0; this.phase = 'travel';
    this.result = `${Math.round(power * 100)}% power · ${Math.abs(angle) < 0.001 ? 'Straight' : `${(Math.abs(angle) * 180 / Math.PI).toFixed(1)}° ${angle < 0 ? 'left' : 'right'}`}`;
    this.perfect = !!this.hole.conditions && !this.green && Math.abs(power - this.targetPower) <= .024 && Math.abs(angle) < .001;
    if (this.putting) this.result = '';
    else if (this.perfect) this.result = 'Perfect strike!';
    if (this.reducedMotion) this.finishShot();
    else this.setAnimationSettled(false);
  }
  private finishShot() {
    const shot = this.shot; if (!shot) return;
    this.height = 0; this.impactAge = this.reducedMotion ? 2 : 0;
    if (shot.outcome === 'water' || shot.outcome === 'outside') {
      this.strokes++;
      const start = shot.samples[0]; this.ball = { x: start.x, y: start.y };
      this.result = shot.outcome === 'water' ? 'Water · +1 penalty' : 'Out of bounds · +1 penalty';
    } else {
      this.ball = { ...shot.end };
      if (shot.skip) this.result = 'Skipped the water!';
      if (shot.boosted) this.result = 'Fast turf!';
    }
    this.shot = undefined;
    if (shot.outcome === 'cup') {
      if (this.hasAttribute('review')) { this.total += this.strokes - this.hole.par; this.holes++; }
      else {
        const totals = this.lifetimeScores.complete(this.strokes, this.hole.par);
        this.total = totals.score; this.holes = totals.holes;
        if (this.round) {
          this.round.scores.push(this.strokes);
          if (roundFinished(this.round)) this.round.previousBest = this.bestRounds.record(this.round);
        }
        // Save the score and next tee together. On the last hole keep the final
        // address so refreshing during the celebration restores the result.
        this.saveProgress(roundFinished(this.round) ? this.hole.id : holeAddress(this.nextSettings()), 0);
        this.dispatchEvent(new CustomEvent('scorechange', { detail: { ...totals, saved: this.scoreSaved }, bubbles: true, composed: true }));
      }
      this.phase = 'complete'; this.elapsed = 0;
      this.result = holeResult(this.strokes, this.hole.par);
      this.setAnimationSettled(this.reducedMotion || this.hasAttribute('review'));
      this.scheduleCelebration();
    } else {
      this.saveProgress();
      const onGreen = surfaceAt(this.ball, this.hole) === 'green';
      if (onGreen !== this.green) this.beginFade(onGreen, false);
      else { this.phase = 'aim'; this.prepareAim(); this.setAnimationSettled(this.reducedMotion); }
    }
    this.syncUI(); this.requestDraw();
  }
  private beginFade(green: boolean, nextHole: boolean) {
    this.clearCelebration();
    if (nextHole) this.refocusSwing = !!this.swing && this.shadowRoot?.activeElement === this.swing;
    this.nextGreen = green; this.nextHole = nextHole; this.fadeApplied = false; this.elapsed = 0; this.phase = 'fade';
    if (this.reducedMotion) this.finishFade(); else this.setAnimationSettled(false);
  }
  private applyFade() {
    if (this.fadeApplied) return;
    this.prediction = undefined; this.terrain = undefined;
    this.fadeApplied = true; this.green = this.nextGreen;
    if (this.nextHole) {
      this.breeze = 0;
      if (!this.hasAttribute('review') && this.hole.version !== 'practice') {
        this.hole = generateHole(this.nextSettings());
        this.generated = true;
      }
      this.ball = { ...this.hole.tee }; this.strokes = 0; this.result = ''; this.lastShot = null;
      this.notifyHole();
    }
    this.prepareAim();
  }
  private finishFade() {
    this.applyFade();
    if (this.lastShot?.outcome === 'rest') this.result = '';
    this.impactAge = this.nextHole ? 0 : 2;
    this.phase = 'aim'; this.setAnimationSettled(this.reducedMotion || !this.nextHole);
    this.syncUI(); this.requestDraw();
  }
  protected updateFrame(delta: number) {
    if (this.book?.open) return;
    this.breeze += delta;
    if (this.phase === 'aim') {
      this.impactAge += delta;
      // Let the island come to life briefly, then stop requesting frames.
      if (this.impactAge >= (this.lastShot ? 1.55 : 3.2)) {
        this.result = ''; this.syncUI(); this.setAnimationSettled(true);
      }
    } else if (this.phase === 'power' || this.phase === 'accuracy') {
      this.meterTime += delta * METER_RATE;
      if (this.phase === 'accuracy' && this.meterTime >= this.accuracyStart + 1) {
        this.result = 'No rush. Try the swing again.'; this.phase = 'aim'; this.setAnimationSettled(true);
        this.syncUI();
      } else this.updateMeter();
    } else if (this.phase === 'travel' && this.shot) {
      this.elapsed += delta;
      while (this.sampleIndex + 1 < this.shot.samples.length && this.shot.samples[this.sampleIndex + 1].t <= this.elapsed) this.sampleIndex++;
      const sample = this.shot.samples[this.sampleIndex]; this.ball = { x: sample.x, y: sample.y }; this.height = sample.height;
      if (this.elapsed >= this.shot.duration) this.finishShot();
    } else if (this.phase === 'fade') {
      this.elapsed += delta;
      if (this.elapsed >= 0.28) this.applyFade();
      if (this.elapsed >= 0.56) this.finishFade();
    } else if (this.phase === 'complete' && !this.hasAttribute('review')) {
      this.elapsed += delta;
      if (this.elapsed >= 2.2) {
        if (roundFinished(this.round)) this.showScorecard();
        else this.beginFade(false, true);
      }
    }
  }
  private syncUI() {
    if (!this.score) return;
    const card = this.round;
    const played = card?.scores.length ?? 0;
    const total = relative(card ? sum(card.scores) - sum(this.pars.slice(0, played)) : this.total);
    const number = card ? Math.min(card.length, played + (this.phase === 'complete' ? 0 : 1)) : this.hole.settings.index + 1;
    const holeLabel = card ? `${number}/${card.length}` : String(number).padStart(2, '0');
    const { conditions } = this.hole;
    const toPin = distance(this.ball, this.hole.cup);
    const pinDistance = conditions ? ' · ' + Math.round(toPin * conditions.yardsPerUnit * (this.green ? 3 : 1)) + (this.green ? ' ft' : ' yd') : '';
    label(this.nameplate, islandFor(this.hole).name);
    label(this.details, `Hole ${holeLabel} · Par ${this.hole.par}${pinDistance}`);
    this.caddie.weather.hidden = !conditions;
    if (conditions) this.caddie.showWeather(conditions, this.green);
    const canOpen = this.generated && !this.hasAttribute('review');
    this.score.toggleAttribute('data-card', canOpen);
    this.score.disabled = !canOpen || this.phase === 'travel' || this.phase === 'fade';
    label(this.scoreText, !card && this.hoverScore ? `${this.holes} ${this.holes === 1 ? 'hole' : 'holes'}` : total);
    const scoreLabel = card ? `Round score ${total}. ${played} of ${card.length} played.` :
      `${this.hasAttribute('review') ? 'Lab' : 'Total'} score ${total}. ${this.holes} holes played.`;
    this.score.setAttribute('aria-label', (canOpen ? 'Scorecard. ' : '') + scoreLabel);
    const active = this.phase === 'power' || this.phase === 'accuracy';
    const rest = this.phase === 'aim';
    const complete = this.phase === 'complete';
    this.hud.hidden = this.phase === 'travel' || this.phase === 'fade';
    if (this.refocusSwing && !this.hud.hidden) {
      if (document.activeElement === document.body && this.isConnected) this.swing.focus({ preventScroll: true });
      this.refocusSwing = false;
    }
    this.hud.setAttribute('data-mode', complete ? 'complete' : active ? 'meter' : 'aim');
    label(this.feedback, this.result);
    this.feedback.hidden = !this.result || active || this.phase === 'fade';
    this.feedback.toggleAttribute('data-finish', complete);
    if (complete && conditions && this.lastShot) {
      const yards = distance(this.lastShot.start, this.hole.cup) * conditions.yardsPerUnit;
      const finish = this.green ? Math.round(yards * 3) + ' ft putt' :
        Math.round(yards) + ' yd ' + (surfaceAt(this.lastShot.start, this.hole) === 'sand' ? 'bunker shot' : 'hole-out');
      this.feedback.setAttribute('data-finish-detail', finish);
    } else this.feedback.removeAttribute('data-finish-detail');
    this.feedback.toggleAttribute('data-right', this.hole.cup.x < 128);
    const lie = surfaceAt(this.ball, this.hole);
    const shot = rest ? this.preview() : undefined;
    const warning = shot?.outcome === 'water' || shot?.outcome === 'outside';
    const ready = shot?.outcome === 'cup';
    const showBag = !!conditions && rest && !this.green;
    this.hud.toggleAttribute('data-tour', !!conditions && !complete);
    this.hud.toggleAttribute('data-putting', this.putting && rest);
    this.hud.toggleAttribute('data-ready', ready);
    this.caddie.club.hidden = !showBag;
    this.caddie.club.disabled = this.paused;
    if (showBag) this.caddie.showClub(this.club, lie);
    else this.caddie.close();
    this.caddie.showPace(this.putting && rest, this.paused);
    const terrain = !this.strokes && conditions ? 'Tee' : lie[0].toUpperCase() + lie.slice(1);
    const hint = this.pointer !== undefined || warning || shot?.skip || shot?.boosted || ready;
    if (!active) label(this.status, complete ? 'In the cup!' : this.paused ? 'Paused' :
      this.putting && shot && conditions ?
        `Putt ${this.strokes + 1} · ${ready ? 'On line!' : warning ? this.aimHint() : Math.round(distance(shot.end, this.hole.cup) * conditions.yardsPerUnit * 3) + ' ft off'}` :
      rest && hint ? this.aimHint() :
      `${this.green ? 'Putt' : 'Shot'} ${this.strokes + 1} · ${terrain}`);
    label(this.swing, complete ? this.hasAttribute('review') ? 'Replay hole' : roundFinished(card) ? 'Scorecard' : 'Next hole' :
      rest ? this.putting ? 'Putt' : this.reducedMotion ? 'Take shot' : this.green ? 'Putt' : 'Swing' :
      this.phase === 'power' ? 'Set power' : 'Set accuracy');
    this.swing.disabled = this.paused;
    this.meter.hidden = complete || this.reducedMotion || this.putting;
    this.readout.hidden = complete;
    this.fill.style.opacity = rest ? '.32' : '1';
    this.targetTick.hidden = this.phase === 'accuracy';
    this.targetTick.style.left = `${meterAtPower(this.targetPower)*100}%`;
    this.powerTick.hidden = this.phase !== 'accuracy';
    this.powerTick.style.left = `${meterAtPower(this.lockedPower)*100}%`;
    this.updateMeter();
  }

  private updateMeter() {
    if (!this.meter) return;
    const rest = this.phase === 'aim';
    const value = rest ? ACCURACY_CENTER : meterPosition(this.meterTime);
    const power = this.phase === 'power' ? powerAtMeter(value) : this.lockedPower;
    const waiting = this.phase === 'accuracy' && this.meterTime < this.accuracyStart;
    if (this.phase === 'power') label(this.status, power === 0 ? 'Get ready…' : 'Tap at gold');
    if (this.phase === 'accuracy') label(this.status, waiting ? 'Wait for return…' : 'Tap in green');
    // Keep focus across all three presses, even on a late selection.
    const disabled = String(this.paused || waiting);
    if (this.swing.getAttribute('aria-disabled') !== disabled) this.swing.setAttribute('aria-disabled',disabled);
    const { conditions } = this.hole;
    let readout = rest ? `Target ${Math.round(this.targetPower * 100)}%` : `Power ${Math.round(power * 100)}%`;
    if (rest && conditions) {
      const yards = rangeAt(this.ball, this.hole, this.club) * this.targetPower * conditions.yardsPerUnit;
      if (this.putting) {
        readout = `Pace ${Math.round(yards * 3)} ft`;
        this.caddie.pace.value = String(Math.round(this.targetPower * 1000));
        this.caddie.pace.setAttribute('aria-valuetext', readout);
        this.caddie.pace.style.setProperty('--pace', `${this.targetPower * 100}%`);
      } else readout = `${Math.round(yards)} yd · ${Math.round(this.targetPower * 100)}%`;
    }
    label(this.readout, readout);
    this.fill.style.width = `${(rest ? meterAtPower(this.targetPower) : value)*100}%`;
    this.needle.style.left = `${value*100}%`;
  }

  protected drawFrame() {
    if (!this.isConnected || !this.initialized) return;
    const c = this.context, camera = this.camera();
    const w = this.canvasWidth, h = this.canvasHeight;
    if (!this.terrain) {
      this.terrain = document.createElement('canvas');
      this.terrain.width = this.canvas.width; this.terrain.height = this.canvas.height;
      const background = this.terrain.getContext('2d', {alpha:false})!;
      background.scale(this.canvas.width/w,this.canvas.height/h);
      this.building = paintIsland(background,this.hole,camera,w,h);
      this.pond = duckPond(this.hole);
    }
    c.drawImage(this.terrain,0,0,w,h);
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.translate(camera.x,camera.y); c.scale(camera.scale,camera.sy);
    if (this.building) animateLandmark(c,islandFor(this.hole),this.building,this.breeze);
    if (this.pond) ducks(c,this.pond,this.breeze);
    if (this.hasAttribute('show-route') && !this.green) route(c,this.hole);
    pin(c,this.hole.cup,this.green,this.breeze,this.hole.conditions?.wind);
    if (this.phase === 'aim' || this.phase === 'power' || this.phase === 'accuracy') {
      guide(c,this.ball,this.target,this.preview(),this.green,this.pointer !== undefined,!!this.hole.conditions);
    }
    let squash = 0;
    const power = this.lastShot?.power ?? 0;
    if (this.phase === 'travel' && this.shot && this.lastShot) {
      trail(c,this.shot,this.sampleIndex,power,this.green,this.perfect);
      if (!this.green) {
        impact(c,this.lastShot.start,this.elapsed,'#deff78',false);
        const sinceLanding = this.elapsed - this.shot.flightTime;
        if (this.shot.skip) impact(c,this.shot.skip,this.elapsed - this.shot.skip.t,'#85faff',false);
        impact(c,this.shot.landing,sinceLanding,'#fffbbc',false);
        if (sinceLanding > 0) squash = .17*Math.sin(sinceLanding*36)*Math.exp(-sinceLanding*12);
      }
    } else if (this.phase === 'aim' && this.lastShot && this.impactAge < .6) {
      const water = this.lastShot.outcome === 'water';
      impact(c,this.lastShot.end,this.impactAge,water ? '#85faff' : '#fff4af',this.green);
    }
    if (this.phase !== 'complete' && !(this.phase === 'fade' && this.nextHole && !this.fadeApplied)) {
      golfBall(c,this.ball,this.green,this.height,power,squash,camera.scale/camera.sy,!!this.hole.conditions);
    }
    c.restore();
    if (this.phase === 'complete' && !this.reducedMotion) confetti(c,w,h,this.elapsed);
    if (this.phase === 'fade') {
      const alpha = Math.max(0,1-Math.abs(this.elapsed-.28)/.28);
      c.fillStyle = `rgba(12,43,61,${alpha})`; c.fillRect(0,0,w,h);
    }
  }
}
export function registerPocketGolf() {
  if (typeof customElements !== 'undefined' && !customElements.get('pocket-golf')) customElements.define('pocket-golf', PocketGolfElement);
}

declare global {
  interface HTMLElementTagNameMap { 'pocket-golf': PocketGolfElement; }
}

export { createReview, parseReviews, reviewText, holeFingerprint, REVIEW_STORAGE_KEY, REVIEW_TAGS } from './reviews.js';
export type { HoleReview, Verdict } from './reviews.js';
