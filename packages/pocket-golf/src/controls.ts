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
  .card,.score,.hud,.feedback,.weather,.bag {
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
  .score { position:static; font-size:clamp(14px,3.25cqmin,26px); }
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
  .hud[data-mode="complete"] .swing { flex:1; font-size:clamp(12px,2.64cqmin,19px); }
  .feedback {
    pointer-events:none; left:50%; transform:translateX(-50%); bottom:6%;
    font-size:clamp(11px,2.2cqmin,18px); padding:.64em 1.1em; white-space:nowrap;
  }
  .hud[data-mode="aim"] + .feedback {
    top:max(46px,calc(var(--unit)*7.5)); bottom:auto; left:var(--inset); transform:none;
    max-width:35%; white-space:normal; line-height:1.35; text-align:center; padding:.65em;
  }
  .hud[data-mode="aim"] + .feedback[data-right] { left:auto; right:var(--inset); }
  .feedback[data-finish-detail]::before {
    content:attr(data-finish-detail); display:block; margin-bottom:.49em; color:var(--foam);
    text-transform:uppercase; font-size:.38em; text-shadow:none; text-align:center; letter-spacing:.12em;
  }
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

  .corner { position:absolute; top:var(--inset); right:var(--inset); display:flex; gap:var(--unit); }
  .weather {
    position:static; display:flex; align-items:center; gap:calc(var(--unit)*.85);
    padding:calc(var(--unit)*.55) calc(var(--unit)*1.25) calc(var(--unit)*.55) calc(var(--unit)*.75);
    pointer-events:none;
  }
  .compass {
    width:calc(var(--unit)*3.48); aspect-ratio:1; display:grid; place-items:center;
    border-radius:50%; background:#0a273c; border:1px solid #77b6bf;
    box-shadow:inset 0 0 0 2px #091e3099;
  }
  .condition,.reading,.club-name,.club-range { display:block; white-space:nowrap; }
  .condition { color:var(--foam); font-size:clamp(9px,1.65cqmin,13px); letter-spacing:.06em; text-transform:uppercase; }
  .reading { font-size:clamp(12px,2.62cqmin,21px); font-weight:800; }
  .hud[data-tour] {
    padding-left:var(--pad); gap:calc(var(--unit)*1.25);
    width:min(630px,calc(100% - 116px),110cqh);
  }
  .hud[data-tour] .swing { flex-basis:22%; }
  .hud[data-tour][data-mode="meter"] .swing { flex-basis:31%; }
  .hud[data-tour][data-putting] { width:min(520px,calc(100% - 116px),90cqh); padding-left:calc(var(--pad)*1.6); }
  .hud[data-tour] .status,.hud[data-tour] .readout { font-size:clamp(10px,2.02cqmin,16px); }
  .hud[data-tour] .meter { margin-top:calc(var(--unit)*1.13); }
  .hud[data-tour] .info { padding:0 calc(var(--unit)*.25); }
  .hud[data-tour] .status { overflow:hidden; text-overflow:ellipsis; }
  .hud[data-tour] .readout { flex:none; }
  .club {
    display:flex; align-items:center; justify-content:center; gap:.25em;
    min-height:clamp(39px,8cqmin,62px); border:1px solid #72e9ce9c;
    border-radius:calc(var(--unit)*1.48); color:white;
    background:linear-gradient(#247475,#175261); box-shadow:inset 0 2px #acffe02b,0 3px #061d31;
    font-size:clamp(12px,2.5cqmin,19px); text-align:left; padding:0 .65em 0 .28em;
  }
  .club-art { width:calc(var(--unit)*2.75); }
  .club-name { font-weight:800; }
  .club-range { color:var(--foam); margin-top:.12em; font-size:.79em; }
  .club-range::after { content:""; display:inline-block; width:.47em; height:.47em; margin-left:.72em; transform:rotate(45deg) translateY(.14em); border:solid currentColor; border-width:2px 0 0 2px; }
  .club[aria-expanded="true"] .club-range::after { transform:rotate(225deg) translateY(.14em); }
  .club:hover:enabled,.club[aria-expanded="true"] { background:#25847e; }
  .bag {
    position:absolute; bottom:calc(100% + var(--unit)); left:50%; transform:translateX(-50%);
    width:min(540px,94cqw); padding:var(--pad);
    display:grid; grid-template-columns:1fr 1fr; gap:calc(var(--unit)*.7);
    font-size:clamp(11px,2.14cqmin,16px);
  }
  .option {
    display:flex; align-items:center; text-align:left; border:1px solid #90caca36;
    background:#25516a; border-radius:calc(var(--unit)*1.2); gap:.29em;
    padding:.55em .65em .55em .25em; min-height:clamp(39px,7.7cqmin,64px);
  }
  .option svg { width:1.9em; }
  .option-text { flex:1; }
  .tip { display:block; color:var(--foam); margin-top:.25em; font-size:.77em; font-weight:600; }
  .option[aria-pressed="true"] { background:#136766; border-color:#6befcd; }
  .option:hover { background:#317189; }
  .yards { color:var(--gold); font-size:.92em; }
  .pace {
    display:block; cursor:pointer; pointer-events:auto; margin:.12em 0 -.25em;
    width:100%; height:clamp(22px,4.2cqmin,34px);
    appearance:none; background:transparent; outline-offset:2px; touch-action:none;
  }
  .pace::-webkit-slider-runnable-track {
    height:clamp(7px,1.5cqmin,12px); border-radius:1em; box-shadow:inset 0 1px 3px #001828,0 1px #a4fff450;
    background:repeating-linear-gradient(90deg,#fff4 0 1px,transparent 1px 5%),linear-gradient(90deg,#ffda56 var(--pace),#062034 var(--pace));
  }
  .pace::-webkit-slider-thumb {
    appearance:none; width:clamp(15px,3.35cqmin,24px); height:clamp(15px,3.35cqmin,24px);
    margin-top:clamp(-6px,-.92cqmin,-4px); border-radius:50%; border:2px solid #fff0a9;
    background:linear-gradient(#ffe583,#ffac1a); box-shadow:0 2px 0 #93541a,0 3px 6px #03193688;
  }
  .pace::-moz-range-track { background:#062034; height:9px; border-radius:7px; }
  .pace::-moz-range-progress { background:#ffda56; height:9px; border-radius:7px; }
  .pace::-moz-range-thumb { background:#ffbe2c; border:2px solid #fff0a9; width:17px; height:17px; border-radius:50%; }
  .nudge {
    width:clamp(28px,5.4cqmin,44px); height:clamp(35px,7.5cqmin,60px);
    display:grid; place-items:center; background:#226268;
    border:1px solid #7ef0c88a; border-radius:calc(1.15*var(--unit)); box-shadow:0 3px #051d30;
  }
  .nudge::before { content:""; width:.6em; height:.6em; border:solid var(--foam); border-width:3px 3px 0 0; transform:translateX(2px) rotate(-135deg); }
  .nudge[data-right]::before { transform:translateX(-2px) rotate(45deg); }
  .nudge:hover:enabled { background:#198877; }
  .nudge:active:enabled { transform:translateY(2px); }
  @container (max-width:350px) or (max-height:240px) {
    .nudge { width:21px; height:30px; }
    .nudge::before { font-size:10px; }
  }
  @container (max-width:295px) {
    .nudge { display:none; }
  }
  .hud[data-putting] .swing { background:linear-gradient(#a7ffcb,#45e7a5); color:#063833; box-shadow:inset 0 2px #efffde,0 3px #1b9b87,0 5px #071e31; }
  .hud[data-putting] .swing:active { box-shadow:inset 0 2px #efffde,0 1px #1b9b87; }
  .hud[data-putting] .status { color:var(--foam); }
  .hud[data-ready] .status { color:#90ffad; }
  @container (max-width:620px) or (max-height:440px) {
    .hud[data-tour],.hud[data-tour][data-putting] { width:min(calc(100% - 74px),115cqh); left:calc(50% - 23px); transform:translateX(-50%); }
    .hud[data-tour] .readout { display:block; }
    .hud[data-tour] .swing { min-height:clamp(35px,9cqmin,48px); }
    .hud[data-tour] .club { min-height:clamp(35px,9cqmin,48px); }
    .bag { left:calc(50% + 23px); width:min(94cqw,480px); }
  }
  @container (max-width:485px) {
    .club { padding:0 .6em; }
    .club-art,.option svg { display:none; }
    .option { padding:.5em; }
    .tip { font-size:9px; }
    .hud[data-tour] .swing { flex-basis:21%; }
    .hud[data-tour] { gap:1.6cqw; }
    .card,.score,.weather { min-height:36px; }
    .details { letter-spacing:.03em; }
  }
  @container (max-width:380px) or (max-height:340px) {
    .card svg,.score svg { display:none; }
    .hud[data-tour] .status,.hud[data-tour] .readout { font-size:9px; }
    .hud[data-putting] .status { letter-spacing:-.025em; }
    .club { font-size:11px; }
    .condition { letter-spacing:0; }
    .score { font-size:12px; }
    .weather { padding:3px 6px; gap:3px; }
    .option { font-size:10px; }
    .bag { gap:3px; }
    .compass { width:20px; }
    .hud[data-tour] .swing { font-size:12px; }
    .hud[data-tour] .swing:focus-visible { outline-offset:1px; }
  }
  @container (max-width:320px) or (max-height:270px) {
    .tip,.club-art,.name { display:none; }
    .condition { font-size:8px; }
    .reading { font-size:10px; }
    .hud[data-tour]:not([data-putting]) .readout { display:none; }
    .bag { width:min(94cqw,380px); }
    .option { min-height:28px; }
    .card,.weather,.score { min-height:27px; }
    .card { max-width:43%; }
    .hud[data-tour] .info { padding:0; }
    .hud[data-tour] .club,.hud[data-tour] .swing { min-height:31px; }
  }
  @container (max-width:490px) {
    .corner:has(.score:hover,.score:focus-visible) .condition { display:none; }
    .hud[data-mode="aim"][data-tour] .swing { font-size:11px; }
  }
  @container (max-height:205px) {
    .hud[data-tour] { bottom:3px; }
    .bag { grid-template-columns:repeat(3,1fr); }
    .option { display:grid; }
    .option svg { display:none; }
  }
`;
