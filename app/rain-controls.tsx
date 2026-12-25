import { shuffleRain, choices, palettes, type RainSettings } from "@screenjoy/code-rain/settings";
import type { CodeRainElement } from "@screenjoy/code-rain/element";
import type { Settings } from "./gallery";
import { Icon } from "./icons";
import { rainGroups } from "./scene-config";

export type RainGroup = keyof typeof rainGroups;

export function RainGroups({ group, select, update }: {
  group: RainGroup;
  select: (group: RainGroup) => void;
  update: (changes: Settings) => void;
}) {
  return (
    <>
      <div className="rain-groups" role="group" aria-label="Code Rain settings">
        {(Object.keys(rainGroups) as RainGroup[]).map((label) => (
          <button type="button" key={label} aria-pressed={label === group} onClick={() => select(label)}>
            {label}
          </button>
        ))}
      </div>
      {group === "Look" && (
        <button type="button" className="secondary-button shuffle-look" onClick={() => update(shuffleRain())}>
          <Icon name="dice" /> Shuffle look
        </button>
      )}
      {group === "Signals" && (
        <p>Signals vary in size, position and contrast. Each fades in and out over 3–10 seconds.</p>
      )}
    </>
  );
}

export function RainPalette({ value, change }: { value: string; change: (next: string) => void }) {
  return (
    <fieldset>
      <legend>Palette <span className="rain-color">{value}</span></legend>
      <div className="rain-palette">
        {choices.palette.map((name) => {
          const colors = name === "auto" ? undefined : palettes[name];
          return (
            <button key={name} type="button" title={name} aria-label={name} aria-pressed={value === name} onClick={() => change(name)}>
              {colors ? <span style={{ background: `linear-gradient(135deg, ${colors[3]} 50%, ${colors[6]} 50%)` }} /> : "Auto"}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function RainAlphabet({ value, change }: { value: string; change: (next: string) => void }) {
  const labels = {
    cipher: "Cipher · mirrored kana & symbols",
    katakana: "Katakana",
    binary: "Binary · 0 and 1",
    hex: "Hex · 0–9 and A–F",
    symbols: "Symbols · + # % ≠",
  };
  return (
    <label className="rain-alphabet">
      Alphabet
      <select value={value} onChange={(event) => change(event.currentTarget.value)}>
        {choices.glyphs.map((name) => <option key={name} value={name}>{labels[name]}</option>)}
      </select>
    </label>
  );
}

export const modeHints: Record<RainSettings["mode"], string> = {
  classic: "Bright tips write the code on a fixed grid.",
  dive: "Glide through layers of code in perspective.",
  anime: "Two diagonal currents cross a shifting scan line.",
  ambient: "Dim, slow streams for a quieter background.",
};

export function SignalPreview({ reveal }: { reveal: CodeRainElement["reveal"] }) {
  return (
    <fieldset>
      <legend>Preview now</legend>
      <div className="options signal-previews">
        {(["rabbit", "face", "figure", "eye", "moth", "fox", "message"] as const).map((kind) => (
          <button type="button" key={kind} onClick={() => reveal(kind)}>
            {kind}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
