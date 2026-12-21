import assert from 'node:assert/strict';
import test from 'node:test';

// A small DOM adapter tests the published element lifecycle in Node. It does not
// render pixels or rely on the app, React, or a browser automation session.
class NodeElement extends EventTarget {
  attributes = new Map();
  children = [];
  style = {};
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
  assert.equal(golf.holeAddress, 'g3:embedded:12:mixed:mixed');
  assert.equal(golf.getSnapshot().phase, 'aim');
  assert.equal(golf.children.length, 0, 'no light-DOM app children are required');
  assert.ok(golf.shadowRoot.children.includes(golf.canvas));
  assert.ok(golf.shadowRoot.children.includes(golf.hud));
  assert.ok(golf.shadowRoot.children.includes(golf.score));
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
  assert.equal(golf.holeAddress, 'g3:first:4:mixed:mixed');
  golf.seed = 'second';
  assert.equal(golf.holeAddress, 'g3:second:4:mixed:mixed');
  golf.holeIndex = 96;
  assert.equal(golf.holeAddress, 'g3:second:96:mixed:mixed');
  const before = golf.getSnapshot();
  disconnect(golf); connect(golf);
  assert.deepEqual(golf.getSnapshot(), before);
  disconnect(golf);
  golf.seed = 'detached'; golf.holeIndex = 2;
  connect(golf);
  assert.equal(golf.holeAddress, 'g3:detached:2:mixed:mixed');
  assert.equal(golf.getSnapshot().phase, 'aim');
  disconnect(golf);
});

test('the website example reproduces all five course fields even with an unrelated saved game', () => {
  const golf = document.createElement('pocket-golf');
  values.set(progressKey, JSON.stringify({ version: 1, address: 'g3:other:12:mixed:mixed', strokes: 0 }));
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
  assert.equal(golf.holeAddress, 'g3:greenskeeper:4:mixed:none');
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
  assert.ok(changes.includes('g3:greenskeeper:1:mixed:mixed'));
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
  const next = 'g3:greenskeeper:1:mixed:mixed';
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
  assert.equal(golf.resumeCourse({}, 'g4:invalid:0:mixed:none'), false);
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
