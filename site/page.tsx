import { useEffect, useSyncExternalStore } from "react";
import { BrowserSourceOrigin } from "../app/scene-url-builder";
import { ScreensaverDemo } from "../app/screensaver-demo";
import { gallerySelection } from "../app/gallery";
import { sceneForSlug } from "../app/scene-config";
import { currentRelease } from "../app/release-players.mjs";
import { ScenePage } from "./scene-page";
import GolfPage from "../app/golf/page";
import { GolfLab } from "../app/golf/lab/lab";

const subscribe = () => () => {};

export function SitePage({ url }: { url: URL }) {
  // Match prerendered links during hydration, then point previews at their own build.
  const origin = useSyncExternalStore(subscribe, () => url.origin, () => undefined);
  useEffect(() => {
    if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
  }, [url.href, url.hash]);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const scene = path.startsWith("/scene/") ? sceneForSlug(path.slice(7),url.searchParams.get("release")) : undefined;
  if (scene) return <ScenePage key={url.href} scene={scene} query={url.search} />;
  if (path === "/poker/tales") {
    const poker = sceneForSlug("night-train-poker")!;
    const query = new URLSearchParams({version: currentRelease});
    for (const field of ["seed", "speed"]) {
      const value = url.searchParams.get(field);
      if (value !== null) query.set(field, value);
    }
    return <ScenePage scene={poker} query={query.toString()} />;
  }
  if (path === "/golf") return <GolfPage />;
  if (path === "/golf/lab") return <GolfLab />;
  if (path !== "/")
    return (
      <main className="missing-page">
        <p className="eyebrow">Screenjoy / somewhere else</p>
        <h1>This window opens onto nothing.</h1>
        <p>There are eleven little worlds back at the collection.</p>
        <a className="primary-button" href="/">
          Back to Screenjoy
        </a>
      </main>
    );
  return (
    <BrowserSourceOrigin value={origin}>
      <ScreensaverDemo initial={gallerySelection(url.searchParams)} />
    </BrowserSourceOrigin>
  );
}
