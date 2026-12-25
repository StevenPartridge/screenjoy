export {
  GameOfLifeElement,
  lifeStateKey,
  registerGameOfLife,
  stepLifeGrid,
} from "./game-of-life.js";
export type {
  GameOfLifeSeedChangeDetail,
  LifeStep,
  LifeRecovery,
} from "./game-of-life.js";

export type { LifeSettings } from "./settings.js";

import { registerGameOfLife } from "./game-of-life.js";

registerGameOfLife();
