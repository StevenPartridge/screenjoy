import { pickRandom, normalizeSpeed, SaverElement } from "@screenjoy/runtime";
import { options, type Move } from "./holdem.js";
import { nextHand, readLine, step } from "./journey.js";
import { journal } from "./journal.js";
import { Bookmark } from "./save.js";
import { styles } from "./styles.js";
import { raisePanel, table } from "./table.js";

export class NightTrainPokerElement extends SaverElement {
  static observedAttributes = [...SaverElement.observedAttributes, "seed", "speed"];
  private bookmark!: Bookmark;
  private preference?: MediaQueryList;
  private room = document.createElement("div");
  private playfield = document.createElement("div");
  private cover = document.createElement("div");
  private paper = document.createElement("section");
  private elapsed = 0;
  private page = "";
  private opener = "";

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.room.className = "room";
    this.playfield.className = "play";
    this.cover.className = "cover";
    this.paper.className = "paper";
    this.paper.setAttribute("role", "dialog");
    this.paper.setAttribute("aria-labelledby", "heading");
    this.paper.tabIndex = -1;
    this.cover.append(this.paper);
    this.room.append(this.playfield, this.cover);
    this.shadowRoot!.append(style, this.room);
    this.room.addEventListener("click", this.handleClick);
    this.room.addEventListener("input", this.input);
  }

  get seed(): string { return this.getAttribute("seed") ?? "1944"; }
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
  get handsPlayed() { return this.bookmark?.game.stats.hands ?? 0; }
  protected get animationStopped() { return this.speed === 0; }
  protected get fullscreenPixelBudget() { return null; }
  private get instant() { return !this.speed || (this.preference?.matches && this.getAttribute("motion") !== "allow"); }
  private get waiting() {
    const { hand } = this.bookmark.game;
    return this.paused || !!this.page || hand.actor === 0 || hand.awards.length > 0;
  }

  protected elementDidConnect() {
    this.setAttribute("aria-hidden", "false");
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", "Night Train Poker");
    if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    this.addEventListener("keydown", this.key);
    this.preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.preference.addEventListener("change", this.sync);
    window.addEventListener("storage", this.changed);
    document.addEventListener("visibilitychange", this.sync);
  }

  protected elementDidDisconnect() {
    this.removeEventListener("keydown", this.key);
    this.preference?.removeEventListener("change", this.sync);
    window.removeEventListener("storage", this.changed);
    document.removeEventListener("visibilitychange", this.sync);
  }

  protected resetScene() {
    if (this.bookmark?.seed !== this.seed) this.bookmark = new Bookmark(this.seed);
    else this.bookmark.refresh();
    this.page = "";
    this.render();
  }

  protected attributeDidChange(name: string) {
    if (name === "seed") this.resetScene();
    else this.sync();
  }

  private changed = (event: StorageEvent) => {
    if (event.key === null || event.key === this.bookmark.key) this.sync();
  };

  private sync = () => {
    if (this.bookmark.refresh()) this.page = "";
    this.render();
  };

  private render(skip = false) {
    const { game, seed } = this.bookmark;
    if ((skip || this.instant) && document.visibilityState !== "hidden" && !this.waiting) {
      while (!this.waiting && step(game, seed)) { /* Resolve only through the next decision. */ }
      this.bookmark.save();
    }
    this.elapsed = 0;
    this.room.inert = this.paused;
    this.playfield.inert = !!this.page;
    this.cover.hidden = !this.page;
    this.playfield.innerHTML = table(game, this.bookmark.warning);
    this.setAnimationSettled(this.waiting);
  }

  private close() {
    this.page = "";
    this.render();
    this.playfield.querySelector<HTMLButtonElement>(`[data-go="${this.opener}"]`)?.focus({ preventScroll: true });
  }

  private open(page: string) {
    if (!this.page) this.opener = page;
    this.page = page;
    this.playfield.inert = true;
    this.setAnimationSettled(true);
    const { game } = this.bookmark;
    const [section, id, , line] = page.split("-");
    if (section === "topic" && line !== undefined && readLine(game, Number(id), Number(line))) this.bookmark.save();
    this.cover.hidden = false;
    this.paper.innerHTML = '<button class="close" data-go="close" aria-label="Close">×</button>' +
      (page === "raise" ? raisePanel(game.hand) : journal(game, page));
    this.paper.scrollTop = 0;
    this.paper.focus({ preventScroll: true });
    if (page === "raise") this.amount(options(game.hand).min);
  }

  private input = (event: Event) => {
    const field = event.target;
    if (field instanceof HTMLInputElement && this.page === "raise") this.amount(field.valueAsNumber, field);
  };

  private amount(value: number, source?: HTMLInputElement) {
    const h = this.bookmark.game.hand;
    const { min, max } = options(h);
    const valid = Number.isInteger(value) && value >= min && value <= max;
    const confirm = this.paper.querySelector<HTMLButtonElement>(".confirm")!;
    confirm.disabled = !valid;
    confirm.textContent = !valid ? `Enter ${min}–${max}` : (value === max ? "All in · " : h.target ? "Raise to " : "Bet ") + value;
    if (valid) this.paper.querySelectorAll("input").forEach(field => {
      if (field !== source) field.valueAsNumber = value;
    });
  }

  private key = (event: KeyboardEvent) => {
    if (this.paused || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (this.page) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      return this.close();
    }
    const key = event.key.toLowerCase();
    if (!["c", "x", "r", "n"].includes(key)) return;
    const action = this.playfield.querySelector<HTMLButtonElement>(`[aria-keyshortcuts="${key}"]`);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) action.click();
  };

  private handleClick = (event: MouseEvent) => {
    if (this.paused || !this.isConnected || document.visibilityState === "hidden") return;
    if (this.bookmark.refresh()) return this.resetScene();
    const target = event.target as Element;
    const action = target.closest<HTMLButtonElement>("button")?.dataset.go;
    if (target === this.cover || action === "close") return this.close();
    if (!action) return;
    if (action.startsWith("set-")) return this.amount(Number(action.slice(4)));
    if (action === "skip") {
      this.focus({ preventScroll: true });
      return this.render(true);
    }
    const { game, seed } = this.bookmark;
    if (action === "deal") {
      if (!nextHand(game, seed)) return;
    } else if (action === "call" || action === "fold" || action === "confirm") {
      const move: Move = action === "confirm" ? this.paper.querySelector<HTMLInputElement>("input[type=number]")!.valueAsNumber : action;
      if (game.hand.actor !== 0 || !step(game, seed, move)) return;
    } else return this.open(action);
    this.page = "";
    this.bookmark.save();
    this.focus({ preventScroll: true });
    this.render();
    if (!this.instant && action === "deal") this.animateCards(".hand .card");
  };

  private animateCards(selector: string) {
    this.playfield.querySelectorAll(selector).forEach((card, i) => {
      card.animate([{ opacity: 0, translate: "0 -22%", rotate: "-7deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
        { duration: 270 / Math.max(this.speed, .6), delay: i * 60 / Math.max(this.speed, .6), fill: "backwards", easing: "ease-out" });
    });
  }

  protected updateFrame(deltaSeconds: number) {
    if (this.waiting || document.visibilityState === "hidden") return;
    this.elapsed += deltaSeconds * this.speed;
    const { game, seed } = this.bookmark;
    if (this.elapsed < (game.hand.players[0].folded ? .21 : .65)) return;
    if (this.bookmark.refresh()) return this.resetScene();
    const count = game.hand.board.length;
    if (!step(game, seed)) return;
    this.bookmark.save();
    this.render();
    if (count !== game.hand.board.length) this.animateCards(`.board .card:nth-child(n+${count + 1})`);
  }

  protected drawFrame() { /* The table changes only at discrete turns. */ }
}

export function registerNightTrainPoker() {
  if (typeof window === "undefined" || typeof customElements === "undefined" || customElements.get("night-train-poker")) return;
  customElements.define("night-train-poker", NightTrainPokerElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "night-train-poker": NightTrainPokerElement;
  }
}
