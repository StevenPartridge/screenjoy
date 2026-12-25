const lounge = new URL("../assets/lounge.webp", import.meta.url).href;
const portraits = new URL("../assets/passengers.webp", import.meta.url).href;

export const styles = `
:host{container-type:size;color-scheme:dark;outline-offset:-3px}
canvas,[hidden]{display:none!important}
*{box-sizing:border-box}
.room{
  --gold:#ffda89;--cream:#fff6dc;--ink:#101c24;--text:clamp(12px,min(2.22cqh,2.3cqw),21px);
  --card:min(11.2cqh,14.8cqw);--portrait:min(17.1cqh,19cqw);
  position:absolute;inset:0;overflow:clip;isolation:isolate;
  background:linear-gradient(#040d17a8,transparent 12%,transparent 30%,#08080c99 43%),url("${lounge}") center top / 100% 40% no-repeat,#201215;
  color:var(--cream);font:500 var(--text)/1.28 "DM Sans",system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:0;text-align:left;
}
.room:before,.room:after{position:absolute;content:"";pointer-events:none;z-index:-1}
.room:before{
  top:32%;bottom:-5%;left:-6%;right:-6%;border-radius:50% 50% 0 0 / 20% 20% 0 0;
  background:radial-gradient(ellipse at 51% 40%,#197663,#0c5348 47%,#062f2f 74%,#02181c);
  box-shadow:inset 0 1.1cqh 2cqh #000a,0 -.22cqh #ecbe70,0 -.55cqh #60371d,0 -.84cqh #ffdc86,
    0 -1.1cqh #321a12,0 -1.8cqh 0 #6b3325,0 -2.4cqh #a65e35,0 -2.7cqh #411b14,0 -3cqh #d89b56,0 -3.5cqh #2b1715,0 -4cqh 2cqh #080a0d99;
}
.room:after{
  inset:34% -.7% 9%;border:1px solid #e4c57365;outline:1px solid #dab97944;outline-offset:4px;border-radius:50% / 29%;
  background:repeating-linear-gradient(75deg,#fff1 0,transparent 1px,transparent 3px),repeating-linear-gradient(15deg,#0001 0,transparent 1px,transparent 3px);
  mix-blend-mode:soft-light;
}
button,input{font:inherit;color:inherit;background:none;border:0;padding:0;letter-spacing:inherit}
button{cursor:pointer;touch-action:manipulation;transition:filter .14s,background-color .14s,transform .14s}
button:active:enabled{transform:translateY(1px)}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #ffdd7b;outline-offset:2px}
button:disabled{opacity:.55;cursor:default}
@media(hover:hover){button:enabled:hover{filter:brightness(1.18)}nav button:hover,.topic:enabled:hover,.roster button:enabled:hover,.presets button:hover,.close:hover{background:#ffe4ae22}}
b,strong{font-weight:700}em{font-style:normal}svg{width:1.28em;height:1.28em;flex-shrink:0}
header,nav,nav button,.brand,.pot,.hero,.seats,.actions,footer,.plaque,.wallet strong,.board,.hand,.best,.amount,.presets,.bio,.topic,.roster button{display:flex;align-items:center}
header{position:absolute;inset:0 0 auto;height:9%;min-height:35px;padding:0 2.6%;justify-content:space-between;background:linear-gradient(#081321f7,#091824e8);border-bottom:1px solid #d4a56280}
.brand{gap:.7em;color:var(--gold);white-space:nowrap}
.brand span{font:2.1em/1 Georgia,serif}
.brand b{font:600 1.02em/1 Georgia,serif;text-transform:uppercase;letter-spacing:.16em}
.brand small{border-left:1px solid #ffdf8755;padding-left:1em;font-size:.9em;color:var(--cream)}
nav{gap:.3em}nav button{justify-content:center;min-height:34px;padding:.52em .7em;gap:.46em;border-radius:8px;font-weight:600;font-size:.94em}
nav svg{color:var(--gold)}
.seats{position:absolute;inset:12% 5% auto;justify-content:space-evenly;align-items:flex-start;text-align:center}
.seat{width:32.5%;display:flex;align-items:center;flex-direction:column;border-radius:16px}
.portrait,.face{position:relative;display:block;width:var(--portrait);height:var(--portrait);border-radius:50%;flex-shrink:0}
.face{
  background-image:url("${portraits}");background-size:303% 303%;background-color:#49281b;
  box-shadow:0 0 0 2px #39231a,0 0 0 4px #efbf6d,0 0 0 5px #502a16,0 .55em 1em #000a;
}
.talk,.dealer{display:inline-grid;place-items:center;background:#0f2631;border:1px solid #dbb36b;box-shadow:0 2px 3px #0006;color:var(--gold);border-radius:50%;font-weight:900}
.talk{position:absolute;left:-8%;top:2%;width:29%;height:29%;min-width:21px;min-height:21px}
.talk svg{width:65%;height:65%}
.fresh,.seat:hover .talk{background:var(--gold);color:#392218}
.dealer{width:1.65em;height:1.65em;font:800 .91em/1 system-ui;background:#fff9df;color:#1e2024;border:2px solid #dbc490;vertical-align:middle;letter-spacing:0}
.portrait .dealer{position:absolute;bottom:6%;left:-10%;z-index:1}
.pocket{display:flex;position:absolute;right:-25%;bottom:3%;transform:rotate(9deg)}
.back,.pocket .card{display:block;width:calc(var(--portrait)*.285);height:calc(var(--portrait)*.40);border-radius:10%;transform:rotate(-14deg);box-shadow:0 .15em .4em #0009}
.back+.back,.pocket .card+.card{transform:rotate(6deg);margin-left:-9%}
.back{background:repeating-linear-gradient(45deg,#ffdda685 0 1px,transparent 1px 4px),repeating-linear-gradient(-45deg,#ffdda692 0 1px,#203b68 1px 4px);border:2px solid #fff3d0;outline:1px solid #e8c37f;outline-offset:-4px}
.plaque{
  z-index:1;position:relative;justify-content:center;gap:.7em;margin-top:-.12em;padding:.45em 1.05em;
  max-width:100%;border:1px solid #e2bc77;border-radius:5px 5px 12px 12px;
  background:linear-gradient(#203444,#0a1721);box-shadow:0 3px 0 #462b1c,0 4px 0 #cb9558,0 .45em .7em #011c1aa3;
}
.plaque strong{font:700 1.35em/1.05 Georgia,serif}
.plaque>span{display:flex;align-items:center;gap:.35em;color:var(--gold);font-weight:700}
.action{display:block;min-height:1.5em;margin-top:.62em;font-size:.95em;text-shadow:0 1px 2px #000;font-weight:600}
.seat:is(.won,.thinking) .face{box-shadow:0 0 0 4px #ffef9f,0 0 2em #ffc051}
.seat:is(.won,.thinking) .plaque{background:linear-gradient(#ffe3a2,#dda14e);color:#2c1f15}
.seat:is(.won,.thinking) .plaque>span{color:inherit}
.seat:is(.won,.thinking) .action{color:var(--gold)}
.out .face,.folded{filter:grayscale(.75) brightness(.65)}
.chip{display:inline-block;position:relative;width:1em;height:1em;box-shadow:0 1px #5f331c,0 2px 2px #0006;border-radius:50%;border:1px solid #fbd481;background:repeating-conic-gradient(#f8cf77 0deg 20deg,#a54328 20deg 45deg)}
.chip:after{content:"";position:absolute;inset:16%;background:#eaae4d;border:1px solid #934d20;border-radius:50%}
.stack{display:inline-block;position:relative;width:1.9em;height:1.3em;font-size:1.24em}
.stack .chip{position:absolute;bottom:0;left:0;transform:scaleY(.66);box-shadow:0 2px #8b261a,0 4px #ffcb82,0 7px #842418,0 9px #300a0a}
.stack .chip:first-child{left:.38em;bottom:.47em;background:repeating-conic-gradient(#fbe0a0 0 20deg,#292f54 20deg 45deg);box-shadow:0 3px #0e1938,0 5px #d5b282,0 8px #171735,0 10px #f5bb87,0 15px #181732}
.stack .chip:first-child:after{background:#2b476d;border-color:#c5b185}
.stack .chip:last-child{left:.86em;bottom:.12em}
.pot{position:absolute;inset:40.5% 0 auto;height:6%;justify-content:center;gap:.55em;color:var(--gold);text-shadow:0 2px 2px #031b18}
.pot:before,.pot:after{content:"";width:6%;height:1px;background:#e3c28988;margin:0 .5em}
.pot b{font:700 1.85em/1 Georgia,serif}
.pot>span:nth-child(2),.hero :is(.wallet,.made) small,.bio small{font-weight:750;text-transform:uppercase;font-size:.83em;letter-spacing:.15em}
.board{position:absolute;inset:48% 0 auto;height:16%;justify-content:center;gap:calc(var(--card)*.10)}
.space,.card{display:inline-block;position:relative;width:var(--card);height:calc(var(--card)*1.4);border-radius:9% / 6.43%}
.space{display:grid;place-items:center;border:1.5px solid #f6e2aa47;background:#00271e2b;color:#f4d29255;font-size:calc(var(--card)*.3);box-shadow:inset 0 2px 5px #05292059}
.card{
  background:linear-gradient(125deg,#fffef7 25%,#faf3df 84%,#f7e4c6);
  box-shadow:0 2px 0 #bbab90,0 .13em .36em #0015148c,inset 0 0 0 1px #faf5e9;
  color:#122236;font:bold calc(var(--card)*.32)/1 Georgia,serif;text-align:center
}
.card b{position:absolute;top:5%;left:7%;letter-spacing:-.05em;font:bold 1em/1 Georgia,serif}
.card small{display:block;font-size:.85em;letter-spacing:0}
.card b:last-child{inset:auto 7% 5% auto;transform:rotate(180deg)}
.card i{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);font:1.9em/1 Georgia,serif}
.suit1,.suit2{color:#c02535}
.card.lit{outline:3px solid #ffd273;box-shadow:0 0 .6em #ffd567ac}
.pocket.shown{right:-39%;bottom:8%}
.pocket .card{width:calc(var(--portrait)*.37);height:calc(var(--portrait)*.52);font-size:calc(var(--portrait)*.19)}
.pocket .card.lit{outline-color:#ffdb6c;box-shadow:0 0 .65em #ffbb25}.pocket .card b{width:100%;left:0;top:8%}
.pocket .card b:last-child,.pocket .card i{display:none}
.hero{position:absolute;inset:66% 0 auto;height:19%;justify-content:center;gap:3.5%;text-shadow:0 1px 3px #082c2a}
.hand{--card:min(11.9cqh,19.5cqw);text-shadow:none}
.hand .card:first-child{transform:rotate(-7deg)}
.hand .card:last-child{transform:rotate(7deg);margin-left:-.1em}
.wallet,.made{width:27%;display:grid;gap:.2em}
.wallet{justify-items:end;text-align:right}
.hero :is(.wallet,.made) small{color:#e8d6aa}
.hero strong{font:bold 1.36em/1.1 Georgia,serif}
.wallet strong{gap:.3em;font-size:1.77em}
.wallet .stack{font-size:.82em}
.hero em{color:#d3e4d9;font-size:.96em}
.news{position:absolute;inset:auto 5% 12.5%;z-index:2;background:#13232af5;border:1px solid #c19352;border-radius:6px;padding:.28em .7em;margin:auto;width:fit-content;max-width:90%;text-align:center;font:italic .95em/1.2 Georgia,serif}
footer{position:absolute;inset:auto 0 0;min-height:13.6%;justify-content:space-between;padding:.45em 4%;gap:1em;border-top:1px solid #c4a267;background:linear-gradient(#152934,#08151f);box-shadow:0 -4px 0 #301f16,0 -6px 0 #8b5635,0 -9px 12px #06292185}
.summary{display:grid;gap:.2em;text-align:left}
.summary strong{font:700 1.38em/1.1 Georgia,serif;color:var(--gold)}
.summary span{font-size:.91em;color:#e2e8e6}
.actions{gap:.65em}
.actions button,.confirm,.presets button{font-weight:750;white-space:nowrap;font-size:1.15em;min-height:clamp(40px,7cqh,80px);border-radius:.57em;min-width:min(14cqw,10em);padding:.5em 1.1em;box-shadow:0 3px #071215}
.quiet,.presets button{border:1px solid #829398;background:#1d323e}
.gold{color:#371e0c;background:linear-gradient(#ffe4a0,#edb459);border:1px solid #ffe7b0}
.green{color:#ecfff6;background:linear-gradient(#1d816f,#116555);border:1px solid #77c6ab}
.cover{position:absolute;inset:0;background:#030c15b8;display:grid;place-items:center;z-index:3;backdrop-filter:blur(5px)}
.paper{
  position:relative;max-height:94%;width:min(94%,37em);overflow:auto;overscroll-behavior:contain;scrollbar-color:#a89064 #112735;
  padding:1.7em 1.9em;background:linear-gradient(135deg,#1c3344,#0c1e2b 66%);border:1px solid #c7a56c;box-shadow:0 20px 60px #0007,inset 0 0 0 4px #10202b,inset 0 0 0 5px #b48f564a;
  border-radius:16px;line-height:1.5;font-size:clamp(14px,var(--text),20px)
}
.close{position:sticky;float:right;right:0;top:0;margin:-.4em -.4em 0 0;width:1.7em;height:1.7em;line-height:1;font-size:1.55em;border-radius:50%;background:#162c39;z-index:1;box-shadow:0 0 0 1px #627580}
h2,h3,p,ol,blockquote,dl{margin:0}
h2{font:600 1.9em/1.2 Georgia,serif;color:var(--gold)}
h3{font-weight:650;font-size:1.09em;margin:1.12em 0 .34em;color:#f2dcb3}
p{color:#d0dfe1;margin:.72em 0}
blockquote{margin:.66em 0;line-height:1.44;font:1.28em/1.4 Georgia,serif}
details{border-top:1px solid #d4b87745}
summary{cursor:pointer;padding:.74em 0;font-weight:650;color:var(--gold)}
ol{padding:0 0 .6em 1.55em}li::marker{color:#94b2b9}
dl{display:grid;grid-template-columns:repeat(3,1fr);gap:.8em .45em;border-top:1px solid #d4b87745;margin:.85em 0;padding-top:.65em}
dt,.roster small{color:#bdd3d7;font-size:.87em}
dd{margin:0;color:var(--gold);font-size:1.27em}
.chart{height:5em;display:flex;justify-content:flex-end;align-items:flex-end;gap:3px;background:linear-gradient(transparent 49%,#fff4 50%,transparent 51%)}
.chart span{width:3%;height:var(--bar);margin-bottom:calc(2.5em);background:#72ceb4}
.chart .minus{transform:translateY(100%);background:#f99880}
.best{--card:min(11cqw,4em);gap:4px;margin:1em 0}
.roster button,.topic{width:100%;border-top:1px solid #e0c48a45;gap:.82em;min-height:44px;padding:.7em 0;text-align:left}
.roster button>span+span{display:grid}.roster .face{--portrait:3em;margin:.23em}
.paper em{font-size:.87em;color:var(--gold);margin-left:auto;white-space:nowrap}
.bio{gap:1.2em;margin:1em .2em}
.bio .face{--portrait:5.8em}.bio p{margin:.2em 0}
.backlink{color:var(--gold);padding:.28em 0}
.amount,.presets{gap:.6em;margin:1em 0;justify-content:space-between}
input{accent-color:#f5ca76;min-width:0}
input[type=range]{width:100%;height:40px}
input[type=number]{font-size:1.4em;border:1px solid #b99869;background:#0e1a22;text-align:center;width:5em;padding:.3em;border-radius:.4em}
.presets button{padding:.45em;flex:1;min-width:0;font-size:1em}
.confirm{width:100%}
@container (max-width:650px){
  nav span{display:none}nav{gap:0}nav button{width:3.1em}
  .brand b{font-size:.92em;letter-spacing:.1em}
  .seats{left:1%;right:1%}.plaque{gap:.42em;padding:.53em .7em}
  .plaque strong{font-size:1.2em}
  .actions button{font-size:1.15em;padding:.5em .88em}
  .hero :is(.wallet,.made) small{letter-spacing:.06em}
}
@container (max-width:520px){
  .room{background-size:auto,auto 40%,auto;--text:clamp(12px,3.45cqw,16px)}
  .brand{gap:.35em}.brand b{display:none}.brand small{border:none;padding:0}
  .room:before{top:28%;border-top-left-radius:50% 14%;border-top-right-radius:50% 14%}
  .seats{top:13%}.plaque{flex-direction:column;gap:0;padding:.25em 0;width:86%}
  .plaque strong{font-size:1.13em}.plaque>span{font-size:.91em}
  .pocket{right:-19%}.pocket.shown{right:-26%}
  .action{font-size:.9em;margin-top:.58em;max-width:100%;line-height:1.12}
  .action:not(:empty){background:#072f2fe8;padding:.18em .45em;border-radius:4px}
  .hero{gap:3%;top:64.5%;height:16%}.hand{--card:min(10cqh,19cqw)}.wallet,.made{width:24%}
  .hero strong{font-size:1.06em}.wallet strong{font-size:1.38em}.wallet .stack{display:none}
  .hero :is(.wallet,.made) small{font-size:.75em}.hero em{font-size:.87em}
  .news{bottom:16.7%;font-size:.84em;padding:.2em .45em}
  footer{min-height:18%;padding:.4em 3% .6em;flex-direction:column;gap:.38em;justify-content:center}
  .summary{display:flex;align-items:center;gap:.6em;line-height:1.12}.summary strong{flex-shrink:0}.summary strong{font-size:1.12em}
  .summary span{font-size:.88em}.actions{width:100%}.actions button{flex:1;font-size:1.12em;padding:.45em .5em}
  .paper{padding:1.15em}.paper h2{font-size:1.6em}.bio .face{--portrait:4.25em}.bio{gap:.8em}
}
@container (max-height:460px){
  .room{--portrait:min(15cqh,18cqw);--text:clamp(10px,2.95cqh,13px)}
  header{min-height:0;height:10%}nav button{min-height:0;padding:.3em .6em}
  .seats{top:13%}.plaque{padding:.25em .5em;flex-direction:row;gap:.4em;width:auto}
  .action{font-size:.9em}.hero strong,.summary strong{font-size:1.17em}
  .actions button{min-height:32px;padding:.38em .72em}
  .news{bottom:11.5%}.hero em{display:none}
  .pocket.shown{right:-53%}.pocket .card{font-size:calc(var(--portrait)*.23);width:calc(var(--portrait)*.46);height:calc(var(--portrait)*.59)}
}
@container (max-height:460px) and (max-width:520px){
  .plaque .chip,.actions button span,.summary span{display:none}
  .hero{top:65%}.news{bottom:15%}.actions button{min-height:26px}
}
@container (max-height:360px){
  .room{--portrait:14cqh;--text:clamp(10px,3cqh,12px)}
  .room:before{top:30%}
  .action{margin-top:.56em}.plaque{font-size:.95em}.talk{min-width:15px;min-height:15px}
  .pot{top:40%}.board{top:47%}.hero{top:64.5%}
  .hand{--card:10.7cqh}
  header{height:10%}footer{min-height:15%;padding:.35em 3%}
  .news{display:none}.actions button{min-height:28px;padding:.4em .7em}
}
@container (max-height:360px) and (max-width:520px){
  footer{flex-direction:row;min-height:16%;gap:.4em}
  .actions{width:auto;gap:.35em}.summary strong{flex-shrink:1}
  .actions button{min-width:5.6em}
}
@container (max-height:280px){
  .plaque{padding:.15em .4em;font-size:.9em}.action{font-size:.82em}
  .hero small{display:none}.hero{top:64%}.pot{top:41%}.stack{font-size:1em}
  .actions button{min-height:24px}.room{--portrait:13cqh}
}
`;
