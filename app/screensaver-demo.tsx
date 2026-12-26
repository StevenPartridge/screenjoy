"use client";

import { createElement, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { HoleSettings } from "@screenjoy/pocket-golf/element";
import type { CodeRainElement } from "@screenjoy/code-rain/element";
import { shuffleRainScene } from "@screenjoy/code-rain/settings";
import type { FishTankElement } from "@screenjoy/fishtank/element";
import type { GameOfLifeElement } from "@screenjoy/game-of-life/element";
import { shuffleLife, rules, lifeChoice } from "@screenjoy/game-of-life/settings";
import { LifeCaption } from "./life-controls";
import { hasAdvancedControls, releaseLabel, supportsTour } from "./releases";
import { flightLabel, playerSettings, sceneForGallery, selectedVersion, versionLabel } from "./scene-config";
import {
  descriptions,
  galleryPath,
  gallerySettings,
  order,
  sceneKeys,
  type SaverName,
  type Settings,
} from "./gallery";
import { DemoWindow } from "./demo-window";
import { GolfDemoElement } from "./golf/demo-element";
import { SceneSettings } from "./scene-settings";
import { Guide, Share } from "./guide";
import { Icon } from "./icons";
import { SceneMark } from "./scene-mark";
import { returnToGallery, watchGameReset } from "./saved-data";

function randomSeed() {
  return String(Math.floor(1000 + Math.random() * 999000));
}

const reduced = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(reduced);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function LiveScene({
  name,
  values,
  paused,
  motion,
  onSeed,
}: {
  name: SaverName;
  values: Settings;
  paused: boolean;
  motion: string;
  onSeed: (seed: string) => void;
}) {
  const scene = sceneForGallery(name,values.release);
  const player = selectedVersion(scene, values) ?? scene;
  const [error, setError] = useState(false);
  useEffect(() => {
    let disposed = false;
    player.load().catch(() => {
      if (!disposed) setError(true);
    });
    return () => {
      disposed = true;
    };
  }, [player]);

  if (error)
    return (
      <p className="screen-message" role="alert">
        Couldn’t load {player.title}. Try refreshing the page.
      </p>
    );
  return (
    <>
      {createElement(player.tag, {
        // Mount a shuffled scene with all its settings in place so it only
        // draws once. Life changes the rule and Code Rain changes the seed.
        key: name === "rain" && hasAdvancedControls(scene.release) ? values.seed : values.rule,
        ...playerSettings(scene, values),
        speed: Number(values.speed).toFixed(2),
        paused,
        motion,
        "data-archive": scene.release ? name : undefined,
        "data-archive-game": name === "quest" || name === "ski" ? name : undefined,
        "aria-label": player.title,
        "aria-hidden": false,
        onunavailable: () => setError(true),
        onseedchange: (event: CustomEvent<{ seed: number }>) => onSeed(String(event.detail.seed)),
      })}
      <p className="loading screen-message" role="status">
        Loading {player.title}…
      </p>
    </>
  );
}

const firstCourse: HoleSettings = {
  version: "g4",
  seed: "2026",
  index: 0,
  layout: "mixed",
  hazards: "mixed",
};

export function ScreensaverDemo({ initial }: { initial: { name: SaverName; settings: Settings } }) {
  const [name, setName] = useState(initial.name);
  const [settings, setSettings] = useState<Record<string, Settings>>({ [initial.name]: initial.settings });
  const [previousLife, setPreviousLife] = useState<Settings>();
  const [previousRain, setPreviousRain] = useState<Settings>();
  const [stopped, setStopped] = useState(false);
  const [allowMotion, setAllowMotion] = useState(false);
  const reduceMotion = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia(reduced).matches,
    () => false,
  );
  const [course, setCourse] = useState<HoleSettings>(() => ({
    ...firstCourse, version: initial.name === "golf" && !supportsTour(initial.settings.release) ? "g3" : "g4",
  }));
  const [hole, setHole] = useState({ settings: firstCourse, address: "", scored: false });
  const [golfNotice, setGolfNotice] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const customize = useRef<HTMLDialogElement>(null);
  const share = useRef<HTMLDialogElement>(null);
  const [shareUrl, setShareUrl] = useState("");
  const values = settings[name] ?? gallerySettings(name);
  const scene = sceneForGallery(name,values.release);
  const edition = selectedVersion(scene, values);
  const player = edition ?? scene;
  const golf = name === "golf";
  const life = name === "life" && hasAdvancedControls(values.release);
  const rain = name === "rain" && hasAdvancedControls(values.release);
  const description = life && values.rule !== "conway"
    ? rules[lifeChoice("rule", values.rule)].hint + " Tap to plant a pattern or drag to paint cells."
    : edition?.description ?? descriptions[name];
  // Turn-based games remain playable when animation is turned off.
  const stillPlayable = golf || name === "quest" || name === "poker";
  useEffect(() => {
    if (stillPlayable || name === "ski") return watchGameReset(window, returnToGallery);
    if (hole.address) return watchGameReset(window, () => {
      setCourse(firstCourse);
      setHole({ settings: firstCourse, address: "", scored: false });
    });
  }, [stillPlayable, name, hole.address]);
  const paused = stopped || (!stillPlayable && ((reduceMotion && !allowMotion) || values.speed === "0"));
  const current = golf
    ? {
        release: values.release,
        seed: hole.settings.seed,
        "hole-index": String(hole.settings.index),
        layout: hole.settings.layout,
        hazards: hole.settings.hazards,
        version: hole.settings.version ?? "g4",
      }
    : values;

  function select(next: SaverName) {
    if (next === name) return;
    setName(next);
    setStopped(false);
    setAllowMotion(false);
    if (next === "golf") setCourse(hole.settings);
    const route = next==="poker" || next==="quest" || next==="golf" ? settings[next]
      : settings[next]?.release ? {release:settings[next].release} : undefined;
    window.history.replaceState(window.history.state, "", galleryPath(next, route));
  }

  function update(changes: Settings) {
    if (rain && previousRain) setPreviousRain(undefined);
    // Start a new version on the same seed. When revisiting one, resume the last
    // seed and speed selected for that version in this gallery session.
    const switching = edition && changes.version && changes.version !== edition.version;
    const saved = switching ? settings[name + "@" + changes.version] : undefined;
    const updated = { ...(saved ?? values), ...changes };
    setSettings((previous) => ({
      ...previous,
      ...(switching && { [name + "@" + edition.version]: values }),
      [name]: updated,
    }));
    // A reload needs the current seed to find the corresponding saved game.
    if(name==="poker" || name==="quest") window.history.replaceState(window.history.state, "", galleryPath(name, updated));
  }

  function changeRelease(release: string) {
    if (release === values.release) return;
    const previous = golf && hole.address ? {...values,hole:hole.address} : values;
    const restored = settings[name + "@" + release];
    const params = new URLSearchParams(golf ? {release} : {...values,release});
    const next = restored ?? gallerySettings(name,params);
    setSettings(all => ({ ...all, [name + "@" + values.release]:previous, [name]:next }));
    if (golf) {
      const fresh: HoleSettings = {...firstCourse, version:supportsTour(release) ? "g4" : "g3"};
      setCourse(fresh);
      setHole({settings:fresh,address:"",scored:false});
      setGolfNotice("");
    }
    window.history.replaceState(window.history.state,"",galleryPath(name,next));
  }

  function togglePlayback() {
    if (paused && !stillPlayable) {
      if (reduceMotion) setAllowMotion(true);
      if (values.speed === "0") update({ speed: "1" });
    }
    setStopped(!paused);
  }

  function startCourse(settings: HoleSettings) {
    const round = stage.current?.querySelector("pocket-golf")?.getRound?.();
    if (round && !round.complete && !window.confirm("Leave the unfinished round and start a new course?")) return;
    setCourse(settings);
    setStopped(false);
  }

  function regenerate() {
    const seed = randomSeed();
    if (golf) startCourse({ ...firstCourse, version:supportsTour(values.release)?"g4":"g3",seed });
    else update({ seed });
  }

  function shuffle() {
    if (rain) {
      // Zero speed also pauses the gallery. Keep it paused at the new speed.
      if (values.speed === "0") setStopped(true);
      update(shuffleRainScene(values));
      setPreviousRain(values);
      return;
    }
    setPreviousLife(values);
    update(shuffleLife(values));
  }

  const roll = rain ? "Shuffle Code Rain" : life ? "Shuffle Life" : golf ? "New course" : "Randomize seed";
  const feed = () => stage.current?.querySelector<FishTankElement>(scene.tag)?.feed?.();
  const captions = {
    poker: "Tap a portrait to talk · No time limit",
    quest: "Solve each gate · No time limit",
    life: values.release==="0.1.0" ? "Conway’s original grid" : "Tap for a glider. Drag to paint.",
    pipes: values.release==="0.1.0" ? (values.mode==="single" ? "One continuous pipe" : "Classic pipes") : values.mode === "classic" ? "Six colors, one loop" : "One continuous pipe",
    maze: values.release==="0.1.0" ? "Original brick labyrinth" : Number(values.speed) < 0 ? "Looking back" : "Rooftop labyrinth",
    rain: hasAdvancedControls(values.release) ? "Continuous code" : values.release==="0.1.0" ? "Original falling code" : "Ripples and reflections",
    fractal:
      values.mode === "burning-ship"
        ? "Burning Ship"
        : values.mode === "julia"
          ? "Julia set"
          : "Mandelbrot set",
    ski: "Tap to ski · Arrows to steer · Space to jump",
    golf: golfNotice || (!supportsTour(values.release) ? "Drag to aim · Swing to shoot" : hole.settings.version === "g4"
      ? "Drag to aim · Swing to shoot · Scorecard for 9 or 18 holes"
      : "Classic golf · Choose New course for the island tour"),
  };
  function openShare() {
    const path = galleryPath(name,golf ? {release:values.release,hole:hole.address} : values);
    setShareUrl(new URL(path, window.location.href).href);
    share.current?.showModal();
  }

  return (
    <main id="demo" className="gallery">
      <Guide name={name} values={current} />
      <div ref={stage} className="stage">
        <DemoWindow
          title={player.title}
          releasePicker={scene.releases && (
            <label className="release-picker">
              <select aria-label={scene.title+" release"} title="Choose a release" value={scene.release}
                onChange={event=>changeRelease(event.target.value)}>
                {scene.releases.map(item=><option key={item} value={item}>{releaseLabel(item)}</option>)}
              </select>
            </label>
          )}
          name={name}
          paused={paused}
          caption={
            life ? (
              <LifeCaption
                values={values}
                step={paused ? () => stage.current?.querySelector<GameOfLifeElement>(scene.tag)?.step?.() : undefined}
                undo={previousLife && (() => {
                  update(previousLife);
                  setPreviousLife(undefined);
                })}
              />
            ) : edition ? (
              <div role="group" aria-label="Poker version" className="version-picker">
                {scene.versions?.map(item => (
                  <button
                    type="button"
                    key={item.version}
                    title={item.title + " · " + versionLabel(item)}
                    aria-label={versionLabel(item)}
                    aria-pressed={item === edition}
                    onClick={() => update({ version: item.version })}
                  >
                    {item.label} <span>{item.version}</span>
                  </button>
                ))}
              </div>
            ) : name === "starliner" ? (
              <button
                type="button"
                className="caption-action"
                title={`Window seat ${values.seed} · ${flightLabel(values.mode)}`}
                onClick={() => update({ mode: values.mode === "ftl" ? "cruise" : "ftl" })}
              >
                {values.mode === "ftl" ? "Enter orbit" : "Jump to warp"} <Icon name="arrow" />
              </button>
            ) : rain ? (
              <div className="rain-caption">
                {values.signals === "off" ? <p>{captions.rain}</p> : (
                  <button
                    type="button"
                    className="caption-action"
                    onClick={() => stage.current?.querySelector<CodeRainElement>("code-rain")?.reveal?.()}
                  >
                    Reveal signal <Icon name="arrow" />
                  </button>
                )}
                {previousRain && (
                  <button type="button" className="caption-action undo-shuffle" aria-label="Undo shuffle" onClick={() => update(previousRain)}>
                    Undo
                  </button>
                )}
              </div>
            ) : name === "tank" ? (
              <button type="button" className="caption-action" disabled={paused} onClick={feed}>
                Feed the fish <Icon name="arrow" />
              </button>
            ) : golf || name === "ski" || name === "quest" || name === "poker" ? (
              <p className="game-tip" role="status">
                {captions[name]}
              </p>
            ) : (
              <p>{captions[name]}</p>
            )
          }
          onPause={togglePlayback}
          onSelect={select}
          tools={
            <>
              <button
                type="button"
                className={life || rain ? "scene-shuffle" : "icon-button"}
                title={roll}
                aria-label={roll}
                onClick={life || rain ? shuffle : regenerate}
              >
                <Icon name="dice" />{(life || rain) && <span>Shuffle</span>}
              </button>
              <button
                type="button"
                className="tune"
                aria-label="Customize"
                aria-haspopup="dialog"
                onClick={() => customize.current?.showModal()}
              >
                <Icon name="tune" />
                <span>Customize</span>
              </button>
              <button
                type="button"
                className="icon-button"
                title="Share scene"
                aria-label="Share scene"
                aria-haspopup="dialog"
                disabled={golf && !hole.address}
                onClick={openShare}
              >
                <Icon name="share" />
              </button>
            </>
          }
        >
          {golf ? (
            <GolfDemoElement key={scene.tag} scene={scene}
              course={course}
              paused={paused}
              onHoleChange={(settings, address, scored) => setHole({ settings, address, scored })}
              onNotice={setGolfNotice}
            />
          ) : (
            <LiveScene
              key={player.tag}
              name={name}
              paused={paused}
              motion={allowMotion ? "allow" : "auto"}
              values={values}
              onSeed={(seed) => update({ seed })}
            />
          )}
          <span className="sr-only">{description}</span>

          <SceneSettings
            key={scene.tag + "-settings"}
            dialog={customize}
            name={name}
            values={values}
            update={update}
            roll={regenerate}
            shuffleLife={shuffle}
            hole={hole}
            startCourse={startCourse}
            stage={stage}
          />
          <Share dialog={share} name={name} title={player.title} text={shareUrl} />
        </DemoWindow>
      </div>
      <nav className="scene-index" aria-label="Choose a scene">
        {order.map((item, index) => {
          const entry = sceneForGallery(item,settings[item]?.release);
          const selected = selectedVersion(entry, settings[item] ?? {}) ?? entry;
          const label = item === "fractal" ? "Fractals" : item === "poker" ? "Poker" : entry.title;
          return (
            <a
              key={item}
              href={galleryPath(item, entry.versions || (settings[item]?.release && settings[item]?.release !== sceneForGallery(item).release) ? settings[item] : undefined) + "#demo"}
              aria-current={name === item ? "true" : undefined}
              aria-keyshortcuts={sceneKeys[index]}
              title={`${selected.title} (${sceneKeys[index]})`}
              onPointerEnter={() => void selected.load().catch(() => {})}
              onClick={(event) => {
                if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                  return;
                event.preventDefault();
                select(item);
                if (stage.current && stage.current.getBoundingClientRect().top < 0)
                  stage.current.scrollIntoView({ block: "start" });
              }}
            >
              <SceneMark name={item} />
              <span>{label}</span>
              <kbd aria-hidden="true">{String(index + 1).padStart(2, "0")}</kbd>
              <Icon name="arrow" />
            </a>
          );
        })}
      </nav>
    </main>
  );
}
