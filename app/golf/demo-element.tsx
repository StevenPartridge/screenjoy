'use client';
import { useEffect, useRef } from 'react';
import type { HoleSettings, PocketGolfElement } from '@screenjoy/pocket-golf/element';
import { syncProgress } from './progress';

/** Connect the package to gallery controls; the game owns its own UI and state. */
export function GolfDemoElement({ course, paused, onHoleChange, onNotice }: {
  course: HoleSettings;
  paused: boolean;
  onHoleChange: (settings: HoleSettings, address: string, scored: boolean) => void;
  onNotice: (notice: string) => void;
}) {
  const element = useRef<PocketGolfElement>(null);
  const firstCourse = useRef(true);
  const callbacks = useRef({ onHoleChange, onNotice, paused });
  useEffect(() => { callbacks.current = { onHoleChange, onNotice, paused }; });
  useEffect(() => {
    let disposed = false;
    const game = element.current;
    if (!game) return;
    const syncHole = (event: Event) => {
      const { settings, address } = (event as CustomEvent<{ settings: HoleSettings; address: string }>).detail;
      callbacks.current.onHoleChange(settings, address, !!game.getRound());
    };
    const syncStorage = (event?: Event) => syncProgress(game, callbacks.current.onNotice, event);
    import('@screenjoy/pocket-golf/element').then(service => {
      if (disposed) return;
      const first = firstCourse.current;
      firstCourse.current = false;
      service.registerPocketGolf();
      game.addEventListener('holechange', syncHole); game.addEventListener('progresschange', syncStorage);
      if (!first) game.startCourse(course);
      else if (!game.resumeCourse(course, new URL(window.location.href).searchParams.get('hole'))) {
        game.pause(); callbacks.current.onNotice('That hole address is invalid. Choose a seed in Customize.'); return;
      }
      game.paused = callbacks.current.paused; syncStorage();
    }).catch(() => { if (!disposed) callbacks.current.onNotice('Golf could not load. Refresh to try again.'); });
    return () => { disposed = true; game.removeEventListener('holechange', syncHole); game.removeEventListener('progresschange', syncStorage); };
  }, [course]);
  return <pocket-golf ref={element} paused={paused} aria-label="Pocket Golf" />;
}
