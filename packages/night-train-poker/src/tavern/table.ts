import { bestFive, code, describe, handName, ranks, score } from "../cards.js";
import { buyIn, options, pot, showdown, street, type Hand } from "../holdem.js";
import { type Journey, tavernText, leaving, result, shortName, signed, unlocked, winningHand } from "./journey.js";
import { passengers } from "./passengers.js";
import {icon,coins,pip} from "./art.js";
import { weightedSwitch } from "./weighted-confirm.js";

export const escape = (value:string) => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export const face = (id:number) => `<span aria-hidden="true" class="face" style="background-position:${id%3*50}% ${Math.floor(id/3)*50}%"></span>`;
const dealer = '<span class="dealer" title="Dealer button" aria-label="Dealer">D</span>';

export function card(c:number,lit=false) {
 const rank=ranks[c%13], suit=Math.floor(c/13);
 const corner=`<b>${rank}${pip(suit)}</b>`;
 return `<span class="card suit${suit}${lit?" lit":""}" role="img" aria-label="${describe(c)}">
   ${corner}<i>${pip(suit)}</i>${corner}</span>`;
}

function guest(game:Journey,i:number,best:number[],tour:boolean){
 const h=game.hand, p=h.players[i], {id,folded}=p;
 const fresh=(tour?5:unlocked(game,id))*4>game.regulars[id].read.length;
 const won=h.awards.some(a=>a.winners.includes(i));
 const shown=!folded&&showdown(h);
 const status=h.actor===i?"Thinking…":won?"Winner":folded?"Folded":
    !p.stack?(h.awards.length?"Busted":"All in · "+p.total+" GP"):shown?handName(score([...p.hole,...h.board])):p.action;
 return `<button class="seat ${folded?"out":won?"won":h.actor===i?"thinking":""}" data-seat="${i}"
      data-go="person-${id}" title="Talk to ${passengers[id].name}">
    <span class="portrait">${face(id)}<span class="talk ${fresh?"fresh":""}">${icon("chat")}</span>
      ${h.dealer===i?dealer:""}
      ${folded?"":`<span class="pocket ${shown?"shown":""}">${shown ?
        p.hole.map(c=>card(c,best.includes(c))).join("") :
        '<i class="back"></i><i class="back"></i>'}</span>`}
    </span>
    <span class="plaque"><strong>${shortName(id)}<span>${passengers[id].name.slice(shortName(id).length)}</span></strong><span>${coins(p.stack)}${p.stack} GP</span></span>
    <span class="action">${escape(tavernText(status))}</span>
  </button>`;
}
function status(game: Journey) {
  const h = game.hand;
  if (h.awards.length) {
    const net = game.recent[0].net;
    const rank = winningHand(h);
    return `<button data-go="history" class="summary"><strong>${tavernText(result(h))} GP</strong><span>${rank} · You ${signed(net)} GP</span></button>`;
  }
  if (h.actor < 0) return "Dealing…";
  if (h.actor) return shortName(h.players[h.actor].id) + " to act";
  const previous = h.log.at(-1)!;
  const text = previous.seat > 0 ? shortName(h.players[previous.seat].id) + " · " + previous.text : street(h);
  return `<div class="summary"><strong>Your turn</strong><span>${escape(tavernText(text))}</span></div>`;
}

function actions(game: Journey) {
  const h = game.hand;
  if (h.awards.length) return `<button class="gold" aria-keyshortcuts="n" data-go="deal">${h.players[0].stack ? "Next hand" : "Rebuy " + buyIn + " GP"} &nbsp;›</button>`;
  if (h.actor !== 0) return '<button data-go="skip" class="quiet">Skip ahead ›</button>';
  const { call, canRaise } = options(h);
  const name = call ? (call === h.players[0].stack ? "All in " : "Call ") + call + " GP" : "Check";
  return `${call ? '<button aria-keyshortcuts="x" data-go="fold" class="rust">Fold</button>' : ""}
    <button aria-keyshortcuts="c" data-go="call" data-cost="${call}" class="green">${name}</button>
    ${canRaise ? `<button aria-keyshortcuts="r" data-go="raise" class="gold">${h.target ? "Raise" : "Bet"} <span>+</span></button>` : ""}`;
}

export function raisePanel(h: Hand) {
  const { call, min, max } = options(h);
  const presets = [["Min", min], ["½ pot", h.target + Math.round((pot(h) + call) / 2)],
    ["Pot", h.target + pot(h) + call], ["All in", max]] as const;
  return `<h2 id="heading">${h.target ? "Raise to" : "Bet"}</h2>
    <p>Pot ${pot(h)} GP · You’ve put in ${h.players[0].bet} GP this round.</p>
    <div class="stake"><div class="bet-stack"></div><output></output></div><div class="amount"><input aria-label="Bet slider" type="range" min="${min}" max="${max}" value="${min}">
    <input type="number" aria-label="Bet amount" inputmode="numeric" required min="${min}" max="${max}" value="${min}"></div>
    <div class="presets">${presets.map(([name, n]) =>
      `<button data-go="set-${Math.max(min, Math.min(n, max))}">${name}</button>`).join("")}</div>
    <button class="gold confirm" data-go="confirm">${h.target ? "Raise to" : "Bet"} ${min}</button>
    ${weightedSwitch}`;
}

function aside(game: Journey) {
  const { hand: h, news } = game;
  if (h.awards.length) {
    const departing = h.players.find(leaving);
    if (departing) return shortName(departing.id) + " is leaving. “" + passengers[departing.id].goodbye + "”";
    const i = h.awards[0].winners[0] || 1;
    const id = h.players[i].id;
    if (game.number % 4 === 1) return shortName(id) + " · “" + (h.awards[0].winners[0] ? passengers[id].win : passengers[id].loss) + "”";
  } else if (!h.board.length && news.length) return tavernText(news.join(" · "));
  return "";
}

export function table(game: Journey, warning: string, sound=false, tour=false) {
 const h=game.hand, you=h.players[0], winner=h.players[h.awards[0]?.winners[0]];
 const best=showdown(h)?bestFive([...winner.hole,...h.board]):[];
 const message=aside(game);
 const made=you.folded?"Folded":h.board.length?handName(score([...you.hole,...h.board])):
    you.hole[0]%13===you.hole[1]%13?handName(score(you.hole)):
    Math.floor(you.hole[0]/13)===Math.floor(you.hole[1]/13)?"Suited":"Offsuit";
 const menu=(go:string,label:string,image:Parameters<typeof icon>[0],short=false)=>
    `<button data-go="${go}" aria-label="${label}" title="${label}" ${go==="sound"?`aria-pressed="${sound}"`:""}>${icon(image)}${short?"":`<span>${label}</span>`}</button>`;
 return `<header>
    <div class="brand">${icon("crown")}<b>The Crooked Crown</b></div>
    <div class="info"><strong>${tour?"Story tour":"Hand #"+game.number}</strong><span>Blinds 1 / 2 GP</span></div>
    <nav aria-label="Poker menu">
      ${menu("people","Regulars","mug")}${menu("history","History","book")}${menu("stats","Stats","trophy")}
      ${menu("help","How to play","quest",true)}${menu("sound",sound?"Mute sounds":"Enable sounds",sound?"sound":"mute",true)}
    </nav>
    </header>
    <div class="field">
      <div class="seats">${h.players.slice(1).map((_,i)=>guest(game,i+1,best,tour)).join("")}</div>
      <div class="pot${h.awards.length ? " paid" : ""}">${coins(pot(h))}<span>Pot</span><b>${pot(h)} GP</b></div>
      <div class="board" aria-label="Community cards">${Array.from({length:5},(_,i)=>i<h.board.length?
        card(h.board[i],best.includes(h.board[i])):'<span class="space" aria-hidden="true"><i></i></span>').join("")}</div>
      <div class="hero">
       <button class="wallet" data-go="purse" data-seat="0" title="Inspect your gold">
         <small>${!h.dealer?dealer:""}Your pouch</small><strong>${coins(you.stack)}${you.stack} GP</strong>
         <em>${h.awards.length?"Net "+signed(game.recent[0].net)+" GP":you.stack?"In for "+you.total+" GP":"All in"}</em>
       </button>
       <div class="hand ${you.folded?"folded":""}" aria-label="Your cards">${you.hole.map(c=>card(c,best.includes(c))).join("")}</div>
       <div class="made"><small>${street(h)}</small><strong>${made}</strong><em>${you.hole.map(code).join(" · ")}</em></div>
      </div>
    </div>
    <footer><div role="status">${status(game)}</div>
      ${warning||message?`<div class="news">${escape(warning||message)}</div>`:""}
      <div class="actions">${actions(game)}</div></footer>`;
}
