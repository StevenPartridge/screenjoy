import { pinIcon, trophyIcon } from './controls.js';
import { settingsFromAddress } from './generator.js';
import { type BestRounds, coursePars, relative, roundSnapshot, sum, type Round, type RoundLength, type RoundSnapshot } from './round.js';
import type { GolfTotals } from './scores.js';

type CardState = {
  address: string;
  round: RoundSnapshot | null;
  strokes: number;
  totals: GolfTotals;
  saved: boolean;
};

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const item = document.createElement(tag);
  item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function button(text: string, click: () => void, kind = '') {
  const item = node('button', 'book-button ' + kind, text);
  item.type = 'button';
  item.addEventListener('click', click);
  return item;
}

function courseName(address: string) {
  const { seed, index, version, layout, hazards } = settingsFromAddress(address)!;
  const extras = [version !== 'g4' && version, layout !== 'mixed' && layout, hazards !== 'mixed' && hazards + ' hazards'];
  return [seed, 'Tee ' + (index + 1), ...extras].filter(Boolean).join(' · ');
}

function nine(card: RoundSnapshot, offset: number, preview: boolean) {
  const table = node('table', 'nine');
  table.setAttribute('aria-label', offset ? 'Back nine' : 'Front nine');
  const pars = card.pars.slice(offset, offset + 9);
  const scores = card.scores.slice(offset, offset + 9);
  const benchmark = card.complete ? card.previousBest : card.best;
  const best = benchmark?.slice(offset, offset + 9);
  const current = preview ? -1 : card.scores.length - offset;
  const row = (heading: string, values: (string | number)[], total: string | number) => {
    const tr = node('tr', '');
    const title = node('th', '', heading);
    title.scope = 'row';
    tr.append(title);
    for (let i = 0; i < 9; i++) {
      const cell = node(heading === 'Hole' ? 'th' : 'td', i === current ? 'playing' : '');
      if (heading === 'Hole') cell.setAttribute('scope', 'col');
      const value = values[i];
      const mark = node('span', '', value === undefined ? '–' : String(value));
      if (heading === 'Score' && value !== undefined) {
        const difference = scores[i] - pars[i];
        mark.className = difference < 0 ? 'under' : difference > 0 ? 'over' : '';
        mark.toggleAttribute('data-double', Math.abs(difference) >= 2);
      }
      cell.append(mark);
      tr.append(cell);
    }
    tr.append(node(heading === 'Hole' ? 'th' : 'td', 'subtotal', String(total)));
    table.append(tr);
  };
  row('Hole', pars.map((_, i) => i + offset + 1), offset ? 'In' : 'Out');
  row('Par', pars, sum(pars));
  row('Score', scores, scores.length ? sum(scores) : '–');
  const delta = scores.map((s, i) => s - pars[i]);
  row('+ / −', delta.map(relative), scores.length ? relative(sum(delta)) : '–');
  if (best) row(card.complete ? 'Prior' : 'Best', best, sum(best));
  return table;
}

function tables(card: RoundSnapshot, preview: boolean) {
  const front = nine(card, 0, preview);
  if (card.length === 9) return [front];
  const back = nine(card, 9, preview);
  const halves = node('div', 'book-halves');
  const select = (second: boolean) => {
    frontButton.setAttribute('aria-pressed', String(!second));
    backButton.setAttribute('aria-pressed', String(second));
    front.toggleAttribute('data-secondary', second);
    back.toggleAttribute('data-secondary', !second);
  };
  const frontButton = button('Front 9', () => select(false));
  const backButton = button('Back 9', () => select(true));
  halves.append(frontButton, backButton);
  select(card.scores.length >= 9);
  return [halves, front, back];
}

function comparison(card: RoundSnapshot) {
  const count = card.scores.length;
  const diff = card.vsBest;
  if (diff === null) {
    if (card.complete) return 'First course record!';
    if (card.best) return 'Beat ' + sum(card.best) + ' strokes to set a new best.';
    return 'Finish the round to set your first course record.';
  }
  if (card.complete) {
    if (diff < 0) return `New best! You saved ${-diff} ${diff === -1 ? 'stroke' : 'strokes'}.`;
    return diff === 0 ? 'You tied your best!' : `${diff} ${diff === 1 ? 'stroke' : 'strokes'} behind your best.`;
  }
  const pace = diff === 0 ? 'Tied with' : diff < 0 ? -diff + ' ahead of' : diff + ' behind';
  return `${pace} your best through ${count}.`;
}

/** A local dialog so the same card works in fullscreen, the gallery and embeds. */
export class Scorecard {
  readonly overlay = node('div', 'book-overlay');
  private readonly panel = node('div', 'book');
  private state!: CardState;
  private preview?: RoundLength;
  private history = false;

  constructor(private readonly bestRounds: BestRounds, private readonly roundsMessage: () => string,
    private readonly close: () => void, private readonly play: (address: string, length: RoundLength) => void,
    private readonly free: () => void) {
    this.overlay.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-modal', 'true');
    this.panel.setAttribute('aria-label', 'Golf scorecard');
    this.panel.tabIndex = -1;
    this.overlay.append(this.panel);
    this.overlay.addEventListener('click', event => { if (event.target === this.overlay) close(); });
    this.overlay.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key !== 'Tab') return;
      const buttons = Array.from(this.panel.querySelectorAll('button')).filter(b => b.getClientRects().length);
      const current = buttons.findIndex(b => b.matches(':focus'));
      const next = current < 0 ? (event.shiftKey ? -1 : 0) : current + (event.shiftKey ? -1 : 1);
      event.preventDefault();
      buttons[(next + buttons.length) % buttons.length]?.focus();
    });
  }

  get open() { return !this.overlay.hidden; }

  show(state: CardState, length?: RoundLength) {
    this.state = state;
    this.preview = length ?? (state.round ? undefined : 9);
    this.history = false;
    this.overlay.hidden = false;
    this.render();
  }

  hide() { this.overlay.hidden = true; }

  private heading(title: string, subtitle: string, trophy = false) {
    this.panel.textContent = '';
    const header = node('div', 'book-header');
    const icon = node('span', 'book-icon');
    icon.innerHTML = trophy ? trophyIcon : pinIcon;
    const text = node('div', 'book-title');
    text.append(node('strong', '', title), node('span', '', subtitle));
    const leave = button('×', this.close, 'book-close');
    leave.setAttribute('aria-label', 'Close scorecard');
    header.append(icon, text, leave);
    this.panel.append(header);
    this.panel.scrollTop = 0;
    this.panel.focus?.({ preventScroll: true });
  }

  private actions(...buttons: HTMLButtonElement[]) {
    const actions = node('div', 'book-actions');
    actions.append(...buttons);
    this.panel.append(actions);
  }

  private replace(action: () => void) {
    const { round, strokes } = this.state;
    if (round?.complete || (!strokes && !round?.scores.length)) { action(); return; }
    this.heading(round ? 'Leave this round?' : 'Return to the tee?', 'Your saved bests will stay.');
    this.panel.append(node('div', 'book-note', round
      ? 'The unfinished scorecard will be replaced. Completed holes still count toward your lifetime score.'
      : 'Starting a round replaces your current lie.'));
    this.actions(button('Go back', () => this.render()), button('Continue', action, 'primary'));
  }

  private records() {
    const records = this.bestRounds.list();
    this.heading('Best rounds', this.bestRounds.saved ? this.roundsMessage() : 'Saved in this tab only', true);
    const list = node('div', 'book-list');
    if (!records.length) list.append(node('div', 'book-note', 'Finish 9 or 18 holes to save a course here.'));
    for (const entry of records) {
      const item = node('div', 'book-record');
      const text = node('div', 'book-title');
      text.append(node('strong', '', courseName(entry.start)), node('span', '', entry.length + ' holes · ' + sum(entry.scores) + ' strokes'));
      item.append(text, button('Replay', () => this.replace(() => this.play(entry.start, entry.length)), 'primary'));
      list.append(item);
    }
    this.panel.append(list);
    this.actions(button('Back to scorecard', () => { this.history = false; this.render(); }));
  }

  private render() {
    if (this.history) { this.records(); return; }
    const { round, address, totals, saved, strokes } = this.state;
    const preview = this.preview !== undefined;
    const start = round?.start ?? address;
    const blank: Round = { start, length: this.preview ?? 9, scores: [] };
    const card = preview || !round ? roundSnapshot(blank, coursePars(blank), this.bestRounds) : round;
    const n = card.scores.length;
    const title = preview ? 'Play a round' : card.complete ? 'Round complete' : 'Scorecard';
    this.heading(title, courseName(start), card.complete);
    const nav = node('div', 'book-nav');
    if (preview) {
      for (const length of [9, 18] as const) {
        const choice = button(length + ' holes', () => {
          this.preview = length;
          this.render();
          this.panel.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
        });
        choice.setAttribute('aria-pressed', String(length === card.length));
        nav.append(choice);
      }
    } else {
      const current = `Hole ${n + 1} of ${card.length}`;
      const lie = strokes ? ` · ${strokes} ${strokes === 1 ? 'stroke' : 'strokes'}` : '';
      nav.append(node('strong', '', card.complete ? card.length + ' holes played' : current + lie));
    }
    nav.append(button('Best rounds', () => { this.history = true; this.render(); }, 'history'));
    this.panel.append(nav);

    const stats = node('div', 'book-stats');
    const stat = (name: string, value: string | number) => {
      const box = node('div', '');
      box.append(node('small', '', name), node('strong', '', String(value)));
      stats.append(box);
    };
    stat('Par', sum(card.pars));
    stat('Strokes', n ? card.strokes : '–');
    stat('To par', relative(card.toPar));
    stat('Best', card.best ? sum(card.best) : '–');
    const note = node('div', 'book-note', comparison(card));
    note.setAttribute('role', 'status');
    this.panel.append(stats, note, ...tables(card, preview));
    const primary = (text: string, action: () => void) => button(text, action, 'primary');
    const play = () => this.replace(() => this.play(card.start, card.length));
    const exit = button('Free play', () => this.replace(this.free));
    if (preview) {
      this.actions(button(round ? 'Back' : 'Free play', () => {
        if (round) { this.preview = undefined; this.render(); } else this.close();
      }), primary('Start ' + card.length + ' holes', play));
    } else if (card.complete) {
      const otherLength = card.length === 9 ? 18 : 9;
      this.actions(exit, button(otherLength + ' holes', () => { this.preview = otherLength; this.render(); }), primary('Replay course', play));
    } else {
      this.actions(exit, button('Restart round', play), primary('Resume', this.close));
    }
    const lifetime = `Lifetime · ${totals.holes} ${totals.holes === 1 ? 'hole' : 'holes'} · ${relative(totals.score)}`;
    this.panel.append(node('div', 'book-foot', saved && this.bestRounds.saved ? lifetime : 'Storage unavailable · scores stay in this tab'));
  }
}
