import { passengers } from "./passengers.js";
import { shortName as trainName } from "../journey.js";
export { type Journey, type RecordBook, leaving, logLines, result, signed, unlocked, winningHand } from "../journey.js";

export const shortName = (id: number) => id === -1 ? "You" : passengers[id].name.split(" ")[0];

// Change only the display. Saved logs and opponent memories use the original identities.
const names = passengers.map((_, id) => trainName(id));
export function tavernText(line: string) {
  return line.replace(/\b[A-Z][a-z]+\b/g, name => {
    const id = names.indexOf(name);
    return id < 0 ? name : shortName(id);
  }).replace("ran out of chips", "ran out of gold");
}
