import { pickRandom, CanvasSaverElement, normalizeSpeed } from "@screenjoy/runtime";
import { Expedition } from "./expedition.js";
import { Feedback } from "./feedback.js";
import { districts } from "./journey.js";
import { Panel, type Action } from "./panel.js";
import { Renderer } from "./renderer.js";

const bookmark = (seed: string) => "screenjoy.atlas-quest.v2:" + seed;
const oldBookmark = (seed: string) => "screenjoy.atlas-quest.v1:" + seed;

function read(seed: string) {
  try {
    const current = localStorage.getItem(bookmark(seed));
    if (current == null) {
      const index = Number(localStorage.getItem(oldBookmark(seed)));
      if (Number.isSafeInteger(index) && index > 0 && index < 1e9) return { index, legacy: index };
    } else {
      const [index, legacy = 0] = current.split("/").map(Number);
      if (Number.isSafeInteger(index) && index > 0 && index < 1e9 &&
          Number.isSafeInteger(legacy) && legacy >= 0 && legacy <= index) return { index, legacy };
    }
  } catch { /* Third-party and private embeds can block storage. */ }
  return { index: 0, legacy: 0 };
}

function save({ seed, index, legacy }: Expedition) {
  try {
    if (read(seed).index < index) {
      localStorage.setItem(bookmark(seed), legacy ? `${index}/${legacy}` : String(index));
      if (legacy && index === legacy + 1) localStorage.removeItem(oldBookmark(seed));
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
  private panel = new Panel(this.shadowRoot!, action => this.act(action));

  get seed(): string { return this.getAttribute("seed") ?? "1996"; }
  set seed(value: string | number | null | undefined) {
    if (value == null) this.removeAttribute("seed");
    else this.setAttribute("seed", String(value));
  }
  protected randomSettings() {
    return {
      speed: pickRandom([0.75, 1, 1.25, 1.5]),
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
    this.wide = width >= 600 && width >= height * 1.2;
  }

  protected resetScene() {
    if (!this.game || this.game.seed !== this.seed) {
      const { index, legacy } = read(this.seed);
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
      if (game.phase === "walking") this.panel.walking(false, "Paused");
      return;
    }
    if (this.reduced || !this.speed) game.opening = 1;
    if (game.phase !== "walking") return;
    if (this.reduced) this.arrive();
    else this.panel.walking(!this.speed, districts[game.route.district].name);
  }

  private arrive() {
    const game = this.game!;
    game.arrive();
    this.showQuestion(game);
  }

  private showQuestion(game: Expedition) {
    this.feedback ??= new Feedback();
    this.panel.show(game.challenge, game.index, this.feedback.load(game.challenge.id));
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
        const saved = save(game);
        const destination = game.route.district !== game.previous ? districts[game.route.district].name : undefined;
        this.panel.solved(game.challenge, game.index - 1, saved, destination, this.feedback?.solved(game.challenge));
      }
    } else if (game.phase === "solved" && action === "pass") {
      game.proceed();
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
    this.renderer ??= new Renderer(this.canvas.width, this.canvas.height);
    const { route, travel, previous, door, time } = this.game;
    this.renderer.render(this.context, route, travel, previous, door, time, this.wide);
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
