import assert from 'node:assert/strict';
import test from 'node:test';

// A small DOM adapter tests the published element lifecycle in Node. It does not
// render pixels or rely on the app, React, or a browser automation session.
class NodeElement extends EventTarget {
  attributes = new Map();
  children = [];
  style = { setProperty(key, value) { this[key] = value; } };
  isConnected = false;
  width = 256;
  height = 256;
  append(...children) { this.children.push(...children); }
  attachShadow() { this.shadowRoot = new NodeElement(); return this.shadowRoot; }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  setAttribute(name, value) {
    const previous = this.getAttribute(name);
    this.attributes.set(name, String(value));
    if (this.constructor.observedAttributes?.includes(name)) this.attributeChangedCallback(name, previous, String(value));
  }
  removeAttribute(name) {
    const previous = this.getAttribute(name); this.attributes.delete(name);
    if (this.constructor.observedAttributes?.includes(name)) this.attributeChangedCallback(name, previous, null);
  }
  toggleAttribute(name, enabled) { if (enabled) this.setAttribute(name, ''); else this.removeAttribute(name); }
  getBoundingClientRect() { return { width: 400, height: 400, left: 0, top: 0 }; }
  getContext() { return new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) }); }
}
const registry = new Map();
globalThis.HTMLElement = NodeElement;
globalThis.customElements = { define: (name, type) => registry.set(name, type), get: name => registry.get(name) };
globalThis.document = Object.assign(new EventTarget(), {
  visibilityState: 'visible', fullscreenElement: null,
  createElement(name) { const Constructor = registry.get(name) ?? NodeElement; return new Constructor(); },
});
globalThis.window = Object.assign(new EventTarget(), {
  devicePixelRatio: 1,
  matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
});
globalThis.ResizeObserver = globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
const values = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true,
  value: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } });

const pkg = await import('@screenjoy/pocket-golf');
const progressKey = 'screenjoy:pocket-golf:progress:v1';
test.beforeEach(() => {
  values.clear();
  values.set('screenjoy:pocket-golf:score:v1', JSON.stringify({ version: 1, score: 0, holes: 0 }));
});
function connect(element) { element.isConnected = true; element.connectedCallback(); }
function disconnect(element) { element.isConnected = false; element.disconnectedCallback(); }

test('a package import registers a playable element with all game UI inside its shadow root', () => {
  assert.equal(customElements.get('pocket-golf'), pkg.PocketGolfElement);
  pkg.registerPocketGolf(); // Repeated imports/registration are safe.
  const golf = document.createElement('pocket-golf');
  golf.setAttribute('seed', 'embedded'); golf.setAttribute('hole-index', '12');
  assert.equal(golf.seed, 'embedded'); assert.equal(golf.holeIndex, 12);
  connect(golf);
  assert.equal(golf.holeAddress, 'g4:embedded:12:mixed:mixed');
  assert.equal(golf.getSnapshot().phase, 'aim');
  assert.equal(golf.children.length, 0, 'no light-DOM app children are required');
  assert.ok(golf.shadowRoot.children.includes(golf.canvas));
  assert.ok(golf.shadowRoot.children.includes(golf.hud));
  assert.ok(golf.shadowRoot.children.some(node => node.children.includes(golf.score)));
  assert.equal(golf.swing.textContent, 'Swing');
  golf.swing.dispatchEvent(new Event('click'));
  assert.equal(golf.getSnapshot().phase, 'power');
  golf.pause();
  assert.equal(golf.getSnapshot().phase, 'aim');
  assert.equal(golf.paused, true);
  golf.play();
  assert.equal(golf.paused, false);
  disconnect(golf);
});

test('attributes and properties configure installed elements before and after insertion', () => {
  const golf = document.createElement('pocket-golf');
  golf.seed = 'first'; golf.holeIndex = 4;
  connect(golf);
  assert.equal(golf.holeAddress, 'g4:first:4:mixed:mixed');
  golf.seed = 'second';
  assert.equal(golf.holeAddress, 'g4:second:4:mixed:mixed');
  golf.holeIndex = 96;
  assert.equal(golf.holeAddress, 'g4:second:96:mixed:mixed');
  const before = golf.getSnapshot();
  disconnect(golf); connect(golf);
  assert.deepEqual(golf.getSnapshot(), before);
  disconnect(golf);
  golf.seed = 'detached'; golf.holeIndex = 2;
  connect(golf);
  assert.equal(golf.holeAddress, 'g4:detached:2:mixed:mixed');
  assert.equal(golf.getSnapshot().phase, 'aim');
  disconnect(golf);
});

test('the website example reproduces all five course fields even with an unrelated saved game', () => {
  const golf = document.createElement('pocket-golf');
  values.set(progressKey, JSON.stringify({ version: 1, address: 'g4:other:12:mixed:mixed', strokes: 0 }));
  golf.setAttribute('version', 'g1');
  connect(golf);
  assert.equal(golf.holeAddress, 'g1:greenskeeper:0:mixed:mixed');
  disconnect(golf);
  golf.setAttribute('layout', 'dogleg');
  golf.setAttribute('hazards', 'water');
  golf.setAttribute('hole-index', '4');
  golf.setAttribute('seed', 'greenskeeper');
  connect(golf);
  assert.equal(golf.holeAddress, 'g1:greenskeeper:4:dogleg:water');
  golf.setAttribute('version', 'g2');
  assert.equal(golf.holeAddress, 'g2:greenskeeper:4:dogleg:water');
  golf.removeAttribute('version');
  golf.setAttribute('layout', 'unknown');
  golf.setAttribute('hazards', 'none');
  assert.equal(golf.holeAddress, 'g4:greenskeeper:4:mixed:none');
  disconnect(golf);
});

test('a host can finish a hole, receive events, and remount without an app or duplicate scoring', () => {
  const golf = document.createElement('pocket-golf');
  const changes = [];
  golf.addEventListener('holechange', event => changes.push(event.detail.address));
  connect(golf);
  const totals = golf.getTotals();
  // Finish through the element's normal completion pipeline. Physics and swing
  // timing are independently covered by the gameplay tests.
  golf.strokes = golf.hole.par - 1;
  golf.shot = { outcome: 'cup', end: { ...golf.hole.cup }, samples: [] };
  golf.finishShot();
  assert.equal(golf.feedback.textContent, 'Birdie · -1');
  assert.equal(golf.getTotals().holes, totals.holes + 1);
  const score = golf.getTotals();
  const duringResult = document.createElement('pocket-golf');
  connect(duringResult);
  assert.equal(duringResult.holeIndex, 1);
  assert.equal(duringResult.getSnapshot().strokes, 0);
  assert.deepEqual(duringResult.getTotals(), score);
  disconnect(duringResult);
  disconnect(golf); connect(golf);
  assert.deepEqual(golf.getTotals(), score);
  assert.equal(golf.getSnapshot().phase, 'complete');
  golf.updateFrame(2.2); golf.updateFrame(0.56);
  assert.equal(golf.holeIndex, 1);
  assert.equal(golf.getSnapshot().phase, 'aim');
  assert.ok(changes.includes('g4:greenskeeper:1:mixed:mixed'));
  disconnect(golf);
  const reloaded = document.createElement('pocket-golf');
  connect(reloaded);
  assert.deepEqual(reloaded.getTotals(), score);
  disconnect(reloaded);
});

test('a round resumes from the settled lie across gallery and standalone mounts, including during fades', () => {
  const gallery = document.createElement('pocket-golf');
  connect(gallery);
  gallery.resumeCourse({ seed: 'greenskeeper' });
  const tee = values.get(progressKey);
  gallery.launch(gallery.targetPower, 0);
  gallery.updateFrame(.5);
  assert.equal(gallery.getSnapshot().phase, 'travel');
  assert.equal(values.get(progressKey), tee);
  gallery.updateFrame(5);
  assert.equal(gallery.getSnapshot().phase, 'fade');
  const { ball, holeId } = gallery.getSnapshot();
  assert.deepEqual(JSON.parse(values.get(progressKey)), { version: 1, address: holeId, strokes: 1, ball });
  disconnect(gallery);

  for (const address of [null, holeId]) {
    const standalone = document.createElement('pocket-golf');
    assert.ok(standalone.resumeCourse({ seed: 'random' }, address));
    connect(standalone);
    assert.deepEqual(standalone.getSnapshot(), { holeId, ball, strokes: 1, phase: 'aim', view: 'green', lastShot: null });
    assert.equal(standalone.swing.textContent, 'Putt');
    assert.equal(standalone.prediction.outcome, 'cup');
    assert.equal(standalone.getTotals().holes, 0);
    disconnect(standalone);
  }
  const resumed = document.createElement('pocket-golf');
  connect(resumed);
  const addresses = [];
  resumed.addEventListener('progresschange', event => addresses.push(event.detail.address));
  resumed.launch(resumed.targetPower, 0);
  resumed.updateFrame(5);
  assert.equal(resumed.getSnapshot().phase, 'complete');
  const next = 'g4:greenskeeper:1:mixed:mixed';
  assert.deepEqual(addresses, [next]);
  const fresh = document.createElement('pocket-golf');
  fresh.resumeCourse({}, next);
  connect(fresh);
  assert.equal(fresh.holeAddress, next);
  assert.equal(fresh.getTotals().holes, 1);
  disconnect(fresh);
  resumed.restart();
  assert.deepEqual(addresses, [next, holeId]);
  assert.equal(resumed.getTotals().holes, 1);
  disconnect(resumed);
  const replay = document.createElement('pocket-golf');
  connect(replay);
  assert.equal(replay.holeAddress, holeId);
  assert.equal(replay.getSnapshot().strokes, 0);
  disconnect(replay);
});

test('penalties, explicit course changes, invalid links and the review lab respect the active round', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  golf.startCourse({ seed: 'my game', index: 42, version: 'g2', layout: 'dogleg', hazards: 'water' });
  golf.strokes = 1;
  golf.shot = { outcome: 'water', samples: [golf.hole.tee] };
  golf.finishShot();
  const record = values.get(progressKey);
  assert.equal(JSON.parse(record).strokes, 2);
  assert.deepEqual(JSON.parse(record).ball, golf.hole.tee);
  assert.equal(golf.resumeCourse({}, 'g5:invalid:0:mixed:none'), false);
  assert.equal(golf.resumeCourse({}, ''), false);
  assert.equal(values.get(progressKey), record);
  const lab = document.createElement('pocket-golf');
  lab.setAttribute('review', '');
  connect(lab);
  lab.resumeCourse({ seed: 'different' });
  assert.equal(lab.seed, 'different');
  lab.restart();
  lab.startCourse({ seed: 'another' });
  disconnect(lab);
  assert.equal(values.get(progressKey), record);
  const source = document.createElement('pocket-golf');
  source.startCourse({ seed: 'browser source' });
  connect(source);
  disconnect(source);
  assert.equal(values.get(progressKey), record);
  golf.resumeCourse({});
  assert.equal(golf.holeAddress, 'g2:my%20game:42:dogleg:water');
  assert.equal(golf.getSnapshot().strokes, 2);
  golf.startCourse(golf.hole.settings);
  assert.equal(golf.getSnapshot().strokes, 0);
  assert.equal(JSON.parse(values.get(progressKey)).strokes, 0);
  const link = 'g1:shared:14:straight:sand';
  assert.ok(golf.resumeCourse({}, link));
  assert.equal(golf.holeAddress, link);
  assert.equal(golf.getSnapshot().strokes, 0);
  assert.equal(JSON.parse(values.get(progressKey)).address, link);
  assert.equal(golf.getTotals().holes, 0);
  disconnect(golf);
});

function tap(element, type, point, pointerType = 'touch') {
  const {x,y,scale,sy} = element.camera();
  const rect = element.canvas.getBoundingClientRect();
  const event = Object.assign(new Event(type, { cancelable:true }), {
    clientX: (x + point.x*scale) * rect.width/element.canvasWidth,
    clientY: (y + point.y*sy) * rect.height/element.canvasHeight,
    button: 0, isPrimary: true, pointerId: 1, pointerType,
  });
  element.canvas.dispatchEvent(event);
}

test('touch can grip off center, tap precisely, set power and strike on the same canvas', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  let captured = false;
  golf.canvas.hasPointerCapture = () => captured;
  golf.canvas.setPointerCapture = () => { captured = true; };
  golf.canvas.releasePointerCapture = () => { captured = false; };
  const start = golf.target;
  tap(golf, 'pointerdown', {x:start.x+6,y:start.y});
  tap(golf, 'pointerup', {x:start.x+6,y:start.y+10});
  assert.ok(Math.abs(golf.target.x-start.x) < 1e-6, 'drag retains grip offset');
  assert.ok(Math.abs(golf.target.y-start.y-10) < 1e-6);
  assert.equal(captured, false);
  const target = {x:start.x+5,y:start.y+11};
  tap(golf, 'pointerdown', target); tap(golf, 'pointerup', target);
  assert.ok(Math.abs(golf.target.x-target.x) < 1e-6, 'nearby tap still aims precisely');
  const terrain = golf.terrain;
  golf.swing.dispatchEvent(new Event('click'));
  golf.updateFrame(1);
  tap(golf, 'pointerdown', target); tap(golf, 'lostpointercapture', target);
  assert.equal(golf.getSnapshot().phase, 'accuracy');
  assert.equal(golf.swing.getAttribute('aria-disabled'), 'true');
  golf.updateFrame(1.36);
  assert.equal(golf.swing.getAttribute('aria-disabled'), 'false');
  tap(golf, 'pointerdown', target); tap(golf, 'lostpointercapture', target);
  assert.equal(golf.getSnapshot().phase, 'travel');
  assert.equal(golf.getSnapshot().strokes, 1);
  golf.updateFrame(.6); golf.drawFrame();
  assert.equal(golf.terrain, terrain, 'meter and flight reuse the island painting');
  disconnect(golf);
  assert.equal(golf.terrain, undefined);
});

test('a reduced-motion round uses the actual preview, zooms to putt, and resets the view on replay', () => {
  const golf = document.createElement('pocket-golf');
  golf.setAttribute('review', '');
  golf.loadHole(pkg.generateHole({seed:'greenskeeper'}));
  connect(golf);
  golf.motionPreference.matches = true;
  golf.motionPreference.dispatchEvent(new Event('change'));
  assert.equal(golf.swing.textContent, 'Take shot');
  assert.equal(golf.meter.hidden, true);
  const before = golf.getSnapshot(), wide = golf.camera(), terrain = golf.terrain;
  const preview = structuredClone(golf.prediction);
  golf.swing.dispatchEvent(new Event('click'));
  assert.deepEqual(golf.getSnapshot().ball, preview.end);
  assert.equal(golf.getSnapshot().view, 'green');
  assert.notEqual(golf.terrain, terrain);
  const closeUp = golf.terrain;
  assert.ok(golf.camera().scale > wide.scale);
  assert.equal(golf.prediction.outcome, 'cup');
  golf.restart();
  assert.deepEqual(golf.getSnapshot(), before);
  assert.deepEqual(golf.camera(), wide);
  assert.notEqual(golf.terrain, closeUp);
  assert.deepEqual(golf.prediction, preview);
  golf.swing.dispatchEvent(new Event('click'));
  golf.swing.dispatchEvent(new Event('click'));
  assert.equal(golf.getSnapshot().phase, 'complete');
  assert.equal(golf.swing.textContent, 'Replay hole');
  assert.equal(golf.getTotals().holes, 1);
  disconnect(golf);
});

test('keyboard aiming, meter cancellation and settling leave the tee and scores intact', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  const before = golf.getSnapshot(), start = golf.target;
  const key = (key, shiftKey=false) => golf.swing.dispatchEvent(Object.assign(new Event('keydown'), {key,shiftKey}));
  golf.updateFrame(3.3);
  assert.equal(golf.animationSettled, true);
  key('ArrowDown',true);
  assert.ok(Math.abs(golf.target.y-start.y-5)<1e-6);
  key('ArrowLeft');
  assert.ok(Math.abs(golf.target.x-start.x+1)<1e-6);
  golf.swing.dispatchEvent(new Event('click'));
  key('Escape');
  assert.deepEqual(golf.getSnapshot(), before);
  golf.pause();
  const target = golf.target;
  key('ArrowRight');
  assert.deepEqual(golf.target, target);
  disconnect(golf);
});

test('installed club controls remember the requested target, lock during swings and work from the keyboard', () => {
  const golf = document.createElement('pocket-golf');
  golf.setAttribute('seed', '2026');
  connect(golf);
  const { caddie } = golf;
  assert.equal(golf.selectedClub, 'Driver');
  assert.equal(caddie.weather.hidden, false);
  const initial = structuredClone(golf.prediction);
  assert.ok(golf.selectClub('Sand wedge'));
  assert.notDeepEqual(golf.prediction.end, initial.end);
  assert.ok(golf.selectClub('Driver'));
  assert.deepEqual(golf.prediction, initial);
  golf.swing.dispatchEvent(Object.assign(new Event('keydown'), { key: 'c' }));
  assert.equal(golf.selectedClub, '3 wood');
  golf.swing.dispatchEvent(new Event('click'));
  assert.equal(golf.selectClub('8 iron'), false);
  assert.equal(caddie.club.hidden, true);
  golf.pause();
  assert.equal(golf.selectClub('5 iron'), false);
  golf.play();
  assert.equal(golf.selectedClub, '3 wood');
  assert.equal(golf.getSnapshot().strokes, 0);
  disconnect(golf);
});

test('the installed putter has independent direction and pace, then rolls the preview on one press', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  golf.startCourse({ seed: 'greenskeeper' });
  golf.launch(golf.targetPower, 0);
  golf.updateFrame(5);
  golf.updateFrame(.6);
  assert.equal(golf.getSnapshot().view, 'green');
  assert.equal(golf.selectedClub, 'Putter');
  assert.equal(golf.selectClub('Driver'), false);
  assert.equal(golf.meter.hidden, true);
  const { left, right, pace, club, weather } = golf.caddie;
  assert.equal(club.hidden, true);
  assert.equal(pace.hidden, false);
  assert.match(weather.getAttribute('aria-label'), /downhill/);
  const angle = () => Math.atan2(golf.target.y - golf.ball.y, golf.target.x - golf.ball.x);
  const original = angle(), power = golf.targetPower;
  right.dispatchEvent(new Event('click'));
  assert.ok(Math.abs(angle() - original - Math.PI / 180) < 1e-8);
  assert.ok(Math.abs(golf.targetPower - power) < 1e-8);
  left.dispatchEvent(new Event('click'));
  pace.valueAsNumber = 70;
  pace.dispatchEvent(new Event('input'));
  assert.ok(Math.abs(golf.targetPower - .07) < 1e-8);
  assert.ok(Math.abs(angle() - original) < 1e-8);
  const end = structuredClone(golf.prediction.end);
  golf.swing.dispatchEvent(new Event('click'));
  assert.equal(golf.getSnapshot().phase, 'travel');
  golf.updateFrame(5);
  assert.deepEqual(golf.getSnapshot().ball, end);
  assert.equal(golf.getSnapshot().lastShot.club, 'Putter');
  assert.equal(golf.getSnapshot().strokes, 2);
  disconnect(golf);
});

test('old links retain their swing, scenery rules and exact generator across replays', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  for (const version of ['g1', 'g2', 'g3']) {
    const address = version + ':greenskeeper:0:mixed:mixed';
    assert.ok(golf.resumeCourse({}, address));
    assert.equal(golf.selectedClub, null);
    assert.equal(golf.caddie.weather.hidden, true);
    assert.equal(golf.caddie.club.hidden, true);
    const before = golf.getSnapshot();
    golf.restart();
    assert.deepEqual(golf.getSnapshot(), before);
    assert.equal(golf.holeAddress, address);
  }
  disconnect(golf);
});

function finishRoundHole(golf, strokes) {
  assert.equal(golf.getSnapshot().phase, 'aim');
  golf.strokes = strokes;
  golf.shot = { outcome: 'cup', end: { ...golf.hole.cup }, samples: [] };
  golf.finishShot();
  golf.updateFrame(2.21);
  golf.updateFrame(.56);
}

test('a scored round resumes at its last lie, carries penalties and saves the next tee before the fade', () => {
  const golf = document.createElement('pocket-golf');
  golf.seed = 'greenskeeper';
  assert.ok(golf.startRound(9));
  connect(golf);
  assert.equal(golf.getRound().start, 'g4:greenskeeper:0:mixed:mixed');
  assert.equal(golf.getRound().best, null);
  assert.equal(golf.startRound(10), false);
  assert.equal(golf.showScorecard(10), false);
  golf.swing.dispatchEvent(new Event('click'));
  assert.equal(golf.getSnapshot().phase, 'power');
  assert.ok(golf.showScorecard());
  golf.swing.dispatchEvent(new Event('click'));
  assert.equal(golf.getSnapshot().phase, 'aim', 'the open card cancels the meter and blocks shots');
  golf.book.overlay.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
  golf.strokes = 1;
  golf.shot = { outcome: 'water', samples: [golf.hole.tee] };
  golf.finishShot();
  golf.launch(golf.targetPower, 0);
  golf.updateFrame(5);
  const ball = golf.getSnapshot().ball;
  disconnect(golf);
  const putting = document.createElement('pocket-golf');
  connect(putting);
  assert.equal(putting.selectedClub, 'Putter');
  assert.deepEqual(putting.getSnapshot().ball, ball);
  assert.equal(putting.getSnapshot().strokes, 3);
  assert.deepEqual(putting.getRound().scores, []);
  putting.launch(putting.targetPower, 0);
  putting.updateFrame(5);
  assert.equal(putting.getSnapshot().phase, 'complete');
  assert.deepEqual(putting.getRound().scores, [4]);
  disconnect(putting);
  const next = document.createElement('pocket-golf');
  assert.ok(next.resumeCourse({}, 'g4:greenskeeper:1:mixed:mixed'));
  connect(next);
  assert.equal(next.holeIndex, 1);
  assert.equal(next.getSnapshot().strokes, 0);
  const card = next.getRound();
  assert.equal(card.strokes, 4);
  assert.equal(card.toPar, 4 - card.pars[0]);
  card.scores.length = 0;
  assert.deepEqual(next.getRound().scores, [4], 'callers get an independent snapshot');
  next.restart();
  assert.equal(next.holeIndex, 0);
  assert.deepEqual(next.getRound().scores, []);
  assert.equal(next.getTotals().holes, 1);
  assert.equal(next.getRound().best, null);
  disconnect(next);
});

test('the last hole holds the card through reload and replay restores every tee and condition', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  const settings = { seed: 'Salt & sky', index: 999996, layout: 'dogleg', hazards: 'sand' };
  assert.ok(golf.startRound(9, settings));
  const first = golf.holeAddress;
  const course = [];
  const scores = [4, 3, 2, 5, 6, 3, 3, 4, 4];
  for (const strokes of scores) {
    course.push({ address: golf.holeAddress, conditions: golf.hole.conditions, par: golf.hole.par });
    finishRoundHole(golf, strokes);
  }
  assert.equal(golf.holeIndex, 4, 'sequence wraps after tee 1000000');
  assert.equal(golf.book.open, true);
  assert.equal(golf.getSnapshot().phase, 'complete');
  const result = golf.getRound();
  assert.deepEqual(result.pars, course.map(h => h.par));
  assert.equal(result.complete, true);
  assert.equal(result.strokes, 34);
  assert.equal(result.toPar, 34 - result.pars.reduce((a, b) => a + b));
  assert.deepEqual(result.best, scores);
  assert.equal(result.previousBest, null);
  assert.equal(result.vsBest, null);
  const totals = golf.getTotals();
  assert.equal(totals.holes, 9);
  disconnect(golf);

  const replay = document.createElement('pocket-golf');
  connect(replay);
  assert.equal(replay.book.open, true);
  assert.deepEqual(replay.getRound(), result);
  replay.closeScorecard();
  replay.swing.dispatchEvent(new Event('click'));
  replay.updateFrame(5);
  assert.equal(replay.holeIndex, 4);
  assert.deepEqual(replay.getTotals(), totals);
  assert.ok(replay.replayRound());
  assert.equal(replay.holeAddress, first);
  assert.deepEqual(replay.getRound().best, scores);
  const improved = [5, 3, 2, 5, 4, 3, 3, 4, 4];
  for (const [i, strokes] of improved.entries()) {
    assert.deepEqual({ address: replay.holeAddress, conditions: replay.hole.conditions, par: replay.hole.par }, course[i]);
    finishRoundHole(replay, strokes);
    assert.equal(replay.getRound().vsBest, i < 4 ? 1 : -1);
  }
  assert.deepEqual(replay.getRound().previousBest, scores);
  assert.deepEqual(replay.getRound().best, improved);
  assert.equal(replay.getTotals().holes, 18);
  replay.startCourse(settings);
  assert.equal(replay.getRound(), null);
  assert.equal(replay.replayRound(), false);
  replay.startRound(18);
  assert.equal(replay.getRound().best, null);
  for (let i = 1; i <= 18; i++) {
    finishRoundHole(replay, 4);
    assert.equal(replay.getRound().complete, i === 18);
  }
  assert.equal(replay.getRound().strokes, 72);
  replay.startRound(9, settings);
  assert.deepEqual(replay.getRound().best, improved);
  disconnect(replay);
});

test('a review session cannot start scored play or replace a saved round', () => {
  const golf = document.createElement('pocket-golf');
  connect(golf);
  golf.startRound(18, { seed: '2026' });
  finishRoundHole(golf, 4);
  const saved = values.get(progressKey);
  disconnect(golf);
  const lab = document.createElement('pocket-golf');
  lab.setAttribute('review', '');
  connect(lab);
  assert.equal(lab.showScorecard(), false);
  assert.equal(lab.startRound(9), false);
  assert.equal(lab.getRound(), null);
  assert.equal(values.get(progressKey), saved);
  disconnect(lab);
});

test('a host owns every Golf store, including best comparisons, without touching browser data', async () => {
  const { BEST_ROUNDS_KEY, SCORE_STORAGE_KEY, PROGRESS_STORAGE_KEY, parseRound, parseTotals, parseProgress } =
    await import('@screenjoy/pocket-golf/saves');
  const local = new Map(values);
  const host = new Map([[SCORE_STORAGE_KEY, JSON.stringify({ version: 1, score: 5, holes: 1 })]]);
  const storage = {
    getItem: key => host.get(key) ?? null,
    setItem: (key, value) => host.set(key, value),
    removeItem: key => host.delete(key),
  };
  const mount = store => {
    const el = document.createElement('pocket-golf');
    el.storage = store;
    connect(el);
    return el;
  };
  const golf = mount(storage);
  assert.equal(golf.getTotals().score, 5);
  golf.startRound(9);
  for (let i = 0; i < 9; i++) finishRoundHole(golf, 3);
  assert.deepEqual(new Set(host.keys()), new Set([SCORE_STORAGE_KEY, PROGRESS_STORAGE_KEY, BEST_ROUNDS_KEY]));
  assert.equal(parseProgress(host.get(PROGRESS_STORAGE_KEY)).round.scores.length, 9);
  assert.equal(parseTotals(host.get(SCORE_STORAGE_KEY)).holes, 10);
  assert.equal(parseRound(JSON.parse(host.get(BEST_ROUNDS_KEY))[0]).length, 9);
  disconnect(golf);
  const other = mount({ ...storage, getItem() { throw Error('offline'); } });
  assert.equal(other.getRound(), null);
  assert.equal(other.scoreSaved, false);
  assert.equal(other.progressSaved, false);
  const resumed = mount(storage);
  assert.deepEqual(resumed.getRound().best, Array(9).fill(3));
  assert.equal(resumed.scoreSaved, true);
  assert.deepEqual(values, local);
  disconnect(other);
  disconnect(resumed);
});
