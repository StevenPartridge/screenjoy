import { choices, palettes, rules, lifeChoice } from "@screenjoy/game-of-life/settings";
import type { Settings } from "./gallery";
import { Icon } from "./icons";
import { lifeGroups } from "./scene-config";

export type LifeGroup = keyof typeof lifeGroups;

export function LifePalette({ value, change }: { value: string; change: (next: string) => void }) {
  return (
    <fieldset>
      <legend>Palette</legend>
      <div className="life-palette">
        {choices.palette.map(name => (
          <button type="button" key={name} aria-pressed={name === value} onClick={() => change(name)}>
            <span style={{ backgroundColor: palettes[name][4] }}>
              {palettes[name].slice(0, 4).map(color => <i key={color} style={{ backgroundColor: color }} />)}
            </span>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function LifeGroups({ group, select, shuffle }: {
  group: LifeGroup;
  select: (group: LifeGroup) => void;
  shuffle: () => void;
}) {
  return (
    <>
      <div className="rain-groups" role="group" aria-label="Game of Life settings">
        {(Object.keys(lifeGroups) as LifeGroup[]).map(label => (
          <button type="button" key={label} aria-pressed={label === group} onClick={() => select(label)}>
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="secondary-button shuffle-look" onClick={shuffle}>
        <Icon name="dice" /> Shuffle Life
      </button>
    </>
  );
}

export function LifeCaption({ values, undo, step }: { values: Settings; undo?: () => void; step?: () => void }) {
  return (
    <div className="life-caption">
      <p role="status">
        {rules[lifeChoice("rule", values.rule)].label} · {values.lens} · {values.palette}
      </p>
      {step && <button type="button" className="caption-action" aria-label="Step one generation" onClick={step}>Step</button>}
      {undo && <button type="button" className="caption-action" aria-label="Undo shuffle" onClick={undo}>Undo</button>}
    </div>
  );
}
