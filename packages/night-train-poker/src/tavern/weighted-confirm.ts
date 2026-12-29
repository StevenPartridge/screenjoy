import type { GameStorage } from "@screenjoy/runtime";

const preference = "screenjoy.crooked-crown.v1:weighted-confirm";

export const weightedSwitch = `<button data-go="weighted" class="weighted" role="switch" aria-checked="false">
  Weighted confirm <span aria-hidden="true">Off</span></button>`;

// A big blind takes a short press. Each tenfold increase adds about a third
// of a second, even when a player has built up a very large stack.
export function holdDuration(cost: number) {
  return Math.min(1400, Math.round(360 * Math.log10(1 + cost / 2)));
}

export class WeightedConfirm {
  private enabled = false;
  private active?: AbortController;

  load(storage: GameStorage) {
    try { this.enabled = storage.getItem(preference) === "on"; }
    catch { /* Keep the session preference when storage is unavailable. */ }
  }

  toggle(room: HTMLElement, storage?: GameStorage) {
    this.enabled = !this.enabled;
    try { storage?.setItem(preference, this.enabled ? "on" : "off"); }
    catch { /* The game can still use the setting in memory. */ }
    this.update(room);
  }

  update(root: HTMLElement) {
    this.cancel();
    const toggle = root.querySelector<HTMLButtonElement>('[data-go="weighted"]');
    if (toggle) {
      toggle.setAttribute("aria-checked", String(this.enabled));
      toggle.querySelector("span")!.textContent = this.enabled ? "On" : "Off";
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>("button[data-cost]")) {
      this.price(button, Number(button.dataset.cost));
    }
  }

  price(button: HTMLButtonElement, cost: number) {
    this.cancel();
    button.dataset.cost = String(cost);
    button.querySelector(".hold")?.remove();
    delete button.dataset.hold;
    if (!this.enabled || cost <= 0) return;
    const ms = holdDuration(cost);
    button.dataset.hold = String(ms);
    button.insertAdjacentHTML("beforeend", `<span class="hold">Hold ${(ms / 1000).toFixed(1)}s<i></i></span>`);
  }

  cancel = () => {
    this.active?.abort();
    this.active = undefined;
  };

  // Only the initial press can start a wager. Capture on the stable room so
  // releasing after a deal cannot click a new button under the finger.
  pointer(event: PointerEvent, room: HTMLElement, accept: (button: HTMLButtonElement) => void) {
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-hold]");
    if (!button || event.button !== 0 || !event.isPrimary || this.active) return;
    event.preventDefault();
    room.setPointerCapture(event.pointerId);
    const signal = this.begin(button, accept);
    room.addEventListener("pointermove", move => {
      if (move.pointerId !== event.pointerId) return;
      const box = button.getBoundingClientRect();
      if (move.clientX < box.left || move.clientX > box.right ||
          move.clientY < box.top || move.clientY > box.bottom) this.cancel();
    }, { signal });
    const release = (up: PointerEvent) => {
      if (up.pointerId === event.pointerId) this.cancel();
    };
    room.addEventListener("pointerup", release, { signal });
    room.addEventListener("pointercancel", release, { signal });
    room.addEventListener("lostpointercapture", release, { signal });
  }

  key(event: KeyboardEvent, playfield: HTMLElement, accept: (button: HTMLButtonElement) => void) {
    const key = event.key.toLowerCase();
    const button = key === "c" && !playfield.inert
      ? playfield.querySelector<HTMLButtonElement>('[data-go="call"][data-hold]')
      : key === "enter" || key === " " ? (event.composedPath()[0] as Element).closest<HTMLButtonElement>("button[data-hold]") : null;
    if (!button) return false;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat && !this.active) {
      const signal = this.begin(button, accept);
      window.addEventListener("keyup", up => {
        if (up.key.toLowerCase() === key) this.cancel();
      }, { signal, capture: true });
    }
    return true;
  }

  private begin(button: HTMLButtonElement, accept: (button: HTMLButtonElement) => void) {
    this.active = new AbortController();
    const { signal } = this.active;
    const duration = Number(button.dataset.hold);
    const fill = button.querySelector(".hold i")!.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration, fill: "forwards" });
    const timer = window.setTimeout(() => {
      this.cancel();
      if (button.isConnected && !button.disabled && !button.closest("[inert]")) accept(button);
    }, duration);
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer);
      fill.cancel();
    });
    window.addEventListener("blur", this.cancel, { signal });
    window.addEventListener("focusout", this.cancel, { signal, capture: true });
    return signal;
  }
}
