export const captions: string = `
  .comic {
    --ink:#171411;
    color:var(--ink); background:#fffae9; font-family:Arial,Helvetica,sans-serif;
    border-radius:0; border:clamp(3px,0.35cqw,6px) solid var(--ink); box-shadow:0.28em 0.33em var(--ink);
    font-weight:600; text-shadow:none
  }
  .visit.comic { background:#ffcf19; text-transform:uppercase; font-weight:900; font-style:italic; transform:translateX(-50%) rotate(-2deg) }
  .panel.comic {
    --space:clamp(8px,min(2.6cqh,1.52cqw),25px);
    width:min(39%,680px); bottom:54%; right:22%; max-height:81%; padding:0;
    font-size:clamp(14px,min(3.2cqh,1.45cqw),25px); line-height:1.21; transform:translate(50%,50%) rotate(-2deg)
  }
  .comic::before,.comic::after,.comic .corner,.comic .title::before,.comic .title::after { display:none }
  .comic .page { padding:var(--space); scrollbar-color:var(--ink) #ffda38 }
  .comic .title {
    color:white; background:#d62117; border:2px solid var(--ink); width:fit-content; margin:auto;
    font:800 max(11px,0.72em)/1.12 Arial,sans-serif; letter-spacing:0.065em; padding:0.48em 0.76em
  }
  .comic .question {
    font:italic 900 1.27em/1.08 "Arial Black","Helvetica Neue",Arial,sans-serif; letter-spacing:-0.01em;
    -webkit-text-stroke:0.025em; text-transform:uppercase; overflow-wrap:anywhere; text-wrap:balance
  }
  .comic button {
    background:#ffcf19; border:2px solid var(--ink); border-radius:0; box-shadow:0.12em 0.15em var(--ink);
    text-shadow:none; color:var(--ink); font-weight:bold
  }
  .comic .answer { min-height:max(38px,2.62em) }
  .comic .answer b { font-weight:900; color:inherit; padding:0; border:none; width:auto }
  .comic .pass { font:italic 900 1.09em "Arial Black",Arial,sans-serif; text-transform:uppercase; padding:0.5em 0.72em }
  .comic .hint,.comic .ratings button { background:none; border:0; box-shadow:none }
  .comic .explain,.comic .note { color:var(--ink); font-weight:500 }
  .comic .retry,.comic .session { color:#a3130e }
  .comic .answer[aria-disabled=true] { color:#8a180d; background:#ffded0; box-shadow:none }
  .comic button:enabled:hover:not([aria-disabled=true]),.comic .ratings button[aria-pressed=true] { background:#54c9e8; color:#111 }
  .comic button:focus-visible { outline:3px solid #0265aa; outline-offset:2px }
  @container (width < 980px) and (aspect-ratio >= 6/5) {
    .panel.comic { width:43%; right:24%; --space:9px; bottom:51%; max-height:88% }
    .comic .question { font-size:1.12em }
  }
  @container (aspect-ratio < 6/5) or (width < 600px) {
    .panel.comic {
      width:min(93%,680px); right:50%; bottom:3%; max-height:57%;
      transform:translateX(50%) rotate(-1.4deg); font-size:clamp(14px,min(2.7cqh,4.15cqw),22px);
      --space:clamp(8px,min(2.2cqh,4cqw),20px)
    }
    .comic .answer { min-height:max(40px,2.6em) }
    .comic .question { font-size:1.17em }
  }
  @container (height < 520px) {
    .panel.comic { --space:7px; font-size:14px }
    .comic .title { font-size:10px; padding:3px 8px }
    .comic .question { font-size:1.04em; line-height:1.05; margin:6px 0 }
    .comic .answer { min-height:32px; padding:0.3em; font-size:13px }
    .comic .tools { margin-top:3px }
    .comic .ratings button { min-height:29px }
    .comic .grid { gap:5px }
    .comic .long .answer { min-height:27px; padding-block:0.12em }
    .comic .page { padding:7px 10px 5px }
    .comic .pass { min-height:33px }
    .comic .explain { margin-bottom:5px }
  }
  @container (height < 520px) and ((aspect-ratio < 6/5) or (width < 600px)) {
    .panel.comic { max-height:60%; bottom:2.4%; width:94%; transform:translateX(50%) rotate(-0.85deg) }
  }
`;
