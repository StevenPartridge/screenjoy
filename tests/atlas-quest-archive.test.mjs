import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { question } from "../packages/atlas-quest/dist/questions.js";
import { trivia } from "../packages/atlas-quest/dist/trivia.js";

const cards = new Map(trivia.map(card => ["card:" + card[8], card]));

test("archive has 600 individually indexed cards in the editorial mix", () => {
  const index = readFileSync(new URL("../packages/atlas-quest/REFERENCES.md", import.meta.url), "utf8");
  const topics = {}, grades = [0, 0, 0], prompts = new Set();
  const sources = new Map([...index.matchAll(/^- `([\w-]+)` (.+)$/gm)].map(([, id, url]) => [id, url]));
  assert.equal(sources.size, 600);
  assert.equal(cards.size, 600);
  for (const [topic, prompt, correct, a, b, c, hint, explanation, id, difficulty] of trivia) {
    const choices = [correct, a, b, c];
    assert.equal(new Set(choices.map(text => text.toLowerCase())).size, 4, id);
    assert.ok(choices.every(text => text.trim() && text.length <= 28), id);
    assert.ok(prompt.trim() && prompt.length <= 140, id);
    assert.ok(hint.trim() && hint.length <= 85, id);
    assert.ok(explanation.trim() && explanation.length <= 160, id);
    assert.doesNotMatch(prompt, /(?:hammers.*(?:keys|strings)|(?:keys|strings).*hammers)/i);
    prompts.add(prompt.toLowerCase().replace(/[^a-z0-9]/g, ""));
    topics[topic] = (topics[topic] ?? 0) + 1;
    grades[difficulty - 1]++;
    const source = sources.get(id);
    if (source === "Original reasoning or wordplay") assert.ok(["Logic & math", "Wordplay"].includes(topic));
    else assert.match(source, /\]\(https:\/\/.+\)$/, id);
  }
  assert.equal(prompts.size, 600);
  assert.deepEqual(grades, [180, 300, 120]);
  assert.deepEqual(topics, {
    Music: 90, "Film & TV": 75, "Games & internet": 65, Sports: 65, "Science & space": 65,
    "History & geography": 60, Technology: 50, Wordplay: 50, "Logic & math": 45, "Life & culture": 35,
  });
});

test("a circuit mixes topics and difficulty and gives every puzzle family a turn", () => {
  for (const seed of ["1996", "720423", "雪", "golf"]) {
    for (const legacy of [0, 246]) {
      const ids = new Set(), opening = new Set(), families = new Set();
      let lastTopic, hard = 0, authored = 0;
      for (let i = 0; i < 1000; i++) {
        const q = question(seed, i + legacy, legacy);
        assert.ok(!ids.has(q.id), q.id);
        ids.add(q.id);
        const card = cards.get(q.id);
        if (card) {
          if (i < 10) opening.add(q.category);
          assert.notEqual(q.category, lastTopic);
          lastTopic = q.category;
          hard += Number(card[9] === 3);
          authored++;
        } else {
          assert.ok(!families.has(q.category));
          families.add(q.category);
          if (families.size === 24) families.clear();
        }
        if (i % 5 === 4) {
          assert.equal(authored, 3);
          assert.ok(hard <= 1);
          hard = authored = 0;
        }
      }
      assert.equal(opening.size, 6);
    }
  }
});
