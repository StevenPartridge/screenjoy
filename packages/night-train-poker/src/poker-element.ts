import { normalizeSpeed, pickRandom, SaverElement } from "@screenjoy/runtime";
import { options, type Hand } from "./holdem.js";
import { applyTurn, resume, type Journey, type Turn } from "./engine.js";
import { Bookmark } from "./save.js";
import type { WeightedConfirm } from "./tavern/weighted-confirm.js";

type TurnHandler = (turn: Turn) => string | null | PromiseLike<string | null>;
type Pending = { turn: Turn; topic?: string };
const tossDuration = 320;

type Edition = {
  title: string;
  key: (seed: string, tour: boolean) => string;
  styles: string;
  table: (game: Journey, warning: string, sound: boolean, tour: boolean) => string;
  journal: (game: Journey, page: string, tour: boolean, link?: string) => string;
  raisePanel: (hand: Hand) => string;
  coins?: (amount: number) => string;
  payout?: (field: HTMLElement, hand: Hand, speed: number, delay: number) => void;
  weighted?: WeightedConfirm;
  sounds?: {
    enabled: boolean;
    play(kind: "wood" | "gold" | "cards", size?: number): void;
    toggle(): void;
    stop(): void;
  };
};

export abstract class PokerElement extends SaverElement {
  static observedAttributes = [...SaverElement.observedAttributes, "seed", "speed"];
  private bookmark?: Bookmark;
  private supplied?: string | null;
  private remote?: Journey;
  private pending?: Pending;
  private turnWarning = "";
  /** Set before mounting to handle turns instead of listening for poker-action.
   * Return authoritative JSON, or null to decline without losing the last hand.
   * A missing initial snapshot starts a fresh table. */
  declare onTurn?: TurnHandler;
  private connected = false;
  protected storyTour = false;
  protected storyLink?: string;
  private toured = false;
  private preference?: MediaQueryList;
  private room = document.createElement("div");
  private playfield = document.createElement("div");
  private cover = document.createElement("div");
  private paper = document.createElement("section");
  private elapsed = 0;
  private page = "";
  private opener = "";

  constructor(private edition: Edition) {
    super();
    const style = document.createElement("style");
    style.textContent = edition.styles;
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
    const { weighted } = edition;
    if (weighted) this.room.addEventListener("pointerdown", event => {
      if (!this.room.inert) weighted.pointer(event, this.room, this.activate);
    });
    this.playfield.addEventListener("contextmenu", event=>{
      const seat=(event.target as HTMLElement).closest<HTMLButtonElement>(".seat");
      if(!this.edition.coins||!seat||this.room.inert||this.page||!seat.dataset.go)return;
      event.preventDefault();
      if(this.bookmark?.refresh())return this.resetScene();
      const box=this.room.getBoundingClientRect();
      this.paper.style.setProperty("--x", (event.clientX-box.left)+"px");
      this.paper.style.setProperty("--y", (event.clientY-box.top)+"px");
      this.edition.sounds?.play("wood");
      this.open(seat.dataset.go.replace("person-","context-"));
      this.opener=seat.dataset.go;
    });
  }

  protected get defaultSeed() { return "1944"; }
  protected randomSettings(random: () => number) {
    return { speed: pickRandom([0.75, 1, 1.25, 1.5], random) };
  }

  private get game() { return this.remote ?? this.bookmark!.game; }

  /** Set before connection to opt out of all local reads, writes and turn resolution.
   * null is a fresh table. Reassign the authoritative value to acknowledge a turn. */
  get snapshot() { return this.supplied; }
  set snapshot(value: string | null | undefined) {
    if (value === undefined && this.supplied !== undefined) {
      throw new Error("Mount a fresh element to resume local play.");
    }
    if (value === undefined) return;
    const game = resume(value, this.seed);
    const before = this.remote;
    const pending = this.pending;
    // An unchanged opponent turn must wait for Skip ahead or a host refresh.
    // Otherwise a reduced-motion table immediately submits the same turn again.
    const stalled = (pending?.turn === "auto" || pending?.turn === "skip") &&
      (value === this.supplied || JSON.stringify(before) === JSON.stringify(game));
    this.turnWarning = stalled ? "Turn not confirmed · Use Skip ahead to retry" : "";
    this.supplied = value;
    this.remote = game;
    this.bookmark = undefined;
    this.pending = undefined;
    if (!this.connected) return;
    this.page = "";
    if (pending?.topic && typeof pending.turn === "object" &&
        game.regulars[pending.turn.passenger].read.includes(pending.turn.line)) {
      this.open(pending.topic);
    }
    this.render();
    if (before && pending && !this.page && before.number === game.number && !before.hand.awards.length) {
      this.animateTurn(pending.turn, before.hand.actor, before.hand.players[before.hand.actor]?.total, before.hand.board.length);
    } else if (pending?.turn === "deal" && before && game.number === before.number + 1) {
      this.dealCards();
    }
  }

  get speed(): number { return normalizeSpeed(this.getAttribute("speed"), 1); }
  set speed(value: string | number | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1)));
  }
  get handsPlayed() { return this.remote?.stats.hands ?? this.bookmark?.game.stats.hands ?? 0; }
  protected get animationStopped() { return this.speed === 0; }
  protected get fullscreenPixelBudget() { return null; }
  private get instant() { return !this.speed || (this.preference?.matches && this.getAttribute("motion") !== "allow"); }
  private get waiting() {
    const { hand } = this.game;
    return this.paused || !!this.pending || !!this.turnWarning || !!this.page || hand.actor === 0 || hand.awards.length > 0;
  }

  protected elementDidConnect() {
    if (this.onTurn && this.supplied === undefined) this.snapshot = null;
    if (this.supplied === undefined) this.edition.weighted?.load(this.storage);
    this.setAttribute("aria-hidden", "false");
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", this.edition.title);
    if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    this.addEventListener("keydown", this.key);
    this.preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.preference.addEventListener("change", this.sync);
    if (this.supplied === undefined) window.addEventListener("storage", this.changed);
    document.addEventListener("visibilitychange", this.sync);
  }

  protected elementDidDisconnect() {
    this.edition.weighted?.cancel();
    this.connected = false;
    this.pending = undefined;
    this.edition.sounds?.stop();
    this.removeEventListener("keydown", this.key);
    this.preference?.removeEventListener("change", this.sync);
    window.removeEventListener("storage", this.changed);
    document.removeEventListener("visibilitychange", this.sync);
  }

  protected resetScene() {
    this.connected = true;
    this.pending = undefined;
    this.turnWarning = "";
    if (this.supplied !== undefined) {
      this.remote = resume(this.supplied, this.seed);
    } else if (this.bookmark?.seed !== this.seed) {
      this.bookmark = new Bookmark(this.seed, this.storage, this.edition.key(this.seed, this.storyTour));
    } else this.bookmark.refresh();
    this.page = "";
    this.render();
    if (this.storyTour && !this.toured) {
      this.toured = true;
      this.open("people");
    }
  }

  protected attributeDidChange(name: string) {
    if (name === "seed") this.resetScene();
    else this.sync();
  }

  private changed = (event: StorageEvent) => {
    if (event.key === null || event.key === this.bookmark?.key) this.sync();
  };

  private sync = () => {
    if (this.bookmark?.refresh()) this.page = "";
    this.render();
  };

  private render() {
    this.elapsed = 0;
    this.room.inert = this.paused || !!this.pending;
    this.playfield.inert = !!this.page;
    this.cover.hidden = !this.page;
    this.playfield.innerHTML = this.edition.table(this.game, this.bookmark?.warning ?? this.turnWarning,
      this.edition.sounds?.enabled ?? false, this.storyTour);
    this.edition.weighted?.update(this.playfield);
    this.setAnimationSettled(this.waiting);
    if (this.instant && document.visibilityState !== "hidden" && !this.waiting) this.submit("skip");
  }

  private submit(turn: Turn, topic?: string): void {
    if (this.pending || !this.connected) return;
    if (this.supplied !== undefined) {
      this.pending = { turn, topic };
      this.room.inert = true;
      this.setAnimationSettled(true);
      if (this.onTurn) void this.requestTurn(this.pending, this.onTurn);
      else this.dispatchEvent(new CustomEvent<Turn>("poker-action", { detail: turn, bubbles: true, composed: true }));
      return;
    }
    const { hand } = this.game;
    const seat = hand.actor;
    const before = hand.players[seat]?.total;
    const count = hand.board.length;
    if (!applyTurn(this.game, turn, this.seed, this.storyTour)) return;
    this.bookmark!.save();
    if (topic) return this.open(topic);
    this.page = "";
    this.render();
    if (turn === "deal") this.dealCards();
    else this.animateTurn(turn, seat, before, count);
  }

  private async requestTurn(request: Pending, handler: TurnHandler) {
    // Even instant opponents must wait for the previous acknowledgement to finish.
    await Promise.resolve();
    if (this.pending !== request) return;
    try {
      const result = await handler(request.turn);
      if (this.pending !== request) return;
      if (result === null) return this.declineTurn();
      if (typeof result !== "string") throw new TypeError("Expected poker snapshot JSON.");
      this.snapshot = result;
    } catch (error) {
      if (this.pending !== request) return;
      this.declineTurn();
      this.dispatchEvent(new CustomEvent("poker-error", { detail: error, bubbles: true, composed: true }));
    }
  }

  private declineTurn() {
    this.pending = undefined;
    this.page = "";
    this.turnWarning = "Turn not confirmed · Try again";
    this.render();
  }

  private dealCards() {
    this.edition.sounds?.play("cards");
    if (!this.instant && !this.paused) this.animateCards(".hand .card");
  }

  private animateTurn(turn: Turn, seat: number, before: number, count: number) {
    if (this.paused || typeof turn === "object") return;
    const { hand } = this.game;
    const wager = turn !== "skip" && hand.players[seat] ? hand.players[seat].total - before : 0;
    if (hand.awards.length && !this.instant && document.visibilityState !== "hidden") {
      // Let a final call reach the pot, or the river land, before paying out.
      const delay = wager > 0 ? tossDuration : turn !== "skip" && hand.board.length > count ? 240 : 0;
      this.edition.payout?.(this.playfield, hand, this.speed, delay);
    }
    if (turn === "skip") return;
    if (wager > 0) this.toss(seat, wager);
    if (hand.board.length > count) {
      this.edition.sounds?.play("cards");
      if (!this.instant) this.animateCards(".board .card:nth-child(n+" + (count + 1) + ")");
    }
  }

  private close() {
    this.page = "";
    this.render();
    this.playfield.querySelector<HTMLButtonElement>(`[data-go="${this.opener}"]`)?.focus({ preventScroll: true });
  }

  private open(page: string): void {
    const game = this.game;
    const [section, id, , line] = page.split("-");
    if (section === "topic" && line !== undefined && !game.regulars[Number(id)].read.includes(Number(line))) {
      return this.submit({ passenger: Number(id), line: Number(line) }, page);
    }
    if (!this.page) this.opener = page;
    this.page = page;
    this.playfield.inert = true;
    this.setAnimationSettled(true);
    this.cover.hidden = false;
    this.paper.innerHTML = '<button class="close" data-go="close" aria-label="Close">×</button>' +
      (page === "raise" ? this.edition.raisePanel(game.hand) : this.edition.journal(game, page, this.storyTour, this.storyLink));
    this.edition.weighted?.update(this.paper);
    this.paper.scrollTop = 0;
    this.paper.focus({ preventScroll: true });
    if (page === "raise") this.amount(options(game.hand).min);
  }

  private input = (event: Event) => {
    const field = event.target;
    if (field instanceof HTMLInputElement && this.page === "raise") this.amount(field.valueAsNumber, field);
  };

  private amount(value: number, source?: HTMLInputElement) {
    const h = this.game.hand;
    const { min, max } = options(h);
    const valid = Number.isInteger(value) && value >= min && value <= max;
    const confirm = this.paper.querySelector<HTMLButtonElement>(".confirm")!;
    confirm.disabled = !valid;
    confirm.textContent = !valid ? `Enter ${min}–${max}` : (value === max ? "All in · " : h.target ? "Raise to " : "Bet ") + value + (this.edition.coins ? " GP" : "");
    if (!this.edition.coins) return this.syncAmount(value, valid, source);
    this.edition.weighted?.price(confirm, valid ? value - h.players[0].bet : 0);
    const pile = this.paper.querySelector(".bet-stack")!;
    const previous = pile.firstElementChild?.getAttribute("data-tier");
    pile.innerHTML = valid ? this.edition.coins(value) : "";
    if (!this.instant && previous && Number(pile.firstElementChild?.getAttribute("data-tier")) > Number(previous)) {
      pile.animate([{ filter: "brightness(1.4)" }, { filter: "brightness(1)" }], { duration: 180 });
    }
    this.paper.querySelector("output")!.textContent=valid?value+" GP":"—";
    this.syncAmount(value, valid, source);
  }

  private syncAmount(value: number, valid: boolean, source?: HTMLInputElement) {
    if (valid) this.paper.querySelectorAll("input").forEach(field => {
      if (field !== source) field.valueAsNumber = value;
    });
  }

  private key = (event: KeyboardEvent) => {
    if (this.room.inert || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (this.edition.weighted?.key(event, this.playfield, this.activate)) return;
    if (!event.repeat) this.edition.weighted?.cancel();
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
    const target = event.target as Element;
    const button = target.closest<HTMLButtonElement>("button");
    if (button?.dataset.hold) return;
    if (button || target === this.cover) this.activate(button);
  };

  private activate = (button: HTMLButtonElement | null) => {
    if (this.room.inert || !this.isConnected || document.visibilityState === "hidden") return;
    if (this.bookmark?.refresh()) return this.resetScene();
    const action = button?.dataset.go;
    if (!button || action === "close") return this.close();
    if (!action) return;
    if (action==="sound") {
      this.edition.sounds?.toggle(); this.render();
      this.playfield.querySelector<HTMLButtonElement>('[data-go="sound"]')?.focus({preventScroll:true});
      return;
    }
    if(action!=="call"&&action!=="confirm"&&action!=="deal")this.edition.sounds?.play("wood");
    if (action === "weighted") return this.edition.weighted?.toggle(this.room, this.bookmark && this.storage);
    if (action.startsWith("set-")) return this.amount(Number(action.slice(4)));
    let turn: Turn;
    if (action === "confirm") turn = this.paper.querySelector<HTMLInputElement>("input[type=number]")!.valueAsNumber;
    else if (action === "deal" || action === "call" || action === "fold" || action === "skip") turn = action;
    else return this.open(action);
    this.focus({ preventScroll: true });
    this.submit(turn);
  };

  private toss(seat:number, gp:number){
    if (!this.edition.coins || gp <= 0) return;
    this.edition.sounds?.play("gold",gp);
    if(this.instant)return;
    const root=this.playfield.getBoundingClientRect();
    const from=this.playfield.querySelector(`[data-seat="${seat}"] .coins`)??this.playfield.querySelector(`[data-seat="${seat}"]`);
    const to=this.playfield.querySelector(".pot .coins");
    if(!from||!to)return;
    const a=from.getBoundingClientRect(), b=to.getBoundingClientRect();
    const x=a.left+a.width/2-root.x,y=a.top+a.height/2-root.y;
    const dx=b.left+b.width/2-root.x-x,dy=b.top+b.height/2-root.y-y;
    const pile=document.createElement("div");
    pile.className="toss";
    pile.innerHTML = this.edition.coins(gp);
    pile.style.left=x+"px";pile.style.top=y+"px";this.playfield.append(pile);
    const duration=tossDuration/Math.max(this.speed,.6);
    const animation=pile.animate([{transform:"translate(0,0)"},{transform:`translate(${dx*.48}px,${dy*.5-root.height*.085}px) rotate(10deg)`},{transform:`translate(${dx}px,${dy}px)`}],{duration,easing:"ease-in"});
    animation.onfinish=()=>pile.remove();
    to.animate([{filter:"brightness(1.9)"},{filter:"brightness(1)"}],{duration:165,delay:duration});
  }

  private animateCards(selector: string) {
    this.playfield.querySelectorAll(selector).forEach((card, i) => {
      card.animate([{ opacity: 0, translate: "0 -22%", rotate: "-7deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
        { duration: 270 / Math.max(this.speed, .6), delay: i * 60 / Math.max(this.speed, .6), fill: "backwards", easing: "ease-out" });
    });
  }

  protected updateFrame(deltaSeconds: number) {
    if (this.waiting || document.visibilityState === "hidden") return;
    this.elapsed += deltaSeconds * this.speed;
    if (this.elapsed < (this.game.hand.players[0].folded ? .21 : .65)) return;
    if (this.bookmark?.refresh()) return this.resetScene();
    this.submit("auto");
  }

  protected drawFrame() { /* The table changes only at discrete turns. */ }
}

declare global {
  interface HTMLElementEventMap {
    "poker-action": CustomEvent<Turn>;
    "poker-error": CustomEvent<unknown>;
  }
}
