import {chest,chestButton,ending} from "./quest.js";
import {gifts} from "./keepsakes.js";
import {icon,coins,thresholds} from "./art.js";
import { tendencies as readPlayer } from "../memory.js";
import { categories, handName, score } from "../cards.js";
import { buyIn } from "../holdem.js";
import { type Journey, tavernText, logLines, signed, unlocked, type RecordBook } from "./journey.js";
import { milestones, passengers } from "./passengers.js";
import { card, escape, face } from "./table.js";
import { weightedSwitch } from "./weighted-confirm.js";

const percent = (num: number, total: number) => total ? Math.round(100 * num / total) + "%" : "—";
const metrics = (items: [string, string | number][]) =>
  `<dl>${items.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
const tendencies = (r: RecordBook) => metrics([
  ["Hands", r.hands], ["In profit", percent(r.wins, r.hands)], ["Net GP", signed(r.net)],
  ["Played pre-flop", percent(r.entered, r.hands)], ["Raised pre-flop", percent(r.raised, r.hands)],
  ["Won at showdown", percent(r.shownWins, r.showdowns)],
]);

function stats({ stats: s, recent }: Journey) {
  return `<h2 id="heading">Your record</h2>${tendencies(s)}
    ${metrics([["Profitable hands", s.wins], ["Split pots", s.splits], ["Showdowns", s.showdowns],
      ["Biggest pot won", s.biggest+" GP"], ["Best streak", s.longest], ["Rebuys", s.rebuys]])}
    <p>Profit is measured after bets. Played pre-flop counts hands where you chose to put in GP beyond any forced blind.</p>
    ${recent.length ? `<h3>Last ${recent.length} · ${signed(recent.reduce((n, r) => n + r.net, 0))} GP</h3>
    <div class="chart">${[...recent].reverse().map(r =>
      `<span class="${r.net < 0 ? "minus" : ""}" title="Hand ${r.number} · ${signed(r.net)}" style="--bar:${Math.min(50, Math.sqrt(Math.abs(r.net)) * 4 + 2)}%"></span>`).join("")}</div>` : ""}
    ${s.best.length ? `<h3>Best showdown · ${handName(score(s.best))}</h3>
      <div class="best">${s.best.map(c => card(c)).join("")}</div>` : ""}
    <h3>Hands at showdown</h3>${metrics(categories.map((name, i) => [name, s.finishes[i]]))}`;
}

function history(game: Journey) {
  const logs = game.recent.slice();
  if (!game.hand.awards.length) logs.unshift({ number: game.number, result: "In play", net: 0, lines: logLines(game.hand) });
  return `<h2 id="heading">Hand history</h2><p>This deal and your last 30 results. The last number on each line shows your profit or loss in GP.</p>
    ${logs.map((l, i) => `<details ${!i ? "open" : ""}>
      <summary>#${l.number} · ${escape(tavernText(l.result))} ${l.result === "In play" ? "" : " · " + signed(l.net)+" GP"}</summary>
      <ol>${l.lines.map(line => `<li>${escape(tavernText(line))}</li>`).join("")}</ol></details>`).join("")}`;
}

function people(game: Journey, tour: boolean, link?: string) {
  const read = game.regulars.reduce((n, r) => n + r.read.length, 0);
  return `<h2 id="heading">${tour ? "Story tour" : "Tavern regulars"}</h2>
    <p class="intro">At midnight the drowned bell rings thirteen times. Nine people in this room know why, and at least one of them is lying.</p>
    <p>${read} / ${passengers.length * milestones.length * 4} replies · ${game.regulars.filter(r => r.visits).length} of ${passengers.length} met</p>
    <p>${tour ? "Every conversation is open. This tour uses a separate save." : `Regulars who go broke come back with ${buyIn} GP of their own. Those with chapters left to unlock get a slight edge for a seat. You can still talk while they’re away.`}
      ${link ? `<a href="${link}">${tour ? "Return to your table" : "Tour all stories"}</a>` : ""}</p>
    ${chestButton(game)}<div class="roster">${passengers.map((person, id) => {
      const r = game.regulars[id];
      const aboard = game.hand.players.some(p => p.id === id);
      const count = (tour ? milestones.length : unlocked(game, id)) * 4 - r.read.length;
      return `<button data-go="person-${id}" ${tour || r.visits ? "" : "disabled"}>
        ${face(id)}<span><strong>${person.name}</strong><small>${aboard ? "At the table" : r.visits ? r.hands + " hands" : "Yet to meet"}</small></span>
        <em>${count ? count + " new" : r.visits ? r.read.length + " / 20" : ""}</em></button>`;
    }).join("")}</div>`;
}

function theirRead(game: Journey, id: number) {
  const m = game.memories[id];
  const p = passengers[id];
  const title = "<h3>Their read on you</h3>";
  if (!m.hands) return title + "<p>Still waiting to see how you play.</p>";
  const read = readPlayer(m);
  const notes = [`${m.hands} ${m.hands === 1 ? "hand" : "hands"} watched`,
    `${m.shoves} ${m.shoves === 1 ? "shove" : "shoves"}`];
  let quote = "";
  let line = "Still getting a feel for your game.";
  if (read.reckless > .45 && m.shoves >= 2) {
    line = p.style.challenge >= 1 ? "Ready to call your next big bet with a wider range."
      : "Giving your big bets a little less credit.";
    quote = `<blockquote>“${p.onShoves}”</blockquote>`;
  } else if (read.bluffs > .35) line = "Has seen a light bet go to showdown and is more inclined to call.";
  else if (read.givesUp > .38) line = "Has noticed you folding under pressure. Watch for more steals.";
  else if (read.sticky > .38) line = "Expects you to call. Look for bigger value bets and fewer bluffs.";
  else if (read.pressure > .35) line = "Expects you to bet and may check a strong hand to you.";
  else if (read.quiet > .42) line = "Gives your raises extra credit after so many quiet hands.";
  else if (m.hands >= 6) line = "Hasn’t spotted a clear pattern lately.";
  return title + `<p>${notes.join(" · ")}</p>${quote}<p>${line}</p>`;
}

const clues=[
  "A little brass bell hangs from one arrow. For warning shots, presumably.",
  "Every inch of his beard is marked off in inches.",
  "There’s a tiny ship sailing round inside one of her bottles. It’s just put out a distress flag.",
  "The plume in his hat is mouthing the words half a second before he says them.",
  "His pockets have smaller pockets. One of them has a little toll gate.",
  "A small, localised drizzle is keeping the ice in her drink topped up.",
  "Someone has engraved ‘This way up’ on the inside of his breastplate.",
  "You can see straight through his poker face.",
  "She’s been watching the reflection in your tankard. You turn the handle towards her."
];
function tableNotes(game:Journey,id:number){
  const p=passengers[id],r=game.regulars[id];
  const seat=game.hand.players.find(player=>player.id===id);
  return `    ${theirRead(game, id)}
    <h3>Table notes</h3><p>${p.read}</p>
    ${seat ? `<p>${!seat.stack && game.hand.awards.length ? "Out of gold for now · Returns with " + buyIn + " GP" : seat.stay === 1 ? "Last hand this visit" :
      (seat.stay - 1) + " more hands planned after this one"}.</p>` : ""}
    ${tendencies(r)}<p>You beat ${p.name.split(" ")[0]} at ${r.beaten} of ${r.faced} shared showdowns.</p>`;
}
function person(game: Journey, id: number, tour: boolean) {
  const p = passengers[id], r = game.regulars[id];
  const open = (tour ? milestones.length : unlocked(game, id));
  return `<button class="backlink" data-go="people">‹ Regulars</button>
    <div class="bio">${face(id)}<div><h2 id="heading">${p.name}</h2><p>${p.job} · ${tour?"Story tour":r.visits+(r.visits===1?" visit":" visits")}</p>
      <div class="shortcuts"><button data-go="examine-${id}">Examine</button><button data-go="study-${id}">Table notes</button></div></div></div>
    <blockquote>“${p.greeting}”</blockquote><p>${p.bio}</p>
    <h3>Conversations · ${r.read.length} / 20</h3>
    ${p.chapters.map(([title], i) => {
      const count = r.read.filter(line => Math.floor(line / 4) === i).length;
      return `<button class="topic" data-go="topic-${id}-${i}" ${i >= open ? "disabled" : ""}>
        ${i + 1}. ${title} <em>${i >= open ? "At " + milestones[i] + " hands" : count === 4 ? "✓ Read" : count + " / 4 ›"}</em></button>`;
    }).join("")}
    ${r.read.length === 20 ? `<button class="gift" data-go="chest-${id}">${gifts[id]}<span>${p.keepsake} <b>View keepsakes ›</b></span></button>` : ""}
    ${tableNotes(game,id)}`;
}

function topic(game: Journey, id: number, index: number, line?: number) {
  const p = passengers[id];
  const [title, opening, left, right] = p.chapters[index];
  const first = index * 4;
  const branch = line === undefined ? undefined : line < first + 2 ? left : right;
  const read = game.regulars[id].read;
  const ask = (n: number, question: string) =>
    `<button class="topic" data-go="topic-${id}-${index}-${n}">${question}<em>${read.includes(n) ? "✓" : "›"}</em></button>`;
  return `<button class="backlink" data-go="person-${id}">‹ ${p.name}</button>
    <div class="bio">${face(id)}<div><small>Chapter ${index + 1} / 5</small><h2 id="heading">${title}</h2></div></div>
    <blockquote>“${opening}”</blockquote>
    ${branch && line !== undefined ? `<p>${branch[0]}</p><blockquote>“${branch[1]}”</blockquote>${line % 2 ?
      `<p>${branch[2]}</p><blockquote>“${branch[3]}”</blockquote>` : ask(line + 1, branch[2])}` : ""}
    <h3>${branch ? "Other paths" : "Ask " + p.name.split(" ")[0]}</h3>
    ${ask(first, left[0])}${ask(first + 2, right[0])}
    ${read.length === 20 ? `<button class="topic" data-go="chest-${id}">${gifts[id]} View your keepsake ›</button>` : ""}`;
}

const help = `<h2 id="heading">Texas Hold’em</h2>
  <p>GP is play money. There’s no time limit. Pick up mid-hand or wait as long as you like.</p>
  <h3>Win the pot</h3>
  <p>Make the best five-card hand from your two cards and five shared cards, or get everyone else to fold. You can use both, one or neither of your cards.</p>
  <p>The dealer button (D) moves clockwise. The next two seats post 1 and 2 GP. Heads up, the dealer posts 1. Play begins after the big blind, then left of the dealer after the flop.</p>
  <h3>Your turn</h3>
  ${weightedSwitch}
  <p>Hold to call, bet or raise. The more gold you add, the longer you hold. Release early or slide off to cancel. Checks are always instant. You can also hold C to call or hold Enter or Space on the button.</p>
  <p>Check for free, call to match, or fold to give up the pot. Bet or raise to set the total for this round. All in commits your stack. A short all-in may leave raising closed.</p>
  <p>Bet before the flop, then after the flop (three cards), turn (one) and river (one). Uncalled bets come back. You can win only the portion you matched. Other bets form side pots. Ties split each pot, with odd coins left of the dealer.</p>
  <p>With the table focused, press <b>C</b> to check or call, <b>X</b> to fold, <b>R</b> to open the bet or raise controls, and <b>N</b> for the next hand. Escape closes a panel.</p>
  <h3>Strongest first</h3><ol>${[...categories].reverse().map(t => "<li>" + t + "</li>").join("")}</ol>
  <p>Aces can run low in A–2–3–4–5. The highest different card breaks equal ranks. Suits are equal.</p>
  <h3>At the Crooked Crown</h3>
  <p>Tap a portrait to talk or examine a regular. Right-click a portrait for shortcuts. Table notes show their read on you. They remember your bets across visits. Only cards shown at showdown can give a bluff away. A gold speech bubble means unread replies. Regulars stay for 20–30 hands or until broke. Fresh seats fill between deals. If you go broke, take another 200 GP. Your record stays.</p>`;

export function journal(game: Journey, page: string, tour = false, link?: string) {
  const [section, ...args] = page.split("-");
  const [id, chapter, line] = args.map(Number);
  switch (section) {
    case "context": return `<div class="context"><h2 id="heading">Choose an action</h2>
      <button data-go="person-${id}">Talk to <b>${passengers[id].name}</b></button>
      <button data-go="study-${id}">Table notes on <b>${passengers[id].name.split(" ")[0]}</b></button>
      <button data-go="examine-${id}">Examine <b>${passengers[id].name}</b></button>
      <button data-go="close">Cancel</button></div>`;
    case "study":
    case "examine": return `<button class="backlink" data-go="person-${id}">‹ Conversations</button>
      <div class="bio">${face(id)}<div><h2 id="heading">${passengers[id].name}</h2><p>${passengers[id].job}</p></div></div>
      ${section==="study"?tableNotes(game,id):`<blockquote>${clues[id]}</blockquote>`}
      <button class="topic" data-go="${section==="study"?"examine":"study"}-${id}">${section==="study"?"Examine":"Table notes"}<em>›</em></button>`;
    case "chest": return chest(game,id,tour);
    case "ending": return ending(game,tour);
    case "purse": {
      const you=game.hand.players[0];
      return `<h2 id="heading">Your gold pouch</h2>
        <div class="purse">${coins(you.stack) || icon("pouch")}${you.stack} GP</div>${metrics([["Buy-in","200 GP"],["Rebuys",game.stats.rebuys],["Net GP",signed(game.stats.net)]])}
        ${weightedSwitch}
        <p>With weighted confirm on, hold longer for bigger bets and calls. Release early to cancel. Checks stay instant.</p>
        ${chestButton(game)}<h3>The money changer’s guide</h3>
        <p>Slide your bet to watch the stacks grow. Look for a ruby at 1,000 GP and a little crown at 2,000.</p>
        <div class="guide">${thresholds.map((n,i)=>`<div class="${you.stack>=n && !(you.stack>=thresholds[i+1])?"current":""}">${coins(n)}${n} GP</div>`).join("")}</div>`;
    }
    case "people": return people(game, tour, link);
    case "person": return person(game, id, tour);
    case "topic": return topic(game, id, chapter, line);
    case "history": return history(game);
    case "stats": return stats(game);
    default: return help;
  }
}
