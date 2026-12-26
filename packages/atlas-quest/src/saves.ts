export { FEEDBACK_KEY, parseRatings, type Vote } from "./feedback.js";

export const bookmarkKey = (seed: string) => "screenjoy.atlas-quest.v2:" + seed;
export const legacyBookmarkKey = (seed: string) => "screenjoy.atlas-quest.v1:" + seed;

export function parseBookmark(raw: string | null) {
  if (!raw || !/^\d+(?:\/\d+)?$/.test(raw)) return null;
  const [index, legacy = 0] = raw.split("/").map(Number);
  if (index < 1 || index >= 1e9 || legacy > index) return null;
  return { index, legacy };
}
