import type { SkiMode } from "./downhill-ski.js";

export const recordKey = (mode: SkiMode) => "screenjoy:powder-run:" + mode;

export function parseRecord(raw: string | null) {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}
