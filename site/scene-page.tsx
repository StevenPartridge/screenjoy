import type { HoleSettings } from '@screenjoy/pocket-golf/element';
import { useEffect, useRef, useState } from 'react';
import { parseSceneParameters, selectedVersion, type SceneDefinition } from '../app/scene-config';
import { pauseGames, watchGameReset } from '../app/saved-data';

const golfSettings = new Set(['hole', 'version', 'layout', 'hazards']);

export function ScenePage({ scene, query }: { scene: SceneDefinition; query: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ loading: true, error: '' });
  const config = parseSceneParameters(scene, new URLSearchParams(query));
  const player = selectedVersion(scene, config.values) ?? scene;
  const back = '/?saver=' + scene.gallery + (scene.versions ? '&version=' + encodeURIComponent(config.values.version) : '') + (scene.release ? '&release='+scene.release : '') + '#source-config-title';
  const fullscreen = config.values.fullscreen === 'true';
  useEffect(() => {
    // Keep the configured browser-source URL intact while discarding the old game.
    if (['golf', 'quest', 'ski', 'poker'].includes(scene.gallery)) return watchGameReset(window, () => {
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
        await player.load();
        if (disposed) return;
        element = document.createElement(player.tag);
        if (["ski","quest","golf"].includes(scene.gallery)) element.dataset.archiveGame = scene.gallery;
        element.setAttribute('aria-label', player.title);
        element.setAttribute('aria-hidden', 'false');
        for (const field of scene.fields) {
          if (field.name === 'release' || (scene.gallery === 'golf' && golfSettings.has(field.name)) || (scene.versions && field.name === 'version')) continue;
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
        setState({ loading: false, error: '' });
        element.addEventListener('unavailable', () => {
          if (!disposed) setState({ loading: false, error: player.title + ' could not render in this browser.' });
        }, { once: true });
        mount.current?.append(element);
      } catch (error) {
        element?.remove();
        if (!disposed) setState({ loading: false, error: error instanceof Error ? error.message : 'Scene could not load. Refresh to retry.' });
      }
    }
    void load();
    return () => { disposed = true; element?.remove(); };
  }, [scene, query, player]);
  const error = config.errors.join(' ') || state.error;
  if (error) return <main className="source-error-page"><h1>Check this scene URL</h1><p role="alert">{error}</p><a href={back}>Configure {player.title}</a></main>;
  return <main className={fullscreen ? 'scene-source scene-source-fullscreen' : 'scene-source scene-source-window'} aria-label={`${player.title} browser source`}>
    {!fullscreen && <header><a href={back}>← Screenjoy</a><span>{player.title}</span></header>}
    <div ref={mount} className="scene-source-mount" />
    {state.loading && <p role="status" className="scene-loading">Loading {player.title}…</p>}
  </main>;
}
