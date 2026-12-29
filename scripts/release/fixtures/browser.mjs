import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.hosted);
  await page.evaluate(() => {
    document.body.replaceChildren();
    const check = (success, message) => { if (!success) throw Error(message); };
    const values = new Map();
    const storage = {
      messages: { progress: 'Gate cleared here', rating: 'Selected here', rounds: 'My course records' },
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    };
    localStorage.clear();
    let reads = 0;
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) { reads++; return read.call(this, key); };
    const mount = (tag, settings = {}) => {
      const el = document.createElement(tag);
      el.style.cssText = 'width:320px;height:180px';
      el.storage = storage;
      el.settings = settings;
      document.body.append(el);
      return el;
    };
    const tags = ['game-of-life', 'star-liner', 'code-rain', 'fish-tank', 'pipes-saver',
      'brick-maze', 'fractal-generator', 'downhill-ski', 'pocket-golf', 'atlas-quest',
      'night-train-poker', 'tavern-poker'];
    for (const tag of tags) {
      const plain = mount(tag);
      check(plain.seed && !plain.randomize, tag + ' defaults');
      plain.remove();
      const settings = { seed: 0, randomize: true, speed: 0, stats: 'off', paused: true, id: 'ignored' };
      const first = mount(tag, settings);
      const chosen = first.settings;
      check(first.seed === '0' && !first.id && first.paused && (tag === 'pocket-golf' || !first.speed), tag + ' overrides');
      if (tag === 'game-of-life') check(chosen.rule && chosen.stats === 'off', 'Life settings');
      first.remove();
      for (const options of [settings, JSON.parse(JSON.stringify(chosen))]) {
        const other = mount(tag, options);
        check(JSON.stringify(chosen) === JSON.stringify(other.settings), tag + ' repeatability');
        other.remove();
      }
    }
    for (const tag of tags.slice(0, 7)) {
      const el = mount(tag, { fit: 'cover', 'power-preference': 'low-power', fps: 15, paused: true });
      const canvas = el.shadowRoot.querySelector('canvas');
      check(canvas.width === 640 && canvas.height === 360, tag + ' DPR');
      el.pixelBudget = 57600;
      check(canvas.width === 320 && canvas.height === 180, tag + ' budget');
      if (tag === 'brick-maze') {
        el.pixelBudget = 300000;
        const pixel = canvas.getContext('2d').getImageData(639, 359, 1, 1).data;
        check(pixel[0] + pixel[1] + pixel[2] > 0, 'physical maze pixels');
      }
      el.remove();
    }
    const random = mount('code-rain', { randomize: true, speed: .5, message: 'HELLO' });
    const copy = mount('code-rain', random.settings);
    check(random.settings.seed && JSON.stringify(random.settings) === JSON.stringify(copy.settings), 'capture random scene');
    random.remove();
    copy.remove();
    check(!reads && !localStorage.length, 'pre-connect storage isolation');
    Object.assign(window, { check, values, storage, mount, browserReads: () => reads });
    window.ski = mount('downhill-ski', { mode: 'slalom', speed: 3 });
  });

  await page.waitForFunction(() => Number(values.get('screenjoy:powder-run:slalom')) > 0);
  await page.evaluate(() => ski.remove());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    const old = 'screenjoy.atlas-quest.v1:1996';
    values.set(old, '5');
    const quest = mount('atlas-quest');
    check(quest.gatesCleared === 5, 'legacy bookmark');
    quest.shadowRoot.querySelector('.up').click();
    check(quest.shadowRoot.textContent.includes('Selected here'), 'host rating message');
    quest.shadowRoot.querySelectorAll('.answer')[question('1996', 5, 5).correct].click();
    check(quest.shadowRoot.textContent.includes('Gate cleared here'), 'host progress message');
    check(!values.has(old) && values.get('screenjoy.atlas-quest.v2:1996') === '6/5', 'migration');
    check(JSON.parse(values.get('screenjoy.atlas-quest.feedback.v1'))[0].answer, 'rating');
    quest.remove();
    const blocked = document.createElement('atlas-quest');
    blocked.storage = { ...storage, setItem() { throw Error('offline'); } };
    document.body.append(blocked);
    blocked.shadowRoot.querySelectorAll('.answer')[question('1996', 6, 5).correct].click();
    check(blocked.shadowRoot.textContent.includes('Progress stays in this session'), 'failed save');
    blocked.remove();
    const actions = [];
    const { table } = hosted(storage, turn => actions.push(turn));
    table.style.cssText = 'width:680px;height:540px';
    const go = key => table.shadowRoot.querySelector('[data-go="' + key + '"]').click();
    document.body.append(table);
    check(table.shadowRoot.textContent.includes('Grub'), 'Tavern identity');
    go('person-4'); go('topic-4-0'); go('topic-4-0-0');
    check(actions.length === 1 && actions[0].passenger === 4 && actions[0].line === 0, 'reply');
    table.snapshot = advance(null, actions.shift());
    go('topic-4-0-1');
    table.snapshot = advance(table.snapshot, actions.shift());
    go('close');
    const before = table.snapshot;
    go('call'); go('call');
    check(actions.length === 1 && actions[0] === 'call' && table.snapshot === before, 'wait for acknowledgement');
    table.snapshot = advance(before, actions.shift());
    check(actions.length === 1 && actions[0] === 'skip', 'instant opponent turns');
    table.snapshot = advance(table.snapshot, actions.shift());
    check(table.shadowRoot.querySelectorAll('.board .card').length === 3, 'flop');
    check(!browserReads() && !localStorage.length && ![...values.keys()].some(key => /poker|crown/.test(key)), 'no save in controlled mode');
    table.remove();
    const tavern = mount('tavern-poker');
    tavern.shadowRoot.querySelector('[data-go="call"]').click();
    tavern.remove();
    check(values.has('screenjoy.crooked-crown.v1:play:1944'), 'Tavern slot');
    const reloaded = mount('tavern-poker');
    check(reloaded.shadowRoot.querySelectorAll('.board .card').length === 3, 'Tavern local resume');
    reloaded.remove();
    const local = document.createElement('night-train-poker');
    document.body.append(local);
    local.shadowRoot.querySelector('[data-go="call"]').click();
    check(localStorage.getItem('screenjoy.night-train-poker.v1:1944'), 'default local play');
    local.remove();
  });
  await page.evaluate(async () => {
    for (const tag of ['night-train-poker', 'tavern-poker']) {
      // A storage writer only persists bookmarks. Both editions still resolve
      // opponents and restore a settled hand without a server turn handler.
      const key = tag === 'tavern-poker' ? 'screenjoy.crooked-crown.v1:play:1944' : 'screenjoy.night-train-poker.v1:1944';
      const mountLocal = storage => {
        const game = document.createElement(tag);
        if (storage) game.storage = storage;
        document.body.append(game);
        return game;
      };
      localStorage.removeItem(key);
      const local = mountLocal();
      local.shadowRoot.querySelector('[data-go="call"]').click();
      local.remove();
      const raw = localStorage.getItem(key);
      check(raw, tag + ' default browser save');
      const saved = {};
      const store = createStorage({}, async (name, value) => { saved[name] = value; });
      const standalone = mountLocal(store);
      standalone.shadowRoot.querySelector('[data-go="call"]').click();
      standalone.remove();
      await store.flush();
      check(saved[key] === raw, tag + ' identical local and host bookmarks');
      const resumed = mountLocal(createStorage(saved));
      check(resumed.shadowRoot.querySelectorAll('.board .card').length === 3, tag + ' resume with just storage');
      resumed.remove();
      const table = document.createElement(tag);
      const reads = browserReads();
      const turns = [];
      const first = Promise.withResolvers();
      const done = Promise.withResolvers();
      table.onTurn = async turn => {
        turns.push(turn);
        if (turn === 'call') await first.promise;
        if (turn === 'skip') done.resolve();
        return advance(table.snapshot, turn);
      };
      table.addEventListener('poker-action', () => { throw Error('double dispatch'); });
      document.body.append(table);
      check(table.snapshot === null && browserReads() === reads, tag + ' fresh controlled play');
      const call = table.shadowRoot.querySelector('[data-go="call"]');
      call.click(); call.click();
      check(!turns.length, 'no synchronous callbacks during rendering');
      await Promise.resolve();
      check(turns.join() === 'call' && table.snapshot === null, tag + ' duplicate click');
      first.resolve();
      await Promise.race([done.promise, new Promise((_, reject) =>
        setTimeout(() => reject(Error('no automatic follow-up')), 3000))]);
      await Promise.resolve();
      check(turns.join() === 'call,skip', tag + ' one automatic follow-up');
      check(table.snapshot === advance(advance(null, 'call'), 'skip'), tag + ' returned snapshot');
      check(browserReads() === reads, tag + ' no local reads');
      table.remove();
    }
  });
  await page.evaluate(async () => {
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    const table = document.createElement('tavern-poker');
    const flop = advance(advance(null, 'call'), 'skip');
    table.snapshot = flop;
    const failures = [];
    table.addEventListener('poker-error', event => failures.push(event.detail));
    const go = action => table.shadowRoot.querySelector('[data-go="' + action + '"]').click();
    const ready = () => !table.shadowRoot.querySelector('.room').inert;
    const offline = Error('offline');
    table.onTurn = async () => { throw offline; };
    document.body.append(table);
    go('call');
    await settle();
    check(failures[0] === offline && ready() && table.snapshot === flop, 'failed turn unlocks the last table');
    check(table.shadowRoot.textContent.includes('Turn not confirmed'), 'visible transport failure');
    table.onTurn = () => 'damaged';
    go('call');
    await settle();
    check(failures.length === 2 && ready() && table.snapshot === flop, 'malformed response');
    for (const response of [null, flop]) {
      table.onTurn = () => response;
      go('call');
      await settle();
      check(ready() && table.snapshot === flop, 'rejected or unchanged turn never resets progress');
    }
    let attempts = 0;
    const waiting = advance(null, 'call');
    table.onTurn = () => ++attempts === 1 ? waiting : flop;
    table.snapshot = waiting;
    await settle();
    check(attempts === 1 && ready() && table.snapshot === waiting, 'no retry loop on unchanged opponent');
    go('skip');
    await settle();
    check(attempts === 2 && table.snapshot === flop, 'retry by hand');
    for (const detach of [false, true]) {
      const late = Promise.withResolvers();
      table.onTurn = () => late.promise;
      go('call');
      await Promise.resolve();
      if (detach) table.remove();
      else table.snapshot = flop;
      late.resolve(waiting);
      await settle();
      check(table.snapshot === flop, 'superseded response ignored');
    }
    document.body.append(table);
    check(ready(), 'disconnect releases the waiting state');
    table.remove();
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    const preferences = [];
    HTMLCanvasElement.prototype.getContext = function (name, options) {
      if (name.includes('webgl')) { preferences.push(options?.powerPreference); return null; }
      return get.call(this, name, options);
    };
    try {
      for (const tag of ['pipes-saver', 'fish-tank']) {
        const el = document.createElement(tag);
        let failed = 0;
        el.powerPreference = 'low-power';
        el.addEventListener('unavailable', () => failed++);
        document.body.append(el);
        check(failed === 1, tag + ' failure');
        el.remove();
      }
      const WorkerClass = window.Worker;
      try {
        window.Worker = class { constructor() { throw Error('workers blocked'); } };
        const failed = document.createElement('fractal-generator');
        failed.fit = 'cover';
        let count = 0;
        failed.addEventListener('unavailable', () => count++);
        document.body.append(failed);
        check(count === 1, 'signal when both renderers fail');
        failed.remove();
      } finally { window.Worker = WorkerClass; }
      window.flight = mount('fractal-generator', { fit: 'cover', mode: 'burning-ship', fps: 15,
        'pixel-budget': 57600, 'power-preference': 'low-power', seed: '420000' });
      check(preferences.filter(p => p === 'low-power').length >= 3, 'low-power GPU');
      window.row = () => {
        const canvas = flight.shadowRoot.querySelector('canvas');
        const data = canvas.getContext('2d').getImageData(0, 90, canvas.width, 1).data;
        return data.some((x, i) => i % 4 !== 3 && x) && data.join();
      };
    } finally { HTMLCanvasElement.prototype.getContext = get; }
  });
  const frame = async previous => (await page.waitForFunction(old => row() && row() !== old && row(), previous)).jsonValue();
  await frame(await frame(''));
  await page.evaluate(() => flight.pause());
  await page.waitForTimeout(250);
  const frozen = await page.evaluate(() => row());
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => row()), frozen);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => flight.play());
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => row()), frozen);
  await page.evaluate(() => flight.setAttribute('motion', 'allow'));
  await frame(frozen);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { flight.style.cssText = 'width:120px;height:240px'; });
  await page.waitForFunction(() => {
    const canvas = flight.shadowRoot.querySelector('canvas');
    return Math.abs(canvas.height - 2 * canvas.width) <= 1 && canvas.width * canvas.height <= 57600 && row();
  });
  await page.evaluate(() => {
    flight.remove();
    flight = mount('fractal-generator', { fit: 'cover', mode: 'julia', 'pixel-budget': 57600 });
    const canvas = flight.shadowRoot.querySelector('canvas');
    window.loss = canvas.getContext('webgl')?.getExtension('WEBGL_lose_context');
    check(loss, 'test requires simulated WebGL context loss');
    loss.loseContext();
  });
  await page.waitForFunction(() => flight.shadowRoot.querySelectorAll('canvas').length === 2);
  await frame(await frame(''));
  await page.evaluate(() => loss.restoreContext());
  await page.waitForFunction(() => flight.shadowRoot.querySelectorAll('canvas').length === 1);
  await page.evaluate(() => flight.remove());
  assert.deepEqual(errors, []);
  console.log('Chromium passed defaults, replay, DPI, host saves, poker actions, worker animation and WebGL restoration.');
} finally {
  await browser.close();
  await server.close();
}
