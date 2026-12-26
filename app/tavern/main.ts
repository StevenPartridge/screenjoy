import { TavernPokerElement } from "@screenjoy/night-train-poker/tavern/element";
import { tour, tourLink } from "./tour.js";

// Only the gallery knows its story-tour routes. Keep the two original save slots.
class GalleryTavern extends TavernPokerElement {
  protected storyTour = tour;
  protected storyLink = tourLink();
}

if (typeof customElements !== "undefined" && !customElements.get("tavern-poker")) {
  customElements.define("tavern-poker", GalleryTavern);
}
