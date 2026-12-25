import { bestFive, code, describe, handName, ranks, score, suits } from "./cards.js";
import { buyIn, options, pot, showdown, street, type Hand } from "./holdem.js";
import { type Journey, leaving, result, shortName, signed, unlocked, winningHand } from "./journey.js";
import { passengers } from "./passengers.js";

const icons = {
  people: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8m2 2q4 1 4 6"/>',
  history: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v6l4 2"/>',
  stats: '<path d="M4 20v-7h3v7zM11 20V5h3v15zM18 20V9h3v11z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9c0-4 6-4 6 0 0 2-3 2-3 5m0 3v.2"/>',
  talk: '<path d="M21 11a9 8 0 0 1-12 7.6L4 21l1-5a9 8 0 1 1 16-5Z"/><path d="M9 11h.2m2.8 0h.2m2.8 0h.2"/>',
};
export const icon = (which: keyof typeof icons) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${icons[which]}</svg>`;

export const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export const face = (id: number) => `<span class="face" style="background-position:${id % 3 * 50}% ${Math.floor(id / 3) * 50}%"></span>`;
const button = '<span class="dealer" title="Dealer button" aria-label="Dealer">D</span>';
export const chips = '<i class="chip"></i>';
const stack = `<span class="stack" aria-hidden="true">${chips}${chips}${chips}</span>`;

export function card(c: number, lit = false) {
  const rank = ranks[c % 13], suit = Math.floor(c / 13);
  const corner = `<b>${rank}<small>${suits[suit]}</small></b>`;
  return `<span class="card suit${suit}${lit ? " lit" : ""}" role="img" aria-label="${describe(c)}">
    ${corner}<i>${suits[suit]}</i>${corner}</span>`;
}

function guest(game: Journey, i: number, best: number[]) {
  const h = game.hand, p = h.players[i];
  const { id, folded } = p;
  const fresh = unlocked(game, id) * 4 > game.regulars[id].read.length;
  const won = h.awards.some(a => a.winners.includes(i));
  const shown = !folded && showdown(h);
  const status = h.actor === i ? "Thinking…" : won ? "Winner" : folded ? "Fold" :
    !p.stack ? (h.awards.length ? "Busted" : "All in · " + p.total) : shown ? handName(score([...p.hole, ...h.board])) : p.action;
  return `<button class="seat ${folded ? "out" : won ? "won" : h.actor === i ? "thinking" : ""}"
      data-go="person-${id}" title="Talk to ${passengers[id].name}">
    <span class="portrait">${face(id)}<span class="talk ${fresh ? "fresh" : ""}">${icon("talk")}</span>
      ${h.dealer === i ? button : ""}
      ${folded ? "" : `<span class="pocket ${shown ? "shown" : ""}">${shown ?
        p.hole.map(c => card(c, best.includes(c))).join("") :
        '<i class="back"></i><i class="back"></i>'}</span>`}
    </span>
    <span class="plaque"><strong>${shortName(id)}</strong><span>${chips}${p.stack}</span></span>
    <span class="action">${escape(status)}</span>
  </button>`;
}

function status(game: Journey) {
  const h = game.hand;
  if (h.awards.length) {
    const net = game.recent[0].net;
    const rank = winningHand(h);
    return `<button data-go="history" class="summary"><strong>${result(h)}</strong><span>${rank} · You ${signed(net)} ↗</span></button>`;
  }
  if (h.actor < 0) return "Dealing…";
  if (h.actor) return shortName(h.players[h.actor].id) + " to act";
  const previous = h.log.at(-1)!;
  const text = previous.seat > 0 ? shortName(h.players[previous.seat].id) + " · " + previous.text : street(h);
  return `<div class="summary"><strong>Your turn</strong><span>${escape(text)}</span></div>`;
}

function actions(game: Journey) {
  const h = game.hand;
  if (h.awards.length) return `<button class="gold" aria-keyshortcuts="n" data-go="deal">${h.players[0].stack ? "Next hand" : "Rebuy " + buyIn} &nbsp;›</button>`;
  if (h.actor !== 0) return '<button data-go="skip" class="quiet">Skip ahead ›</button>';
  const { call, canRaise } = options(h);
  const name = call ? (call === h.players[0].stack ? "All in " : "Call ") + call : "Check";
  return `${call ? '<button aria-keyshortcuts="x" data-go="fold" class="quiet">Fold</button>' : ""}
    <button aria-keyshortcuts="c" data-go="call" class="green">${name}</button>
    ${canRaise ? `<button aria-keyshortcuts="r" data-go="raise" class="gold">${h.target ? "Raise" : "Bet"} <span>＋</span></button>` : ""}`;
}

export function raisePanel(h: Hand) {
  const { call, min, max } = options(h);
  const presets = [["Min", min], ["½ pot", h.target + Math.round((pot(h) + call) / 2)],
    ["Pot", h.target + pot(h) + call], ["All in", max]] as const;
  return `<h2 id="heading">${h.target ? "Raise to" : "Bet"}</h2>
    <p>Pot ${pot(h)} · You’ve put in ${h.players[0].bet} this round.</p>
    <div class="amount"><input aria-label="Bet slider" type="range" min="${min}" max="${max}" value="${min}">
    <input type="number" aria-label="Bet amount" inputmode="numeric" required min="${min}" max="${max}" value="${min}"></div>
    <div class="presets">${presets.map(([name, n]) =>
      `<button data-go="set-${Math.max(min, Math.min(n, max))}">${name}</button>`).join("")}</div>
    <button class="gold confirm" data-go="confirm">${h.target ? "Raise to" : "Bet"} ${min}</button>`;
}

function aside(game: Journey) {
  const { hand: h, news } = game;
  if (h.awards.length) {
    const departing = h.players.find(leaving);
    if (departing) return shortName(departing.id) + " is leaving. “" + passengers[departing.id].goodbye + "”";
    const i = h.awards[0].winners[0] || 1;
    const id = h.players[i].id;
    if (game.number % 4 === 1) return shortName(id) + " · “" + (h.awards[0].winners[0] ? passengers[id].win : passengers[id].loss) + "”";
  } else if (!h.board.length && news.length) return news.join(" · ");
  return "";
}

export function table(game: Journey, warning: string) {
  const h = game.hand;
  const you = h.players[0];
  const winner = h.players[h.awards[0]?.winners[0]];
  const best = showdown(h) ? bestFive([...winner.hole, ...h.board]) : [];
  const message = aside(game);
  const made = you.folded ? "Folded" : h.board.length ? handName(score([...you.hole, ...h.board])) :
    you.hole[0] % 13 === you.hole[1] % 13 ? handName(score(you.hole)) :
      Math.floor(you.hole[0] / 13) === Math.floor(you.hole[1] / 13) ? "Suited" : "Offsuit";
  return `<header>
    <div class="brand"><span aria-hidden="true">♠</span><b>Night Train</b><small>Hand #${game.number}</small></div>
    <nav aria-label="Poker menu">
      <button data-go="people" aria-label="Passengers">${icon("people")}<span>Passengers</span></button>
      <button data-go="stats" aria-label="Stats">${icon("stats")}<span>Stats</span></button>
      <button data-go="history" aria-label="Hand history">${icon("history")}<span>History</span></button>
      <button data-go="help" aria-label="How to play">${icon("help")}</button>
    </nav></header>
    <div class="seats">${h.players.slice(1).map((_, i) => guest(game, i + 1, best)).join("")}</div>
    <div class="pot">${stack}<span>Pot</span><b>${pot(h)}</b></div>
    <div class="board" aria-label="Community cards">${Array.from({length: 5}, (_, i) => i < h.board.length ?
      card(h.board[i], best.includes(h.board[i])) : '<span class="space" aria-hidden="true">✦</span>').join("")}</div>
    <div class="hero">
      <div class="wallet"><small>${!h.dealer ? button : ""} Your stack</small>
        <strong>${stack}${you.stack}</strong><em>${h.awards.length ? "Net " + signed(game.recent[0].net) : you.stack ? "In for " + you.total : "All in"}</em>
      </div>
      <div class="hand ${you.folded ? "folded" : ""}" aria-label="Your cards">${you.hole.map(c => card(c, best.includes(c))).join("")}</div>
      <div class="made"><small>${street(h)}</small><strong>${made}</strong><em>${you.hole.map(code).join("  ")}</em></div>
    </div>
    ${warning || message ? `<div class="news">${escape(warning || message)}</div>` : ""}
    <footer><div role="status">${status(game)}</div><div class="actions">${actions(game)}</div></footer>`;
}
