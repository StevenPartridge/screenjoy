import { browserStorage, type GameStorage } from "@screenjoy/runtime";
import type { Feedback, Rating } from "./feedback.js";
import type { Question } from "./questions.js";
import { cars, deliveries, panels, stations, type Journey } from "./journey.js";
import { captions } from "./captions.js";
import { commands } from "./commands.js";

const css = `
  :host { position:relative; container-type:size; color-scheme:dark }
  :host(:focus-visible) { outline:2px solid #ffe7a0; outline-offset:-3px }
  canvas { image-rendering: pixelated }
  [hidden] { display:none !important }
  .live { position:absolute; clip-path: inset(50%); height:1px; width:1px; overflow:hidden }
  .panel,button { box-sizing:border-box; font:inherit; color:inherit; text-align:center }
  .panel {
    --space:clamp(8px,min(3.2cqh,2.2cqw),27px);
    --size:clamp(14px,min(5.4cqh,2.55cqw),27px);
    position:absolute; bottom:50%; right:26%; transform:translate(50%,50%);
    width:min(46%,680px); max-height:95%; margin:0;
    font:400 var(--size)/1.28 Georgia,'Times New Roman',serif;
    color:#fff2d2; background:linear-gradient(110deg,#c17f39,#ffeb94 28%,#89603b 53%,#ffce74 72%,#9e582d);
    border:1px solid #572819; padding:3px; border-radius:4px;
    box-shadow:0 0 0 2px #130b1d,0 8px 36px 8px #060517ad;
    display:flex; flex-direction:column; isolation:isolate;
  }
  .panel::before,.panel::after {
    content:''; position:absolute; inset:3px; z-index:-1;
    background:radial-gradient(ellipse at 50% 0%,#234659 0%,#111c37 55%,#0d1025);
    box-shadow:inset 0 0 16px #020819;
  }
  .panel::after {
    inset:7px; border:1px solid #d69d5985; background:none; box-shadow:none;
    clip-path:polygon(0 0,100% 0,100% 100%,0 100%);
  }
  .corner { position:absolute; width:10px; height:10px; background:#f6c56d;
    transform:rotate(45deg); border:2px solid #522a26; box-shadow:inset 1px 1px #fff6b6 }
  .tl { top:2px;left:2px } .tr { top:2px;right:2px } .bl { bottom:2px;left:2px } .br { bottom:2px;right:2px }
  .page { padding:calc(var(--space) + 6px); overflow:auto; scrollbar-width:thin; overscroll-behavior:contain }
  .title { margin:0; color:#ffd383; font:600 max(11px,0.65em)/1.3 Georgia,serif;
    text-transform:uppercase; letter-spacing:0.13em; display:flex; gap:0.8em; align-items:center; justify-content:center }
  .title::before,.title::after { content:''; flex:1; height:1px; background:linear-gradient(90deg,transparent,#e1a251) }
  .title::after { transform:rotate(180deg) }
  .question { font-size:1.11em; font-weight:400; margin:var(--space) 0; line-height:1.22; text-wrap:balance }
  .grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:calc(0.5 * var(--space)) }
  button { cursor:pointer; touch-action:manipulation; border-radius:2px; min-height:max(36px,2.36em);
    border:1px solid #b98b53; background:linear-gradient(170deg,#293a59,#172544);
    padding:0.38em 0.48em; text-shadow:1px 1px 1px #090818;
    box-shadow:inset 0 0 0 2px #0b142a, inset 0 0 0 3px #b9976230,0 2px 2px #060d22 }
  button:focus-visible { outline:2px solid #87fff6; outline-offset:1px }
  button:disabled { cursor:default }
  .answer { display:flex; align-items:center; gap:0.38em; text-align:left;
    overflow-wrap:anywhere; font-size:max(14px,0.94em) }
  .grid.long { grid-template-columns:1fr; gap:5px }
  .long .answer { font-size:max(14px,0.82em); min-height:36px; padding-block:0.27em }
  .answer b { color:#ffe69f; font-weight:400; font-size:0.82em; width:1.43em; text-align:center;
    flex:none; border-right:1px solid #cfa97475; padding-right:0.2em }
  @media (hover:hover) { button:enabled:hover { color:#fff; border-color:#ffeda8; background:#325669 } }
  button:enabled:active { background:#0a1523 }
  .answer[aria-disabled=true] { cursor:default; color:#e5c3b4; background:#3c2034; text-decoration:line-through }
  .tools,.ratings { display:flex; align-items:center; justify-content:center; gap:0.4em }
  .tools { flex-wrap:wrap; margin-top:calc(var(--space) * 0.6); font-size:min(1em,20px); gap:6px }
  .retry:empty { display:none }
  .hint { color:#ffe29f; font-size:max(13px,0.81em); background:none; border:0; box-shadow:none;
    min-height:max(30px,1.9em); padding:0.14em 0.33em; text-decoration:underline; text-underline-offset:0.21em }
  .ratings { gap:5px; font-size:clamp(13px,0.77em,18px) }
  .ratings button { padding:0.35em; min-width:max(36px,2.4em); min-height:max(36px,2.4em);
    display:flex; align-items:center; justify-content:center; color:#ffe29f; border-color:#c69a5c8c }
  .ratings svg { width:1.28em; height:1.28em; stroke:currentColor; fill:none; stroke-width:1.8; stroke-linejoin:round }
  .down svg { transform:rotate(180deg) }
  .ratings .up[aria-pressed=true] { background:#185456; color:#a9ffdc; border-color:currentColor }
  .ratings .down[aria-pressed=true] { background:#692f39; color:#ffd3b6; border-color:currentColor }
  .ratings [aria-pressed=true] svg { fill:currentColor }
  .ratings .export { background:none; box-shadow:none; border:0; gap:0.33em; padding-inline:0.3em }
  .export:disabled { opacity:0.55 }
  .session { font-size:max(12px,0.7em); margin:0.3em 0 0; color:#ffc8ad }
  .note,.retry { color:#abeada; margin:0; font-size:max(14px,0.84em); text-wrap:pretty }
  .retry { color:#ffc8ad }
  .explain { font-size:0.94em; color:#ffebc2; margin:0 0 var(--space); text-wrap:pretty }
  .explain[hidden] + .note { margin-top:calc(var(--space) * 0.6) }
  .explain:not([hidden]) + .note { margin-bottom:var(--space); font-size:max(12px,0.72em) }
  .pass { min-width:65%; padding-inline:1em; background:linear-gradient(165deg,#256969,#144352) }
  .visit { position:absolute; left:50%; bottom:5%; transform:translateX(-50%);
    width:max-content; font:15px Georgia,serif; padding:0.5em 1em; color:#ffebb1 }
  canvas:has(~ .pulse, ~ .train, ~ .post, ~ .comic) { image-rendering:auto }
  .pulse {
    --cyan:#44fcf3; --orange:#ffab3c;
    background:#00090def; color:#ecffff; border:1px solid var(--cyan); border-radius:0;
    box-shadow:0 0 20px #00fff324, inset 0 0 30px #00ecff0a;
    font-family:ui-monospace,Menlo,Consolas,monospace; text-shadow:none; text-align:left;
  }
  .panel.pulse { font-size:max(14px,0.84 * var(--size)); padding:0 }
  .pulse::before,.pulse::after,.pulse .corner,.pulse .title::before,.pulse .title::after { display:none }
  .pulse .title {
    font:600 max(11px,0.71em)/1.4 ui-monospace,Menlo,Consolas,monospace; color:var(--orange);
    justify-content:flex-start; letter-spacing:0.065em; border-bottom:1px solid #29ede571; padding-bottom:0.85em;
  }
  .pulse .question { font-size:1.16em; text-shadow:0 0 0.5em #00fff64a; line-height:1.3 }
  .pulse button { background:none; border-color:#28bebd; box-shadow:none; border-radius:0; text-shadow:none }
  .pulse .answer b { width:auto; border:0; padding:0; color:var(--orange) }
  .pulse .answer b::before { content:">" }
  .pulse .note,.pulse .hint,.pulse .pass,.pulse .ratings button { color:var(--cyan) }
  .pulse .hint,.pulse .export { border:0 }
  .pulse .explain { color:#e2ffff }
  .pulse .retry,.pulse .session { color:var(--orange) }
  .pulse .answer[aria-disabled=true] { background:#291b0d; color:#ffcea3; border-color:#bd7020 }
  .pulse button:enabled:hover,.pulse .ratings button[aria-pressed=true] {
    color:#00191a; background:var(--cyan); border-color:var(--cyan);
  }
  .pulse .answer:enabled:hover b { color:inherit }
  .pulse button:focus-visible { outline-color:var(--orange) }
  .rail { display:none }
  .train {
    color:#fff0cf; background:linear-gradient(120deg,#214143,#102f31 40%,#092326);
    border:1px solid #ffe4a1; border-radius:1px;
    box-shadow:0 0 0 2px #362415,0 0 0 3px #c59856,0 8px 32px #050e18c9;
  }
  .panel.train {
    --space:clamp(9px,min(2.6cqh,1.55cqw),24px);
    font-size:clamp(15px,min(3.1cqh,1.65cqw),25px);
    width:min(37%,630px); right:21%;
    mask:radial-gradient(circle at 0 50%,transparent 7px,#000 8px) 0 0/51% 100% no-repeat,
      radial-gradient(circle at 100% 50%,transparent 7px,#000 8px) 100% 0/51% 100% no-repeat;
  }
  .train::before,.train .corner { display:none }
  .train::after { inset:4px; border:1px solid #e8c07f }
  .train .rail {
    display:flex; align-items:center; justify-content:center; gap:0.75em;
    color:#f3cb85; font:700 max(11px,0.69em)/1.3 system-ui,sans-serif;
    letter-spacing:0.19em; text-transform:uppercase; padding-left:0.19em;
  }
  .rail::before,.rail::after { content:""; width:3.3em; height:0.66em;
    background:linear-gradient(currentColor 14%,transparent 14% 43%,currentColor 43% 57%,transparent 57% 86%,currentColor 86%);
    clip-path:polygon(0 0,100% 0,100% 100%,38% 100%) }
  .rail::after { transform:scaleX(-1) }
  .train .title { font:600 max(11px,0.65em)/1.35 system-ui,sans-serif;
    letter-spacing:0.1em; color:#e8c78c; text-wrap:balance; margin-top:0.6em;
    padding-bottom:0.9em; border-bottom:2px dotted #d2ad71b0 }
  .train .title::before,.train .title::after { display:none }
  .train .question { font-size:1.14em; font-weight:bold; text-wrap:pretty }
  .train button { box-shadow:none; text-shadow:none }
  .train .answer { background:#204548; border-color:#d8b572; gap:0.6em }
  .train .answer b { font-weight:bold; border:1px dotted; padding:0; border-radius:50%; line-height:1.55; width:1.55em }
  .train .ratings button:not(.export):not([aria-pressed=true]) { background:none }
  .train .pass { font-weight:bold; background:#f4d392; color:#123537; text-wrap:balance }
  .train button:enabled:hover { background:#386365; color:white }
  .train .answer[aria-disabled=true] { color:#edd0c0; background:#48292b }
  .train .note { color:#beefda }
  .train.punched .title { color:#bdecd3 }
  .train.punched .rail::after { width:1.25em; height:1.25em; border-radius:50%; clip-path:none;
    background:#040f10; box-shadow:inset 1px 2px 2px black,0 1px 1px #fff1ae; outline:1px dashed; outline-offset:3px }
  @container (aspect-ratio < 6/5) or (width < 600px) {
    .panel { --size:clamp(14px,min(3.5cqh,4.8cqw),24px);
      --space:clamp(8px,min(1.85cqh,4cqw),23px);
      bottom:3%; right:50%; transform:translateX(50%); width:min(94%,590px) }
    .panel.pulse { max-height:65% }
    @container (height < 520px) {
      .panel.pulse { --space:7px; font-size:14px }
      .pulse .page { padding:9px 11px }
      .pulse .title { padding-bottom:0.48em }
      .pulse .question { font-size:1.04em; line-height:1.2 }
      .pulse .tools { margin-top:5px }
    }
  }
  @container (aspect-ratio < 3/2) or (width < 600px) {
    .panel.train {
      bottom:3%; right:50%; transform:translateX(50%); max-height:64%;
      font-size:clamp(14px,min(2.6cqh,4.5cqw),23px);
      width:min(94%,590px); --space:clamp(8px,min(1.9cqh,3cqw),19px)
    }
  }
  @container (aspect-ratio < 3/2) and (width >= 600px) {
    .panel.train { width:min(94%,1060px); max-height:51%; font-size:clamp(15px,min(2.5cqh,2cqw),23px) }
    .train .page {
      display:grid; grid-template-columns:1fr 1fr; align-items:center; column-gap:1.2em;
      grid-template-areas:"rail choices" "title choices" "question choices" "tools choices" "note note" "session session";
    }
    .train .rail { grid-area:rail }
    .train .title { grid-area:title }
    .train .question { grid-area:question; font-size:1.01em }
    .train .grid { grid-area:choices }
    .train .answer { min-height:3.2em }
    .train .long .answer { min-height:2.25em }
    .train .tools { grid-area:tools; margin:0 }
    .train .note { grid-area:note }
    .train .session { grid-area:session }
    .train.punched .page { grid-template-areas:"rail info" "title info" "question note" "tools pass" "session session" }
    .train .explain { grid-area:info }
    .train .pass { grid-area:pass }
  }
  @container (height <= 480px) and (width < 600px) {
    .train .rail { display:none }
    .panel.train .title { margin-top:0; font-size:10px }
    .panel.train .tools { margin-top:3px }
    .panel.train .answer { min-height:33px }
  }
  @container (height < 330px) {
    .panel { --space:6px; --size:clamp(14px,min(5.2cqh,4cqw),17px) }
    .page { padding:12px 14px }
    .answer { min-height:33px; padding:0.32em; gap:0.27em }
    .hint { min-height:26px }
    .title { letter-spacing:0.085em }
  }
  @container (height < 480px) or (width < 780px) {
    .train .page { padding:12px 15px }
    .train .title { letter-spacing:0.05em; margin-top:4px; padding-bottom:6px }
    .train .question { font-size:1.04em; margin:9px 0 }
    .train .answer { gap:5px; padding:0.33em }
    .train .rail { font-size:10px }
  }
  @container (width < 355px) {
    .panel { width:96% }
    .page { padding-inline:11px }
    .answer { gap:0.22em; padding:0.33em; font-size:max(13px,0.87em) }
    .answer b { width:1.14em; padding-right:0.16em }
  }
  .post {
    color:#163852; font-family:system-ui,sans-serif; text-shadow:none;
    border:0; border-radius:2px; box-shadow:0 2px 5px #11314859,0 9px 28px #062c5161;
    background:repeating-linear-gradient(-53deg,#d54b36 0 10px,#fffcf0 10px 20px,#2572a5 20px 30px,#fffcf0 30px 40px)
  }
  .visit.post { background:#fffae5; color:#952f1e; font-weight:700; border:2px solid #a13725 }
  .panel.post {
    --space:clamp(8px,min(2.2cqh,1.36cqw),21px);
    bottom:4.5%; right:3%; transform:none; width:min(41%,690px); max-height:58%;
    padding:clamp(4px,0.58cqw,9px); font-size:clamp(14px,min(2.75cqh,1.56cqw),25px)
  }
  .post::before,.post::after,.post .corner,.post .title::after { display:none }
  .post .page { background:linear-gradient(125deg,#fffdf2,#fff9e5); padding:var(--space) calc(var(--space) * 1.2) }
  .post .title {
    text-align:left; justify-content:flex-start; gap:0.62em; letter-spacing:0.07em;
    font:700 max(11px,0.73em)/1.28 ui-monospace,Menlo,Consolas,monospace;
    color:#a13221; border-bottom:1px solid #598095; padding-bottom:0.78em
  }
  .post .title::before {
    flex:none; width:1.26em; height:0.83em; border:1.5px solid;
    background:linear-gradient(35deg,transparent 45%,currentColor 46% 54%,transparent 55%) top left/51% 74% no-repeat,
      linear-gradient(-35deg,transparent 45%,currentColor 46% 54%,transparent 55%) top right/51% 74% no-repeat
  }
  .post .question { font-weight:800; font-size:1.17em; letter-spacing:-0.02em; line-height:1.19; overflow-wrap:anywhere }
  .post button { text-shadow:none; box-shadow:none; border-radius:1px; background:none; border-color:#587c95 }
  .post .answer { background:#fff; gap:0.48em; padding:0.33em 0.48em }
  .post .answer b {
    width:1.5em; line-height:1.5; font-weight:800; color:#a03122; padding:0; border:1px dashed #bd6051;
    background:#fff6ec
  }
  .post .hint,.post .retry,.post .session { color:#9c311e }
  .post .explain { color:#193954; font-size:0.97em }
  .post .note,.post .ratings button { color:#215b7e }
  .post .ratings button:not(.export) { border:1px solid #9dafb5 }
  .post .pass { color:#fffdf2; font-weight:750; background:#ae3927; border:0 }
  .post button:enabled:hover { color:white; background:#1c577d }
  .post button:focus-visible { outline:2px solid #1866a0 }
  .post .answer[aria-disabled=true] { color:#954334; background:#f9e3d6; border-color:#c68475 }
  .post.cleared .title::before { display:none }
  .post.cleared .title::after {
    content:"✦"; display:block; flex:none; margin-left:auto; width:5.2em; height:2.45em; transform:rotate(-10deg);
    letter-spacing:0; text-indent:0.94em; line-height:2.45em;
    background:radial-gradient(circle at 1.24em 50%,#fffbed 21%,currentColor 22% 24%,#fffbed 25% 28%,currentColor 29% 31%,transparent 32%),
      repeating-linear-gradient(transparent 0 0.29em,currentColor 0.3em 0.42em,transparent 0.43em 0.56em)
      right center/4em 1.62em no-repeat;
  }
  .post.cleared .title { padding-bottom:0.45em }
  .post.cleared .question { color:#104e68 }
  @container (aspect-ratio < 6/5) or (width < 600px) {
    .panel.post {
      bottom:2%; right:50%; transform:translateX(50%); width:min(94%,620px); max-height:61%;
      font-size:clamp(14px,min(2.75cqh,4.25cqw),22px); --space:clamp(7px,3.4cqw,18px)
    }
  }
  @container (height < 560px) or ((width < 820px) and (aspect-ratio >= 6/5)) {
    .panel.post { --space:7px; bottom:2%; font-size:14px; max-height:62% }
    .post .page { padding:8px 10px }
    .post .title { padding-bottom:0.45em; letter-spacing:0.035em }
    .post .question { font-size:1.06em }
    .post .answer { min-height:33px; gap:0.33em; padding:0.26em 0.34em }
    .post .tools { margin-top:4px }
    .post .ratings button { min-height:32px; padding-block:0.25em }
  }
  @container (width >= 600px) and (aspect-ratio >= 6/5) and (height < 530px) {
    .panel.post { width:45%; right:2% }
  }
`;

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

const thumb = "M2 10H6V21H2Z M8.5 10L13 2Q17 2 15 9H20Q22 9 21.5 12L20 19Q19.5 21 17 21H8.5Z";
function icon(className: string, label: string, path: string) {
  const button = node("button", className);
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  return button;
}

type Status = ReturnType<Feedback["load"]>;
export type Action = number | "hint" | "pass" | "visit" | Rating | "export";
export class Panel {
  private box = node("section", "panel");
  private rail = node("div", "rail");
  private page = node("div", "page");
  private title = node("div", "title");
  private prompt = node("h2", "question");
  private grid = node("div", "grid");
  private tools = node("div", "tools");
  private hint = node("button", "hint", "Show hint");
  private up = icon("up", "Thumbs up", thumb);
  private down = icon("down", "Thumbs down", thumb);
  private exportButton = icon("export", "Export ratings as JSON", "M12 2V16M6 10L12 16L18 10M3 15V21H21V15");
  private total = 0;
  private session = node("p", "session", "Ratings stay in this session");
  private retry = node("span", "retry");
  private note = node("p", "note");
  private explain = node("p", "explain");
  private pass = node("button", "pass", "Pass through  ›");
  private visit = node("button", "visit", "Go to gate");
  private live = node("div", "live");
  readonly answers = Array.from({ length: 4 }, () => node("button", "answer"));

  get columns() { return this.grid.className === "grid long" ? 1 : 2; }

  constructor(shadow: ShadowRoot, act: (action: Action) => void, private messages: () => GameStorage["messages"] = () => browserStorage.messages) {
    this.live.setAttribute("role", "status");
    this.box.setAttribute("aria-labelledby", "question");
    this.prompt.id = "question";
    this.note.id = "clue";
    this.hint.setAttribute("aria-controls", "clue");
    for (const slot of ["tl", "tr", "bl", "br"]) this.box.append(node("i", "corner " + slot));
    this.answers.forEach((button, i) => {
      button.append(node("b", "", "ABCD"[i]), node("span", ""));
      button.addEventListener("click", () => act(i));
      this.grid.append(button);
    });
    this.hint.addEventListener("click", () => act("hint"));
    this.pass.addEventListener("click", () => act("pass"));
    this.visit.addEventListener("click", () => act("visit"));
    const ratings = node("div", "ratings");
    ratings.setAttribute("role", "group");
    ratings.setAttribute("aria-label", "Rate this question");
    this.up.addEventListener("click", () => act("up"));
    this.down.addEventListener("click", () => act("down"));
    this.exportButton.append("Export");
    this.exportButton.addEventListener("click", () => act("export"));
    // Activate the focused control without also taking the pass shortcut.
    ratings.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.stopPropagation();
      if (event.repeat) event.preventDefault();
    });
    ratings.append(this.up, this.down, this.exportButton);
    this.tools.append(this.retry, this.hint, ratings);
    this.page.append(this.rail, this.title, this.prompt, this.grid, this.explain, this.note, this.pass, this.tools, this.session);
    this.box.append(this.page);
    shadow.append(node("style", "", css + captions + commands), this.box, this.visit, this.live);
  }

  private kind: Journey["kind"] = "archive";

  layout(bank: string) {
    this.box.setAttribute("data-bank", bank);
    this.visit.setAttribute("data-bank", bank);
  }

  private theme(kind: Journey["kind"]) {
    this.kind = kind;
    const suffix = kind === "archive" ? "" : " " + kind;
    this.box.className = "panel" + suffix;
    this.visit.textContent = kind === "comic" ? "Go to gutter" : "Go to gate";
    this.visit.className = "visit" + suffix;
  }

  walking(still: boolean, name: string, kind: Journey["kind"] = "archive") {
    this.theme(kind);
    this.box.hidden = true;
    this.visit.hidden = !still;
    this.live.textContent = name;
  }

  pause(paused: boolean) {
    for (const button of [...this.answers, this.hint, this.pass, this.visit, this.up, this.down]) button.disabled = paused;
    this.exportButton.disabled = paused || !this.total;
  }

  private ratings({ rating, saved, count }: Status) {
    this.up.setAttribute("aria-pressed", String(rating === "up"));
    this.down.setAttribute("aria-pressed", String(rating === "down"));
    this.total = count;
    this.exportButton.disabled = !count;
    this.session.hidden = saved || !count;
  }

  rated(status: Status) {
    this.ratings(status);
    this.live.textContent = !status.saved ? this.session.textContent : !status.rating ? "Rating removed" : this.messages()?.rating ?? "Rating selected";
  }

  download(json: string) {
    const link = node("a", "");
    link.download = "atlas-quest-ratings.json";
    link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  show(q: Question, index: number, status: Status, kind: Journey["kind"] = "archive") {
    this.theme(kind);
    this.box.hidden = false;
    this.visit.hidden = true;
    this.grid.hidden = this.hint.hidden = false;
    this.ratings(status);
    this.note.hidden = this.explain.hidden = this.pass.hidden = true;
    this.title.textContent = this.heading(index, q.category);
    this.prompt.textContent = q.prompt;
    const longWord = kind === "train" ? /\S{14}/ : kind === "archive" ? /\S{10}/ : /\S{12}/;
    const limit = kind === "comic" ? 24 : 18;
    const long = q.answers.some(a => longWord.test(a) || a.length > limit);
    this.grid.className = !long ? "grid" : kind === "lcars" ? "grid extended" : "grid long";
    this.note.textContent = q.hint;
    this.hint.textContent = "Show hint";
    this.hint.setAttribute("aria-expanded", "false");
    this.retry.textContent = "";
    this.answers.forEach((button, i) => {
      button.removeAttribute("aria-disabled");
      button.lastChild!.textContent = q.answers[i];
    });
    this.page.scrollTop = 0;
    const stage = kind === "comic" ? panels[index % panels.length] + ". "
      : kind === "lcars" ? `LCARS. ${stations[index % stations.length].name}. ` : "";
    this.live.textContent = `${stage}${this.title.textContent}. ${q.prompt}`;
  }

  private heading(index: number, label: string) {
    if (this.kind === "lcars") return `Gate ${String(index + 1).padStart(2, "0")}  /  ${label}`;
    if (this.kind === "comic") return `Panel ${String(index % panels.length + 1).padStart(2, "0")} ✦ ${label}`;
    if (this.kind === "post") {
      const delivery = index % deliveries.length;
      return `Delivery ${String(delivery + 1).padStart(2, "0")} · ${deliveries[delivery]} ✦ ${label}`;
    }
    if (this.kind === "train") {
      const car = index % cars.length;
      this.rail.textContent = "Midnight Express";
      return `Car ${String(car + 1).padStart(2, "0")} · ${cars[car]} ✦ ${label}`;
    }
    const number = String(index + 1).padStart(2, "0");
    return this.kind === "pulse" ? `Signal ${number} ◇ ${label}` : `Gate ${number} ✦ ${label}`;
  }

  clue() {
    this.note.hidden = !this.note.hidden;
    this.hint.setAttribute("aria-expanded", String(!this.note.hidden));
    this.hint.textContent = this.note.hidden ? "Show hint" : "Hide hint";
    this.live.textContent = this.note.hidden ? "" : this.note.textContent;
    if (!this.note.hidden) this.page.scrollTop = this.page.scrollHeight;
  }

  miss(i: number) {
    this.answers[i].setAttribute("aria-disabled", "true");
    this.retry.textContent = "Try again";
    this.live.textContent = `${this.answers[i].lastChild!.textContent}. Try again.`;
  }

  solved(q: Question, index: number, saved: boolean, destination?: string, status?: Status) {
    if (status) this.ratings(status);
    this.grid.hidden = this.hint.hidden = true;
    this.retry.textContent = "";
    this.explain.hidden = this.pass.hidden = false;
    if (this.kind === "train") this.box.className += " punched";
    if (this.kind === "post") this.box.className += " cleared";
    if (this.kind === "lcars") this.box.className += " accepted";
    const label = { lcars: "Correct", comic: "KRAK!", post: "Mail cleared", train: "Ticket punched", pulse: "Circuit closed", archive: "Unlocked" };
    this.title.textContent = this.kind === "post"
      ? `Delivery ${String(index % deliveries.length + 1).padStart(2, "0")} ✦ ${label.post}`
      : this.heading(index, label[this.kind]);
    this.prompt.textContent = q.answers[q.correct];
    this.explain.textContent = q.explanation;
    this.pass.textContent = this.kind === "lcars" ? stations[index % stations.length].action + (destination ? "  /  " + destination : "") + "  ›"
      : this.kind === "comic" && !destination ? "Jump the gutter"
      : destination ? `Enter ${destination}  ›` : this.kind === "post" ? "Catch the updraft  ›"
      : this.kind === "pulse" ? "Ride the pulse  ›" : "Pass through  ›";
    this.note.hidden = false;
    this.note.textContent = saved ? this.messages()?.progress ?? "Gate cleared" : "Progress stays in this session";
    this.live.textContent = `Correct. ${q.explanation} ${this.note.textContent}.`;
    this.page.scrollTop = 0;
    this.pass.focus({ preventScroll: true });
  }
}
