import assert from "node:assert/strict";
import test from "node:test";
import { createRandom } from "../packages/runtime/dist/index.js";
import { puzzles } from "../packages/atlas-quest/dist/puzzles.js";
import { question } from "../packages/atlas-quest/dist/questions.js";
import { trivia } from "../packages/atlas-quest/dist/trivia.js";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const directions = ["north", "east", "south", "west"];
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// Whole words, including partial matches, rather than an answer per clue.
const dictionary = new Set(`
  starlight daylight flashlight starfish daytime flashback treehouse lighthouse farmhouse
  farmland treetop lightbulb bedroom classroom bathroom bedtime classmate bathtub baseball
  football snowball baseline footprint snowflake bluebird blackbird songbird blueprint blackboard
  songbook catfish swordfish catnap swordplay notebook storybook cookbook notepad storyline cooktop
  pancake cupcake cheesecake panhandle cheeseboard cheesecloth snowman mailman fireman mailbox
  fireplace toolbox lunchbox toolkit lunchtime playtime bedspread playground homework teamwork
  paperwork hometown teammate paperback waterfall rainfall snowfall watermelon rainbow mainland
  grassland mainline grasshopper keyboard surfboard skateboard keyhole surfside skatepark handbag
  mailbag sandbag handprint sandman sandstone spaceship steamship flagship spacesuit steamboat flagpole
  shoreline hairline shorebird haircut rooftop tabletop hilltop roofline tablecloth hillcrest
  footstep highway doorway runway highlight doorbell rundown seaside bedside hillside seashell touchdown
  countdown breakdown touchstone countless breakfast playback comeback playhouse`.trim().split(/\s+/));

function permutations(items) {
  if (!items.length) return [[]];
  return items.flatMap(item =>
    permutations(items.filter(other => other !== item)).map(rest => [item, ...rest]));
}

// Read the clues as presented. Solve each generated puzzle independently of
// the generator, the answer key and the explanation.
function solves({ category, prompt }, answer) {
  const numbers = (prompt.match(/\d+/g) ?? []).map(Number);
  const [a, b, c, d] = numbers;
  switch (category) {
    case "Wayfinding": {
      const start = directions.indexOf(prompt.split(" ")[1].slice(0, -1));
      const change = prompt.match(/turn \w+/g).reduce((value, turn) => {
        return value + { "turn right": 1, "turn left": 3, "turn back": 2 }[turn];
      }, 0);
      return answer.toLowerCase() === directions[(start + change) % 4];
    }
    case "Number pattern": {
      const terms = prompt.split("?")[1].replace("✦", answer).split("·").map(Number);
      const gaps = terms.slice(1).map((term, i) => term - terms[i]);
      return gaps.slice(1).every((gap, i) => gap - gaps[i] === gaps[1] - gaps[0]);
    }
    case "The balance": return Number(answer) / c + b === a;
    case "Cipher": {
      const [plain, coded, target] = prompt.match(/[A-Z]{4}/g);
      const shifts = Array.from(plain + target, (char, i) =>
        (26 + (coded + answer).charCodeAt(i) - char.charCodeAt(0)) % 26);
      return new Set(shifts).size === 1;
    }
    case "Shelf order": {
      const [, second, third, first, again, last, rank] = prompt.match(
        /the (\w+) sits just before the (\w+)\. The (\w+) is left of the (\w+)\. The (\w+) is last\. What comes (\w+)/);
      assert.equal(second, again);
      return answer === { first, second, third, fourth: last }[rank];
    }
    case "Calendar": {
      const day = days.findIndex(day => prompt.includes(day));
      return days[(day + a) % 7] === answer;
    }
    case "Trade routes": return Number(answer) === a * c + b * d;
    case "Letter pattern": {
      const series = prompt.split("follows ")[1].slice(0, -1).split(" · ").concat(answer);
      const jumps = series.slice(1).map((char, i) =>
        (26 + alphabet.indexOf(char) - alphabet.indexOf(series[i])) % 26);
      return new Set(jumps).size === 1;
    }
    case "The menagerie": return 2 * (a - Number(answer)) + 6 * Number(answer) === b;
    case "The necklace": {
      const beads = prompt.split(" — ")[1].split(".")[0].split(", ");
      return answer === beads[(a - 1) % beads.length];
    }
    case "Truth and lies": {
      const signs = Array.from(prompt.matchAll(/“(.+?)\.”/g), match => match[1]);
      assert.equal(signs.length, 3);
      const count = signs.filter(sign => sign.startsWith("Not in ")
        ? sign.slice(7) !== answer : sign.slice(3).split(" or ").includes(answer)).length;
      return count === (prompt.includes("one sign") ? 1 : 2);
    }
    case "Tournament standings": {
      const wins = Number(answer), draws = b - c - wins;
      return draws >= 0 && wins * d + draws === a;
    }
    case "Combination locks": {
      const [x, y, z] = [...answer].map(Number);
      const offsets = Array.from(prompt.matchAll(/(\d+) (above|below)/g),
        ([, by, where]) => Number(by) * (where === "above" ? 1 : -1));
      return x + y + z === a && x - y === offsets[0] && z - y === offsets[1];
    }
    case "Round-robin matches": {
      const meetings = prompt.includes("once") ? 1 : prompt.includes("twice") ? 2 : 3;
      let count = 0;
      for (let i = 1; i <= a; i++) for (let j = i + 1; j <= a; j++) count += meetings;
      return count === Number(answer) + b;
    }
    case "Probability": {
      const [top, bottom] = answer.split("/").map(Number);
      let favorable = 0, possible = 0;
      for (let i = 0; i < a + b; i++) {
        for (let j = i + 1; j < a + b; j++) {
          if (i < a && j < a) favorable++;
          possible++;
        }
      }
      return favorable * bottom === possible * top;
    }
    case "Gear trains": {
      const [turns, , direction] = answer.split(" ");
      let clockwise = true;
      for (let i = 1; i < a; i++) clockwise = !clockwise;
      return Number(turns) * d === b * c && direction === (clockwise ? "clockwise" : "counterclockwise");
    }
    case "Travel time": return (Number(answer) - c) * b * d === a * 60 * (b + d);
    case "Work rates": return Number(answer) * (a + b) === a * b;
    case "Set lists": return Number(answer) + 2 * c === a + b;
    case "Tournament brackets": {
      let [left, right] = numbers.slice(-2);
      for (const stage of ["Round 1", "Round 2", "Semifinals", "Final"]) {
        left = Math.ceil(left / 2);
        right = Math.ceil(right / 2);
        if (left === right) return stage === answer;
      }
      return assert.fail(prompt);
    }
    case "Word ladders": {
      const ends = prompt.match(/[A-Z]{3}/g);
      return ends.length === 2 && ends.every(end => [...end].filter((letter, i) => answer[i] !== letter).length === 1);
    }
    case "Common connections": {
      const stems = prompt.match(/[A-Z]{2,}/g);
      assert.equal(stems.length, 3);
      const matches = stems.filter(stem => dictionary.has((stem + answer).toLowerCase()));
      assert.ok(matches.length > 0, `${answer} should fit at least one stem in ${prompt}`);
      return matches.length === 3;
    }
    case "Spatial coordinates": {
      const [x, y, line] = prompt.match(/-?\d+/g).map(Number);
      const [u, v] = answer.match(/-?\d+/g).map(Number);
      return prompt.includes("x =") ? y === v && (x + u) / 2 === line : x === u && (y + v) / 2 === line;
    }
    case "Logic grids": {
      const [, names, colors, first, either, or, second, fixed, third, avoid, target] = prompt.match(
        /^(.+) wear (.+), one each\. (\w+) wears (\w+) or (\w+)\. (\w+) wears (\w+)\. (\w+) avoids (\w+)\. Who wears (\w+)/);
      const people = names.split(/, | and /);
      const matches = permutations(colors.split(/, | and /)).filter(row =>
        [either, or].includes(row[people.indexOf(first)]) &&
        row[people.indexOf(second)] === fixed && row[people.indexOf(third)] !== avoid);
      assert.equal(matches.length, 1, prompt);
      return matches[0][people.indexOf(answer)] === target;
    }
    default: assert.fail("Missing independent check for " + category);
  }
}

test("all 24 generators produce varied, bounded puzzles with one defensible choice", () => {
  const families = new Set();
  const solutions = new Map();
  for (const generate of puzzles) {
    const prompts = new Set();
    for (let seed = 0; seed < 512; seed++) {
      const entry = generate(createRandom(seed));
      const [category, prompt, correct, a, b, c, hint, explanation] = entry;
      const answers = [correct, a, b, c];
      families.add(category);
      prompts.add(prompt);
      assert.equal(entry.length, 8);
      assert.ok(entry.every(value => value?.trim()), prompt);
      assert.doesNotMatch(entry.join(" "), /undefined|NaN/);
      assert.ok(prompt.length <= 140 && hint.length <= 85 && explanation.length <= 160, prompt);
      assert.ok(answers.every(choice => choice.length <= 28), prompt);
      assert.equal(new Set(answers).size, 4, prompt);
      assert.deepEqual(answers.filter(choice => solves({ category, prompt }, choice)), [correct], prompt);
      if (solutions.has(prompt)) assert.equal(correct, solutions.get(prompt), prompt);
      solutions.set(prompt, correct);
    }
    assert.ok(prompts.size >= 24, [...prompts][0]);
  }
  assert.equal(families.size, 24);
  assert.equal(puzzles.length, families.size);
});

test("each generated puzzle has exactly one matching choice across seeds and distant bookmarks", () => {
  const cards = new Set(trivia.map(entry => entry[1]));
  for (const seed of ["1996", "x", "star"]) {
    const types = new Map();
    for (let i = 0; i < 1500; i++) {
      const q = question(seed, i < 750 ? i : i + 1234567);
      if (cards.has(q.prompt)) continue;
      if (!types.has(q.category)) types.set(q.category, new Set());
      types.get(q.category).add(q.prompt);
      const matches = q.answers.filter(answer => solves(q, answer));
      assert.deepEqual(matches, [q.answers[q.correct]], q.prompt);
      assert.doesNotMatch(q.prompt + q.explanation, /undefined|NaN/);
    }
    assert.equal(types.size, puzzles.length);
    for (const prompts of types.values()) assert.ok(prompts.size >= 16);
  }
});
