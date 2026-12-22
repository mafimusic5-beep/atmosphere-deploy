import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGS } from '../core.mjs';
import { parseSearchIntent } from '../search-intent.mjs';

const keys = new Set(['city', 'days', 'dayOffset', 'weekday', 'metric', 'recognized', 'conflicts', 'blocked']);
const cityKey = value => String(value ?? '').normalize('NFC').toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
let failures = 0;
let total = 0;

for (const lang of LANGS) {
  const file = new URL(`./search-corpus/${lang}.jsonl`, import.meta.url);
  const cases = readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const queries = new Set();
  const tags = new Map();
  const start = failures;

  for (const {q, tags: labels, expect} of cases) {
    assert.ok(typeof q === 'string' && q.length >= 2 && q.length <= 120, `${lang}: invalid query`);
    assert.ok(!queries.has(cityKey(q)), `${lang}: duplicate query ${q}`);
    queries.add(cityKey(q));
    assert.ok(Array.isArray(labels) && labels.length, `${lang}: missing tags for ${q}`);
    for (const label of labels) tags.set(label, (tags.get(label) ?? 0) + 1);
    assert.ok(Object.keys(expect).length, `${lang}: empty expectation for ${q}`);
    const parsed = parseSearchIntent(q);

    for (const [key, expected] of Object.entries(expect)) {
      assert.ok(keys.has(key), `${lang}: unknown field ${key}`);
      let actual = parsed[key];
      let wanted = expected;
      if (key === 'city') [actual, wanted] = [cityKey(actual), cityKey(wanted)];
      if (key === 'conflicts' || key === 'blocked') {
        [actual, wanted] = [[...(actual ?? [])].sort(), [...wanted].sort()];
      }
      try {
        assert.deepEqual(actual, wanted);
      } catch {
        failures++;
        console.error(`${lang.toUpperCase()} ${JSON.stringify(q)} ${key}: expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`);
      }
    }
  }

  assert.ok(cases.length >= 100, `${lang}: need at least 100 distinct queries`);
  assert.ok((tags.get('negative') ?? 0) >= 5, `${lang}: need negative cases`);
  for (const tag of ['city', 'metric', 'mixed', 'typo', 'conflict']) assert.ok(tags.has(tag), `${lang}: missing ${tag} cases`);
  total += cases.length;
  console.log(`${lang.toUpperCase()} ${cases.length} queries, ${tags.get('negative')} negative, ${failures - start} failed assertions`);
}

console.log(`${total} multilingual queries, ${failures} failed assertions`);
process.exitCode = failures ? 1 : 0;
