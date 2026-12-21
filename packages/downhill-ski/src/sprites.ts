import { clamp } from "@screenjoy/runtime";
import { glint, gold, line, navy, oval, poly, type Pen } from "./paint.js";

const ice = "#c0d9ff";
const snow = "#fff5e2";
const flame = "#ff452c";

export function shadow(c: Pen, size: number) {
  c.save();
  // Light comes from high on the right throughout a turn.
  c.scale(-size * .78, size * 1.35);
  poly(c, "#475bc05e", -1,0, 1,-.16, 2.3,.26, 2,.1, 4.9,.88, 4.45,.86,
    6.5,1.73, 4,1.5, 4.42,1.77, 1.16,.75, 1.72,1);
  c.restore();
  oval(c, "#26398763", 0, 0, size, size * .26);
}

export function bareTree(c: Pen) {
  poly(c, navy, -2,1, -1,-35, 1,-35, 2,0);
  for (let i = 0; i < 5; i++) {
    const s = i % 2 ? 1 : -1;
    const y = -7 - i * 5;
    const x = (11 - i) * s;
    line(c, navy, 1.7, 0,y, x*.7,y-6, x,y-15);
    line(c, navy, 1.2, x*.7,y-6, x*1.35,y-10);
    line(c, "#a38aad", 1, x*.6,y-7, x*1.35,y-11);
  }
  poly(c, ice, -5,0, -2,-3, 0,-1, 3,-2, 5,0);
}

// One high-resolution cutout per element replaces hundreds of bough paths
// per frame. Vary height while keeping the bright face toward the sun.
export function pine() {
  const buffer = document.createElement("canvas");
  buffer.width = 256;
  buffer.height = 448;
  const c = buffer.getContext("2d")!;
  c.setTransform(8,0,0,8,128,432);
  poly(c, navy, -2,1, -1,-35, 1,-35, 2,0);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(0, -6 - 10 * i);
    c.scale(1 - i * .16, 1 - i * .078);
    poly(c, "#182551", 0,-23, 6,-11, 5,-11, 11,-6, 9,-6, 14,0, 7,-1, 9,1,
      1,0, -5,3, -4,1, -15,2, -10,-3, -12,-2, -6,-10, -8,-9);
    poly(c, "#165379", 0,-19, 10,-5, 5,-6, 9,-2, 1,-5, -5,0, -3,-6, -12,-3);
    poly(c, "#4083a1", 1,-20, 11,-5, 5,-7, 1,-3);
    poly(c, ice, 0,-23, 4,-14, 9,-9, 6,-9, 13,-4, 6,-5, 1,-8, -2,-5, -4,-7,
      -13,-3, -7,-9, -9,-8, -4,-14);
    poly(c, snow, 0,-23, 4,-14, 9,-9, 5,-10, 13,-4, 7,-5, 1,-10, -6,-8, -1,-13, -4,-12);
    c.restore();
  }
  return buffer;
}

export function boulder(c: Pen) {
  poly(c, navy, -10,0, -8,-7, 1,-11, 7,-7, 10,0, 4,2, -4,1);
  poly(c, "#596796", -10,0, -8,-7, -2,-9, 0,-4, -4,-2, -5,1);
  poly(c, "#a997b8", 1,-5, 4,-8, 7,-7, 9,-2, 5,-3, 4,0);
  poly(c, ice, -10,-5, -6,-10, 1,-12, 7,-9, 9,-5, 5,-6, 1,-4, -3,-6);
  poly(c, snow, -8,-7, -6,-10, 1,-12, 7,-9, 9,-5, 5,-7, 0,-6, -2,-8);
}

export function stump(c: Pen) {
  poly(c, "#572c50", -8,1, -6,-3, -6,-9, 6,-9, 6,-3, 9,0, 3,2, 2,0, -3,2);
  poly(c, "#bc5b42", -3,-1, -4,-7, 5,-8, 6,0, 2,-5, 1,-1, -1,-5);
  oval(c, "#ffaf68", 0,-9, 6.4,2.9);
  oval(c, "#ba5143", 0,-9, 4,1.6);
  oval(c, "#ffb662", 0,-9, 2,1);
  poly(c, snow, -7,-8, -5,-12, 1,-13, 5,-11, -1,-11, -4,-8);
}

export function kicker(c: Pen, small: boolean) {
  if (small) {
    oval(c, "#98afe8", 0,0, 11,4);
    oval(c, snow, 0,-2, 10,5);
    line(c, "#4db7de", 1.4, -5,-1, 0,-4, 5,-1);
    return;
  }
  poly(c, navy, -17,7, -13,-13, 13,-13, 17,7);
  poly(c, "#2853c8", -15,6, -12,-11, 12,-11, 15,6);
  poly(c, "#5391fa", -14,5, -12,-10, 8,-10, -4,5);
  for (const y of [-9,-2]) {
    poly(c, gold, -10,y+5, 0,y, 10,y+5, 10,y+8, 0,y+4, -10,y+8);
  }
  line(c, "#fff", 1.5, -16,6, -13,-12, 13,-12, 16,6);
}

export function gate(c: Pen, left: boolean, pair: number, time: number, passed: boolean) {
  const color = passed ? "#20a17d" : pair % 2 ? "#f5234f" : "#124dff";
  const side = left ? -1 : 1;
  const flap = 1.6 * Math.sin(time * 6 + pair);
  line(c, navy, 1.55, 0,1, 0,-34);
  line(c, color, 2.7, 0,0, 0,-15);
  line(c, "#fff", 2.7, 0,-5, 0,-9);
  poly(c, color, -side,-33, side*17,-33+flap, side*15,-26, side*17,-19+flap, -side,-19);
  line(c, "#ffffffa0", 1.2, 0,-32, side*16,-32+flap);
  c.font = "italic 900 10px Arial, sans-serif";
  c.textAlign = "center";
  c.fillStyle = "#fff";
  c.fillText(String(pair), side * 7.4, -22.3, 12);
}

export function dog(c: Pen, time: number) {
  c.lineCap = "round";
  const leap = Math.sin(time * 13);
  for (const x of [-5, 3]) line(c, navy, 2.2, x,-6, x+leap*3,0);
  line(c, "#ae5029", 2.6, -4,-6, -10,-10+leap*2);
  oval(c, "#d27127", 0,-6-Math.abs(leap), 7,4);
  oval(c, "#fff4d3", 4,-7, 3,4);
  oval(c, flame, 5,-9, 4,2);
  oval(c, "#d27127", 6,-12, 4,4);
  oval(c, "#72304a", 3,-12+leap, 2,3.5);
  oval(c, navy, 7,-13, 1);
  oval(c, navy, 10,-11, 1.4);
}

// The bindings rotate with travel on the snow. Hip, shoulder and helmet move
// progressively farther inside the turn while the outside leg extends.
export function skier(c: Pen, heading: number, spin: number, crashed: boolean,
  time: number, crouch: number, rival: boolean) {
  const lean = Math.sin(heading);
  const angle = heading;
  const jacket = rival ? "#00cfbd" : flame;
  const bright = rival ? "#85f3ec" : "#ff8926";
  const dark = rival ? "#126695" : "#b92142";
  c.lineCap = "round";
  c.lineJoin = "round";
  if (crashed) {
    c.translate(0, -5);
    c.rotate(-1.33 + .13 * Math.cos(time * 9));
    c.scale(.84, .8);
    c.translate(0, 12);
  } else if (spin) {
    c.translate(0, -13);
    c.rotate(spin);
    c.scale(1 - Math.abs(Math.sin(spin)) * .2, 1);
    c.translate(0, 13);
  }

  c.save();
  c.rotate(angle);
  for (const side of [-1, 1]) {
    const ski = side * 4.5;
    line(c, "#1c2933", 2.8, ski,12, ski,-12);
    line(c, "#4865af", 1.4, ski+.38,-11, ski+.38,11);
    line(c, gold, 2, ski,-12, ski,-8);
    line(c, flame, 2.3, ski,6, ski,11);
    line(c, "#fff", 1, ski-.7,8, ski+.7,8);
  }
  c.restore();

  const hip = lean * 5;
  const chest = lean * 10;
  const lift = crouch * 5 + Math.abs(lean) * 1.6 + Math.sin(time * 8) * .48;
  for (const side of [-1, 1]) {
    const foot = side * 4.5 * Math.cos(angle), y = side * 4.5 * Math.sin(angle);
    const knee = foot + lean * 3, bend = -6 + y * .5 + lift * .44;
    const thigh = hip + side * 2.7;
    line(c, navy, 5.7, foot,y, knee,bend, thigh,-12+lift);
    line(c, "#3658ad", 3.6, foot+.5,y-1, knee+.7,bend, thigh+.6,-12+lift);
    line(c, "#718ffd", 1.3, knee+1,bend, thigh+1,-11+lift);
    oval(c, navy, foot,y, 2.7,2.8);
    line(c, gold, 1.4, foot-1,y, foot+1,y);
  }
  c.translate(0, lift);
  for (const side of [-1,1]) {
    const elbow = chest + side * 9 - lean * 3;
    const hand = chest + side * (12 + Math.abs(lean) * 3 - crouch * 4);
    const y = -15 + side * lean * 6 - (spin ? 7 : 0);
    const pole = hand - lean * 16 + side * (5 + crouch * 5);
    line(c, navy, .95, hand, y-2, pole,y+21);
    line(c, navy, 2, pole-1.3,y+19, pole+1.3,y+19);
    line(c, dark, 5.7, chest+side*4,-20, elbow,-14, hand,y);
    line(c, jacket, 4.5, chest+side*4,-21, elbow,-15, hand,y-1);
    line(c, snow, 2, elbow-1,-16.5, elbow+1,-15.6);
    oval(c, navy, hand,y, 2.55);
  }
  poly(c, dark, hip-6,-9, chest-6,-21, chest,-25, chest+6,-21, hip+6,-9, hip,-8);
  poly(c, jacket, hip-5,-12, chest-7,-21, chest-3,-24, chest+5,-23, chest+7,-19, hip+5,-10);
  poly(c, bright, chest-6,-21, chest-3,-24, chest+5,-23, chest+6,-20, chest,-18);
  line(c, snow, 2.3, chest-5,-19, (chest+hip)/2,-15, chest+5,-19);
  line(c, navy, 1.6, hip-5,-10, hip+5,-10);
  const head = chest + lean * 2;
  const wave = Math.sin(time * 10);
  if (!rival) {
    const tail = -17 - lean * 10 - Math.cos(time * 8) * 2;
    poly(c, gold, head-2,-25, head+tail*.65,-23+wave, head+tail,-19, head+tail-7,-21+wave*3,
      head+tail-5,-17+wave*3, head+tail,-16, head+tail*.6,-20+wave, head,-21);
  }
  oval(c, gold, head,-23, 6,2.3);
  // Back of the race helmet with a vent, strap buckle and center stripe.
  oval(c, navy, head,-29, 6.8,6.8);
  oval(c, bright, head,-30, 6.45,6.3);
  oval(c, jacket, head-.8,-29.5, 5.6,5.8);
  line(c, snow, 1.8, head,-35.3, head+.7,-31, head+.6,-25);
  line(c, navy, 2.9, head-5.65,-30, head,-29.5, head+5.65,-30);
  line(c, "#6075ad", 1.6, head-1.7,-29.5, head+1.7,-29.5);
  if (Math.abs(lean) > .2) {
    const side = Math.sign(lean);
    line(c, "#63dffe", 2, head+side*5,-30.5, head+side*6.3,-30);
  }
}

export function yeti(c: Pen, time: number) {
  const step = Math.sin(time * 13);
  c.lineCap = "round";
  for (const side of [-1,1]) {
    const x = side * 7, swing = side * step;
    line(c, navy, 9, x,-14, x, -3 + swing*4);
    line(c, ice, 7, x,-14, x, -4 + swing*4);
    line(c, navy, 10, x,-23, x*2.1,-19, x*2.6,-30+swing*9);
    line(c, "#f5ffff", 8, x,-23, x*2.1,-19, x*2.6,-30+swing*9);
  }
  oval(c, navy, 0,-19, 14,16);
  oval(c, "#f0fbff", 0,-20, 12,15);
  oval(c, ice, 0,-16, 8,9);
  for (const s of [-1,1]) poly(c, navy, s*6,-35, s*14,-46, s*12,-31);
  oval(c, "#fff", 0,-31, 12,12);
  oval(c, navy, 0,-31, 10,8);
  oval(c, flame, 0,-27, 5,3);
  for (const s of [-1,1]) {
    line(c, gold, 2, s*6,-35, s*2,-33);
    poly(c, snow, s*4,-27, s*6,-31, s*7,-26);
  }
}

export function spray(c: Pen, time: number, lean: number, impact: number) {
  // Two curling fans break into airborne ice crystals at their outer edges.
  for (const side of [-1, 1]) {
    const power = clamp(.68 - side * lean + impact, .26, 1.8);
    c.save();
    c.scale(side,1);
    const drift = 8 * power - side * lean * 11;
    for (let i = 0; i < 3; i++) {
      const u = .5 + i * .25;
      const x = 4 + drift * u;
      const length = 26 * u + Math.sin(time * 12 + i) * 3;
      c.fillStyle = "#ffffff94";
      c.beginPath();
      c.moveTo(4,0);
      c.quadraticCurveTo(5 + drift * .35, 7, x + 7 * power, length * .87);
      c.lineTo(x + 3 * power, length * .72);
      c.lineTo(x + 5 * power, length);
      c.quadraticCurveTo(5 + drift * .3, 8, 4, 3);
      c.fill();
    }
    for (let i = 0; i < 44; i++) {
      const t = (time * 1.7 + i * .618) % 1;
      const x = 4 + t * (drift + (i % 9) * 2.7 * power);
      const y = 2 + t * (36 + i % 4 * 4) - Math.sin(t * Math.PI) * power * (i % 7) * 4;
      c.globalAlpha = 1 - t * t;
      const r = .42 + (i % 5) * .23;
      if (i % 10 === 0) glint(c, x, y, 2.8);
      else if (i % 3 === 0) oval(c, "#fff", x,y, r*.86);
      else poly(c, "#fff", x-r, y, x + r*.5, y-r, x+r*1.8, y+r, x,y+r*2);
    }
    c.restore();
  }
}
