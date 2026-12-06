// Local-only build, round 3, item 2, part 9: the question for a yes said in a few ways (variants.mjs), the same pieces as
// code's question, taken in turn; the bubble keeps code's question, on both routes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { changeQuestion } from '../checks.mjs';
import { VARIANTS, createVariants, questionParts } from '../variants.mjs';
import { wordedQuestion } from '../worded.mjs';

const now = new Date(2026, 10, 25, 14, 5).getTime();
const cases = [
  ['schedule_block', { title: 'Data cleaning', date: '2026-11-30', start: '15:00', minutes: 60 }, 'Data cleaning'],
  ['schedule_block', { title: 'Poster printing', date: '2026-11-26', start: '09:00', end: '10:00' }, 'Poster printing'],
  ['move_block', { todo: 'k3f9', date: '2026-11-26', start: '11:00' }, 'Budget review'],
  ['move_block', { todo: 'p2x7', start: '17:00' }, 'Grant report draft'],
  ['unschedule_block', { todo: 'p2x7' }, 'Grant report draft'],
  ['update_commitment', { id: 'k3f9', status: 'done' }, 'Budget review'],
  ['update_commitment', { id: 't5', status: 'dropped' }, 'Thesis chapter 2'],
  ['update_commitment', { id: 'p2x7', due: '2026-11-30' }, 'Grant report draft'],
  ['remember_commitment', { text: 'call Anna', kind: 'reminder', due: '2026-11-25T14:25' }, ''],
  ['remember_commitment', { text: 'finish the slides', due: '2026-11-27' }, ''],
];
const FIELDS = { schedule_block: ['date', 'start', 'end', 'minutes'], move_block: ['date', 'start', 'end', 'minutes'], remember_commitment: ['due'], update_commitment: ['due'], unschedule_block: [] };
let v = createVariants();
for (const [tool, args, title] of cases) {
  v = createVariants();
  const q = changeQuestion({ tool, args, title, now });
  const p = questionParts(q);
  assert.ok(p, `a shape for ${q}`);
  const said = VARIANTS[p.kind].map(() => v(q));
  assert.equal(said[0], q, 'the first is code\'s own');
  assert.equal(new Set(said).size, said.length, `${q}: each in turn`);
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1], 'never the same twice running');
  assert.equal(v(q), q, 'then from the start again');
  // every variant holds the pieces, and nothing more: it passes the same checks as Claude's sentence would
  for (const s of said) {
    const r = wordedQuestion({ ask: s, tool, given: args, args, title: title || args.text, now, timeFields: FIELDS[tool] });
    assert.ok(r.ok, `${s} → ${JSON.stringify(r)}`);
  }
}
v = createVariants();
assert.equal(v('Save the note "Lab": "x"?'), 'Save the note "Lab": "x"?', 'a shape that isn\'t here: code\'s');
assert.equal(v('Book a private to-do tomorrow at 09:00 for 1 hour?'), 'Book a private to-do tomorrow at 09:00 for 1 hour?');
assert.equal(v('Book a private to-do tomorrow at 09:00 for 1 hour?'), 'Shall I book a private to-do tomorrow at 09:00 for 1 hour?');
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /\}\) \?\? variant\(question\);\n\s*try \{ yes = \(await answers\.ask\(\{ placeholder: question, spoken,/, 'Claude\'s route: Claude\'s sentence first, then a variant; the bubble code\'s');
assert.match(side, /answers\.ask\(\{ placeholder: question, spoken: variant\(question\), choices: \['Yes', 'No'\], limit: true \}\)/, 'the local route: a variant; the bubble code\'s');
console.log('the question for a yes in a few ways (round 3, item 2, part 9): passed');
