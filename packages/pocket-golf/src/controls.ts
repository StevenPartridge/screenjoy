import { ACCURACY_CENTER, ACCURACY_HALF_WIDTH } from './course.js';

// Static artwork only. Course and player data always go through textContent.
export const pinIcon: string = `<svg aria-hidden="true" viewBox="0 0 40 40">
  <ellipse cx="19" cy="30" rx="17" ry="7" fill="#66bb42"/>
  <ellipse cx="19" cy="28" rx="17" ry="6.5" fill="#c0ed56"/>
  <ellipse cx="16" cy="28" rx="5" ry="2" fill="#0a493f"/>
  <path d="M16 28V4" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M17 4Q22 1 27 4T36 4L32 10L36 15Q32 18 26 15T17 15Z" fill="#ff574d"/>
  <circle cx="28" cy="25" r="3.5" fill="#fff"/>
</svg>`;

export const trophyIcon: string = `<svg aria-hidden="true" viewBox="0 0 32 32">
  <path d="M10 7H3Q3 18 14 18M22 7H29Q29 18 18 18" fill="none" stroke="#ffbf40" stroke-width="3" stroke-linejoin="round"/>
  <path d="M14 17H18L19 24H22L24 28H8L10 24H13Z" fill="#ffac2d"/>
  <path d="M7 4H25C25 27 7 27 7 4" fill="#ffcf42"/>
  <path d="M10 7Q10 14 14 16" fill="none" stroke="#fff7c0" stroke-width="2" stroke-linecap="round"/>
  <path d="M6 4H26M10 26H22" stroke="#ffe584" stroke-width="2.8" stroke-linecap="round"/>
</svg>`;

export const controls: string = `
  :host {
    position:relative; isolation:isolate; background:#18adbc; touch-action:none;
    user-select:none; -webkit-user-select:none; -webkit-tap-highlight-color:transparent;
    container-type:size; color:#fff; color-scheme:light; text-transform:none;
    font:700 14px/1.15 ui-rounded, "Avenir Next", system-ui, sans-serif;
    font-variant-numeric:tabular-nums; text-align:left; letter-spacing:normal;
    --ink:#102d42; --gold:#ffce44; --foam:#c0f8ed;
    --unit:clamp(3.3px,1.62cqmin,13px);
    --inset:calc(var(--unit) * 1.35);
  }
  * { box-sizing:border-box; }
  [hidden] { display:none !important; }
  canvas { cursor:crosshair; touch-action:none; }
  canvas:active { cursor:grabbing; }
  button { font:inherit; cursor:pointer; color:inherit; border:none; padding:0; background:none; }
  button:focus-visible { outline:3px solid #fff; outline-offset:3px; }
  button:disabled { cursor:default; }
  svg { display:block; width:100%; height:auto; }
  .card,.score,.hud,.feedback {
    position:absolute; background:linear-gradient(#18465b,#102d42);
    border:1px solid #bbfff5a6; border-radius:calc(var(--unit)*1.85);
    box-shadow:0 3px 0 #062536, 0 5px 12px #00445846, inset 0 2px #ffffff12;
  }
  .card,.score {
    display:flex; top:var(--inset); align-items:center;
    gap:calc(var(--unit)*.85); min-height:calc(var(--unit)*5);
    padding:calc(var(--unit)*.62) calc(var(--unit)*1.42);
  }
  .card { left:var(--inset); pointer-events:none; padding-left:var(--unit); }
  .card svg { width:calc(var(--unit)*3.55); }
  .name { font-size:clamp(13px,2.75cqmin,22px); font-weight:800; letter-spacing:-.025em; }
  .details {
    margin-top:.22em; color:var(--foam); font-size:clamp(9px,1.8cqmin,14px);
    letter-spacing:.1em; text-transform:uppercase;
  }
  .score { right:var(--inset); font-size:clamp(14px,3.25cqmin,26px); }
  .score svg { width:calc(var(--unit)*2.8); }
  .score:hover { background:#21516a; }
  .hud {
    --pad:clamp(5px,1.45cqmin,12px);
    display:flex; align-items:center; gap:calc(var(--unit)*1.7);
    width:min(530px,78cqw,85cqh); left:50%; transform:translateX(-50%);
    padding:var(--pad) var(--pad) calc(var(--pad) + 2px) calc(var(--pad)*1.7);
    bottom:calc(var(--inset)*1.25); border-radius:calc(var(--unit)*2.4);
  }
  .info { flex:1; min-width:0; pointer-events:none; }
  .labels { display:flex; gap:4px; justify-content:space-between; align-items:center; white-space:nowrap; }
  .status,.readout { font-size:clamp(10px,2.23cqmin,16px); }
  .readout { color:var(--gold); }
  .meter {
    position:relative; height:clamp(10px,2cqmin,16px); margin:.85em 0 .22em;
    background:repeating-linear-gradient(90deg,#ffffff24 0 1px,transparent 1px 5%),#061e32;
    border-radius:6px; box-shadow:0 1px #ffffff40,inset 0 1px 2px #001423;
  }
  .zone,.fill,.target,.power,.needle { position:absolute; top:0; height:100%; }
  .zone {
    left:${(ACCURACY_CENTER - ACCURACY_HALF_WIDTH)*100}%; width:${ACCURACY_HALF_WIDTH*200}%;
    z-index:1; background:linear-gradient(#9dfc79,#36d580); border-radius:3px;
  }
  .zone::after { content:""; position:absolute; left:50%; height:100%; border-left:2px solid #12664e; }
  .fill { left:0; background:linear-gradient(#ffdc73,#ffa334); border-radius:5px; }
  .target,.power,.needle { width:3px; top:-3px; height:calc(100% + 6px); z-index:2; transform:translateX(-50%); background:var(--gold); box-shadow:0 0 0 1.5px #193344; border-radius:3px; }
  .power { background:#ffc53b; }
  .target::before,.power::before {
    content:""; position:absolute; top:-3px; left:50%; transform:translateX(-50%);
    border:5px solid transparent; border-top:6px solid var(--gold);
  }
  .needle { background:white; z-index:3; width:4px; }
  .swing {
    flex:0 0 31%; min-height:clamp(39px,8cqmin,62px); border-radius:calc(var(--unit)*1.48);
    color:#40240d; font-size:clamp(13px,2.9cqmin,24px); font-weight:800; letter-spacing:-.025em;
    background:linear-gradient(#ffe877,#ffc22d); box-shadow:inset 0 2px #fff4a5,0 3px #db751f,0 5px #071e31;
  }
  .swing:hover:enabled { filter:brightness(1.09); }
  .swing:active:enabled { transform:translateY(2px); box-shadow:inset 0 2px #fff4a5,0 1px #db751f; }
  .swing[aria-disabled="true"] { background:#afccc6; box-shadow:0 3px #6a8d90; color:var(--ink); }
  .hud[data-mode="meter"] .swing { font-size:clamp(11px,2.4cqmin,18px); }
  .hud[data-mode="meter"] .status { color:var(--foam); }
  .hud[data-mode="complete"] { width:min(68%,310px); }
  .hud[data-mode="complete"] .swing { flex:1; }
  .feedback {
    pointer-events:none; left:50%; transform:translateX(-50%); bottom:6%;
    font-size:clamp(11px,2.2cqmin,18px); padding:.64em 1.1em; white-space:nowrap;
  }
  .hud[data-mode="aim"] + .feedback {
    top:max(46px,calc(var(--unit)*7.5)); bottom:auto; left:var(--inset); transform:none;
    max-width:35%; white-space:normal; line-height:1.35; text-align:center; padding:.65em;
  }
  .hud[data-mode="aim"] + .feedback[data-right] { left:auto; right:var(--inset); }
  .feedback[data-finish] {
    bottom:36%; color:var(--gold); font-size:clamp(18px,5cqmin,46px);
    letter-spacing:-.03em; font-weight:800; text-shadow:0 2px #8d4c24;
  }
  @container (max-width:530px) or (max-height:530px) {
    .hud { width:min(82cqw,96cqh); left:47%; gap:calc(var(--unit)*1.45); }
    .meter { margin:.62em 0 .2em; }
    .hud[data-mode="meter"] .readout { display:none; }
    .feedback { bottom:5%; }
  }
  @container (max-width:420px) {
    .hud { width:calc(100% - 72px); left:10px; transform:none; }
    .hud[data-mode="complete"] { width:calc(100% - 72px); }
    .hud[data-mode="aim"] .status { font-size:10px; }
    .swing { min-height:43px; }
    .score,.card { min-height:34px; }
  }
  @container (max-width:335px) or (max-height:300px) {
    .card svg { display:none; }
    .readout { font-size:9px; }
    .hud { bottom:6px; }
    .hud .swing { flex-basis:38%; min-height:34px; }
    .hud[data-mode="meter"] .status { font-size:9px; }
    .feedback { bottom:6%; }
  }
  @container (max-width:319px) or (max-height:230px) {
    .readout { display:none; }
  }
  @container (min-height:500px) and (max-width:420px) {
    .hud { bottom:16px; }
    .card,.score { min-height:44px; }
    .hud .swing { min-height:48px; }
    .hud .info .status,.hud .readout { font-size:11px; }
  }
  @container (max-height:220px) {
    .name,.status { display:none; }
    .score,.card { min-height:22px; }
    .hud { width:70%; }
    .hud .swing { min-height:25px; font-size:10px; }
    .meter { margin:0; }
  }
`;
