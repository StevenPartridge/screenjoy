// Short, nonmusical foley for placing coins, turning cards and pressing wood.
export class TavernSounds {
 private audio?:AudioContext;
 enabled=false;
 toggle(){
   if(!this.audio && typeof AudioContext!=="undefined") this.audio=new AudioContext();
   if(!this.audio) return;
   this.enabled=!this.enabled;
   if(this.enabled){void this.audio.resume();this.play('gold',4)}
 }
 stop(){void this.audio?.close(); this.audio=undefined; this.enabled=false}
 play(kind:"gold"|"cards"|"wood",size=1) {
   const a=this.audio;
   if(!a||!this.enabled) return;
   const start=a.currentTime;
   const count=kind==="gold"?Math.min(5,1+Math.floor(Math.log2(size))):kind==="cards"?2:1;
   for(let i=0;i<count;i++){
     const t=start+i*(kind==="cards"?.067:.031);
     const dur=kind==="cards"?.073:.018;
     const b=a.createBuffer(1,Math.round(a.sampleRate*dur),a.sampleRate);
     const samples=b.getChannelData(0);
     for(let j=0;j<samples.length;j++)samples[j]=(Math.random()*2-1)*.28;
     const noise=a.createBufferSource(),filter=a.createBiquadFilter(),vol=a.createGain();
     noise.buffer=b;
     filter.type="bandpass"; filter.frequency.value=kind==="wood"?670:kind==="gold"?4700:2600;
     vol.gain.setValueAtTime(.001,t);vol.gain.linearRampToValueAtTime(.4,t+.003);
     vol.gain.exponentialRampToValueAtTime(.001,t+dur);
     noise.connect(filter).connect(vol).connect(a.destination);noise.start(t);
     if(kind!=="gold") continue;
     const hz=2800+Math.random()*590;
     for(const partial of [1,1.73]){
        const o=a.createOscillator(),g=a.createGain();
        o.frequency.value=hz*partial;g.gain.setValueAtTime(.021/partial,t);
        g.gain.exponentialRampToValueAtTime(.0001,t+.135);
        o.connect(g).connect(a.destination);o.start(t);o.stop(t+.14);
     }
   }
 }
}
