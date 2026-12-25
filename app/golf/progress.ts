import type { PocketGolfElement } from '@screenjoy/pocket-golf/element';

/** During the result animation, reloading should already open the next tee. */
export function syncProgress(game: PocketGolfElement, notice: (message: string) => void, event?: Event) {
  const address = (event as CustomEvent<{ address: string }> | undefined)?.detail.address ?? game.holeAddress;
  const url = new URL(window.location.href);
  if (url.pathname === '/') url.searchParams.set('saver', 'golf');
  url.searchParams.set('hole', address);
  if (url.href !== window.location.href) {
    window.history.replaceState(window.history.state, '', url);
  }
  notice(game.scoreSaved && game.progressSaved !== false ? '' : 'Browser storage is unavailable. Your game may only last for this session.');
}
