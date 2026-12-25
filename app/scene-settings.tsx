import { useMemo, type RefObject } from "react";
import type { HoleSettings, PocketGolfElement } from "@screenjoy/pocket-golf/element";
import { createScene, EXTERIOR_LABELS } from "@screenjoy/starliner/scene";
import { descriptions, galleryFields, gallerySettings, type SaverName, type Settings } from "./gallery";
import { flightLabel, sceneForGallery } from "./scene-config";
import { Icon } from "./icons";
import { SceneMark } from "./scene-mark";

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
  dialog: RefObject<HTMLDialogElement | null>;
  stage: RefObject<HTMLDivElement | null>;
  hole: { settings: HoleSettings; address: string; scored: boolean };
  startCourse: (course: HoleSettings) => void;
};

export function SceneSettings({ dialog, name, values, update, roll, stage, hole, startCourse }: Props) {
  const title = sceneForGallery(name).title;
  const close = () => dialog.current?.close();
  const address = hole.address ? "?hole=" + encodeURIComponent(hole.address) : "";
  return (
    <dialog
      ref={dialog}
      className="panel settings"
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
        <p>{descriptions[name]}</p>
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
                    const game = stage.current?.querySelector<PocketGolfElement>("pocket-golf");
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
              <a href={"/golf" + address}>Standalone player ↗</a>
              <a href={"/golf/lab" + address}>Hole lab ↗</a>
            </div>
          </>
        ) : (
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
            {galleryFields(name).map((field) => {
              const value = values[field.name];
              const change = (next: string) => update({ [field.name]: next });
              if (field.type === "number")
                return (
                  <label className="slider" key={field.name}>
                    {field.label}
                    <span>
                      {field.name === "population"
                        ? value
                        : name === "life" && field.name === "density"
                          ? Math.round(Number(value) * 100) + "%"
                          : Number(value).toFixed(2) + "×"}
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
                    <div className="options">
                      {field.options.map((option) => (
                        <button
                          type="button"
                          key={option}
                          aria-pressed={option === value}
                          onClick={() => change(option)}
                        >
                          {name === "starliner" ? flightLabel(option) : option.replace("-", " ")}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                );
            })}
            {name === "starliner" && <Seat seed={values.seed} />}
            <div className="actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => update(gallerySettings(name))}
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
