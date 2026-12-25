import { bag, carryYards, type Club } from './clubs.js';
import type { Hole, Surface } from './course.js';

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string) {
  const item = document.createElement(tag);
  item.className = className;
  return item;
}

function clubArt(index: number) {
  const wood = index < 2;
  const accent = ['#ff5843', '#49cebc', '#659efa', '#92cf63', '#ffcb4a', '#ff9863'][index];
  return `<svg aria-hidden="true" viewBox="0 0 32 40">
    <path d="M6 3 19 31" fill="none" stroke="#122f41" stroke-width="5" stroke-linecap="round"/>
    <path d="M6 3 19 31" fill="none" stroke="#e5f6ff" stroke-width="2"/>
    <path d="M6 3 10 12" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
    <path d="${wood ? 'M14 29Q16 23 26 25Q32 27 29 34Q26 39 17 36Q13 34 14 29Z' : 'M14 28L28 24Q31 25 29 32L17 36Q13 35 14 28Z'}" stroke="#0c2a42" stroke-width="2" fill="${wood ? accent : '#d3e0e9'}"/>
    <path d="M16 29 27 27M18 32 26 31" stroke="${wood ? '#fff8' : '#45627d'}" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`;
}

/** All controls stay in the element, including the six-club chooser. */
export class Caddie {
  readonly weather = node('div', 'weather');
  private readonly arrow = node('span', 'compass');
  private readonly heading = node('span', 'condition');
  private readonly value = node('strong', 'reading');
  readonly club = node('button', 'club');
  private readonly icon = node('span', 'club-art');
  private readonly name = node('strong', 'club-name');
  private readonly range = node('span', 'club-range');
  readonly list = node('div', 'bag');
  readonly left = node('button', 'nudge');
  readonly right = node('button', 'nudge');
  readonly pace = node('input', 'pace');
  private readonly options = bag.map((item, index) => {
    const button = node('button', 'option');
    button.type = 'button';
    button.innerHTML = clubArt(index);
    const text = node('span', 'option-text');
    const name = node('strong', 'option-title');
    name.textContent = item.name;
    const tip = node('span', 'tip');
    tip.textContent = item.tip;
    const range = node('strong', 'yards');
    text.append(name, tip);
    button.append(text, range);
    this.list.append(button);
    return { item, button, range };
  });
  private selected?: Club;
  private currentLie?: Surface;

  constructor(select: (club: Club) => void, setPace: (power: number) => void, turn: (step: number) => void) {
    this.arrow.innerHTML = `<svg aria-hidden="true" viewBox="0 0 40 40">
      <path fill="#ffe071" stroke="#ffefaa" stroke-linejoin="round" stroke-width="2" d="M5 9L36 20 5 31 11 20Z"/>
      <path fill="#ffad31" d="M11 20H36L5 31Z"/></svg>`;
    const text = node('div', 'conditions');
    text.append(this.heading, this.value);
    this.weather.append(this.arrow, text);
    this.club.type = 'button';
    this.club.setAttribute('aria-controls', 'golf-clubs');
    this.club.setAttribute('aria-expanded', 'false');
    const caption = node('span', 'club-caption');
    caption.append(this.name, this.range);
    this.club.append(this.icon, caption);
    this.list.id = 'golf-clubs';
    this.list.setAttribute('role', 'group');
    this.list.setAttribute('aria-label', 'Choose a club');
    this.list.hidden = true;
    this.club.addEventListener('click', () => {
      if (!this.list.hidden) { this.close(); return; }
      this.list.hidden = false;
      this.club.setAttribute('aria-expanded', 'true');
      this.options.find(o => o.item === this.selected)?.button.focus({ preventScroll: true });
    });
    this.list.addEventListener('keydown', event => {
      if (event.key === 'Escape') { this.close(); this.club.focus({ preventScroll: true }); }
    });
    this.list.addEventListener('focusout', event => {
      if (event.relatedTarget && !this.list.contains(event.relatedTarget as Node) && event.relatedTarget !== this.club) this.close();
    });
    for (const { item, button } of this.options) {
      button.addEventListener('click', () => { this.close(); select(item); });
    }
    for (const button of [this.left, this.right]) {
      const right = button === this.right;
      button.type = 'button';
      button.toggleAttribute('data-right', right);
      button.setAttribute('aria-label', 'Aim putter ' + (right ? 'right' : 'left'));
      button.addEventListener('click', () => turn(right ? 1 : -1));
    }
    this.pace.type = 'range';
    this.pace.min = '10';
    this.pace.max = '1000';
    this.pace.step = '1';
    this.pace.setAttribute('aria-label', 'Putt pace');
    this.pace.addEventListener('input', () => setPace(this.pace.valueAsNumber / 1000));
  }

  close() {
    this.list.hidden = true;
    this.club.setAttribute('aria-expanded', 'false');
  }

  showPace(show: boolean, paused: boolean) {
    for (const control of [this.left, this.right, this.pace]) {
      control.hidden = !show;
      control.disabled = paused;
    }
  }

  showWeather(conditions: NonNullable<Hole['conditions']>, putting: boolean) {
    const vector = putting ? conditions.slope : conditions.wind;
    const angle = Math.atan2(vector.y, vector.x);
    const direction = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'][(Math.round(angle * 4 / Math.PI) + 8) % 8];
    this.arrow.style.transform = `rotate(${angle}rad)`;
    const heading = putting ? conditions.speed + ' green' : 'Wind';
    const value = Math.hypot(vector.x, vector.y).toFixed(putting ? 1 : 0) + (putting ? '%' : ' mph');
    this.heading.textContent = heading;
    this.value.textContent = value;
    this.weather.setAttribute('role', 'img');
    this.weather.setAttribute('aria-label', `${heading}, ${value} ${putting ? 'downhill' : 'toward'} ${direction}`);
  }

  showClub(current: Club, lie: Surface) {
    if (current === this.selected && lie === this.currentLie) return;
    this.selected = current;
    this.currentLie = lie;
    const range = carryYards(current, lie);
    this.name.textContent = current.name.replace('Pitching wedge', 'PW').replace('Sand wedge', 'SW');
    this.range.textContent = range + ' yd';
    this.icon.innerHTML = clubArt(bag.indexOf(current));
    this.club.setAttribute('aria-label', `Change club, ${current.name}, ${range} yards from ${lie}`);
    for (const { item, button, range } of this.options) {
      range.textContent = carryYards(item, lie) + ' yd';
      button.setAttribute('aria-pressed', String(item === current));
    }
  }
}
