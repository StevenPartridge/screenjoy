import type { HoleSettings } from '@screenjoy/pocket-golf/element';
import { useEffect, useRef, useState } from 'react';
import { parseSceneParameters, type SceneDefinition } from '../app/scene-config';
import { pauseGames, watchGameReset } from '../app/saved-data';

const golfSettings = new Set(['hole', 'version', 'layout', 'hazards']);

export function ScenePage({ scene, query }: { scene: SceneDefinition; query: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ loading: true, error: '' });
  const config = parseSceneParameters(scene, new URLSearchParams(query));
  const fullscreen = config.values.fullscreen === 'true';
  useEffect(() => {
    // Keep the configured browser-source URL intact while discarding the old game.
    if (['golf', 'quest', 'ski'].includes(scene.gallery)) return watchGameReset(window, () => {
      pauseGames();
      window.location.reload();
    });
  }, [scene]);
  useEffect(() => {
    let disposed = false;
    let element: HTMLElement | undefined;
    const parsed = parseSceneParameters(scene, new URLSearchParams(query));
    if (parsed.errors.length) return;
    async function load() {
      try {
        await scene.load();
        if (disposed) return;
        element = document.createElement(scene.tag);
        element.setAttribute('aria-label', scene.title);
        element.setAttribute('aria-hidden', 'false');
        for (const field of scene.fields) {
          if (golfSettings.has(field.name)) continue;
          const value = parsed.values[field.name];
          if (field.type === 'boolean') { if (value === 'true') element.setAttribute(field.name, ''); }
          else element.setAttribute(field.name, value);
        }
        if (scene.gallery === 'golf') {
          const api = await import('@screenjoy/pocket-golf/element');
          if (disposed) return;
          const { values } = parsed;
          const settings = values.hole ? api.settingsFromAddress(values.hole) : api.normalizeSettings({ seed: values.seed, index: Number(values['hole-index']), version: values.version as HoleSettings['version'], layout: values.layout as HoleSettings['layout'], hazards: values.hazards as HoleSettings['hazards'] });
          if (!settings) throw new Error('Invalid shared hole address. Check the hole parameter.');
          (element as InstanceType<typeof api.PocketGolfElement>).startCourse(settings);
        }
        if (disposed) return;
        mount.current?.append(element);
        setState({ loading: false, error: '' });
      } catch (error) {
        element?.remove();
        if (!disposed) setState({ loading: false, error: error instanceof Error ? error.message : 'Scene could not load. Refresh to retry.' });
      }
    }
    void load();
    return () => { disposed = true; element?.remove(); };
  }, [scene, query]);
  const error = config.errors.join(' ') || state.error;
  if (error) return <main className="source-error-page"><h1>Check this scene URL</h1><p role="alert">{error}</p><a href={`/?saver=${scene.gallery}#source-config-title`}>Configure {scene.title}</a></main>;
  return <main className={fullscreen ? 'scene-source scene-source-fullscreen' : 'scene-source scene-source-window'} aria-label={`${scene.title} browser source`}>
    {!fullscreen && <header><a href={`/?saver=${scene.gallery}#source-config-title`}>← Screenjoy</a><span>{scene.title}</span></header>}
    <div ref={mount} className="scene-source-mount" />
    {state.loading && <p role="status" className="scene-loading">Loading {scene.title}…</p>}
  </main>;
}
