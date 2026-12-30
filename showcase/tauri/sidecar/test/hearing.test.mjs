// The owner's second queue, item 6, step 5: the word list, near titles, the persona's name heard near (hearing.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIXED_WORDS, WORD_LIST, looseName, nearName, nearTitle, nearTitles, wordList } from '../hearing.mjs';
import { doneAsk, nearQuestion } from '../donewords.mjs';
import { phraseWords } from '../phrases.mjs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

// ---- the word list: the names first, then the fixed words, the stand-down phrase, projects, masked names, to-dos
{
  const todos = [
    { text: 'Undated thing', due: null }, { text: 'Grant report', due: 3000 }, { text: 'Budget review', due: 1000 },
    { text: 'Dentist appointment', due: 500, private: true }, { text: '  ', due: 1 }, { text: 'budget REVIEW', due: 2000 },
  ];
  const w = wordList({ persona: 'Jarvis', owner: 'Office', standDown: 'stand down', projects: ['plotting-scripts', '/Users/x/Code/confocal/'], masked: ['Acme Bio'], todos });
  assert.deepEqual(w, ['Jarvis', 'Office', ...FIXED_WORDS, 'stand down', 'plotting-scripts', 'confocal', 'Acme Bio', 'Budget review', 'Grant report', 'Undated thing']);
  assert.ok(!w.includes('Dentist appointment'), 'a private title is left out by default');
  const p = wordList({ persona: 'Jarvis', todos, privateTitles: true });
  assert.equal(p[p.indexOf('Budget review') - 1], 'Dentist appointment', 'with privateTitles: in, soonest due first');
  const many = wordList({ persona: 'Jarvis', todos: Array.from({ length: 200 }, (_, i) => ({ text: `task number ${i}`, due: i })) });
  assert.equal(many.length, WORD_LIST.most); assert.equal(WORD_LIST.most, 100);
  assert.equal(many.at(-1), `task number ${WORD_LIST.most - 2 - FIXED_WORDS.length}`, 'the soonest kept, the rest cut');
  assert.ok(!wordList({ todos: [{ text: 'x'.repeat(61) }, { text: '12:30' }] }).some((s) => s.length > 60 || s === '12:30'), 'not too long, and holds a letter');
  assert.deepEqual(wordList({}), [...FIXED_WORDS], 'nothing of his: the fixed words');
  // his notes' titles (the owner, 2026-12-28): after the to-dos, the last changed first; some places are kept for them however many to-dos there are
  assert.deepEqual(wordList({ persona: 'Jarvis', todos: [{ text: 'Budget review', due: 1 }], notes: ['Agarose gels', 'budget review', '2026-11-20', 'x'.repeat(61), 'Kiln log'] }), ['Jarvis', ...FIXED_WORDS, 'Budget review', 'Agarose gels', 'Kiln log']);
  const both = wordList({ todos: Array.from({ length: 200 }, (_, i) => ({ text: `task number ${i}`, due: i })), notes: Array.from({ length: 200 }, (_, i) => `note number ${i}`) });
  assert.equal(both.length, 100); assert.equal(both.filter((x) => x.startsWith('note')).length, WORD_LIST.notes); assert.equal(both.at(-1), `note number ${WORD_LIST.notes - 1}`);
  assert.equal(wordList({ todos: Array.from({ length: 200 }, (_, i) => ({ text: `task number ${i}`, due: i })), notes: ['Kiln log'] }).filter((x) => x.startsWith('task')).length, 100 - FIXED_WORDS.length - 1, 'only as many as he has');
}

// ---- near titles: shown for a yes. Must be near:
for (const [said, title] of [['budget the view', 'budget review'], ['the grant report', 'grand report'], ['con focal booking', 'confocal booking'], ['plotting script', 'plotting scripts'], ['lab meeting', 'lab meetings']]) {
  assert.ok(nearTitle(said, title), `near: ${said} | ${title}`);
}
// … and must not be:
for (const [said, title] of [['budget review', 'budget review'], ['the budget review', 'budget review'], ['report', 'grant report'], ['email', 'email Ana'], ['grocery', 'gym'], ['groceries', 'grocery list'], ['the paper', 'paper draft'], ['tax', 'taxi'], ['call the bank', 'call the plumber'], ['review the budget', 'budget review']]) {
  assert.ok(!nearTitle(said, title), `not near: ${said} | ${title}`);
}
assert.deepEqual(nearTitles('budget the view', [{ id: 'a', title: 'budget review' }, { id: 'b', title: 'grant report' }, { title: 'budget review' }]), [{ id: 'a', title: 'budget review' }]);

// ---- the done words: an exact title as before; a near one only from the list given, asked about
{
  const items = [{ id: 'a', title: 'Budget review' }, { id: 'b', title: 'Confocal booking' }];
  assert.deepEqual(doneAsk('mark budget review done', { items, near: items }), { id: 'a', title: 'Budget review' }, 'exact: as before');
  assert.equal(doneAsk('mark budget the view done', { items }), null, 'no near list: as before');
  assert.deepEqual(doneAsk('mark budget the view done', { items, near: items }), { which: [{ id: 'a', title: 'Budget review' }], near: true });
  assert.deepEqual(doneAsk("I'm done with con focal booking", { items, near: items }), { which: [{ id: 'b', title: 'Confocal booking' }], near: true });
  assert.equal(doneAsk("I'm done with con focal booking", { items, near: [items[0]] }), null, 'only the titles given may be near');
  assert.equal(doneAsk('mark the report done', { items, near: items }), null);
  assert.equal(doneAsk('mark budget the view done, then book the room', { items, near: items }), null, 'a request after it: as before');
  assert.equal(nearQuestion([{ title: 'Budget review' }]), 'Did you mean "Budget review"? Nothing is marked done until you say yes.');
  assert.equal(nearQuestion([{ title: 'a' }, { title: 'b' }]), 'Did you mean "a" or "b"? Nothing is marked done until you pick one.');
  assert.equal(nearQuestion([{ title: 'a' }, { title: 'b' }, { title: 'c' }]), 'Did you mean "a", "b" or "c"? Nothing is marked done until you pick one.');
}

// ---- the persona's name heard near, where a name is said to Ladoa
for (const [heard, want] of [
  ['Travis, open mission control.', 'Jarvis, open mission control.'], ['Jervis, what is on today?', 'Jarvis, what is on today?'],
  ['open mission control, Travis.', 'open mission control, Jarvis.'], ['Charvis', 'Jarvis'], ['Jar this, stand down', 'Jarvis, stand down'],
  ['Hey Travis, wake up', 'Hey Jarvis, wake up'], ['okay, Travis.', 'okay, Jarvis.'],
]) assert.equal(looseName(heard, 'Jarvis'), want, heard);
for (const heard of ['Service, is it down?', 'Service is down', 'Travis is coming at five', 'Davis, call me back', 'Harvest, bring up mission control', 'Marvin, open it', 'Chavez, open it', 'call Travis tomorrow', 'Jarvis, open it', 'travel is fun, right', '']) {
  assert.equal(looseName(heard, 'Jarvis'), heard, `unchanged: ${heard}`);
}
assert.equal(looseName('Rommies, wake up', 'Roamies'), 'Roamies, wake up', 'the persona\'s name, whatever it is');
assert.equal(looseName('Travis, open it', ''), 'Travis, open it', 'no name: nothing');
assert.equal(looseName('Ed, open it', 'Ed'), 'Ed, open it');
assert.ok(!nearName(['jarvis'], 'Jarvis') && nearName(['travis'], 'Jarvis') && !nearName(['service'], 'Jarvis'));

// ---- the sidecar: heard words only; the list to the voice helper only, never logged
{
  const side = read('../sidekick.mjs');
  assert.match(side, /async function onSpoken\(heardText, area, window = null, alts = \[\]\) \{\n\s*const text = nameHeard\(heardText\);/, 'the first thing done with heard words');
  assert.equal(side.match(/nameHeard\(/g).length, 2, 'and nowhere else: typed words are never changed');
  assert.match(side, /if \(!u\.on \|\| !u\.nearly \|\| !name\) return text;/, 'understanding.nearly');
  assert.match(side, /if \(out !== text\) logLine\('name_near', \{\}\);/, 'logged without the words');
  assert.match(side, /setInterval\(\(\) => whenReadable\('word list', contextTick\), 60_000\)/, 'checked once a minute');
  assert.match(side, /if \(k !== contextSent\) \{ contextSent = k; send\(\{ type: 'voice_context', words: w \}\); \}/, 'sent only when it has changed');
  assert.doesNotMatch(side, /logLine\([^)]*(?:voiceContext|contextSent|wordList)/, 'never logged');
  // a private title only where the local model answers (the owner, 2026-12-28), and the list goes out at once when that changes
  assert.match(side, /priv = s\.understanding\.privateTitles === true && \(privateMode\(\) \|\| localChosen\(\)\);/); assert.match(side, /notes: notes\.titles\(\{ seePrivate: priv \}\), privateTitles: priv \}\)/);
  const swift = read('../../src-tauri/voice/main.swift'); assert.equal(swift.match(/contextualStrings/g).length, 2);
  assert.match(swift, /if rec\.supportsOnDeviceRecognition \{ req\.contextualStrings = \["Ladoa"\] \+ Context\.words \}/, 'no word of it to a recogniser that isn\'t on this Mac');
  assert.match(side, /d = doneAsk\(text, \{ items, fill: standPhrase\(\)\[1\], near: nearItems\(items\) \}\)/);
  assert.match(side, /const q = t\.near \? nearQuestion\(t\.which\) : whichQuestion\(t\.which\)/, 'a near title is asked about');
  assert.match(side, /hint: t\.near && t\.which\.length === 1 \? '"yes" or "no"' :/);
  const main = read('../../src-tauri/src/main.rs');
  assert.match(main, /Some\("voice_context"\) => \{\n[^}]*to_voice\(app, &json!\(\{ "cmd": "context", "words": words \}\)\);/, 'the shell passes it to the voice helper only');
  const helper = read('../../src-tauri/voice/main.swift');
  assert.match(helper, /\.filter \{ !\$0\.isEmpty && \$0\.count <= 60 \}\.prefix\(100\)\)/, 'the helper takes 100');
  assert.match(helper, /check\("context words: at most 100"/);
  // BROKEN 42: the name in his settings comes first, whatever it is, and no other persona's
  assert.equal(wordList({ persona: 'Friday', owner: 'Tiago' })[0], 'Friday'); assert.ok(!wordList({ persona: 'Friday' }).some((w) => /jarvis/i.test(w)));
  assert.match(side, /return wordList\(\{ persona: s\.persona\.name,/);
}
assert.ok(phraseWords('Jarvis').length === 1);
console.log('hearing: passed');
