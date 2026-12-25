import { choices, palettes, type RainSettings } from "@screenjoy/code-rain/settings";
import type { CodeRainElement } from "@screenjoy/code-rain/element";
import type { Settings } from "./gallery";
import { Icon } from "./icons";
import { rainGroups } from "./scene-config";

export type RainGroup = keyof typeof rainGroups;

// Keep the user's playback rate, brightness and hidden messages intact.
// Store the actual settings so the result is editable and shareable.
function shuffle() {
  const pick = <T,>(values: readonly T[]) => values[Math.floor(Math.random() * values.length)];
  return {
    seed: String(Math.floor(Math.random() * 1000000)),
    mode: pick(choices.mode),
    palette: pick(choices.palette),
    glyphs: pick(choices.glyphs),
    flow: pick(choices.flow),
    size: pick(["0.75", "0.9", "1", "1.15", "1.35", "1.5"]),
    density: pick(["0.55", "0.7", "0.85", "1", "1.15"]),
    trail: pick(["0.45", "0.75", "1", "1.25", "1.65"]),
    glow: pick(["0", "0.5", "0.85", "1", "1.3", "1.6"]),
    mutation: pick(["0", "0.5", "1", "1.5", "2", "3"]),
  };
}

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
        <button type="button" className="secondary-button shuffle-look" onClick={() => update(shuffle())}>
          <Icon name="dice" /> Shuffle look
        </button>
      )}
      {group === "Signals" && (
        <p>Look for shapes between the streams.</p>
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
