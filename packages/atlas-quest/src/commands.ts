// The chart owns the coloured rails. Keep the command bank inside the
// open portion of each sweep, using the same proportions as drawBridge.
export const commands: string = `
  canvas:has(~ .lcars) { image-rendering:auto }
  .lcars {
    border:0; border-radius:0; box-shadow:none; background:none; text-shadow:none;
    color:#fff6e9; font:700 clamp(14px,min(3.15cqh,1.87cqw),38px)/1.15 Arial,Helvetica,sans-serif
  }
  .panel.lcars {
    inset:64% 1.4% 5.5% 12%; width:auto; max-height:none;
    padding:0; transform:none; text-align:left; --space:clamp(5px,1.1cqh,14px);
  }
  .lcars::before,.lcars::after,.lcars .corner,.lcars .title::before,.lcars .title::after { display:none }
  .lcars .page {
    display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);
    grid-template-areas:"title keys" "prompt keys" "tools keys" "note note" "session session";
    align-content:safe center; column-gap:2.6%; height:100%; padding:4px; box-sizing:border-box;
    scrollbar-color:#bd9aeb #100e1c; overflow-wrap:anywhere
  }
  .lcars .title {
    grid-area:title; display:block; color:#ffb268; margin:0;
    font:700 max(14px,1em)/1.08 Arial,Helvetica,sans-serif; letter-spacing:0;
    transform:scaleX(.62); transform-origin:left; width:160%;
  }
  .lcars .question {
    grid-area:prompt; font:bold 1.17em/1.09 Arial,Helvetica,sans-serif;
    letter-spacing:-.015em; text-wrap:pretty; margin:var(--space) 0;
    transform-origin:left; transform:scaleX(.84); width:119%;
  }
  .lcars .grid { grid-area:keys; align-self:stretch; gap:var(--space); grid-auto-rows:1fr }
  .lcars button,.visit.lcars {
    border:none; color:#080511; background:#ffbb88; box-shadow:none; text-shadow:none;
    border-radius:100px; padding:.28em .8em; font-weight:bold
  }
  .lcars .answer {
    --key:#ffb878; color:#060308; background:var(--key); padding:.24em .65em .24em 0;
    gap:0; line-height:1.09; font-size:1em; border-radius:1.85em .22em .22em 1.85em;
    min-height:max(36px,2.55em); letter-spacing:-.015em
  }
  .lcars .answer:nth-child(2) { --key:#c4a0ec }
  .lcars .answer:nth-child(3) { --key:#969eff }
  .lcars .answer:nth-child(4) { --key:#ff9488 }
  .lcars .answer b {
    display:grid; place-items:center; font-weight:700; font-size:1.4em; width:2em; padding:0; margin:0 -.27em;
    height:1.25em; border:0; border-right:.14em solid; color:inherit; transform:scaleX(.56)
  }
  .lcars .answer span { display:block; min-width:0; flex:1; padding-left:.22em;
    transform-origin:left; transform:scaleX(.88); margin-right:-12%; text-wrap:balance }
  .lcars .answer[aria-disabled=true] {
    background:#301624; color:#ffb097; text-decoration:line-through; box-shadow:inset 0 0 0 2px #9b5361
  }
  .lcars .tools { grid-area:tools; margin:0; justify-content:flex-start; gap:.5em; font-size:max(13px,.77em) }
  .lcars .hint,.lcars .ratings button {
    color:#c9b9fd; background:none; text-decoration:none; min-height:max(32px,2.18em);
    padding:.2em .5em; min-width:2em; font-size:inherit
  }
  .lcars .hint { color:#ffbc82; padding-inline:.85em; box-shadow:inset 0 0 0 2px }
  .lcars .ratings { font-size:inherit; gap:1px }
  .lcars .ratings .export { background:none; color:#c9b9fd }
  .lcars .ratings button[aria-pressed=true] { background:#b9a5ff; color:#000 }
  .lcars .retry,.lcars .session { color:#ffa298 }
  .lcars .session { grid-area:session }
  .lcars .note { grid-area:note; color:#a7dcff; margin:0; font-size:max(14px,.88em) }
  .lcars .explain[hidden] + .note { margin:var(--space) 0 0 }
  .lcars.accepted .page { grid-template-areas:"title info" "prompt info" "note pass" "tools pass" "session session" }
  .lcars.accepted .title { color:#90eaff }
  .lcars.accepted .note { font-size:max(13px,.8em); margin:0 0 .25em }
  .lcars .explain { grid-area:info; font-weight:500; color:#fff0dd; font-size:1em; margin:0 0 var(--space) }
  .lcars .pass { grid-area:pass; width:100%; min-height:max(40px,2.3em); background:#91ddff; align-self:center }
  .lcars button:enabled:hover:not([aria-disabled=true]),.visit.lcars:hover { background:#fff3d8; color:black }
  .lcars button:focus-visible,.visit.lcars:focus-visible { outline:2px solid white; outline-offset:2px }
  .visit.lcars { bottom:14% }
  .panel.lcars:not([data-bank=bank]) {
    inset:47% 2% 5% 10.5%; font-size:clamp(14px,min(3.2cqh,4.6cqw),31px);
    --space:clamp(5px,min(1.2cqh,1.85cqw),14px);
    & .page,&.accepted .page {
      grid-template-columns:minmax(0,1fr);
      grid-template-areas:"title" "prompt" "keys" "info" "note" "pass" "tools" "session";
      overflow-x:hidden
    }
    & .question { font-size:1.16em; line-height:1.1 }
    & .tools { justify-content:space-between; margin-top:var(--space); gap:3px }
    & .grid { align-self:center }
    & .answer { min-height:max(39px,2.77em) }
    &.accepted .note { margin-bottom:var(--space) }
    &.accepted .tools { justify-content:flex-end }
    & .ratings button { min-width:32px }
    & .hint { padding-inline:.66em }
    & .retry { order:1 }
  }
  .panel.lcars[data-bank=phone] {
    top:52%; font-size:clamp(15px,min(2.3cqh,4.7cqw),30px);
    & .answer { min-height:3.12em }
    & .tools,& .ratings { font-size:max(14px,.83em) }
    & .tools button { min-height:42px }
  }
  .panel.lcars[data-bank=side] {
    inset:12% 1.6% 9% 60%; font-size:clamp(14px,min(4.8cqh,2.06cqw),37px)
  }
  .panel.lcars[data-bank=phone] .extended .answer span,
  .panel.lcars[data-bank=side] .extended .answer span {
    transform:scaleX(.71); margin-right:-26%; font-size:.94em
  }
  .visit.lcars[data-bank=side] { left:79%; bottom:42% }
  @container (height < 490px) or (width < 370px) {
    .panel.lcars[data-bank=stack] { inset:45.5% 1.2% 3.5% 9% }
    .panel.lcars[data-bank=side] { inset:9% 1% 6% 58% }
    .panel.lcars[data-bank] { --space:5px }
    .lcars .answer { min-height:34px; padding-right:.42em; font-size:max(13px,.93em) }
    .panel.lcars[data-bank=bank] { bottom:4.7% }
    .lcars .question { font-size:1.1em }
    .lcars .ratings button,.lcars .hint { min-height:30px; padding:.2em .4em }
    .lcars .tools { gap:2px }
    .panel.lcars .page { padding-block:3px }
    .panel.lcars:not([data-bank=bank]) .answer { min-height:35px }
    .panel.lcars:not([data-bank=bank]) .question { font-size:1.08em }
    .panel.lcars .pass { min-height:35px }
    .panel.lcars .note { font-size:13px }
    .lcars .ratings { gap:0 }
    .panel.lcars[data-bank=side] .extended .answer span { transform:scaleX(.64); margin-right:-32%; font-size:1em }
    .panel.lcars[data-bank=side] .extended .answer b { font-size:1.18em }
  }
`;
