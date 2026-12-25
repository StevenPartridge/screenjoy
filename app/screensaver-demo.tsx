"use client";

import { createElement, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { HoleSettings } from "@screenjoy/pocket-golf/element";
import type { FishTankElement } from "@screenjoy/fishtank/element";
import { flightLabel, sceneForGallery } from "./scene-config";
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
  const scene = sceneForGallery(name);
  const [error, setError] = useState(false);
  useEffect(() => {
    let disposed = false;
    scene.load().catch(() => {
      if (!disposed) setError(true);
    });
    return () => {
      disposed = true;
    };
  }, [scene]);

  if (error)
    return (
      <p className="screen-message" role="alert">
        Couldn’t load {scene.title}. Try refreshing the page.
      </p>
    );
  return (
    <>
      {createElement(scene.tag, {
        ...values,
        speed: Number(values.speed).toFixed(2),
        paused,
        motion,
        "aria-label": scene.title,
        "aria-hidden": false,
        onseedchange: (event: CustomEvent<{ seed: number }>) => onSeed(String(event.detail.seed)),
      })}
      <p className="loading screen-message" role="status">
        Loading {scene.title}…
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
  const [stopped, setStopped] = useState(false);
  const [allowMotion, setAllowMotion] = useState(false);
  const reduceMotion = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia(reduced).matches,
    () => false,
  );
  const [course, setCourse] = useState(firstCourse);
  const [hole, setHole] = useState({ settings: firstCourse, address: "", scored: false });
  const [golfNotice, setGolfNotice] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const customize = useRef<HTMLDialogElement>(null);
  const share = useRef<HTMLDialogElement>(null);
  const [shareUrl, setShareUrl] = useState("");
  const scene = sceneForGallery(name);
  const values = settings[name] ?? gallerySettings(name);
  const golf = name === "golf";
  // Golf and Atlas Quest remain playable when animation is turned off.
  const stillPlayable = golf || name === "quest";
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
    const route = next === "quest" ? settings.quest : undefined;
    window.history.replaceState(window.history.state, "", galleryPath(next, route));
  }

  function update(changes: Settings) {
    const updated = { ...values, ...changes };
    setSettings((previous) => ({ ...previous, [name]: updated }));
    // A reload needs the current seed to find the corresponding gate bookmark.
    if (name === "quest") window.history.replaceState(window.history.state, "", galleryPath(name, updated));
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
    const seed = String(Math.floor(1000 + Math.random() * 999000));
    if (golf) startCourse({ ...firstCourse, seed });
    else update({ seed });
  }

  const roll = golf ? "New course" : "Randomize seed";
  const feed = () => stage.current?.querySelector<FishTankElement>("fish-tank")?.feed?.();
  const captions = {
    quest: "Solve each gate · No time limit",
    life: "Tap for a glider. Drag to paint.",
    pipes: values.mode === "classic" ? "Six colors, one loop" : "One continuous pipe",
    maze: Number(values.speed) < 0 ? "Looking back" : "Rooftop labyrinth",
    rain: "A downpour of glowing glyphs",
    fractal:
      values.mode === "burning-ship"
        ? "Burning Ship"
        : values.mode === "julia"
          ? "Julia set"
          : "Mandelbrot set",
    ski: "Tap to ski · Arrows to steer · Space to jump",
    golf: golfNotice || (hole.settings.version === "g4"
      ? "Drag to aim · Swing to shoot · Scorecard for 9 or 18 holes"
      : "Classic golf · Choose New course for the island tour"),
  };
  function openShare() {
    const path = golf ? "/golf?hole=" + encodeURIComponent(hole.address) : galleryPath(name, values);
    setShareUrl(new URL(path, window.location.href).href);
    share.current?.showModal();
  }

  return (
    <main id="demo" className="gallery">
      <Guide name={name} values={current} />
      <div ref={stage} className="stage">
        <DemoWindow
          title={scene.title}
          name={name}
          paused={paused}
          caption={
            name === "starliner" ? (
              <button
                type="button"
                className="caption-action"
                title={`Window seat ${values.seed} · ${flightLabel(values.mode)}`}
                onClick={() => update({ mode: values.mode === "ftl" ? "cruise" : "ftl" })}
              >
                {values.mode === "ftl" ? "Enter orbit" : "Jump to warp"} <Icon name="arrow" />
              </button>
            ) : name === "tank" ? (
              <button type="button" className="caption-action" disabled={paused} onClick={feed}>
                Feed the fish <Icon name="arrow" />
              </button>
            ) : golf || name === "ski" || name === "quest" ? (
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
                className="icon-button"
                title={roll}
                aria-label={roll}
                onClick={regenerate}
              >
                <Icon name="dice" />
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
            <GolfDemoElement
              course={course}
              paused={paused}
              onHoleChange={(settings, address, scored) => setHole({ settings, address, scored })}
              onNotice={setGolfNotice}
            />
          ) : (
            <LiveScene
              key={name}
              name={name}
              paused={paused}
              motion={allowMotion ? "allow" : "auto"}
              values={values}
              onSeed={(seed) => update({ seed })}
            />
          )}
          <span className="sr-only">{descriptions[name]}</span>

          <SceneSettings
            key={name + "-settings"}
            dialog={customize}
            name={name}
            values={values}
            update={update}
            roll={regenerate}
            hole={hole}
            startCourse={startCourse}
            stage={stage}
          />
          <Share dialog={share} name={name} text={shareUrl} />
        </DemoWindow>
      </div>
      <nav className="scene-index" aria-label="Choose a scene">
        {order.map((item, index) => {
          const entry = sceneForGallery(item);
          const label = item === "fractal" ? "Fractals" : entry.title;
          return (
            <a
              key={item}
              href={galleryPath(item) + "#demo"}
              aria-current={name === item ? "true" : undefined}
              aria-keyshortcuts={sceneKeys[index]}
              title={`${entry.title} (${sceneKeys[index]})`}
              onPointerEnter={() => void entry.load().catch(() => {})}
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
