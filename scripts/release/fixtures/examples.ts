import '@screenjoy/night-train-poker/tavern';
import { registerTavernPoker } from '@screenjoy/night-train-poker/tavern/element';
import { createStorage, type GameStorage } from '@screenjoy/runtime';
import { advance, type Turn } from '@screenjoy/night-train-poker/engine';
import { question } from '@screenjoy/atlas-quest/questions';

registerTavernPoker();
const scene = document.createElement('star-liner');
scene.seed = 42;
scene.settings = { randomize: true, mode: 'cruise', speed: .5, fit: 'cover' };
scene.pixelBudget = 1600000;
scene.powerPreference = 'low-power';
document.body.append(scene);
const copy = document.createElement('star-liner');
copy.settings = scene.settings;
scene.remove();

function hosted(storage: GameStorage, submit: (turn: Turn) => void) {
  const game = document.createElement('pocket-golf');
  game.storage = storage;
  const table = document.createElement('tavern-poker');
  table.snapshot = null;
  table.addEventListener('poker-action', event => submit(event.detail));
  return { game, table };
}
function controlled(initial: string | null, submit: (turn: Turn) => Promise<string | null>) {
  const table = document.createElement('tavern-poker');
  table.snapshot = initial;
  table.onTurn = submit;
  return table;
}
Object.assign(window, { advance, question, hosted, controlled, createStorage });
