import { PokerElement } from "./poker-element.js";
import { journal } from "./journal.js";
import { keyFor } from "./save.js";
import { styles } from "./styles.js";
import { raisePanel, table } from "./table.js";

export class NightTrainPokerElement extends PokerElement {
  constructor() {
    super({ title: "Night Train Poker", key: keyFor, styles, table, journal, raisePanel });
  }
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
