// Local-only build, round 3, item 2, part 9: code's questions said in a few ways (variants.mjs), the same pieces as code's
// question, taken in turn; the bubble keeps code's question, on both routes. The owner, 2026-12-06: the clipped form is
// not said; a question about what Ladoa would do is said "Shall I …?" or "…: shall I …?" only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { changeQuestion, bareQuestion, BLOCK_OR_DEADLINE, QUESTIONS } from '../checks.mjs';
import { checkQuestion } from '../checkin.mjs';
import { dayChoice } from '../calendar.mjs';
import { whichQuestion } from '../donewords.mjs';
import { WHICH_QUESTION } from '../pieces.mjs';
import { SHALL, SHAPES, VARIANTS, createVariants, questionParts } from '../variants.mjs';
import { wordedQuestion } from '../worded.mjs';

const now = new Date(2026, 10, 25, 14, 5).getTime();
const changes = [
  ['schedule_block', { title: 'Data cleaning', date: '2026-11-30', start: '15:00', minutes: 60 }, 'Data cleaning'],
  ['schedule_block', { title: 'Poster printing', date: '2026-11-26', start: '09:00', end: '10:00' }, 'Poster printing'],
  ['move_block', { todo: 'k3f9', date: '2026-11-26', start: '11:00' }, 'Budget review'],
  ['move_block', { todo: 'p2x7', start: '17:00' }, 'Grant report draft'],
  ['unschedule_block', { todo: 'p2x7' }, 'Grant report draft'],
  ['update_commitment', { id: 'k3f9', status: 'done' }, 'Budget review'],
  ['update_commitment', { id: 't5', status: 'dropped' }, 'Thesis chapter 2'],
  ['update_commitment', { id: 'k3f9', status: 'open' }, 'Budget review'],
  ['update_commitment', { id: 'p2x7', due: '2026-11-30' }, 'Grant report draft'],
  ['remember_commitment', { text: 'call Anna', kind: 'reminder', due: '2026-11-25T16:00' }, ''],
  ['remember_commitment', { text: 'finish the slides', due: '2026-11-27' }, ''],
];
const FIELDS = { schedule_block: ['date', 'start', 'end', 'minutes'], move_block: ['date', 'start', 'end', 'minutes'], remember_commitment: ['due'], update_commitment: ['due'], unschedule_block: [] };
const days = dayChoice({ name: 'Monday', first: new Date(2026, 10, 30), second: new Date(2026, 11, 7) });
// code's questions that change nothing, as code words them
const others = [
  'Shall I take "push it" as "move the block" from now on?',
  '"Call the bank about the card" has been open since Monday 23 November, the first of 3. Keep it open?',
  '"Call the bank about the card" has been open since Monday 23 November. Keep it open?',
  'Close the open item "Call the bank about the card"?',
  checkQuestion('block', 'Grant report draft', 0),
  checkQuestion('due', 'Grant report draft', new Date(2026, 10, 25, 17, 0).getTime()),
  checkQuestion('again', 'Grant report draft', 0),
  'When will you do Grant report draft?',
  'Grant report draft was planned for 10:00 to 11:00 and isn\'t done. When will you do it?',
  'Grant report draft was due at 17:00 and isn\'t done. When will you do it?',
  'Grant report draft needs a new time: it was Monday 23 November, 10:00. When will you do it?',
  '"Budget review", 15:00 to 16:00 on Monday, overlaps "Team meeting". Put it there anyway?',
  '"Budget review", 15:00 to 16:00 on Monday: nothing is in the way any more. Put it there?',
  'Budget review is already booked for Monday, 15:00. Move it, or make a second one?',
  'Budget review already has a slot kept for Monday, 15:00. Move it, or make a second one?',
  'Is this Budget review, or a new task?',
  days.question,
  '"Budget review" is urgent and important and has no block. Book one?',
  '"Budget review" is dropped here. Close it in Super Productivity too?',
  'Super Productivity has 3 open tasks that aren\'t on my to-do list. Add them, and keep new ones on my list from now on?',
  'Super Productivity has 1 open task that isn\'t on my to-do list. Add it, and keep new ones on my list from now on?',
  ...Object.values(QUESTIONS), bareQuestion(5), WHICH_QUESTION, BLOCK_OR_DEADLINE,
  whichQuestion([{ title: 'Budget review' }, { title: 'Budget memo' }]),
];
// the pieces: what is quoted, every number and time, the days and months; each spoken form holds the same, no more
const pieces = (s) => [...(s.match(/"[^"]*"/g) ?? []), ...(s.replace(/"[^"]*"/g, ' ').match(/\d+(?::\d{2})?(?:st|nd|rd|th)?|\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|today|tomorrow|tonight)\b/gi) ?? [])].map((x) => x.toLowerCase()).sort();
const seen = new Set();
const each = (q, more = () => {}) => {
  const p = questionParts(q);
  assert.ok(p, `a shape for ${q}`);
  seen.add(p.kind);
  const v = createVariants(), list = VARIANTS[p.kind], said = list.map(() => v(q));
  assert.ok(list.length >= 2, `${p.kind}: at least two`);
  assert.equal(new Set(said).size, said.length, `${q}: each in turn`);
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1], 'never the same twice running');
  assert.equal(v(q), said[0], 'then from the start again');
  for (const s of said) {
    assert.ok(!/‹|›/.test(s), `${s}: every slot filled`);
    assert.match(s, /\?$/, `${s}: a question`);
    assert.deepEqual(pieces(s), pieces(q), `${s}: the pieces of "${q}"`);
    if (SHALL.has(p.kind)) assert.match(s, /^Shall I |: shall I |\. Shall I |^From now on, shall I /, `${s}: "Shall I …" only`);
    more(s);
  }
  // the clipped form (code's own, not a full sentence) is not said
  if (!/^(?:Shall I|Is|When|Which one is|Your block)\b|\b(?:Is it done|When will you do it)\?$/.test(q)) assert.ok(!said.includes(q), `${q}: the clipped form is not said`);
  return said;
};
for (const [tool, args, title] of changes) {
  const q = changeQuestion({ tool, args, title, now });
  // every spoken form of a change passes the same checks as Claude's sentence would
  each(q, (s) => { const r = wordedQuestion({ ask: s, tool, given: args, args, title: title || args.text, now, timeFields: FIELDS[tool] }); assert.ok(r.ok, `${s} → ${JSON.stringify(r)}`); });
}
for (const q of others) each(q);
for (const [kind] of SHAPES) assert.ok(seen.has(kind), `${kind}: tested`);
assert.deepEqual(Object.keys(VARIANTS).sort(), SHAPES.map(([k]) => k).sort(), 'a list for every shape');
// the clipped change forms are the bubble's, never said
const v = createVariants();
assert.equal(v('Save the note "Lab": "x"?'), 'Save the note "Lab": "x"?', 'a shape that isn\'t here: code\'s');
assert.equal(v('Book a private to-do tomorrow at 09:00 for 1 hour?'), 'Shall I book a private to-do tomorrow at 09:00 for 1 hour?');
assert.equal(v('Mark "Budget review" as done?'), 'Shall I mark "Budget review" as done?');
assert.equal(v('Remind you to call Anna at 16:00?'), 'Shall I remind you to call Anna at 16:00?');
assert.equal(v('Remind you to call Anna at 16:00?'), 'Call Anna at 16:00: shall I remind you?');
assert.equal(v('Which day?'), 'Which day would you like?');
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /question: \(q\) => flow\.question\(\{ \.\.\.q, brief: spokenForm\(q\.brief\) \}\)/, 'every question of the bubble is said through its spoken form, both routes');
assert.match(side, /const spokenForm = \(brief\) => \{ const max = limitsFor\(HOME\)\.spokenQuestionChars, b = String\(brief \?\? ''\), v = variant\(b\); return \(v\.length <= max \? v : b\)\.slice\(0, max\); \};/, 'code\'s own when the spoken form would be too long');
assert.match(side, /\}\) \?\? question;\n\s*try \{ yes = \(await askChange\(\{ tool: t\.name, args: p\.args, said: askNow\?\.text \}, \{ placeholder: question, spoken,/, 'Claude\'s route: Claude\'s sentence first; the bubble code\'s');
console.log('code\'s questions in a few ways (round 3, item 2, part 9): passed');
