'use client';
import { useEffect, useRef, useState } from 'react';
import type { PocketGolfElement, RoundLength, RoundSnapshot } from '@screenjoy/pocket-golf/element';
import { syncProgress } from './progress';
import { returnToGallery, watchGameReset } from '../saved-data';

type GolfAPI = typeof import('@screenjoy/pocket-golf/element');
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');

function roundStanding({ strokes, toPar, best, vsBest, complete }: RoundSnapshot) {
  const score = [strokes + (strokes === 1 ? ' stroke' : ' strokes'), toPar > 0 ? '+' + toPar : toPar || 'Even'];
  if (best) {
    if (vsBest === null) score.push('Best ' + best.reduce((a, b) => a + b, 0));
    else if (vsBest === 0) score.push('Tied with best');
    else if (vsBest > 0) score.push(vsBest + ' behind best');
    else score.push(complete ? 'New best!' : -vsBest + ' ahead of best');
  }
  return score.join(' · ');
}

export function GolfPlayer() {
  useEffect(() => watchGameReset(window, returnToGallery), []);
  const frame = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const element = useRef<PocketGolfElement | null>(null);
  const api = useRef<GolfAPI | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seed, setSeed] = useState('');
  const [round, setRound] = useState<RoundSnapshot | null>(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [storageNotice, setStorageNotice] = useState('');
  const [copyFallback, setCopyFallback] = useState('');

  useEffect(() => {
    let disposed = false;
    let game: PocketGolfElement | undefined;
    let previousSeed = '';
    const syncHole = () => {
      if (!game) return;
      if (previousSeed !== game.seed) { previousSeed = game.seed; setSeed(previousSeed); }
      setRound(game.getRound());
      setAddress(game.holeAddress); setCopyFallback(''); setNotice('');
    };
    const syncStorage = (event?: Event) => {
      if (game) { syncProgress(game, setStorageNotice, event); setRound(game.getRound()); }
    };
    import('@screenjoy/pocket-golf/element').then(service => {
      if (disposed) return;
      api.current = service; service.registerPocketGolf();
      const imported = new URL(window.location.href).searchParams.get('hole');
      game = document.createElement('pocket-golf') as PocketGolfElement;
      if (!game.resumeCourse({ seed: randomSeed() }, imported)) {
        setError('That hole address is invalid or uses an unsupported version. Enter a seed or start a new course.');
        setReady(true); return;
      }
      game.setAttribute('aria-label', 'Pocket golf');
      game.addEventListener('holechange', syncHole);
      game.addEventListener('progresschange', syncStorage);
      element.current = game; mount.current?.append(game);
      setSeed(game.seed); setReady(true); syncStorage();
    }).catch(() => { if (!disposed) setError('Golf could not load. Refresh to try again.'); });
    const sync = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      disposed = true; game?.removeEventListener('holechange', syncHole); game?.removeEventListener('progresschange', syncStorage);
      game?.remove(); element.current = null; document.removeEventListener('fullscreenchange', sync);
    };
  }, []);

  function startCourse(value: string) {
    const service = api.current;
    if (!service) return;
    const input = value.trim();
    const settings = /^g\d+:/.test(input) ? service.settingsFromAddress(input) : input ? { seed: input } : null;
    if (!settings) { setError('Enter a seed or a valid hole address.'); return; }
    // Reloading also recovers from an invalid initial link without mounting a second game.
    const url = new URL(window.location.href);
    url.searchParams.set('hole', service.holeAddress(service.normalizeSettings(settings)));
    if (!element.current) { window.location.assign(url); return; }
    if (round && !round.complete && !window.confirm('Leave the unfinished round and start a new course?')) return;
    element.current.startCourse(settings); element.current.play();
    setSeed(element.current.seed); setPaused(false); setError('');
  }
  function playRound(length: RoundLength) {
    const game = element.current;
    if (!game) return;
    const { strokes, phase } = game.getSnapshot();
    if (strokes || phase !== 'aim') { game.showScorecard(length); return; }
    game.startRound(length);
    game.play(); setPaused(false);
  }
  async function copyHole() {
    const url = new URL('/golf', window.location.origin); url.searchParams.set('hole', address);
    try { await navigator.clipboard.writeText(url.href); setNotice('Hole link copied.'); setCopyFallback(''); }
    catch { setCopyFallback(url.href); setNotice('Select and copy the link below.'); }
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === frame.current) await document.exitFullscreen();
      else await frame.current?.requestFullscreen();
    } catch { setNotice('Fullscreen is unavailable in this browser. You can keep playing here.'); }
  }
  return <section className="golf-player" aria-label="Pocket golf">
    <div className="golf-frame saver-frame" ref={frame}>
      <div className="golf-mount" ref={mount} />
      {!address && <div className="golf-loading">{error ? 'Choose a course below to begin.' : 'Mowing a hole…'}</div>}
      <button type="button" className="fullscreen-button" aria-label={fullscreen ? 'Exit Pocket Golf fullscreen' : 'Enter Pocket Golf fullscreen'} onClick={toggleFullscreen}>
        <span className="fullscreen-icon" aria-hidden="true"><span/><span/><span/><span/></span>
      </button>
    </div>
    <div className="golf-round">
      {round ? <div className="golf-standing">
        <strong>{round.complete ? 'Round complete' : `Hole ${round.scores.length + 1} of ${round.length}`}</strong>
        <span>{roundStanding(round)}</span>
      </div> : <>
        <button type="button" disabled={!address} onClick={() => playRound(9)}>Play 9 holes</button>
        <button type="button" disabled={!address} onClick={() => playRound(18)}>Play 18 holes</button>
      </>}
      <button type="button" className="golf-card-button" disabled={!address} onClick={() => element.current?.showScorecard()}>Scorecard</button>
    </div>
    <p className="golf-instructions">{address && !address.startsWith('g4:') ?
      'Classic course. Drag to aim, then time power and accuracy. Choose New course to play the island tour with clubs, wind and sloped greens.' :
      'Choose a club and drag the amber target. Tap Swing, then tap at gold for power and green for accuracy. On the green, read the arrows, adjust pace and tap Putt.'}</p>
    <div className="golf-controls">
      <div className="golf-actions">
        <button type="button" disabled={!address} onClick={() => { const next = !paused; if (element.current) element.current.paused = next; setPaused(next); }} aria-pressed={paused}>{paused ? 'Resume' : 'Pause'}</button>
        {!round && <button type="button" disabled={!address} onClick={() => element.current?.restart()}>Replay hole</button>}
        <button type="button" disabled={!address} onClick={() => void copyHole()}>Copy hole link</button>
        <button type="button" disabled={!ready} onClick={() => startCourse(randomSeed())}>New course</button>
      </div>
      <form onSubmit={event => { event.preventDefault(); startCourse(seed); }}>
        <label htmlFor="golf-seed">Seed or hole address</label>
        <div className="golf-seed-row"><input id="golf-seed" value={seed} maxLength={300} onChange={event => setSeed(event.target.value)} autoComplete="off" spellCheck={false}/><button disabled={!ready} type="submit">Play</button></div>
      </form>
      <p className="golf-caption">Your browser remembers where the ball stopped. Completed holes count toward your saved score. Open Scorecard to replay a course from Best rounds.</p>
      {storageNotice && <p role="status" className="golf-notice">{storageNotice}</p>}
      {notice && <p role="status" className="golf-notice">{notice}</p>}
      {copyFallback && <input className="golf-copy-link" aria-label="Hole link to copy" value={copyFallback} readOnly onFocus={event => event.target.select()}/>}
      {error && <p role="alert" className="golf-notice">{error}</p>}
      <a className="golf-lab-link" href={address ? `/golf/lab?hole=${encodeURIComponent(address)}` : '/golf/lab'}>Open this hole in the lab</a>
    </div>
  </section>;
}
