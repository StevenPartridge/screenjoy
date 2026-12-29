const hearth = new URL("../../assets/tavern/hearth.webp", import.meta.url).href;
const regulars = new URL("../../assets/tavern/regulars.webp", import.meta.url).href;
const faces = [
  ["ScreenjoyTavern", new URL("../../assets/tavern/jersey-10.woff2", import.meta.url).href],
  ["ScreenjoyCrown", new URL("../../assets/tavern/jacquard-24.woff2", import.meta.url).href],
  ["ScreenjoyReader", new URL("../../assets/tavern/ibm-plex-sans.woff2", import.meta.url).href],
];

const installed = new WeakSet<Document>();
export function installFonts() {
  if (typeof FontFace === "undefined" || !document.fonts || installed.has(document)) return;
  installed.add(document);
  for (const [name, url] of faces) {
    document.fonts.add(new FontFace(name, 'url("' + url + '")', { display: "swap" }));
  }
}

export const styles = `
:host{container-type:size;color-scheme:dark;outline:none}
canvas,[hidden]{display:none!important}
*{box-sizing:border-box}
.room{
  --gold:#ffda57;--cream:#ffefbe;--bevel:#a86b34;--shade:0 2px #160a03,1px 0 #160a03,-1px 0 #160a03;
  --wood:repeating-linear-gradient(177deg,#12070322 0 1px,transparent 1px 6px,#e6924720 6px 8px,transparent 8px 13px),linear-gradient(#663b21,#462716 24%,#331d12 65%,#26140e);
  position:absolute;inset:0;overflow:hidden;isolation:isolate;color:var(--cream);text-align:left;
  font:400 clamp(15px,min(3.2cqh,2.1cqw),36px)/1 ScreenjoyTavern,monospace;letter-spacing:0;
  text-shadow:var(--shade);user-select:none;-webkit-user-select:none;background:#241611;
}
.play{position:absolute;inset:0;display:grid;grid-template-rows:8.5% 1fr 11.25%}
b,strong,em,i,small,input,button,output{font:inherit;color:inherit}
button{cursor:pointer;border:none;margin:0;padding:0;background:none;outline:none;text-shadow:inherit;line-height:1;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button:not(:disabled):hover{filter:brightness(1.19)}
button:not(:disabled):active{translate:0 2px;filter:brightness(.92)}
button:disabled{cursor:default}
button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #fff49b;outline-offset:3px}
svg{display:block;flex:none;width:1.25em;height:1.25em;pointer-events:none}
.coins{display:inline-block;flex:none;width:1.53em;aspect-ratio:3/2;vertical-align:middle}
.coins svg{width:100%;height:100%}
header,footer{
 position:relative;display:flex;align-items:center;justify-content:space-between;gap:1.3cqw;z-index:1;
 background:var(--wood);padding:0 2.5cqw;
}
header{box-shadow:inset 0 2px #8f5f35,inset 0 -2px #170d09,inset 0 -4px #9b6931,inset 0 -7px #48270f,0 3px 12px #1209019c;padding-bottom:.4cqh}
.brand,.info,nav,nav button,.actions,.actions button,.pot,.plaque,.plaque>span,.hero,.wallet strong,.purse,.stake,.amount,.presets{display:flex;align-items:center}
.brand{white-space:nowrap;gap:.32em;color:#ffd462;font:400 min(5.95cqh,4cqw)/1 ScreenjoyCrown,serif;text-shadow:0 3px #5b1b07,0 5px #190b05,2px 0 #190b05,-2px 0 #190b05}
.brand svg{width:1em;height:1em;rotate:-8deg;filter:drop-shadow(0 3px #211004)}
.info{gap:1em;color:#dfbc86;white-space:nowrap;font-size:.96em}
.info strong{color:#ffecba;border-right:2px solid #895532;padding-right:1em}
nav,.actions{gap:.56em}
nav button,.actions button,.presets button,.gold,.close{
 --top:#73432b;--bottom:#452313;--edge:#9b6439;--light:#aa7245;--shadow:#291207;
 position:relative;justify-content:center;gap:.36em;
 border:2px solid #180c06;border-radius:5px;
 background:linear-gradient(180deg,var(--top),var(--bottom));
 box-shadow:inset 0 -4px 0 var(--shadow),inset 0 3px 0 var(--light),inset 3px 0 var(--edge),inset -3px 0 var(--edge),0 2px #0a0603,0 0 0 1px #96623977;
 text-shadow:var(--shade);
}
nav button{padding:0 .63em;min-width:2em;height:min(5.7cqh,3.8cqw);font-size:.92em;white-space:nowrap}
nav button:has(span){padding-left:.5em}
nav button:not(:has(span)){padding:0;width:min(5.7cqh,3.8cqw)}
.field{position:relative;container-type:size;background:url("${hearth}") center/100% 100% no-repeat;overflow:clip}
.seats{position:absolute;inset:0 11% auto;display:flex;justify-content:space-evenly;height:43%}
.seat{width:33.33%;position:relative;display:flex;align-items:center;flex-direction:column;justify-content:flex-end;outline-offset:-4px}
.portrait{position:relative;width:min(29cqh,22cqw);aspect-ratio:1;margin-bottom:-3%;flex:none;pointer-events:none}
.face{display:block;aspect-ratio:1;background:url("${regulars}") no-repeat;background-size:303% 309%;image-rendering:pixelated;filter:drop-shadow(0 2px 2px #170800bb)}
.portrait .face{width:100%;position:absolute;inset:0;transform-origin:bottom center;transition:transform .14s ease}
.talk{position:absolute;font-size:min(4.85cqh,3.45cqw);right:-5%;top:8%;filter:grayscale(.95) brightness(.86) drop-shadow(0 2px #271403)}
.talk.fresh{filter:drop-shadow(0 2px #271403)}
.seat:hover .face{transform:scale(1.035)}
.seat:hover .talk{rotate:-8deg}
.dealer{
 display:inline-grid;place-items:center;width:1.12em;height:1.12em;border-radius:50%;background:#f8e3a4;color:#2f1c0e;
 text-shadow:none;border:2px solid #271005;box-shadow:inset 0 0 0 .06em #98622b,0 .07em #1e1004,0 .13em .16em #1c0d0c88;
}
.portrait .dealer{font-size:min(5.5cqh,3.7cqw);position:absolute;left:-10%;bottom:15%}
.pocket{display:flex;position:absolute;bottom:8%;right:-13%;font-size:min(6.4cqh,4.2cqw)}
.pocket>*:first-child{rotate:-12deg}
.pocket>*:last-child{rotate:10deg;translate:0 .05em;margin-left:-.26em}
.back{
 display:block;width:.73em;height:1.03em;border:2px solid #1c0e06;border-radius:10%;
 background:repeating-linear-gradient(45deg,transparent 0 4px,#ffc25399 4px 5px),repeating-linear-gradient(-45deg,transparent 0 4px,#ffc25399 4px 5px),#84271c;
 box-shadow:inset 0 0 0 .055em #ffda93,inset 0 0 0 .088em #8b3f1e,0 2px 3px #1d0b07;
}
.pocket.shown{font-size:min(10cqh,6.55cqw);bottom:7%;right:-22%}
.pocket.shown .card{font-size:inherit}
.pocket.shown .card+.card{margin-left:-.11em}
.plaque{
 z-index:1;min-width:72%;max-width:98%;position:relative;flex:none;height:7.3cqh;justify-content:center;gap:.48em;
 padding:0 .8em;background:var(--wood);border:2px solid #1d0c05;border-radius:5px;
 box-shadow:inset 0 2px #e3a74d,inset 0 -3px #754116,inset 0 0 0 2px #a35f21,0 2px #1f1007,0 4px 6px #100404a1;
 font-size:min(4.05cqh,2.1cqw);white-space:nowrap;
}
.plaque strong{color:#ffedc9}
.plaque>span{gap:.18em;color:var(--gold)}
.plaque:before,.plaque:after{content:'';position:absolute;top:42%;left:.24em;width:.16em;height:.16em;background:#eda941;box-shadow:0 1px #270e04}
.plaque:after{left:auto;right:.24em}
.action{height:5.4cqh;display:grid;place-items:center;color:#f3ddaa;font-size:min(3.85cqh,2.3cqw);white-space:nowrap}
.thinking .plaque,.won .plaque{box-shadow:inset 0 0 0 2px #ffe98a,0 0 0 2px #d19512,0 0 21px #ffdd4c99}
.thinking .action,.won .action{color:#fff973}
.out .face,.out .plaque{filter:grayscale(.72) brightness(.68)}
.out .action{color:#c3c2a3}
.pot{position:absolute;inset:43.7% 0 auto;justify-content:center;gap:.29em;height:8.2%;font-size:min(5cqh,4.4cqw);color:#f9eac4}
.pot b{color:var(--gold);font-size:1.21em}
.pot .coins{width:2.34em;filter:drop-shadow(0 3px 2px #0007);margin-right:-.13em}
.pot.paid .coins{display:none}
.pot:before,.pot:after{content:"";width:min(16cqh,15cqw);height:2px;background:linear-gradient(90deg,transparent,#bd8c3d 90%,transparent);margin:0 .24em}
.pot:after{scale:-1 1}
.board,.best,.hand{display:flex;align-items:center;justify-content:center}
.board{position:absolute;inset:53% 0 auto;height:18%;gap:.079em;font-size:min(17.7cqh,18.5cqw)}
.card,.space{width:.724em;height:1em;position:relative;display:inline-grid;flex:none;place-items:center;border-radius:.06em}
.space{background:#02170fb0;box-shadow:inset 0 2px 3px #00100abd,inset 0 0 0 2px #90733999,0 1px #d0ae563b}
.space:before{content:'';position:absolute;inset:.053em;border:1px solid #a081412f;border-radius:.02em}
.space i,.space i:before{display:block;width:.142em;height:.142em;rotate:45deg;border:2px solid #c09e5280}
.space i:before{content:'';width:56%;height:56%;background:#c09e5266;border:0;rotate:0deg;margin:22%}
.card{
 color:#1f2021;text-shadow:none;background:radial-gradient(ellipse at 43% 35%,#fffdf2 20%,#fff0c9 75%,#e7bd7c);
 box-shadow:inset 0 0 0 .016em #301809,inset 0 0 0 .035em #ffedb1,inset 0 0 0 .045em #c9985d,0 .029em #753c18,0 .044em #190d07,0 .066em .05em #0a0a0aa3
}
.card.suit1,.card.suit2{color:#b32014}
.card b{display:flex;flex-direction:column;align-items:center;min-width:.51em;font:400 .3em/.72 ScreenjoyTavern,monospace;position:absolute;left:.2em;top:.19em}
.card b svg{width:.45em;height:.45em}
.card b:last-child{inset:auto .2em .19em auto;rotate:180deg}
.card i svg{width:.28em;height:.28em}
.lit{outline:.027em solid #ffde48;box-shadow:0 0 .17em #ffdf43,inset 0 0 0 .025em #b17914}
.hero{position:absolute;inset:74% 0 auto;height:23%;justify-content:center;gap:min(5cqh,5cqw)}
.hand{font-size:min(21.25cqh,23cqw);gap:.013em}
.hand .card:first-child{rotate:-5deg}
.hand .card:last-child{rotate:5deg}
.hand.folded{filter:brightness(.65) grayscale(.7)}
.made,.wallet{font-size:min(3.9cqh,2.9cqw);width:min(30cqh,23cqw);display:flex;flex-direction:column;gap:.15em}
.wallet{text-align:right;align-items:flex-end}
.hero small{color:#f0d7a0;display:flex;align-items:center;gap:.3em}
.hero strong{font-size:1.35em;white-space:nowrap}
.wallet strong{color:var(--gold);gap:.18em}
.wallet .coins{width:1.92em;filter:drop-shadow(0 2px 1px #0007)}
.hero em{font-size:.92em;color:#b9ceaa}
.hero .dealer{position:absolute;translate:-135% 0}
.toss{position:absolute;pointer-events:none;z-index:3;translate:-50% -50%;font-size:5cqh;filter:drop-shadow(0 .22em .11em #0008)}
.payout{
 position:absolute;top:0;left:0;z-index:3;pointer-events:none;translate:-50% -50%;opacity:0;
 width:clamp(12px,min(3.1cqh,4.2cqw),44px);filter:drop-shadow(0 2px 1px #260e06aa)
}
.payout svg{width:100%;height:auto}
.payout.shine:after{
 content:"";position:absolute;top:-35%;right:0;width:42%;aspect-ratio:1;background:#fffde0;
 clip-path:polygon(40% 0,60% 0,65% 35%,100% 40%,100% 60%,65% 65%,60% 100%,40% 100%,35% 65%,0 60%,0 40%,35% 35%)
}
footer{padding-top:.65cqh;box-shadow:inset 0 2px #190a02,inset 0 5px #b17734,inset 0 8px #492510,inset 0 10px #291004,0 -5px 13px #13050060}
footer [role=status]{color:var(--gold);font-size:1.24em;white-space:nowrap}
.summary{display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:.07em;white-space:normal}
.summary span{font-size:.72em;color:#ead4a5}
.news{max-width:38%;font-size:.88em;color:#ffe7b6;text-align:center;line-height:1.12;text-wrap:balance}
.actions button,.gold{padding:0 .66em;height:7.4cqh;font-size:1.29em;min-width:12.6cqw;white-space:nowrap;color:#fff3c9}
.actions button:before,.actions button:after,.gold.confirm:after,.gold.confirm:before{content:'';width:.1em;height:.1em;position:absolute;top:45%;left:.2em;background:var(--light);box-shadow:0 2px var(--shadow)}
.actions button:after,.gold.confirm:after{left:auto;right:.2em}
.actions button.rust{--top:#ac4427;--bottom:#772516;--edge:#bc5433;--light:#e87847;--shadow:#44100a;min-width:10cqw}
.actions button.green{--top:#548238;--bottom:#2f541c;--edge:#689448;--light:#96b751;--shadow:#1a320d;min-width:15cqw}
.actions button.gold,.gold{--top:#ffd664;--bottom:#db8620;--edge:#ecac3e;--light:#fff091;--shadow:#8d460d;color:#391e0c;text-shadow:0 1px #ffe79b}
.actions button[data-go=deal]{min-width:19cqw}
.room button[data-hold]{
 display:flex;align-items:center;justify-content:center;flex-direction:column;gap:0;line-height:.85;
 touch-action:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none;isolation:isolate
}
.room .hold{font-size:.65em;line-height:.96;pointer-events:none;color:#ffea90}
.room .gold .hold{color:#612508}
.hold i{
 position:absolute;inset:3px 3px 4px;background:linear-gradient(#fff9c166,#ffdf4566);
 transform:scaleX(0);transform-origin:left;border-right:5px solid #fff6ab;z-index:-1
}
.gold .hold i{background:linear-gradient(#fffbd9be,#ffdf46b3)}
.paper .weighted{
 display:flex;gap:.5em;align-items:center;justify-content:space-between;width:100%;
 margin:.6em 0 0;font:400 1.42em/1 ScreenjoyTavern;color:#622c13
}
.weighted span{display:flex;align-items:center;justify-content:space-between;gap:.3em;padding:.14em .34em;
 min-width:3.05em;border:2px solid #48230b;background:#674127;box-shadow:inset 0 2px #29110677;color:#ffe3a6;border-radius:5px}
.weighted span:before{content:"";width:.69em;height:.69em;background:#d4af73;box-shadow:inset 0 2px #ffe7b8,0 2px #1e150c}
.weighted[aria-checked=true] span{background:#37622a;color:#fff6be;flex-direction:row-reverse}
.weighted[aria-checked=true] span:before{background:#ffcc4e}
/* Journals, conversations and the coin counter */
.cover{position:absolute;inset:0;z-index:6;background:#100905ba;display:grid;place-items:center}
.paper{
 position:relative;overflow:auto;overscroll-behavior:contain;scrollbar-color:#8a5324 #d4ad69;
 width:min(94%,42em);max-height:92%;padding:1.65em 2em;
 border:4px solid #542b14;outline:2px solid #bd8437;
 background:repeating-linear-gradient(2deg,#bd7e3611 0 1px,transparent 1px 5px),radial-gradient(ellipse at center,#fae4ab,#e6c486 77%,#c99750);
 box-shadow:0 0 0 5px #200f07,0 18px 64px #000a,inset 0 0 0 2px #ffd885,inset 0 0 0 5px #9d672a,inset 0 0 24px 2px #73291088;
 color:#392317;text-shadow:none;font:400 clamp(15px,min(2.16cqh,1.52cqw),24px)/1.38 ScreenjoyReader,sans-serif;
 user-select:text;-webkit-user-select:text;overflow-wrap:anywhere;
}
.paper button:focus-visible,.paper a:focus-visible,.paper input:focus-visible{outline:2px solid #205281;outline-offset:1px}
.paper h2,.paper h3,.close,.backlink,.paper .topic,.roster button,.purse,.guide,.paper dd,.presets button,.confirm,.stake,.paper summary,.paper input{font:400 1.52em/1 ScreenjoyTavern,monospace}
.paper h2{font-size:2.42em;color:#7a2915;margin:0 .75em .25em 0;text-shadow:0 1px #fff2bf}
.paper h3{font-size:1.67em;color:#722a18;margin:.76em 0 .35em;border-bottom:2px solid #92643477;padding-bottom:.12em}
.paper p{margin:.52em 0}
.paper a,.backlink{color:#194276;cursor:pointer}
.paper a:hover,.backlink:hover{color:#812316}
.paper a{font-weight:bold;text-decoration:underline;white-space:nowrap}
.paper .close{
 --top:#aa422a;--bottom:#702217;--light:#e17d48;--edge:#b65131;--shadow:#521505;
 float:right;position:sticky;top:0;display:grid;place-items:center;font-size:2em;line-height:.9;
 width:1.18em;height:1.18em;z-index:1;color:#ffdda0;margin:-.33em -.55em .16em .15em
}
.paper blockquote{background:#81461913;margin:.7em 0;padding:.68em 1em;border-block:1px solid #92560e55;font-size:1.07em;text-align:center;color:#36190d}
.bio{display:flex;align-items:center;gap:1em;margin:.6em 0}
.bio .face{width:6.8em;flex:none}
.bio h2,.bio p{margin:0}
.bio small{color:#7a421c}
.roster{display:grid;gap:5px;margin-top:.9em}
.roster button,.topic{
 width:100%;background:#97591b12;display:flex;align-items:center;gap:.55em;
 padding:.25em .55em;text-align:left;color:#1b4172;border:1px solid #86501955;
 box-shadow:inset 0 1px #ffe8a8aa;
}
.roster .face{width:1.9em;flex:none}
.roster button:hover:not(:disabled),.paper button.topic:hover:not(:disabled){background:#fff1af;color:#7a2810;filter:none}
.roster small{display:block;font-size:.76em;color:#633911}
.paper button:disabled:not(.confirm){color:#785133;background:#8246010a}
.roster :disabled .face{filter:sepia(.72) brightness(.69)}
.roster em,.topic em{flex:none;color:#7e3812;margin-left:auto;font-size:.87em}
.roster button:not(:disabled) em,.topic:enabled em{color:#356111}
.paper .topic{padding:.38em .55em;margin:.2em 0}
.paper dl{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:.4em 0}
.paper dl div{box-shadow:inset 0 0 0 1px #a1733699;background:#94652e16;padding:.45em .18em;display:grid;justify-items:center;align-items:end;text-align:center}
.paper dt{font-size:.87em}
.paper dd{color:#622c13;margin:.08em 0 0;font-size:1.7em}
.chart{display:flex;position:relative;justify-content:center;gap:3px;height:6.4em;background:linear-gradient(transparent 49%,#9b6d36 49% 51%,transparent 51%)}
.chart span{height:var(--bar);background:#447630;flex:1;position:relative;top:calc(50% - var(--bar));max-width:1.2em}
.chart .minus{top:50%;background:#9c3122}
.best{font-size:min(8em,21cqw);gap:.08em}
.paper summary{cursor:pointer;padding:.36em 0;color:#213f64;border-bottom:1px solid #84552677}
.paper ol{padding-left:1.62em}
.paper ol li{padding-left:.38em}
.paper li::marker{color:#885130}
.purse,.stake{font-size:2.42em;color:#5a3217;justify-content:center;gap:.32em}
.guide{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:.6em}
.guide>div{display:grid;justify-items:center;padding:.42em 0;background:#71331018;border:1px solid #a17538}
.guide .coins{width:2.72em;margin-bottom:.18em}
.guide .current{box-shadow:inset 0 0 0 2px #457230;background:#70883224}
.paper:has(.amount){width:min(92%,32em)}
.bet-stack{display:grid;place-items:center;width:3.36em;height:2.42em}
.bet-stack .coins{width:100%;filter:drop-shadow(0 3px 1px #83511466)}
.stake output{min-width:3em}
.amount{gap:.8em}
.amount input{min-width:0;accent-color:#7a2714;cursor:pointer}
.amount input[type=number]{color:#ffe881;cursor:text;width:3.7em;text-align:center;padding:.16em;background:#402615;border:2px solid #683413;box-shadow:inset 0 2px 3px #1c0c0a}
.amount input[type=range]{flex:1;height:1.42em}
.presets{gap:.42em;margin:.85em 0}
.presets button,.confirm{color:#ffe2a1;flex:1;min-height:1.8em;padding-bottom:.06em}
.confirm{display:block;width:100%;font-size:1.92em}
.confirm:disabled{filter:grayscale(1);opacity:.58}
@container (max-aspect-ratio:1.52){
 .plaque{font-size:min(4cqh,2.3cqw)}
 .seats{inset-inline:6%}
 .news{font-size:.96em}
 .hero strong{font-size:1.27em}
}
@container (max-aspect-ratio:1.27){
 .info span{display:none}
 .info strong{border:none;padding:0}
 .plaque{height:9.3cqh;flex-direction:column;gap:0;font-size:min(4.02cqh,3.25cqw);width:83%;padding:0}
 .plaque strong span{display:none}
 .plaque>span{font-size:.89em}
 .portrait{margin-bottom:-2%}
 .pot{font-size:min(5.2cqh,5cqw)}
 .seats{inset-inline:4%}
 .action{font-size:min(3.5cqh,3.3cqw)}
 .pocket.shown{right:-12%}
 .made strong{white-space:normal}
 .news{max-width:33%}
}
@container (max-aspect-ratio:1){
 .room{font-size:3.35cqw}
 .play{grid-template-rows:8% minmax(0,1fr) 13%;grid-template-columns:minmax(0,1fr)}
 nav span{display:none}
 nav button,nav button:has(span),nav button:not(:has(span)){width:6cqw;padding:0;height:6cqw;font-size:3.47cqw}
 nav{gap:.7cqw}
 .brand{font-size:5.55cqw}
 .info{font-size:2.95cqw}
 .field{background-size:111% 100%}
 .seats{inset-inline:1%}
 .portrait{width:25cqw}
 .talk{font-size:4.65cqw}
 .plaque{width:92%;font-size:4.28cqw;height:9.3cqh}
 .plaque>span{font-size:.94em}
 .portrait .dealer{font-size:5cqw}
 .action{font-size:3.55cqw}
 .pocket{font-size:6.8cqw;right:-10%}
 .pocket.shown{font-size:10.35cqw;right:-12%;bottom:9%}
 .board{font-size:min(17.5cqh,22cqw)}
 .hero{gap:3.4cqw}
 .hand{font-size:min(21.5cqh,27cqw)}
 .made,.wallet{font-size:3.4cqw;width:24cqw}
 .hero strong{font-size:1.21em}
 .wallet .coins{width:1.42em}
 .hero .dealer{font-size:.88em}
 footer{display:grid;grid-template-columns:auto 1fr;align-content:center;row-gap:1cqh;padding:1cqh 2.5cqw .5cqh}
 footer [role=status]:not(:has(+.news)){grid-column:1/-1;justify-self:center}
 .summary{flex-direction:row;align-items:center;gap:.46em}
 .summary span{text-align:right}
 .news{justify-self:end;font-size:.85em;text-align:right;max-width:none}
 .actions{grid-column:1/-1;justify-content:center;gap:1.3cqw}
 .actions button{height:6.3cqh;flex:1;min-width:0;font-size:4.5cqw;max-width:60%}
 .actions button[data-hold]{font-size:min(4.5cqw,3.35cqh)}
 .actions .green{flex:1.28}
 .paper{font-size:clamp(14px,2.6cqw,18px)}
}
@container (max-aspect-ratio:.72){
 .play{grid-template-rows:11.6% minmax(0,1fr) 15%}
 header{display:grid;grid-template-columns:auto 1fr;gap:0;padding:.35cqh 2.5cqw .8cqh}
 .brand{font-size:min(8.5cqw,4.97cqh)}
 .info{justify-self:end;font-size:4.7cqw}
 nav{grid-column:1/-1;gap:1cqw}
 nav span{display:block}
 nav button,nav button:has(span),nav button:not(:has(span)){height:min(4.82cqh,10cqw);font-size:min(4.88cqw,2.87cqh);gap:.06em;min-width:0}
 nav button:has(span){flex:1}
 nav button:first-child{flex:1.26}
 nav button:not(:has(span)){width:9cqw}
 .field{background-size:133% 100%}
 .seats{inset-inline:0;height:41%}
 .portrait{width:28.5cqw}
 .portrait .dealer{left:-5%;font-size:6.8cqw;bottom:16%}
 .plaque{height:min(9.9cqh,15cqw);font-size:5.1cqw;width:96%}
 .action{font-size:4.24cqw;text-shadow:1px 1px 2px black}
 .talk{font-size:5.7cqw;right:0}
 .pocket{right:-3%;bottom:7%;font-size:8.4cqw}
 .pocket.shown{font-size:14cqw;right:-3%}
 .pot{inset-block-start:42.7%;font-size:7.3cqw}
 .board{font-size:22.3cqw;inset-block-start:52%}
 .hero{inset-block-start:72%;gap:2.4cqw}
 .wallet,.made{width:25.5cqw;font-size:4.55cqw}
 .hero strong{font-size:1.13em}
 .hero em{font-size:.89em}
 .hero .dealer{position:static;translate:0}
 .hero small{white-space:nowrap;gap:.12em}
 footer{row-gap:1.1cqh;grid-template-columns:minmax(0,1fr) auto;padding:.84cqh 2.3cqw .75cqh}
 footer [role=status]{font-size:min(6.6cqw,3.5cqh);white-space:normal}
 .news{max-width:50cqw;font-size:min(3.7cqw,1.9cqh)}
 [role=status]:has(+.news) .summary{display:block}
 [role=status]:has(+.news) .summary span{display:block;text-align:left}
 .actions button{font-size:5.7cqw;height:6.9cqh;padding:0 .3em}
 .actions button[data-hold]{font-size:min(5.7cqw,3.7cqh)}
 .actions button.green{min-width:36cqw}
 .actions button[data-go=deal]{min-width:54cqw}
}
@container (max-width:600px){
 .paper{padding:1.1em;font-size:clamp(14px,3.6cqw,16px)}
 .paper .close{margin:0 -.15em .14em 0;font-size:1.8em}
 .paper h2{font-size:2.1em}
 .paper .topic,.roster button,.presets button{font-size:1.36em;padding:.42em .28em;gap:.25em}
 .roster .face{width:2.2em}
 .bio .face{width:5.2em}
 .guide{grid-template-columns:repeat(3,1fr)}
 .paper dl{grid-template-columns:repeat(2,1fr)}
}
@container (max-height:560px) and (min-aspect-ratio:1.01){
 .play{grid-template-rows:10% minmax(0,1fr) 13%}
 .room{font-size:min(4.1cqh,2.5cqw)}
 .brand{font-size:min(6cqh,4cqw)}
 .info{font-size:.89em}
 .info span{display:none}
 .info strong{padding:0;border:0}
 nav{gap:.32em}
 nav button,nav button:not(:has(span)){height:7cqh}
 nav button:not(:has(span)){width:7cqh}
 .actions button{height:9cqh;font-size:1.15em}
 .actions button[data-hold]{font-size:min(3.86cqh,2.4cqw)}
 footer [role=status]{font-size:1.14em}
 .plaque{font-size:min(4.7cqh,2.25cqw);height:8.8cqh}
 .action{font-size:min(4.2cqh,2.2cqw)}
 .portrait{width:min(28cqh,21cqw)}
 .news{font-size:.82em}
}
@media (prefers-reduced-motion:reduce){.portrait .face{transition:none}.seat:hover .face{transform:none}}
.play{grid-template-columns:minmax(0,1fr)}
.paper .confirm{color:#341b09}
.seat:focus-visible{outline:none}
.seat:focus-visible .plaque{outline:3px solid #fff990}
.chest-link svg{width:1.1em;height:1.1em}
.chest{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
.chest button{
 background:linear-gradient(165deg,#725138,#3b271c);box-shadow:inset 0 0 0 2px #613619,inset 0 0 0 4px #a77943;
 display:grid;justify-items:center;gap:.16em;color:#ffe5a3;font:400 1.32em/1 ScreenjoyTavern;padding:.55em .18em;text-shadow:var(--shade)
}
.chest svg{width:1.86em;height:1.86em;filter:drop-shadow(1px 3px #2f1909)}
.chest small{font-size:.79em;color:#ddc094}
.chest .locked svg{filter:brightness(.22) opacity(.5)}
.chest button.selected{box-shadow:inset 0 0 0 3px #ffda49}
.chest button:disabled{color:#d8bb8d!important;background:#5f4835!important}
.gift{display:flex;align-items:center;gap:1em;padding:.75em 0;text-align:left;line-height:1.35}
.gift button,.gift b{display:block;margin-top:.3em;color:#1b4172;font:400 1.36em ScreenjoyTavern}
.gift svg,.ending svg{width:3.6em;height:3.6em}
.ending svg{margin:0 auto}
.ending h2{text-align:center;margin:0 auto}
.made strong{white-space:normal;line-height:.94;text-wrap:balance}
.seat .action{max-width:100%;white-space:normal;text-align:center;line-height:.85}
@container (max-aspect-ratio:1.55){
 .info span{display:none}
 .info strong{padding:0;border:0}
}
@container (max-aspect-ratio:1.55) and (min-aspect-ratio:1.01){
 nav{gap:.38em}
 nav button,nav button:has(span){padding:0 .42em}
 nav button:not(:has(span)){padding:0}
 .brand{font-size:3.9cqw}
}
@container (max-aspect-ratio:1.27) and (min-aspect-ratio:.721){
 .portrait{width:min(26cqh,23.5cqw)}
}
@container (max-height:560px) and (min-aspect-ratio:1.01) and (max-aspect-ratio:1.68){
 nav button span{display:none}
 nav button,nav button:has(span),nav button:not(:has(span)){padding:0;width:7cqh}
}
@container (max-aspect-ratio:1){
 footer:has([data-go=deal]){grid-template-columns:minmax(0,1fr) 34%;column-gap:1cqw;row-gap:.68cqh;padding-top:1.2cqh}
 footer:has([data-go=deal]) [role=status]{grid-row:1;grid-column:1;justify-self:start;font-size:min(5.9cqw,3.3cqh)}
 footer:has([data-go=deal]) .summary{display:flex;flex-direction:column;align-items:flex-start;gap:0;text-align:left;line-height:.94}
 footer:has([data-go=deal]) .summary span{text-align:left;font-size:.77em}
 footer:has([data-go=deal]) .news{grid-column:1/-1;grid-row:2;max-width:none;justify-self:center;font-size:min(4.15cqw,2.12cqh);text-align:center}
 footer:has([data-go=deal]) .actions{grid-column:2;grid-row:1}
 footer .actions button[data-go=deal]{font-size:min(4.9cqw,2.8cqh);min-width:100%;height:6.15cqh}
}
.shortcuts{display:flex;gap:.75em;margin-top:.18em}
.shortcuts button{color:#194276;font:400 1.34em/1 ScreenjoyTavern}
.shortcuts button:hover{color:#832319;text-decoration:underline}
.cover:has(.context){background:#19090030}
.paper:has(.context){
 position:absolute;--size:min(92%,14em);width:var(--size);
 left:clamp(4%,calc(var(--x) - 1em),calc(96% - var(--size)));
 top:clamp(4%,var(--y),calc(96% - 8.5em));
 font:400 clamp(18px,3cqh,30px)/1 ScreenjoyTavern;max-height:min(92%,8.5em);
 padding:3px;box-shadow:0 .2em .42em #1209059c,inset 0 0 0 2px #9e7848;
 background:#36261b;outline:none;border:2px solid #110b06;color:#ffefcc;text-shadow:var(--shade);
}
.paper:has(.context) .close{display:none}
.context h2{font:inherit;font-size:1em;margin:0;padding:.2em .36em;background:#20140c;color:#e5b56e;text-shadow:inherit}
.context button{display:block;text-align:left;padding:.3em .36em;width:100%}
.context button b{color:#ffe244}
.context button:hover,.context button:focus-visible{background:#67452c;color:white}
`;
