import { type GameStorage, pickRandom, CanvasSaverElement, normalizeSpeed, resolveCanvasSize } from "@screenjoy/runtime";
import { bookmarkKey, legacyBookmarkKey, parseBookmark } from "./saves.js";
import { Expedition } from "./expedition.js";
import { Feedback } from "./feedback.js";
import { cars, districts, type Journey } from "./journey.js";
import { Panel, type Action } from "./panel.js";
import { bridgeLayout, type Layout } from "./bridge.js";
import { Renderer } from "./renderer.js";

function illustrated(route?: Journey) {
  return route?.kind === "train" || route?.kind === "post" || route?.kind === "comic" || route?.kind === "lcars";
}

function read(storage: GameStorage, seed: string) {
  const current = storage.getItem(bookmarkKey(seed));
  if (current != null) return parseBookmark(current);
  const old = parseBookmark(storage.getItem(legacyBookmarkKey(seed)));
  return old && { index: old.index, legacy: old.index };
}

function save(storage: GameStorage, { seed, index, legacy }: Expedition) {
  try {
    if ((read(storage, seed)?.index ?? 0) < index) {
      storage.setItem(bookmarkKey(seed), legacy ? [index, legacy].join("/") : String(index));
      if (legacy && index === legacy + 1) storage.removeItem(legacyBookmarkKey(seed));
    }
    return true;
  } catch { return false; }
}

export class AtlasQuestElement extends CanvasSaverElement {
  static observedAttributes = [...CanvasSaverElement.observedAttributes, "seed", "speed"];
  private game?: Expedition;
  private feedback?: Feedback;
  private renderer?: Renderer;
  private preference?: MediaQueryList;
  private wide = false;
  private bank: Layout = "bank";
  private artSize?: { renderWidth: number; renderHeight: number };
  private panel = new Panel(this.shadowRoot!, action => this.act(action), () => this.storage.messages);

  protected get defaultSeed() { return "1996"; }
  protected randomSettings(random: () => number) {
    return {
      speed: pickRandom([0.75, 1, 1.25, 1.5], random),
    };
  }

  get speed(): number { return normalizeSpeed(this.getAttribute("speed"), 1); }
  set speed(value: string | number | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1)));
  }
  get gatesCleared() { return this.game?.index ?? 0; }

  protected get animationStopped() { return this.speed === 0; }
  protected get resolutionScale() { return 1; }
  protected get maxCanvasWidth() { return 864; }
  protected get maxCanvasHeight() { return 576; }
  protected get fullscreenPixelBudget() { return null; }
  private get reduced() { return this.preference?.matches && this.getAttribute("motion") !== "allow"; }

  protected elementDidConnect() {
    this.setAttribute("aria-hidden", "false");
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", "Atlas Quest");
    if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    this.preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.preference.addEventListener("change", this.motionChanged);
    this.addEventListener("keydown", this.key);
  }

  protected elementDidDisconnect() {
    this.preference?.removeEventListener("change", this.motionChanged);
    this.removeEventListener("keydown", this.key);
    this.renderer = this.preference = undefined;
  }

  protected canvasDidResize() {
    const { width, height } = this.getBoundingClientRect();
    this.bank = bridgeLayout(width, height);
    this.panel.layout(this.bank);
    this.wide = width >= 600 && width >= height * 1.2;
    // Preserve film detail on high-density phones. The software archive
    // renderer keeps its original, smaller pixel budget.
    this.artSize = resolveCanvasSize({ width, height, resolutionScale: this.pixelRatio,
      maxWidth: 1536, maxHeight: 960, devicePixelRatio: 1 });
  }

  protected resetScene() {
    if (!this.game || this.game.seed !== this.seed) {
      let saved;
      try { saved = read(this.storage, this.seed); }
      catch { /* Continue in memory when storage is blocked. */ }
      const { index, legacy } = saved ?? { index: 0, legacy: 0 };
      this.game = new Expedition(this.seed, index, legacy);
      this.renderer = undefined;
    }
    this.syncMotion();
  }

  private motionChanged = () => {
    this.syncMotion();
    this.requestDraw();
  };

  private syncMotion() {
    const game = this.game!;
    this.panel.pause(this.paused);
    if (this.paused) {
      if (game.phase === "walking") this.panel.walking(false, "Paused", game.route.kind);
      return;
    }
    if (this.reduced || !this.speed) game.opening = 1;
    if (game.phase !== "walking") return;
    if (this.reduced || (game.route.kind === "lcars" && this.speed && !game.crossing)) this.arrive();
    else this.panel.walking(!this.speed, districts[game.route.district].name, game.route.kind);
  }

  private arrive() {
    const game = this.game!;
    game.arrive();
    this.showQuestion(game);
  }

  private showQuestion(game: Expedition) {
    this.feedback ??= new Feedback(this.storage);
    this.panel.show(game.challenge, game.index, this.feedback.load(game.challenge.id), game.route.kind);
  }

  protected attributeDidChange(name: string) {
    if (name === "seed") this.resetScene();
    else if (["motion", "paused", "speed"].includes(name)) this.syncMotion();
  }

  private act(action: Action) {
    const game = this.game;
    if (!game || !this.isConnected || this.paused || document.visibilityState === "hidden") return;
    if (game.phase !== "walking" && this.feedback) {
      if (action === "export") return this.panel.download(this.feedback.json());
      if (action === "up" || action === "down") {
        // Solving advances the bookmark before the question leaves the panel.
        const solved = game.phase === "solved";
        const index = solved ? game.index - 1 : game.index;
        return this.panel.rated(this.feedback.toggle(game.challenge, game.seed, index, action, solved, game.legacy));
      }
    }
    if (game.phase === "walking" && action === "visit") {
      this.focus({ preventScroll: true });
      this.arrive();
    } else if (game.phase === "asking") {
      if (action === "hint") this.panel.clue();
      else if (typeof action === "number") {
        if (!game.answer(action)) return this.panel.miss(action);
        if (this.reduced || !this.speed) game.opening = 1;
        const saved = save(this.storage, game);
        const destination = game.route.district !== game.previous ? districts[game.route.district].name
          : game.route.kind === "train" ? cars[game.route.car] : undefined;
        this.panel.solved(game.challenge, game.index - 1, saved, destination, this.feedback?.solved(game.challenge));
      }
    } else if (game.phase === "solved" && action === "pass") {
      game.proceed();
      if (!this.speed && illustrated(game.crossing)) game.crossing = undefined;
      this.focus({ preventScroll: true });
      this.syncMotion();
    }
    this.requestDraw();
  }

  private key = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || this.paused || !this.game) return;
    const key = event.key.toLowerCase();
    const enter = key === "enter" || key === " ";
    let action: Action | undefined;
    if (this.game.phase === "asking") {
      const index = "abcd1234".indexOf(key);
      if (index >= 0) action = index % 4;
      else if (key === "h") action = "hint";
      else if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) {
        const buttons = this.panel.answers;
        const current = buttons.indexOf(this.shadowRoot!.activeElement as HTMLButtonElement);
        const delta = key === "arrowleft" ? -1 : key === "arrowright" ? 1
          : (key === "arrowup" ? -1 : 1) * this.panel.columns;
        buttons[current < 0 ? 0 : (current + delta + 4) % 4].focus();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    } else if (enter && this.game.phase === "solved") action = "pass";
    else if (enter && this.speed === 0) action = "visit";
    if (action !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) this.act(action);
    }
  };

  protected updateFrame(deltaSeconds: number) {
    const game = this.game!;
    const walking = game.phase === "walking";
    game.step(deltaSeconds * this.speed);
    if (walking && game.phase === "asking") this.showQuestion(game);
  }

  protected drawFrame() {
    if (!this.game) return;
    const { route, crossing, travel } = this.game;
    const detailed = illustrated(route) || (travel < 0 && illustrated(crossing));
    const size = detailed ? this.artSize : undefined;
    const width = size?.renderWidth ?? this.layoutWidth, height = size?.renderHeight ?? this.layoutHeight;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.renderer ??= new Renderer(this.layoutWidth, this.layoutHeight, () => {
      if (this.isConnected) this.requestDraw();
    });
    this.renderer.render(this.context, this.game, this.wide, this.bank);
  }
}

export function registerAtlasQuest() {
  if (typeof window === "undefined" || typeof customElements === "undefined" || customElements.get("atlas-quest")) return;
  customElements.define("atlas-quest", AtlasQuestElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "atlas-quest": AtlasQuestElement;
  }
}
