import {tour} from "./tour.js";
import {coins} from "./art.js";
import {TavernSounds} from "./sound.js";
import { normalizeSpeed, SaverElement } from "@screenjoy/runtime";
import { options, type Move } from "./holdem.js";
import { nextHand, readLine, step } from "./journey.js";
import { journal } from "./journal.js";
import { Bookmark } from "./save.js";
import { styles } from "./styles.js";
import { raisePanel, table } from "./table.js";

export class TavernPokerElement extends SaverElement {
  static observedAttributes = [...SaverElement.observedAttributes, "seed", "speed"];
  private bookmark!: Bookmark;
  private preference?: MediaQueryList;
  private room = document.createElement("div");
  private playfield = document.createElement("div");
  private cover = document.createElement("div");
  private paper = document.createElement("section");
  private sounds=new TavernSounds();
  private showTour=tour;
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
    this.playfield.addEventListener("contextmenu", event=>{
      const seat=(event.target as HTMLElement).closest<HTMLButtonElement>(".seat");
      if(!seat||this.paused||this.page||!seat.dataset.go)return;
      event.preventDefault();
      if(this.bookmark.refresh())return this.resetScene();
      const box=this.room.getBoundingClientRect();
      this.paper.style.setProperty("--x", (event.clientX-box.left)+"px");
      this.paper.style.setProperty("--y", (event.clientY-box.top)+"px");
      this.sounds.play("wood");
      this.open(seat.dataset.go.replace("person-","context-"));
      this.opener=seat.dataset.go;
    });
  }

  get seed(): string { return this.getAttribute("seed") ?? "1944"; }
  set seed(value: string | number | null | undefined) {
    if (value == null) this.removeAttribute("seed");
    else this.setAttribute("seed", String(value));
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
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", "The Crooked Crown");
    if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    this.addEventListener("keydown", this.key);
    this.preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.preference.addEventListener("change", this.sync);
    window.addEventListener("storage", this.changed);
    document.addEventListener("visibilitychange", this.sync);
  }

  protected elementDidDisconnect() {
    this.sounds.stop();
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
    if(this.showTour){this.showTour=false;this.open("people")}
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
    this.playfield.innerHTML = table(game, this.bookmark.warning, this.sounds.enabled);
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
    confirm.textContent = !valid ? `Enter ${min}–${max}` : (value === max ? "All in · " : h.target ? "Raise to " : "Bet ") + value + " GP";
    this.paper.querySelector(".bet-stack")!.innerHTML=valid?coins(value):"";
    this.paper.querySelector("output")!.textContent=valid?value+" GP":"—";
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
    if (action==="sound") {
      this.sounds.toggle(); this.render();
      this.playfield.querySelector<HTMLButtonElement>('[data-go="sound"]')?.focus({preventScroll:true});
      return;
    }
    if(action!=="call"&&action!=="confirm"&&action!=="deal")this.sounds.play("wood");
    if (action.startsWith("set-")) return this.amount(Number(action.slice(4)));
    if (action === "skip") {
      this.focus({ preventScroll: true });
      return this.render(true);
    }
    const { game, seed } = this.bookmark;
    const before=game.hand.players[0].total;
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
    if (action==="deal"){
      this.sounds.play("cards");
      if (!this.instant) this.animateCards(".hand .card");
    } else this.toss(0,game.hand.players[0].total-before);
  };

  private toss(seat:number, gp:number){
    if(gp<=0)return;
    this.sounds.play("gold",gp);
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
    pile.innerHTML=coins(gp);
    pile.style.left=x+"px";pile.style.top=y+"px";this.playfield.append(pile);
    const duration=320/Math.max(this.speed,.6);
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
    const { game, seed } = this.bookmark;
    if (this.elapsed < (game.hand.players[0].folded ? .21 : .65)) return;
    if (this.bookmark.refresh()) return this.resetScene();
    const count = game.hand.board.length;
    const seat=game.hand.actor;
    const before=game.hand.players[seat]?.total;
    if (!step(game, seed)) return;
    this.bookmark.save();
    this.render();
    if(seat>=0)this.toss(seat,game.hand.players[seat].total-before);
    if(count!==game.hand.board.length)this.sounds.play("cards");
    if (count !== game.hand.board.length) this.animateCards(`.board .card:nth-child(n+${count + 1})`);
  }

  protected drawFrame() { /* The table changes only at discrete turns. */ }
}

export function registerTavernPoker() {
  if (typeof window === "undefined" || typeof customElements === "undefined" || customElements.get("tavern-poker")) return;
  customElements.define("tavern-poker", TavernPokerElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "tavern-poker": TavernPokerElement;
  }
}
