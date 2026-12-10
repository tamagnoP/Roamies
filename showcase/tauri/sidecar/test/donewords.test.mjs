// The owner, 2026-11-28 21:26 (item 1): the done words, decided by code on both routes (donewords.mjs), from the
// first clause when what follows asks for nothing; "it" by code (check-in, block, last tool); the small words shared.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DONE_WORDS, WHICH_NONE, asksNothing, doneAsk, doneLine, firstClause, isWhichNone, whichChoices, whichIt, whichQuestion } from '../donewords.mjs';
import { FOURTH, THIRD, createAnswers } from '../answers.mjs';
import { createFlow } from '../flow.mjs';
import { settingsDefaults } from '../pi.mjs';
import os from 'node:os';
import path from 'node:path';
import { smallFill } from '../phrases.mjs';

const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const items = [{ id: 'c1', title: 'Test number one' }, { id: 'c2', title: 'Report' }, { id: 'c3', title: 'Call the bank' }];
const ask = (t) => doneAsk(t, { items, fill });

// ---- 1. the words he accepted, each form, with the small words around them
assert.equal(DONE_WORDS.length, 25);
for (const t of ['tick it off', 'tick that off', 'check it off', 'cross that off', 'mark it done', 'mark it as done', 'mark that done', "that's done", "it's done", "that one's done", "I'm done with it", "I'm done with that",
  'Jarvis, tick it off, please', 'hey, can you tick it off', 'um, mark it as done, sir', 'okay, that\'s done', 'could you check that off now', 'so tick it off', 'well, that\'s done', 'So, Jarvis, just tick it off'])
  assert.deepEqual(ask(t), { it: true }, t);
for (const [t, id] of [['tick off the report', 'c2'], ['tick the report off', 'c2'], ['check off Call the bank', 'c3'], ['cross off report', 'c2'], ['mark the report done', 'c2'], ['mark Report as done', 'c2'],
  ['Report is done', 'c2'], ['the report is done', 'c2'], ["I've finished the report", 'c2'], ['I have finished call the bank', 'c3'], ["I'm done with the report", 'c2'], ['Jarvis, can you please mark call the bank as done?', 'c3']])
  assert.equal(ask(t)?.id, id, t);
// the owner's sentence at 20:02:02, with its reason after the first clause
assert.deepEqual(ask('Jarvis, can you please tick off the test number one that we had scheduled for today? I will not be able to do it.'), { id: 'c1', title: 'Test number one' });
for (const t of ["Tick it off, I won't manage it.", 'tick it off - no time today', 'mark it done because I finished it', 'tick it off as I did it this morning', "that's done. It took ages."]) assert.deepEqual(ask(t), { it: true }, `a reason after it: ${t}`);

// ---- 2. what must not pass: other things, questions, more requests, "done" alone, words outside the table
for (const t of ['done', 'Done.', 'all done', 'tick off the box in the form', 'is the report done?', 'is it done?', "mark the plot's axes", 'mark the report', 'cross the road', 'the report is due',
  'tick it off and book a call', 'tick it off, then remind me at 5', 'tick it off. Can you book the next one?', 'tick it off, and what is next?', 'tick it off, please book another for Friday', 'the report is done, so what is next?',
  'and tick it off', 'tick off the report and the slides', 'check off my emails', 'I have finished reading', "I'm done with this conversation", 'report done', ''])
  assert.equal(ask(t), null, `not: ${t}`);
// two to-dos with the title: which one
assert.deepEqual(doneAsk('tick off the report', { items: [...items, { id: 'c9', title: 'report' }], fill }), { which: [{ id: 'c2', title: 'Report' }, { id: 'c9', title: 'report' }] });

// ---- 3. the first clause and what follows it
assert.deepEqual(firstClause('Jarvis, tick it off, I won\'t manage it.', fill), ['Jarvis, tick it off', "I won't manage it."]);
assert.deepEqual(firstClause('Can you, please, tick it off? Thanks', fill), ['Can you, please, tick it off', 'Thanks']);
assert.deepEqual(firstClause('tick it off', fill), ['tick it off', '']);
for (const r of ['', "I won't manage it.", 'I will not be able to do it.', 'it took ages', 'no time today', 'please', 'thanks']) assert.ok(asksNothing(r, fill), `asks nothing: ${r}`);
for (const r of ['can you book another?', 'and book a call', 'then remind me at 5', 'please book another for Friday', 'what is next', 'move the rest to Friday', 'could you open my mail']) assert.ok(!asksNothing(r, fill), `asks something: ${r}`);

// ---- 4. "it": the first level with exactly one wins; two or three are asked about; none: as before
const A = { id: 'a', title: 'A' }, B = { id: 'b', title: 'B' }, C = { id: 'c', title: 'C' }, D = { id: 'd', title: 'D' };
assert.deepEqual(whichIt([[A], [B], [C]]), A, 'the check-in first');
assert.deepEqual(whichIt([[], [B], [C]]), B, 'then a block under way or just ended');
assert.deepEqual(whichIt([[], [], [C]]), C, 'then what the last request\'s tools touched');
assert.deepEqual(whichIt([[], [B, C], [D]]), { which: [B, C] }, 'two in the first level that has any: asked');
assert.deepEqual(whichIt([[], [], [A, B, C, D]]), { which: [A, B, C] }, 'three at most');
assert.deepEqual(whichIt([[A, A], [], []]), A, 'the same one twice is one');
assert.equal(whichIt([[], [], []]), null);

// ---- 5. the lines, worded by code
assert.equal(doneLine('Test number one', 'both'), '"Test number one" is done, here and in Super Productivity.');
assert.equal(doneLine('Test number one', 'here'), '"Test number one" is done here; Super Productivity gets it when it\'s open.');
assert.equal(doneLine('Test number one', 'only'), '"Test number one" is done.');
assert.equal(whichQuestion([A, B]), 'Which one is done: "A" or "B"?');
assert.equal(whichQuestion([A, B, C]), 'Which one is done: "A", "B" or "C"?');

// ---- 6. where it is used: before any request, typed and spoken, on both routes; "it" from the three places
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /if \(!area\?\.file && isLeftAsk\(text\)\)[^\n]*\n(?:\s*\/\/[^\n]*\n)*(?:\s*if \(!area\?\.file && isCheckAsk\(text\)\)[^\n]*\n(?:\s*\/\/[^\n]*\n)*)?(?:\s*if \(!area\?\.file && meaningTaken\(text, true, alts\)\) return;\n(?:\s*\/\/[^\n]*\n)*)?\s*if \(!area\?\.file && doneAsked\(text, true\)\) return;\n(?:\s*\/\/[^\n]*\n)*(?:\s*if \(!area\?\.file && whichAsked\(text, true\)\) return;\n(?:\s*\/\/[^\n]*\n)*)?(?:\s*if \(!area\?\.file && mentionTaken\(text, true\)\) return;\n(?:\s*\/\/[^\n]*\n)*)?\s*const fq = area\?\.file \? null : finder\.ask/, 'spoken: before the request is made (either route)');
assert.match(side, /const fq = finder\.ask\(text, personaName\(\)\); if \(doneAsked\(text, false\)\) return; (?:if \(whichAsked\(text, false\)\) return; )?if \(isReviewAsk\(text\)\)/, 'typed: the same');
assert.match(side, /const checked = lastCheckIn && t - lastCheckIn\.at <= near \? \[lastCheckIn\.id\] : \[\];/);
assert.match(side, /checking = true; lastCheckIn = \{ id: item\.data\?\.id, at: Date\.now\(\) \};/, 'the check-in asked is noted');
assert.match(side, /return \[pick\(checked\), pick\(blocks\), pick\(thirdLevel\(todoTouched\.seq === reqSeq \? todoTouched\.ids : \[\], mentions\.list\(tryv\(\(\) => privateMode\(\), false\)\)\)\)\];/, 'in his order; follow-ups (2026-12-09): the third level, else what was just mentioned');
assert.match(side, /await markDone\(t\.id\);/, 'marked done as a check-in\'s "Done" marks it');
assert.match(side, /const TOUCHING = new Set\(\['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block', 'set_priority'\]\);/);

assert.match(side, /for \(const c of tryv\(\(\) => openCommitments\(\), \[\]\)\) if \(!before\.has\(c\.id\)\) touchTodo\(c\.id\);/, 'a to-do a tool made (a block\'s new task) counts as touched');

// ---- 7. the owner, 2026-11-29: "which one?" gets a last button, "None of these": nothing changed, the exchange ends
assert.equal(WHICH_NONE, 'None of these');
assert.deepEqual(whichChoices([A, B]), ['A', 'B', 'None of these']);
assert.deepEqual(whichChoices([A, B, C]), ['A', 'B', 'C', 'None of these']);
for (const t of ['none of these', 'None of these, Jarvis.', 'uh, neither', 'none', 'neither of them, sir', 'so, none of these']) assert.ok(isWhichNone(t, fill), t);
for (const t of ['none of these is done', 'the first', 'A', 'neither A nor B', '']) assert.ok(!isWhichNone(t, fill), `not: ${t}`);
// by position: two titles and None (three buttons), three titles and None (four: the page's fourth answers with FOURTH)
for (const list of [[A, B], [A, B, C]]) {
  const clicks = [...list.map((x, row) => ({ kind: 'pick', row })), { kind: 'none' }];
  const answers = ['yes', 'second', THIRD, FOURTH].slice(0, clicks.length);
  for (const [i, click] of answers.entries()) {
    let shown = null;
    const a = await createAnswers({ ask: async (o) => { shown = o; return click; } }).ask({ placeholder: whichQuestion(list), choices: whichChoices(list), clicks, parse: () => null, hint: 'x' });
    assert.deepEqual(a, clicks[i], `${list.length} titles, button ${i + 1}`);
    assert.equal(shown.fourth, list.length === 3 ? FOURTH : undefined, 'a fourth only with four buttons');
  }
}
assert.match(side, /choices: whichChoices\(t\.which\), clicks: \[\.\.\.t\.which\.map\(\(x, row\) => \(\{ kind: 'pick', row \}\)\), \{ kind: 'none' \}\]/, 'the question\'s buttons');
assert.match(side, /parse: \(s\) => \(isWhichNone\(s, standPhrase\(\)\[1\]\) \? \{ kind: 'none' \} : pickRow\(s, rows, \{ persona: personaName\(\) \}\)\)/, 'said: "none of these"');
assert.match(side, /if \(a\?\.kind === 'none'\) \{ (?:codeExchange\(said, [^;]*\); )?flow\.endNow\('none'\); return; \}[^\n]*\n\s*if \(a\?\.kind !== 'pick'\) \{ (?:codeExchange\(said, [^;]*\); )?flow\.settle\(\); return; \}[^\n]*\n\s*t = t\.which\[a\.row\];/, 'None of these: nothing marked, the exchange ended');
{
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'which-none-')));
  const logs = [];
  const flow = createFlow({ home, settings: () => settingsDefaults(home), announce: async () => {}, log: (k, d) => logs.push([k, d]) });
  flow.endNow('none'); assert.equal(logs.filter(([k]) => k === 'exchange_end').length, 0, 'no exchange open: nothing to end');
  flow.start(); assert.equal(flow.open(), true);
  flow.endNow('none');
  assert.equal(flow.open(), false); assert.deepEqual(logs.find(([k]) => k === 'exchange_end'), ['exchange_end', { by: 'none' }]);
  fs.rmSync(home, { recursive: true, force: true });
}

console.log('the done words by code: passed');
