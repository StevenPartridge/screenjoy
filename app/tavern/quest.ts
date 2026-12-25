import {gifts} from "./keepsakes.js";
import {type Journey,shortName} from "./journey.js";
import {passengers} from "./passengers.js";
import {tour} from "./tour.js";
import {icon} from "./art.js";

const collected=(game:Journey)=>game.regulars.filter(r=>r.read.length===20).length;
export const chestButton=(game:Journey)=>`<button data-go="chest" class="topic chest-link">${icon("pouch")} Keepsakes <em>${collected(game)} / 9 ›</em></button>`;
export function chest(game:Journey,id?:number){
 const n=collected(game);
 const selected=(id!==undefined&&(tour||game.regulars[id].read.length===20))?id:undefined;
 return `<button class="backlink" data-go="people">‹ Regulars</button>
    <h2 id="heading">The thirteenth bell</h2>
    <p>Collect a keepsake for each regular whose story you finish. All nine together unlock a last scene at the inn.</p>
    <h3>${n} / 9 keepsakes${tour?" · Story tour":""}</h3>
    <div class="chest">${game.regulars.map((r,i)=>{
      const got=r.read.length===20;
      return `<button class="${selected===i?"selected":""} ${tour||got?"":"locked"}" data-go="${tour||got?"chest-"+i:"person-"+i}" ${tour||r.visits?"":"disabled"}>
        ${gifts[i]}<span>${shortName(i)}</span><small>${got?"Collected":tour?"Inspect":r.visits?r.read.length+" / 20":"Unmet"}</small></button>`
    }).join("")}</div>
    ${selected!==undefined?`<div class="gift">${gifts[selected]}<span>${passengers[selected].keepsake}
      <button data-go="person-${selected}" class="backlink">Visit ${shortName(selected)} ›</button></span></div>`:
      `<p>${tour?"Inspect any keepsake or preview the ending below.":"Choose a regular you’ve met to read their story."}</p>`}
    ${n===9||tour?`<button class="topic" data-go="ending">${n===9?"Ring the bell":"Preview the ending"}<em>›</em></button>`:""}`;
}

export function ending(game:Journey){
 if(!tour&&collected(game)<9)return chest(game);
 return `<button class="backlink" data-go="chest">‹ Keepsakes</button>
  <div class="ending">${icon("crown")}<h2 id="heading">A seat by the window</h2>
  <p>The bell strikes twelve. Nobody moves.</p>
  <p>Under the table somebody gives your ankle a very deliberate kick. It’s Grub. For once, he isn’t asking for money. He’s handing you the end of a rope.</p>
  <p>Across the water a little boy takes up the slack.</p>
  <p>You pull together.</p>
  <p>On the thirteenth stroke the windows go white. When you look again there’s a bridge, a queue, two lamps, a dog and a handwritten sign.</p>
  <blockquote>FIRST CROSSING FREE<br>Returning customers also free<br><small>By order of the horse</small></blockquote>
  <p>A dozen people crowd into the inn. Somebody’s father is complaining about the price of eggs. A wet little cloud is asleep on a hook by the door.</p>
  <p>They’ve kept your seat.</p></div>
  <button class="gold confirm" data-go="close">Back to the table</button>`;
}
