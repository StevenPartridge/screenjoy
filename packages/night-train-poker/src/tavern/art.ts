// Deliberately chunky, integer-aligned sprites. Each denomination gets its own silhouette.
const sprite=(body:string,w=24,h=24)=>`<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const px=(d:string,color:string)=>`<path fill="#${color}" d="${d}"/>`;
const gold='ffc437',light='fff397',red='bd3031',dark='2c170e',shade='ac520a',silver='d6ddd7';
const coin=px("M2 0h7v1h2v5H9v1H2V6H0V1h2z",dark)+px("M2 1h7v1h1v3H9v1H2V5H1V2h1z",shade)+px("M2 1h7v1h1v2H9v1H2V4H1V2h1z",gold)+px("M2 1h6v1H3v1H1V2h1zM8 4h1v1H8zM3 5h1v1H3z",light)+px("M4 2h4v1H7v1H4z","e58b08");
const pile=(x:number,y:number,n:number)=>{
  let out="";
  for(let i=0;i<n;i++) out+=`<g transform="translate(${x+Number(i%4===2)} ${y-i*3})">${coin}</g>`;
  return out;
};
const heaps=[
  [1,pile(10,12,1)],
  [2,pile(5,10,1)+pile(14,14,1)],
  [3,pile(9,7,1)+pile(15,13,1)+pile(4,14,1)],
  [4,pile(10,9,2)+pile(17,13,1)+pile(4,14,1)],
  [5,pile(13,9,2)+pile(4,13,2)+pile(17,15,1)],
  [10,pile(11,10,3)+pile(18,14,2)+pile(3,14,2)+pile(10,17,1)],
  [25,pile(10,11,4)+pile(19,14,2)+pile(2,14,3)+pile(11,17,2)],
  [50,pile(8,13,4)+pile(17,13,5)+pile(1,16,3)+pile(11,18,2)+pile(21,17,1)],
  [100,pile(10,15,6)+pile(19,13,4)+pile(1,16,4)+pile(11,18,3)+pile(21,17,2)],
  [200,pile(10,15,6)+pile(19,14,5)+pile(1,16,4)+pile(11,18,4)+pile(21,17,3)+pile(4,19,1)],
  [400,pile(9,15,6)+pile(19,15,6)+pile(1,16,5)+pile(11,18,4)+pile(21,17,3)+pile(4,19,2)+pile(18,19,1)],
] as const;
export function coins(gp:number) {
  if(gp<1)return "";
  const [tier,body]=[...heaps].reverse().find(([amount])=>gp>=amount)!;
  return `<span class="coins" data-tier="${tier}" aria-hidden="true">${sprite(body,32,26)}</span>`;
}
const crown=px('M1 4h3v2h2v2h2V6h2V2h4v4h2v2h2V6h2V4h3v7h-1v7h-1v3H3v-3H2v-7H1z',dark)+px("M2 5h1v2h2v2h2v1h2V7h2V3h2v4h2v3h2V9h2V7h2V5h1v6h-1v5H3v-5H2zM4 17h16v3H4z",shade)+px('M2 5h1v2h2v2h2v1h3V7h1V4h2v3h1v3h3V9h2V7h2V5h1v5h-2v4H4v-4H2zM4 17h16v2H4z',gold)+px('M2 5h1v2H2zM11 4h2v3h-2zM4 10h3v2H4zM4 17h13v1H4zM20 8h1v2h-1z',light)+px('M11 10h2v1h1v3h-1v1h-2v-1h-1v-3h1z',red)+px('M11 11h1v1h-1z','ffaca0');
const icons={
 crown,
 chat:px('M3 2h17v2h2v12h-2v2h-9v2H9v2H5v-4H3v-2H1V4h2z',dark)+px('M4 4h15v1h1v10h-2v1h-8v2H8v1H7v-3H4v-1H3V5h1z',gold)+px('M4 4h15v2H5v8H3V6h1z',light)+px('M6 9h2v3H6zM11 9h2v3h-2zM16 9h2v3h-2z','592900'),
 mug:px('M2 4h14v3h6v10h-2v2h-4v3H2z',dark)+px('M15 9h5v7h-2v1h-3v-2h2v-4h-2z',gold)+px('M3 7h12v14H3z','884214')+px('M4 8h3v12H4zM9 8h2v12H9z','ce7119')+px('M3 10h12v2H3zM3 18h12v2H3z',gold)+px('M2 4h2V2h6v1h4v1h2v4h-3v2h-3V7H6v2H2z','ffe7a3')+px('M4 3h5v1H4zM2 5h10v1H2z','fffdec'),
 book:px('M2 5h2V3h16v15h-1v3H2z',dark)+px('M3 5h15v15H3z','993727')+px('M6 4h13v13h-2V5H6z',red)+px('M4 18h14v2H4z','f3ce82')+px('M4 6h1v10H4zM15 5h3v2h-3zM15 15h3v2h-3zM10 8h2v2h2v2h-2v2h-2v-2H8v-2h2z',gold)+px('M6 7h1v9H6z','6b211a'),
 trophy:px('M5 2h14v2h4v7h-2v2h-5v2h-2v3h4v4H6v-4h4v-3H8v-2H3v-2H1V4h4z',dark)+px('M3 6h4v2H4v2h3v2H5v-1H3zM17 6h4v5h-2v1h-2v-2h2V8h-2z',gold)+px('M6 3h12v8h-2v2h-2v2h-1v3h3v2H8v-2h3v-3h-1v-2H8v-2H6z',shade)+px('M7 4h10v6h-2v2h-2v2h-2v-2H9v-2H7zM9 18h6v1H9z',gold)+px('M6 3h12v2H6zM8 6h2v4H8z',light),
 quest:px('M1 2h18v2h2v13h2v4h-2v1H4v-2H2V6H1z',dark)+px('M2 3h16v1h2v14H4V6H2zM4 18h17v2H4z','c18743')+px('M4 5h14v11H4zM2 3h14v2H2zM6 17h15v2H6z','f6d697')+px('M8 6h7v1h1v4h-2v1h-2v1h-2v-3h3V8h-3v1H7V7h1zM10 14h2v2h-2z','933823'),
 sound:px('M2 9h5V7h2V5h2V3h2v18h-2v-2H9v-2H7v-2H2z',gold)+px('M15 8h2v2h1v4h-1v2h-2V14h1v-4h-1zM18 4h2v2h1v2h1v8h-1v2h-1v2h-2v-2h1v-2h1V8h-1V6h-1z',light),
 mute:px('M2 9h5V7h2V5h2V3h2v18h-2v-2H9v-2H7v-2H2z',silver)+px('M15 8h2v2h2V8h2v2h-1v2h-1v1h1v2h1v2h-2v-2h-2v2h-2v-2h1v-2h1v-1h-1v-2h-1z','f07757'),
 pouch:px('M6 2h12v4h-2v2h2v2h2v3h2v7h-2v2H4v-2H2v-7h2v-3h2V8h2V6H6z',dark)+px('M7 3h10v2h-2v4h2v2h2v3h2v5h-2v2H5v-2H3v-5h2v-3h2V9h2V5H7z','884017')+px('M9 9h5v2h2v8H6v-6h2zM8 3h3v3H9z','c67924')+px('M7 7h10v2H7zM8 13h3v3H8zM15 19h7v3h-7z',gold)+px('M8 7h7v1H8zM16 19h5v1h-5z',light)
};
export const icon=(name:keyof typeof icons)=>sprite(icons[name]);
const pips=[
 'M7 0h2v2h2v2h2v2h2v2h1v4h-2v1h-3v-1H9v2h2v2H5v-2h2v-2H5v1H2v-1H0V8h1V6h2V4h2V2h2z',
 'M7 0h2v2h2v2h2v2h2v1h1v2h-1v1h-2v2h-2v2H9v2H7v-2H5v-2H3v-2H1V9H0V7h1V6h2V4h2V2h2z',
 'M2 1h4v1h1v1h2V2h1V1h4v1h1v1h1v5h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3v-1H2v-1H1V8H0V3h1V2h1z',
 'M6 0h4v1h2v5h-2v1h3v1h2v1h1v3h-1v1h-2v1h-3v-1H9v1h2v2H5v-2h2v-1H6v1H3v-1H1v-1H0V9h1V8h2V7h3V6H4V1h2z'
];
export const pip=(suit:number)=>sprite(`<path fill="currentColor" d="${pips[suit===0?3:suit===3?0:suit]}"/>`,16,16);
export const thresholds=heaps.map(([n])=>n);
