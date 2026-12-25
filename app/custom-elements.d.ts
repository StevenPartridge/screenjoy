import type { LifeSettings } from "@screenjoy/game-of-life/settings";
import type { RainSettings } from "@screenjoy/code-rain/settings";
import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { GameOfLifeSeedChangeDetail } from "@screenjoy/game-of-life/element";
import type { PipesSeedChangeDetail } from "@screenjoy/pipes/element";
import type { HoleSettings } from "@screenjoy/pocket-golf/element";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "night-train-poker": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        seed?: number | string;
        speed?: number | string;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "atlas-quest": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        seed?: number | string;
        speed?: number | string;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "star-liner": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        seed?: string | number;
        speed?: string | number;
        mode?: "cruise" | "ftl";
        randomize?: boolean | string;
        fps?: string | number;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "pocket-golf": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        seed?: string | number;
        "hole-index"?: number | string;
        version?: HoleSettings["version"];
        layout?: HoleSettings["layout"];
        hazards?: HoleSettings["hazards"];
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
        review?: boolean | string;
        "show-route"?: boolean | string;
      };
      "game-of-life": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & Partial<LifeSettings> & {
        seed?: number | string;
        speed?: number | string;
        density?: number | string;
        onseedchange?: (
          event: CustomEvent<GameOfLifeSeedChangeDetail>
        ) => void;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "code-rain": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        seed?: number | string;
        speed?: number | string;
        mode?: RainSettings["mode"];
        palette?: RainSettings["palette"];
        glyphs?: RainSettings["glyphs"];
        flow?: RainSettings["flow"];
        signals?: RainSettings["signals"];
        contrast?: number | string;
        message?: string;
        interval?: number | string;
        density?: number | string;
        size?: number | string;
        trail?: number | string;
        glow?: number | string;
        brightness?: number | string;
        mutation?: number | string;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "brick-maze": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        seed?: number | string;
        speed?: number | string;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "pipes-saver": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        seed?: number | string;
        speed?: number | string;
        density?: number | string;
        mode?: "classic" | "single";
        onseedchange?: (
          event: CustomEvent<PipesSeedChangeDetail>
        ) => void;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "fish-tank": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        seed?: number | string;
        speed?: number | string;
        population?: number | string;
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "downhill-ski": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        seed?: number | string;
        speed?: number | string;
        mode?: "free-ride" | "slalom" | "freestyle" | "tree-slalom";
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
      "fractal-generator": DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        seed?: number | string;
        speed?: number | string;
        mode?: "mandelbrot" | "julia" | "burning-ship";
        randomize?: boolean | string;
        fps?: number | string;
        paused?: boolean | string;
        motion?: "auto" | "allow";
        keepalive?: boolean | string;
        fullscreen?: boolean | string;
      };
    }
  }
}
