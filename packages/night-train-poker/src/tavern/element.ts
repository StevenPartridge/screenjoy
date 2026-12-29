import { PokerElement } from "../poker-element.js";
import { tavernKey } from "../save.js";
import { coins } from "./art.js";
import { journal } from "./journal.js";
import { shower } from "./payout.js";
import { TavernSounds } from "./sound.js";
import { installFonts, styles } from "./styles.js";
import { raisePanel, table } from "./table.js";
import { WeightedConfirm } from "./weighted-confirm.js";

export class TavernPokerElement extends PokerElement {
  constructor() {
    const sounds = new TavernSounds();
    super({ title: "The Crooked Crown", key: tavernKey, styles, table, journal, raisePanel, coins,
      sounds, weighted: new WeightedConfirm(),
      payout: (field, hand, speed, delay) => shower(field, hand, speed, delay, sounds) });
  }

  protected elementDidConnect() {
    installFonts();
    super.elementDidConnect();
  }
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
