"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { clampWindowPosition } from "./window-position.mjs";
import { Icon } from "./icons";
import { order, sceneKeys, type SaverName } from "./gallery";

type Position = { x: number; y: number };
const origin = { x: 0, y: 0 };

type PlayerProps = {
  title: string;
  releasePicker?: ReactNode;
  name: SaverName;
  children: ReactNode;
  tools: ReactNode;
  caption: ReactNode;
  paused: boolean;
  onPause: () => void;
  onSelect: (name: SaverName) => void;
};

export function DemoWindow({
  title,
  releasePicker,
  name,
  children,
  tools,
  caption,
  paused,
  onPause,
  onSelect,
}: PlayerProps) {
  const shell = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; position: Position } | null>(null);
  const [position, setPosition] = useState(origin);
  const [fullscreen, setFullscreen] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState("");
  const expanded = fullscreen || fallback;
  const game = name === "golf" || name === "ski" || name === "quest" || name === "poker";

  const place = useCallback((next: Position) => {
    const node = shell.current;
    const stage = node?.parentElement;
    if (!node || !stage || window.matchMedia("(max-width: 980px)").matches) return;
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = node;
    setPosition(
      clampWindowPosition(
        next,
        { left, top, width, height },
        {
          left: 0,
          top: 0,
          right: stage.clientWidth,
          bottom: stage.clientHeight,
        },
      ),
    );
  }, []);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (expanded || window.matchMedia("(max-width: 980px)").matches || event.button !== 0) return;
    if ((event.target as Element).closest(".caption-action, .version-picker, .release-picker")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, position };
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    place({ x: start.position.x + event.clientX - start.x, y: start.position.y + event.clientY - start.y });
  }

  async function toggleExpand() {
    if (fallback) {
      setFallback(false);
      return;
    }
    if (document.fullscreenElement === shell.current) {
      await document.exitFullscreen().catch(() => setNotice("Use Escape to leave fullscreen."));
      return;
    }
    drag.current = null;
    try {
      if (!shell.current?.requestFullscreen || !document.fullscreenEnabled) throw new Error();
      await shell.current.requestFullscreen();
    } catch {
      setFallback(true);
      setNotice("Expanded within the page. Press Escape to return.");
    }
  }

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === shell.current);
    const resize = () => setPosition(origin);
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("resize", resize);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const inactive = [...document.querySelectorAll<HTMLElement>(".gallery > :not(.stage)")];
    for (const node of inactive) node.inert = true;
    const button = expandButton.current;
    button?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      for (const node of inactive) node.inert = false;
      button?.focus();
    };
  }, [expanded]);

  function step(direction: number) {
    onSelect(order[(order.indexOf(name) + direction + order.length) % order.length]);
  }

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector("dialog[open]") ||
        target.closest("input, textarea, select, [contenteditable]")
      )
        return;
      if (event.key === "Escape" && fallback) setFallback(false);
      else if (target.closest("[data-archive-game], downhill-ski, pocket-golf, atlas-quest, night-train-poker, tavern-poker")) return;
      else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
      else if (event.key.length === 1 && sceneKeys.includes(event.key))
        onSelect(order[sceneKeys.indexOf(event.key)]);
      else if (event.key === " " && !target.closest("button, a")) onPause();
      else if (event.key.toLowerCase() === "f" && !event.repeat) void toggleExpand();
      else return;
      event.preventDefault();
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  });

  // The fullscreen toolbar hides after inactivity. Focus or a pointer brings it back.
  useEffect(() => {
    const node = shell.current;
    if (!node || !expanded || game) return;
    let timer: number;
    const wake = () => {
      node.removeAttribute("data-idle");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => node.setAttribute("data-idle", ""), 2600);
    };
    wake();
    node.addEventListener("pointermove", wake);
    node.addEventListener("pointerdown", wake);
    node.addEventListener("keydown", wake);
    return () => {
      window.clearTimeout(timer);
      node.removeAttribute("data-idle");
      node.removeEventListener("pointermove", wake);
      node.removeEventListener("pointerdown", wake);
      node.removeEventListener("keydown", wake);
    };
  }, [expanded, game]);

  return (
    <div
      ref={shell}
      className={`player${expanded ? " expanded" : ""}${game ? " game" : ""}`}
      role={expanded ? "dialog" : undefined}
      aria-modal={expanded || undefined}
      aria-label={expanded ? title : undefined}
      style={expanded ? undefined : { transform: `translate(${position.x}px, ${position.y}px)` }}
    >
      <div className="screen">{children}</div>
      <div className="toolbar">
        <div
          className="titlebar"
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onDoubleClick={() => setPosition(origin)}
        >
          <div className="title-line"><div className="title">
            <h1 aria-live="polite">{title}</h1>
            {!expanded && (
              <button
                className="move"
                type="button"
                title="Drag the title to move. Double-click to reset."
                aria-label="Move window with arrow keys. Reset position with Enter."
                onClick={() => setPosition(origin)}
                onKeyDown={(event) => {
                  const steps: Record<string, Position> = {
                    ArrowLeft: { x: -8, y: 0 },
                    ArrowRight: { x: 8, y: 0 },
                    ArrowUp: { x: 0, y: -8 },
                    ArrowDown: { x: 0, y: 8 },
                  };
                  const delta = steps[event.key];
                  if (delta) {
                    event.preventDefault();
                    place({ x: position.x + delta.x, y: position.y + delta.y });
                  }
                  if (event.key === "Escape") setPosition(origin);
                }}
              />
            )}
          </div>
          {releasePicker}</div>
          {caption}
        </div>
        <div className="transport" role="group" aria-label="Playback">
          <button
            type="button"
            className="previous icon-button"
            onClick={() => step(-1)}
            aria-label="Previous scene"
            title="Previous scene (←)"
          >
            <Icon name="arrow" />
          </button>
          <button
            type="button"
            className="play-button"
            onClick={onPause}
            aria-label={paused ? "Resume scene" : "Pause scene"}
            title={paused ? "Play (Space)" : "Pause (Space)"}
          >
            <Icon name={paused ? "play" : "pause"} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => step(1)}
            aria-label="Next scene"
            title="Next scene (→)"
          >
            <Icon name="arrow" />
          </button>
        </div>
        <div className="tools">
          {tools}
          <button
            type="button"
            ref={expandButton}
            className="icon-button"
            onClick={() => void toggleExpand()}
            aria-label={expanded ? `Exit ${title} full screen` : `View ${title} full screen`}
            title={expanded ? "Exit full screen (F)" : "Full screen (F)"}
          >
            <Icon name={expanded ? "restore" : "expand"} />
          </button>
        </div>
      </div>
      <span className="sr-only" role="status">
        {notice}
      </span>
    </div>
  );
}
