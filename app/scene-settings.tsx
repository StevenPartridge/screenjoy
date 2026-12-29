import { currentRelease, hasAdvancedControls, supportsTour } from "./releases";
import { lifeChoice, rules } from "@screenjoy/game-of-life/settings";
import { LifeGroups, LifePalette, type LifeGroup } from "./life-controls";
import { useMemo, useState, type RefObject } from "react";
import type { HoleSettings, PocketGolfElement } from "@screenjoy/pocket-golf/element";
import { createScene, EXTERIOR_LABELS } from "@screenjoy/starliner/scene";
import { descriptions, galleryFields, gallerySettings, type SaverName, type Settings } from "./gallery";
import { flightLabel, lifeGroups, rainGroups, sceneForGallery, selectedVersion, versionLabel, type SceneField } from "./scene-config";
import { Icon } from "./icons";
import type { CodeRainElement } from "@screenjoy/code-rain/element";
import {
  modeHints, RainAlphabet, RainGroups, RainPalette, SignalPreview, type RainGroup,
} from "./rain-controls";
import { SceneMark } from "./scene-mark";

function sliderValue(scene: SaverName, field: string, value: string) {
  if (field === "interval") return value + " s";
  if (field === "population") return value;
  if (field === "contrast" || (scene === "life" && field === "density")) return Math.round(Number(value) * 100) + "%";
  return Number(value).toFixed(2) + "×";
}

function Seat({ seed }: { seed: string }) {
  const seat = useMemo(() => createScene(seed), [seed]);
  return (
    <p>
      {seat.viewLabel} · {seat.material.name} · {EXTERIOR_LABELS[seat.exterior.kind]}
    </p>
  );
}

type Props = {
  name: SaverName;
  values: Settings;
  update: (changes: Settings) => void;
  roll: () => void;
  shuffleLife: () => void;
  dialog: RefObject<HTMLDialogElement | null>;
  stage: RefObject<HTMLDivElement | null>;
  hole: { settings: HoleSettings; address: string; scored: boolean };
  startCourse: (course: HoleSettings) => void;
};

export function SceneSettings({ dialog, name, values, update, roll, shuffleLife, stage, hole, startCourse }: Props) {
  const scene = sceneForGallery(name,values.release);
  const edition = selectedVersion(scene, values);
  const title = (edition ?? scene).title;
  const [group, setGroup] = useState<RainGroup>("Look");
  const rain = name === "rain" && hasAdvancedControls(values.release);
  const [lifeGroup, setLifeGroup] = useState<LifeGroup>("Look");
  const life = name === "life" && hasAdvancedControls(values.release);
  const fields: SceneField[] = life ? lifeGroups[lifeGroup] : rain ? rainGroups[group] : galleryFields(name,values.release);
  const close = () => dialog.current?.close();
  const address = hole.address ? "?hole=" + encodeURIComponent(hole.address) : "";
  return (
    <dialog
      ref={dialog}
      className={life ? "panel settings rain-settings life-settings" : rain ? "panel settings rain-settings" : "panel settings"}
      aria-labelledby="settings-title"
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div className="panel-body">
        <button type="button" className="close" onClick={close}>
          <Icon name="arrow" /> Back to scenes
        </button>
        <h2 id="settings-title">
          <SceneMark name={name} />
          {title}
        </h2>
        {scene.release && <p className="release-note">{scene.release==="preview"?"Local preview":"Release "+scene.release}</p>}
        {(scene.release==="0.2.1" || scene.release==="0.2.2") &&
          <p>This patch kept the 0.2.0 visuals and controls. It changed how Screenjoy ships updates.</p>}
        {life ? <LifeGroups group={lifeGroup} select={(next) => {
          setLifeGroup(next);
          dialog.current?.scrollTo(0, 0);
        }} shuffle={shuffleLife} /> : rain ? <RainGroups group={group} select={(next) => {
          setGroup(next);
          dialog.current?.scrollTo(0, 0);
        }} update={update} /> : <p>{edition?.description ?? (name==="golf" && !supportsTour(scene.release) ? "Drag to aim, then swing to set power and accuracy. Play the classic courses from this release."
          : name==="rain" ? "Adjust the speed and density of the falling code."
          : scene.release==="0.1.0" ? "Try the first release. Its original settings are shown below." : descriptions[name])}</p>}
        {name === "golf" ? (
          <>
            <form
              key={address}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                startCourse({
                  ...hole.settings,
                  seed: String(data.get("seed")).trim(),
                  index: Number(data.get("index")) - 1,
                });
                close();
              }}
            >
              <div className="source-fields">
                <label>
                  Seed
                  <input
                    name="seed"
                    aria-label="Pocket Golf seed"
                    type="text"
                    required
                    pattern=".*\S.*"
                    maxLength={80}
                    defaultValue={hole.settings.seed}
                  />
                </label>
                <label>
                  Hole
                  <input
                    name="index"
                    aria-label="Pocket Golf starting hole"
                    type="number"
                    required
                    min={1}
                    max={1000000}
                    defaultValue={hole.settings.index + 1}
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    const game = stage.current?.querySelector<PocketGolfElement>(scene.tag);
                    close();
                    if (hole.scored) game?.showScorecard();
                    else game?.restart?.();
                  }}
                >
                  {hole.scored ? "Scorecard" : "Replay hole"}
                </button>
                <button type="submit" className="primary-button">
                  Play course
                </button>
              </div>
            </form>
            <p>Completed holes count toward your saved score.</p>
            <div className="links">
              <a href={values.release === currentRelease ? "/golf" + address : "/scene/pocket-golf"+address+"&release="+values.release}>Standalone player ↗</a>
              <a href={"/golf/lab" + address}>Hole lab ↗</a>
            </div>
          </>
        ) : (
          <>
            {name === "poker" && <p>Each version saves its own table, stories and stats for each seed. Switch back to resume. Set speed to zero for instant turns.</p>}
            {name === "quest" && scene.release === currentRelease && (
              <div className="actions quest-districts" role="group" aria-label="Starting district">
                <button type="button" className="secondary-button" aria-pressed={values.seed === "1996"} onClick={() => update({ seed: "1996" })}>
                  Library · 1996
                </button>
                <button type="button" className="secondary-button" aria-pressed={values.seed === "1982"} onClick={() => update({ seed: "1982" })}>
                  Pulse Circuit · 1982
                </button>
                <button type="button" className="secondary-button" aria-pressed={values.seed === "1930"} onClick={() => update({ seed: "1930" })}>
                  Midnight Express · 1930
                </button>
                <button type="button" className="secondary-button" aria-pressed={values.seed === "1992"} onClick={() => update({ seed: "1992" })}>
                  Cloud Post · 1992
                </button>
                <button type="button" className="secondary-button" aria-pressed={values.seed === "1964"} onClick={() => update({ seed: "1964" })}>
                  Panel Break · 1964
                </button>
                <button type="button" className="secondary-button" aria-pressed={values.seed === "2364"} onClick={() => update({ seed: "2364" })}>
                  LCARS · 2364
                </button>
              </div>
            )}
            {(!rain || group === "Look") && (
              <>
                <label htmlFor="seed">Seed</label>
                <div className="seed-row">
                  <input
                    key={values.seed}
                    id="seed"
                    aria-label={title + " seed"}
                    type="number"
                    min={0}
                    max={999999}
                    defaultValue={values.seed}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    onBlur={(event) => {
                      const input = event.currentTarget;
                      if (input.value && input.validity.valid) update({ seed: String(input.valueAsNumber) });
                      else input.value = values.seed;
                    }}
                  />
                  <button type="button" className="secondary-button" onClick={roll}>
                    <Icon name="dice" />
                    New seed
                  </button>
                </div>
              </>
            )}
            {fields.map((field) => {
              const value = values[field.name];
              const change = (next: string) => update({ [field.name]: next });
              if (field.name === "glyphs") return <RainAlphabet key={field.name} value={value} change={change} />;
              if (life && field.name === "palette") return <LifePalette key={field.name} value={value} change={change} />;
              if (field.name === "palette") return <RainPalette key={field.name} value={value} change={change} />;
              if (field.name === "message")
                return (
                  <label key={field.name} className="rain-message">
                    {field.label}
                    <input type="text" value={value} maxLength={field.maxLength} placeholder="Rotating messages"
                      onChange={(event) => change(event.currentTarget.value)} />
                    <small>{field.hint}</small>
                  </label>
                );
              if (field.type === "number")
                return (
                  <label className="slider" key={field.name}>
                    {field.label}
                    <span>
                      {sliderValue(name, field.name, value)}
                    </span>
                    <input
                      type="range"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={value}
                      onChange={(event) => change(event.currentTarget.value)}
                    />
                  </label>
                );
              if (field.options)
                return (
                  <fieldset key={field.name}>
                    <legend>{field.label}</legend>
                    <div className={life && field.options.length === 5 ? "options life-five" :
                      rain && field.name === "mode" ? "options rain-pairs" : "options"}>
                      {field.options.map((option) => (
                        <button
                          type="button"
                          key={option}
                          aria-pressed={option === value}
                          onClick={() => change(option)}
                        >
                          {field.name === "rule" ? rules[lifeChoice("rule", option)].label : field.name === "version" && scene.versions ? versionLabel(scene.versions.find(item => item.version === option)!) : name === "starliner" ? flightLabel(option) : option.replace("-", " ")}
                        </button>
                      ))}
                    </div>
                    {field.name === "rule" && <small>{rules[lifeChoice("rule", value)].hint}</small>}
                    {rain && field.name === "mode" && <small>{modeHints[value as keyof typeof modeHints]}</small>}
                  </fieldset>
                );
            })}
            {rain && group === "Signals" && (
              <SignalPreview reveal={(kind) => {
                close();
                stage.current?.querySelector<CodeRainElement>("code-rain")?.reveal?.(kind);
              }} />
            )}
            {life && lifeGroup === "Look" && <small>Drag to paint cells. Shift-drag to erase. Try the Rules tab to change how they grow.</small>}
            {name === "starliner" && <Seat seed={values.seed} />}
            <div className="actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => update({ ...gallerySettings(name,new URLSearchParams({release:values.release??""})), ...(edition && {version: edition.version}) })}
              >
                Reset defaults
              </button>
              <button type="button" className="primary-button" onClick={close}>
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
