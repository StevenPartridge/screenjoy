import type { Entry } from "./trivia.js";

export type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[j], result[i]] = [result[i], result[j]];
  }
  return result;
}

const bearings = ["North", "East", "South", "West"];
const gems = ["ruby", "opal", "pearl", "jade", "amber", "onyx"];
const objects = ["key", "bell", "shell", "book", "coin", "ring", "star", "quill"];
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const colors = ["red", "blue", "gold", "plum", "lime", "gray", "pink", "teal"];
const names = ["Ada", "Ben", "Cal", "Dee", "Eli", "Fay", "Gus", "Ivy", "Kit", "Leo", "Mia", "Sol"];
const number = (random: Random, min: number, max: number) => min + Math.floor((max - min + 1) * random());
const pick = <T>(items: T[], random: Random) => items[number(random, 0, items.length - 1)];

function numeric(random: Random, answer: number, maximum = Infinity): [string, string, string, string] {
  const offsets = shuffle([-1, 1, -2, 2, 3, 4, 5, -5].filter(d => answer + d > 0 && answer + d <= maximum), random);
  return [answer, answer + offsets[0], answer + offsets[1], answer + offsets[2]].map(String) as [string, string, string, string];
}

function choices(items: string[], target: string): [string, string, string, string] {
  const others = items.filter(item => item !== target);
  return [target, others[0], others[1], others[2]];
}

function fraction(top: number, bottom: number) {
  let a = top, b = bottom;
  while (b) [a, b] = [b, a % b];
  return `${top / a}/${bottom / a}`;
}

// Every word has neighbors in at least two different letter positions.
const ladderWords = [
  "CAT BAT HAT SAT MAT RAT PAT", "BET GET LET MET NET PET SET WET", "FIT HIT PIT SIT BIT LIT WIT",
  "COT DOT GOT HOT LOT NOT POT ROT", "CUT HUT BUT NUT RUT GUT", "BAG SAG TAG RAG WAG",
  "BIG DIG RIG JIG PIG FIG WIG", "BOG COG DOG FOG HOG LOG JOG", "BUG DUG HUG JUG RUG TUG",
].join(" ").split(" ");

function neighbors(a: string, b: string) {
  return Number(a[0] !== b[0]) + Number(a[1] !== b[1]) + Number(a[2] !== b[2]) === 1;
}

// Keep the near misses with their stems. Other endings from the pool can
// sometimes fit all three, e.g. BED, DAY and PLAY take both TIME and ROOM.
const compounds = [
  ["STAR DAY FLASH", "LIGHT", "FISH TIME BACK"],
  ["TREE LIGHT FARM", "HOUSE", "LAND TOP BULB"],
  ["BED CLASS BATH", "ROOM", "TIME MATE TUB"],
  ["BASE FOOT SNOW", "BALL", "LINE PRINT FLAKE"],
  ["BLUE BLACK SONG", "BIRD", "PRINT BOARD BOOK"],
  ["CAT STAR SWORD", "FISH", "NAP LIGHT PLAY"],
  ["NOTE STORY COOK", "BOOK", "PAD LINE TOP"],
  ["PAN CUP CHEESE", "CAKE", "HANDLE BOARD CLOTH"],
  ["SNOW MAIL FIRE", "MAN", "BALL BOX PLACE"],
  ["MAIL TOOL LUNCH", "BOX", "MAN KIT TIME"],
  ["BED DAY PLAY", "TIME", "SPREAD LIGHT GROUND"],
  ["HOME TEAM PAPER", "WORK", "TOWN MATE BACK"],
  ["WATER RAIN SNOW", "FALL", "MELON BOW BALL"],
  ["MAIN FARM GRASS", "LAND", "LINE HOUSE HOPPER"],
  ["KEY SURF SKATE", "BOARD", "HOLE SIDE PARK"],
  ["HAND MAIL SAND", "BAG", "PRINT MAN STONE"],
  ["SPACE STEAM FLAG", "SHIP", "SUIT BOAT POLE"],
  ["SHORE HAIR STORY", "LINE", "BIRD CUT BOOK"],
  ["ROOF TABLE HILL", "TOP", "LINE CLOTH CREST"],
  ["FOOT HAND BLUE", "PRINT", "STEP BAG BIRD"],
  ["HIGH DOOR RUN", "WAY", "LIGHT BELL DOWN"],
  ["SEA BED HILL", "SIDE", "SHELL ROOM TOP"],
  ["TOUCH COUNT BREAK", "DOWN", "STONE LESS FAST"],
  ["PAPER PLAY COME", "BACK", "WORK TIME HOUSE"],
];

export const puzzles: ((random: Random) => Entry)[] = [
  random => {
    const start = number(random, 0, 3);
    const turns = shuffle([1, -1, 2, random() < 0.5 ? -1 : 1], random);
    const directions = turns.map(n => n === 2 ? "turn back" : n === 1 ? "turn right" : "turn left");
    let heading = start;
    const path = turns.map(n => bearings[heading = (heading + n + 4) % 4]);
    return ["Wayfinding", `Face ${bearings[start].toLowerCase()}. Now ${directions.join(", ")}. Which way do you face?`,
      ...choices(bearings, path[3]), "Trace the turns around a compass. Each side turn is a quarter turn.",
      `From ${bearings[start].toLowerCase()}, the turns take you through ${path.map(x => x.toLowerCase()).join(" → ")}.`];
  },
  random => {
    const n = number(random, 2, 13), step = number(random, 1, 5), rise = number(random, 1, 4);
    const series = Array.from({ length: 6 }, (_, i) => n + i * step + rise * i * (i - 1) / 2);
    const missing = number(random, 1, 4);
    return ["Number pattern", `The gaps grow evenly. Which number belongs at the star?   ${series.map((v, i) => i === missing ? "✦" : v).join(" · ")}`,
      ...numeric(random, series[missing]), "Subtract neighbors. The increase in each gap stays constant.",
      `Each gap grows by ${rise}. Adding ${step + (missing - 1) * rise} to ${series[missing - 1]} gives ${series[missing]}.`];
  },
  random => {
    const [a, b] = shuffle(gems, random);
    const mass = number(random, 2, 9), total = number(random, 2, 8) + mass;
    const count = number(random, 2, 4);

    return ["The balance", `One piece of ${a} and one of ${b} weigh ${total} g in all. The ${a} weighs ${mass} g. How many grams would ${count} matching pieces of ${b} weigh?`,
      ...numeric(random, (total - mass) * count), `First find the weight of one piece of ${b}.`,
      `One piece of ${b} weighs ${total} − ${mass} = ${total - mass} g. Multiply by ${count} to get ${(total - mass) * count} g.`];
  },
  random => {
    const jump = number(random, 1, 6);
    const words = ["MOON", "BLUE", "FROG", "MINT", "FIRE", "LYNX", "TIDE", "CROW", "WIND", "DAWN", "BELL", "MOSS", "STAR", "BOOK"];
    const [example, target] = shuffle(words, random);
    const encode = (s: string, shift: number) => [...s].map(c => letters[(letters.indexOf(c) + shift + 26) % 26]).join("");
    return ["Cipher", `Each letter moves the same distance around the alphabet. If ${example} becomes ${encode(example, jump)}, what does ${target} become?`,
      encode(target, jump), encode(target, jump - 1), encode(target, jump + 1), encode(target, -jump),
      `Count forward from ${example[0]} to ${encode(example, jump)[0]}. After Z, return to A.`,
      `Shift each letter forward by ${jump}. For instance, ${target[0]} becomes ${encode(target, jump)[0]}.`];
  },
  random => {
    const items = shuffle(objects, random).slice(0, 4);
    const [a, b, c, d] = items;
    const place = number(random, 0, 3);
    const order = ["first", "second", "third", "fourth"][place];
    return ["Shelf order", `From left to right, the ${b} sits just before the ${c}. The ${a} is left of the ${b}. The ${d} is last. What comes ${order}?`,
      ...choices(items, items[place]), `Keep the ${b} and ${c} together as a pair.`,
      `The only space before that pair belongs to the ${a}. The order is ${items.join(", ")}.`];
  },
  random => {
    const start = number(random, 0, 6), span = number(random, 12, 75);
    const target = days[(start + span) % 7];
    const weeks = Math.floor(span / 7), extra = span % 7;
    return ["Calendar", `The observatory opens on ${days[start]}. What day is it exactly ${span} days later?`,
      ...choices(shuffle(days, random), target), "Whole weeks bring you back to the same weekday.",
      `${span} days is ${weeks} full week${weeks === 1 ? "" : "s"} plus ${extra} extra day${extra === 1 ? "" : "s"}. Count forward from ${days[start]}.`];
  },
  random => {
    const n = number(random, 2, 7), m = number(random, 2, 7);
    const price = number(random, 2, 6);
    const count = number(random, 2, 5);
    return ["Trade routes", `One scroll trades for ${n} coins. One map trades for ${m} coins. How many coins buy ${count} scrolls and ${price} maps?`,
      ...numeric(random, n * count + m * price), "Find the cost of each stack separately.",
      `The scrolls cost ${n * count} coins. The maps cost ${m * price}. Together they cost ${n * count + m * price}.`];
  },
  random => {
    const step = number(random, 2, 6), start = number(random, 0, 25);
    const at = (i: number) => letters[(start + step * i) % 26];
    return ["Letter pattern", `The dial advances by equal jumps through A to Z, then wraps around. What follows ${[0, 1, 2, 3, 4].map(at).join(" · ")}?`,
      ...choices(shuffle(letters.split(""), random), at(5)), `Count the steps from ${at(0)} to ${at(1)}.`,
      `Each jump moves ${step} letters forward. From ${at(4)} that brings you to ${at(5)}.`];
  },
  random => {
    const start = number(random, 3, 14), n = number(random, 3, 11);
    const size = 2 * start + n, total = 4 * start + 6 * n;
    return ["The menagerie", `There are ${size} birds and beetles in all, with ${total} legs. Every bird has two legs and every beetle six. How many beetles?`,
      ...numeric(random, n), "Imagine all the creatures were birds. Each beetle adds four extra legs.",
      `All birds would have ${size * 2} legs. The ${4 * n} extra legs make ${4 * n} ÷ 4 = ${n} beetles.`];
  },
  random => {
    const [a, b, c, d] = shuffle(gems, random);
    const times = number(random, 5, 14), length = times * 4 + number(random, 1, 4);
    const beads = [a, b, c, d];
    return ["The necklace", `Read from the clasp. The beads repeat in this order — ${beads.join(", ")}. Which bead is number ${length}?`,
      ...choices(beads, beads[(length - 1) % 4]), "Every fourth bead ends a group. Look for the last complete group before your bead.",
      `After ${times} groups of four, you have passed ${times * 4} beads. Take bead ${length - times * 4} in the next group.`];
  },
  random => {
    const boxes = shuffle(colors, random).slice(0, 4);
    // These signs give a different truth count for every possible hiding place.
    const [none, one, two, all] = shuffle(boxes, random);
    const signs = shuffle([`“In ${all}.”`, `“Not in ${none}.”`, `“In ${two} or ${all}.”`], random);
    const count = number(random, 1, 2);
    const truth = count === 1 ? "one sign is" : "two signs are";
    return ["Truth and lies", `A key is in one box (${boxes.join(", ")}). Exactly ${truth} true. ${signs.join(" ")} Which box?`,
      ...choices(boxes, count === 1 ? one : two), "Try the key in each box and count how many signs agree.",
      `The ${none} box makes all three signs false. The ${one} box makes one true, ${two} makes two true and ${all} makes three true.`];
  },
  random => {
    const wins = number(random, 3, 9), draws = number(random, 2, 6), losses = number(random, 2, 5);
    const reward = number(random, 2, 3), points = wins * reward + draws;
    return ["Tournament standings", `The Owls took ${points} points from ${wins + draws + losses} games with ${losses} losses. A win earns ${reward}, a draw 1 and a loss 0. How many wins?`,
      ...numeric(random, wins, wins + draws),
      "Imagine every game they didn’t lose was a draw. How many points are missing?",
      `With ${wins + draws} draws they’d have ${wins + draws} points. Each win adds ${reward - 1} more. The extra ${points - wins - draws} points mean ${wins} wins.`];
  },
  random => {
    const [first, middle, last] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
    const total = first + middle + last;
    const offset = (digit: number) => `${Math.abs(digit - middle)} ${digit > middle ? "above" : "below"}`;
    return ["Combination locks", `A lock’s three digits add to ${total}. The first is ${offset(first)} the middle. The last is ${offset(last)} the middle. What is the code?`,
      `${first}${middle}${last}`, `${last}${middle}${first}`, `${middle}${first}${last}`, `${first}${last}${middle}`,
      "Undo both differences in the total. That leaves three copies of the middle digit.",
      `Making both ends equal to the middle changes the sum to ${3 * middle}. Divide by 3 to get ${middle}, then restore the ends to ${first} and ${last}.`];
  },
  random => {
    const teams = number(random, 5, 12), meetings = number(random, 1, 3);
    const pairs = teams * (teams - 1) / 2, total = pairs * meetings;
    const played = number(random, 2, Math.floor(total / 2));
    return ["Round-robin matches", `In a league of ${teams} teams, each pair plays ${meetings === 1 ? "once" : meetings === 2 ? "twice" : "three times"}. With ${played} matches complete, how many remain?`,
      ...numeric(random, total - played, total), "Count opponents for every team. Each match appears on two schedules.",
      `There are ${teams} × ${teams - 1} ÷ 2 = ${pairs} pairs. That gives ${total} matches in all, leaving ${total} − ${played} = ${total - played} to play.`];
  },
  random => {
    const [color, other] = shuffle(colors, random);
    const wanted = number(random, 3, 8), rest = number(random, 2, 8), total = wanted + rest;
    const chance = (second: number) => fraction(wanted * second, total * (total - 1));
    return ["Probability", `A bag holds ${wanted} ${color} and ${rest} ${other} stones. Draw two at random without replacement. What is the chance both are ${color}?`,
      chance(wanted - 1), chance(wanted - 2), chance(wanted), fraction(wanted ** 2, total ** 2),
      `After drawing a ${color} stone, count the ${color} stones and the total left.`,
      `The first draw has a ${wanted}/${total} chance. After a ${color} stone, the chance is ${wanted - 1}/${total - 1}. Multiply the two fractions to get ${chance(wanted - 1)}.`];
  },
  random => {
    const gears = number(random, 2, 6), ratio = number(random, 2, 4), size = number(random, 10, 18);
    const [first, last] = shuffle([size, size * ratio], random);
    const turns = number(random, 2, 6) * ratio;
    const final = turns * first / last;
    const [direction, opposite] = gears % 2 === 1 ? ["clockwise", "counterclockwise"] : ["counterclockwise", "clockwise"];
    return ["Gear trains", `${gears} gears mesh in a row. The first has ${first} teeth and turns ${turns} times clockwise. The last has ${last} teeth. How does it turn?`,
      `${final} turns ${direction}`, `${final} turns ${opposite}`, `${turns} turns ${direction}`, `${turns} turns ${opposite}`,
      "Count the teeth passing each contact. Every contact reverses the direction.",
      `${turns} × ${first} = ${turns * first} teeth pass each contact. Divide by ${last} for ${final} turns. After ${gears - 1} reversal${gears === 2 ? "" : "s"}, the last gear turns ${direction}.`];
  },
  random => {
    const [out, back] = shuffle([12, 18, 24, 30, 36], random);
    const distance = number(random, 1, 4) * 18;
    const pause = number(random, 2, 9) * 5;
    const there = distance * 60 / out, home = distance * 60 / back;
    const ride = there + home;
    const alternatives = new Set([ride, ride + 2 * pause, 2 * there + pause, 2 * home + pause, there + pause, home + pause]);
    return ["Travel time", `Ride ${distance} km at ${out} km/h, rest for ${pause} minutes, then return the same way at ${back} km/h. How many minutes in all?`,
      ...choices(shuffle([...alternatives].map(String), random), String(ride + pause)),
      "Divide the distance by each speed separately. Each hour has 60 minutes.",
      `The outward ride takes ${there} minutes and the return takes ${home}. Adding the rest gives ${there} + ${home} + ${pause} = ${ride + pause} minutes.`];
  },
  random => {
    const ratio = number(random, 2, 6), unit = number(random, 3, 9);
    const fast = unit * (ratio + 1), slow = fast * ratio, together = unit * ratio;
    const [a, b] = shuffle([fast, slow], random);
    return ["Work rates", `One pipe fills a pool in ${a} minutes. Another takes ${b} minutes. At steady rates, how many minutes will both need from empty?`,
      ...numeric(random, together, fast - 1),
      `How many pools could each pipe fill in ${slow} minutes?`,
      `In ${slow} minutes the fast pipe fills ${ratio} pools and the slow one fills 1. Together they fill one in ${slow} ÷ ${ratio + 1} = ${together} minutes.`];
  },
  random => {
    const both = number(random, 2, 8), first = number(random, 2, 9), second = number(random, 2, 9);
    const only = first + second;
    return ["Set lists", `The first show had ${first + both} songs and the second had ${second + both}. Neither repeated a song. Exactly ${both} were in both. How many were in just one?`,
      String(only), String(only + both), String(only + 2 * both), String(only - 1),
      "Cross the shared songs off both lists before adding.",
      `Removing the ${both} shared songs from each list leaves ${first} unique to the first show and ${second} unique to the second, for ${only} songs.`];
  },
  random => {
    const rounds = ["Round 1", "Round 2", "Semifinals", "Final"];
    const round = number(random, 0, 3), half = 2 ** round;
    // Pick seeds from opposite halves of a block feeding the chosen match.
    const start = 1 + number(random, 0, 8 / half - 1) * 2 * half;
    const a = number(random, start, start + half - 1), b = number(random, start + half, start + 2 * half - 1);
    return ["Tournament brackets", `Seeds 1–16 line up in order and play in pairs (1 vs 2, 3 vs 4, etc.). Winners pair up in order each round. When could ${a} and ${b} meet?`,
      ...choices(rounds, rounds[round]), "Each match draws from a block of 2, then 4, then 8, then 16 seeds.",
      `Seeds ${start}–${start + 2 * half - 1} form the smallest bracket block containing both players. Its ${2 * half} seeds produce one winner in round ${round + 1}.`];
  },
  random => {
    const bridge = pick(ladderWords, random);
    const adjacent = ladderWords.filter(word => neighbors(word, bridge));
    const start = pick(adjacent, random);
    const end = pick(adjacent.filter(word => word !== start && !neighbors(word, start)), random);
    // Keep the answer stable when two words could bridge the same endpoints.
    const middle = ladderWords.find(word => neighbors(start, word) && neighbors(word, end))!;
    const misses = ladderWords.filter(word => neighbors(start, word) !== neighbors(word, end));
    return ["Word ladders", `Change exactly one letter per step, keeping the others in place. Which choice fits ${start} → ✦ → ${end}?`,
      ...choices(shuffle(misses, random), middle), "Keep the letter the two ends share in the same position.",
      `${start} → ${middle} → ${end}. Only ${middle} is one letter away from both ends among these choices.`];
  },
  random => {
    const [stems, ending, misses] = pick(compounds, random);
    const [a, b, c] = shuffle(stems.split(" "), random);
    return ["Common connections", `Which word can follow ${a}, ${b} and ${c} to make three familiar single words?`,
      ...choices(misses.split(" "), ending), `Try joining each choice directly to ${a}, then check the other two.`,
      `Adding ${ending} gives ${a + ending}, ${b + ending} and ${c + ending}.`];
  },
  random => {
    const x = number(random, 3, 9), y = number(random, 3, 9);
    const shift = number(random, 1, 4) * (random() < 0.5 ? -1 : 1);
    const vertical = random() < 0.5, line = (vertical ? x : y) + shift;
    const point = (dx: number, dy: number) => `(${x + dx}, ${y + dy})`;
    const delta = 2 * shift;
    const [target, wrongAxis] = vertical ? [point(delta, 0), point(0, delta)] : [point(0, delta), point(delta, 0)];
    return ["Spatial coordinates", `On a grid, reflect the point ${point(0, 0)} across the line ${vertical ? "x" : "y"} = ${line}. Where does it land?`,
      target, wrongAxis, point(-delta, 0), point(0, -delta),
      `The mirror is ${vertical ? "vertical" : "horizontal"}. Cross it and go the same distance beyond it.`,
      `The point is ${Math.abs(shift)} unit${Math.abs(shift) === 1 ? "" : "s"} from the mirror. Move ${Math.abs(delta)} units along the ${vertical ? "x" : "y"} axis to reach ${target}.`];
  },
  random => {
    const people = shuffle(names, random).slice(0, 4), shades = shuffle(colors, random).slice(0, 4);
    const [a, b, c, d] = shuffle(people, random), [w, x, y, z] = shuffle(shades, random);
    const target = random() < 0.5 ? y : z;
    const list = (items: string[]) => `${items.slice(0, 3).join(", ")} and ${items[3]}`;
    return ["Logic grids", `${list(people)} wear ${list(shades)}, one each. ${a} wears ${w} or ${x}. ${b} wears ${w}. ${c} avoids ${z}. Who wears ${target}?`,
      ...choices(people, target === y ? c : d), `Cross out ${b} and ${w} first. Which color is left for ${a}?`,
      `${b} takes ${w}, so ${a} must wear ${x}. Only ${y} and ${z} remain. Since ${c} avoids ${z}, ${c} wears ${y} and ${d} wears ${z}.`];
  },
];
