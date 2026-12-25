export const scorecardStyles = `
  .score[data-card] span { display:grid; gap:.09em; text-align:left; line-height:1; }
  .score[data-card] span::before {
    content:"Scorecard"; color:var(--foam); text-transform:uppercase;
    letter-spacing:.08em; font-size:clamp(9px,1.53cqmin,12px);
  }
  .book-overlay {
    position:absolute; inset:0; display:grid; place-items:center;
    background:#041c32a8; backdrop-filter:blur(3px);
    --space:clamp(8px,2.1cqmin,18px);
    font-size:clamp(12px,2.35cqmin,17px); text-align:left;
  }
  .book {
    position:relative; width:min(94cqw,640px); max-height:94cqh; overflow:auto;
    padding:0 var(--space); touch-action:pan-y; overscroll-behavior:contain;
    background:linear-gradient(#fffef5,#fff9e7); color:var(--ink); outline:none;
    border-radius:calc(1.3*var(--space)); box-shadow:0 4px #d5be8c,0 8px 0 #102838,0 18px 40px #061c315e;
    scrollbar-width:thin; scrollbar-color:#8cb0a5 transparent;
  }
  .book-header,.book-nav,.book-actions,.book-record { display:flex; align-items:center; gap:calc(.7 * var(--space)); }
  .book-header {
    margin:0 calc(-1 * var(--space)); padding:calc(.8 * var(--space)) var(--space);
    background:linear-gradient(115deg,#164d5a,#103048); color:white; border-bottom:3px solid #ffca45;
  }
  .book-icon { width:2.85em; flex:none; }
  .book-title { min-width:0; flex:1; }
  .book-title strong,.book-title span { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .book-title strong { font-size:1.45em; line-height:1.12; letter-spacing:-.03em; }
  .book-title span { margin-top:.22em; color:var(--foam); font-size:.86em; font-weight:600; }
  .book-button {
    min-height:clamp(34px,6.3cqmin,48px); padding:.45em .85em; border-radius:.68em;
    font-size:.94em; font-weight:800; background:#e5eee3; color:#174955;
  }
  .book-button:hover { filter:brightness(.95); }
  .book-button:focus-visible { outline:3px solid #00968b; outline-offset:2px; }
  .book-close { font:500 1.8em/1 system-ui; padding:0; width:1.45em; border-radius:50%; background:#fff2; color:white; }
  .book-close:focus-visible { outline-color:var(--gold); }
  .book-nav { padding:calc(.75 * var(--space)) 0; }
  .book-nav strong { font-size:.95em; }
  .book [aria-pressed="true"] { background:#15605c; color:#fff; }
  .book-halves { display:none; gap:.5em; margin-top:var(--space); }
  .book-halves button { flex:1; min-height:30px; }
  .book-nav .history { padding-inline:.3em; color:#116860; background:none; margin-left:auto; }
  .book-nav .history::after { content:' ›' / ''; }
  .book-stats {
    display:grid; grid-template-columns:repeat(4,1fr); padding:.52em 0;
    border-radius:.74em; background:#e3f2e5; text-align:center;
  }
  .book-stats > div + div { border-left:1px solid #aecfc3; }
  .book-stats small { display:block; text-transform:uppercase; letter-spacing:.09em; color:#336362; font-size:.71em; }
  .book-stats strong { display:block; font-size:1.42em; margin-top:.1em; }
  .nine {
    table-layout:fixed; width:100%; border-collapse:separate; border-spacing:0;
    margin-top:var(--space); background:#fffefa; border:1px solid #b7ccc1;
    border-radius:.66em; overflow:hidden; font-size:clamp(10px,2.32cqmin,16px); text-align:center;
  }
  .nine th,.nine td { height:clamp(19px,4.1cqmin,32px); padding:0; font-weight:700; }
  .nine th:first-child { width:13%; padding-left:.55em; text-align:left; }
  .nine .subtotal { width:9.5%; background:#e3f2e5; font-weight:800; }
  .nine tr:first-child th { background:#175761; color:#fff; font-size:.9em; }
  .nine tr:nth-child(2) { color:#407471; }
  .nine tr:nth-child(n+3) > * { border-top:1px solid #dce5db; }
  .nine td + td { border-left:1px solid #dce5db; }
  .nine tr:first-child .playing { color:#163e46; background:#ffd466; }
  .nine .playing { background:#fff2bf; }
  .nine .under,.nine .over {
    display:inline-grid; place-items:center; min-width:1.64em; height:1.64em; border:1.5px solid;
    color:#08714c; background:#d8f6e6; border-radius:50%;
  }
  .nine .over { color:#ad402c; background:#ffebe0; border-radius:.2em; }
  .nine [data-double] { border-style:double; border-width:3px; }
  .book-note { text-align:center; line-height:1.3; color:#18575a; margin-top:var(--space); font-size:.95em; }
  .book-actions {
    position:sticky; bottom:0; justify-content:center;
    padding-block:var(--space); background:#fffaea;
  }
  .book-actions button { flex:1; min-height:clamp(36px,7.22cqmin,52px); }
  .book-button.primary {
    flex:1.35; background:linear-gradient(#ffe674,#ffc329); color:#41290f; box-shadow:0 3px #da7f26;
  }
  .book-foot { color:#466660; font-size:.79em; text-align:center; padding-bottom:var(--space); }
  .book-list { margin-top:var(--space); }
  .book-record { padding:.72em; background:#ebf4ea; border-radius:.72em; margin-bottom:.55em; }
  .book-record strong { font-size:.96em; letter-spacing:normal; white-space:normal; overflow-wrap:anywhere; }
  .book-record span { color:#346967; }
  .book-record .primary { flex:none; }
  @container (max-height:560px) {
    .book-halves { display:flex; }
    .nine[data-secondary] { display:none; }
  }
  @container (max-width:510px) or (max-height:560px) {
    .book-actions { padding-right:var(--golf-card-edge,0); }
    .book-foot { padding-inline:34px; }
  }
  @container (max-width:510px) {
    .score[data-card] { padding:.4em .72em; }
    .score[data-card] svg { display:none; }
    .score[data-card] span::before { letter-spacing:.02em; font-size:8px; }
    .book-actions button { padding:.45em .24em; }
    .book-nav .book-button { padding-inline:.6em; }
    .nine th:first-child { width:14%; padding-left:.35em; }
  }
  @container (max-width:370px) or (max-height:440px) {
    .book { --space:7px; }
    .book-button:not(.book-close) { font-size:.88em; }
    .book-close { width:34px; height:34px; min-height:34px; }
    .book-actions button { min-height:32px; }
    .book-header { padding-block:.4em; }
    .book-title strong { font-size:1.18em; }
    .book-nav { padding-block:.25em; }
    .nine th,.nine td { height:18px; }
    .book-stats { padding:.35em 0; }
    .book-stats strong { font-size:1.17em; }
    .book-icon { width:2.1em; }
  }
  @container (max-width:330px) {
    .score[data-card] { padding:.4em; }
    .nine { font-size:9px; }
  }
`;
