import { CUP_RADIUS, distance, surfaceAt, type Hole, type Point } from './course.js';
import { generateHole, holeAddress, settingsFromAddress } from './generator.js';

export const PROGRESS_STORAGE_KEY = 'screenjoy:pocket-golf:progress:v1';
export type SavedHole = { hole: Hole; ball: Point; strokes: number };

/** Rebuild geometry and the putting view from a replay address and a settled lie. */
export function parseProgress(raw: string | null, expected?: string): SavedHole | null {
  if (!raw) return null;
  try {
    const { version, address, strokes, ball } = JSON.parse(raw);
    if (version !== 1 || typeof address !== 'string' || (expected && address !== expected) ||
      !Number.isSafeInteger(strokes) || strokes < 0 || strokes >= Number.MAX_SAFE_INTEGER - 2) return null;
    const settings = settingsFromAddress(address);
    if (!settings || holeAddress(settings) !== address) return null;
    const hole = generateHole(settings);
    if (strokes === 0) return ball === undefined ? { hole, ball: { ...hole.tee }, strokes } : null;
    if (!Number.isFinite(ball?.x) || !Number.isFinite(ball?.y)) return null;
    const lie = surfaceAt(ball, hole);
    if (lie === 'water' || lie === 'outside' || distance(ball, hole.cup) <= CUP_RADIUS) return null;
    return { hole, ball: { x: ball.x, y: ball.y }, strokes };
  } catch { return null; }
}

export class GolfProgress {
  private memory: string | null = null;
  private unavailable = false;
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'>) {}
  get saved() { return !this.unavailable; }
  read(expected?: string) {
    if (!this.unavailable) {
      try { this.memory = this.storage().getItem(PROGRESS_STORAGE_KEY); }
      catch { this.unavailable = true; }
    }
    return parseProgress(this.memory, expected);
  }
  write(address: string, strokes = 0, ball?: Point) {
    this.memory = JSON.stringify({ version: 1, address, strokes, ball: strokes ? ball : undefined });
    if (!this.unavailable) {
      try { this.storage().setItem(PROGRESS_STORAGE_KEY, this.memory); }
      catch { this.unavailable = true; }
    }
  }
}

export const progress = new GolfProgress(() => globalThis.localStorage);
