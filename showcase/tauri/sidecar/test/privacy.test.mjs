// Local-only build, feature 23 stage 4, the owner's answer 4: the private mark (privacy.mjs) and the places that
// respect it outside sidekick.mjs: the notes (notes.mjs) and the to-do list's store (store.mjs). list_commitments is
// tested in calendar.test.mjs; the live state, the tool results and the private requests in local-run.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'privacy-home-')));
process.env.LADOA_ROOT = path.join(home, 'Ladoa');
const { PRIVATE_WORD, liftAsk, liftQuestion, privateCount, privateNote, redact, redactResult, unmarkNote } = await import('../privacy.mjs');
const { addCommitment, setCommitmentPrivate, setPrivateContext, openCommitments } = await import('../store.mjs');
const { createNotes } = await import('../notes.mjs');

// ---- redaction: whole words, any case, longest first; ids too
const words = ['Call the clinic', 'clinic', 'c1x9', 'ab'];
assert.equal(redact('Planned: 10:00 "Call the clinic" [c1x9]; the clinic opens at 9.', words), `Planned: 10:00 "${PRIVATE_WORD}" [${PRIVATE_WORD}]; the ${PRIVATE_WORD} opens at 9.`);
assert.equal(redact('CALL THE CLINIC now', words), `${PRIVATE_WORD} now`);
assert.equal(redact('clinical trial, about', words), 'clinical trial, about', 'only whole words; under 3 characters left alone');
assert.equal(redact('nothing here', []), 'nothing here');
assert.deepEqual(redactResult({ content: [{ type: 'text', text: 'the clinic' }, { type: 'image', data: 'x' }] }, words), { content: [{ type: 'text', text: `the ${PRIVATE_WORD}` }, { type: 'image', data: 'x' }] });
assert.equal(privateCount(0, 0), '');
assert.equal(privateCount(2, 1), `- Private: 2 to-dos or reminders and 1 note made in private mode; you never see their titles or text (shown as ${PRIVATE_WORD}).`);

// ---- lifting the mark: said, matched by code, then a yes
assert.deepEqual(liftAsk('Lift the private mark from the clinic call.'), { title: 'clinic call' });
assert.deepEqual(liftAsk('Make Call the clinic not private'), { title: 'call the clinic' });
assert.deepEqual(liftAsk('The clinic call is no longer private.'), { title: 'clinic call' });
assert.equal(liftAsk('Is the clinic call private?'), null);
assert.equal(liftQuestion('Call the clinic'), 'Lift the private mark from "Call the clinic"? Claude will see it from then on.');
assert.ok(privateNote('---\ncreated: 2026-11-26 10:00\nprivate: true\n---\n\nx\n'));
assert.ok(!privateNote('---\ncreated: x\n---\n\nprivate: true\n'), 'only in the front matter');
assert.equal(unmarkNote('---\ncreated: x\nprivate: true\n---\n\nbody private: true\n'), '---\ncreated: x\nprivate: false\n---\n\nbody private: true\n');

// ---- store.mjs: what is made while a private request runs carries the mark; it can be lifted
let priv = false;
setPrivateContext(() => priv);
const open = await addCommitment('Buy milk', null);
priv = true; const hidden = await addCommitment('Call the clinic', null, 'reminder'); priv = false;
assert.equal(open.private, undefined); assert.equal(hidden.private, true);
assert.equal(openCommitments().find((c) => c.id === hidden.id).private, true, 'kept in memory.json');
await setCommitmentPrivate(hidden.id, false);
assert.equal(openCommitments().find((c) => c.id === hidden.id).private, undefined, 'lifted');

// ---- notes.mjs: a note made in private mode carries the mark; Claude's calls never see it
const vault = path.join(home, 'Ladoa', 'vault');
let privNow = false; const made = [];
const notes = createNotes({ home, userName: 'Tiago', privateNow: () => privNow, onPrivate: (t) => made.push(t) });
const tool = (n) => notes.tools.find((t) => t.name === n);
await tool('write_note').execute({ title: 'Seminar', content: 'Bring the HDMI adapter.' });
privNow = true;
assert.equal(await tool('write_note').execute({ title: 'Clinic', content: 'Ask about the results.' }, { seePrivate: true }), 'Saved the note "Clinic" in the vault.');
assert.match(fs.readFileSync(path.join(vault, 'Notes', 'Clinic.md'), 'utf8'), /^---\ncreated: [^\n]+\nabout: [^\n]+\nprivate: true\n---\n/); assert.deepEqual(made, ['Clinic']);
await assert.rejects(tool('write_note').execute({ title: 'Seminar', content: 'private words', append: true }, { seePrivate: true }), /isn't private: in private mode, save this as a new note/, 'private text never goes into a note Claude can read');
privNow = false;
// Claude's calls (no seePrivate): left out, with a count, or refused
assert.equal(await tool('search_notes').execute({ query: 'results' }), 'No note mentions "results".\n(1 private note not searched: made in private mode.)');
assert.match(await tool('search_notes').execute({ query: '' }), /^1 note\. Most recently changed:\n- Seminar \([^)]+\)\n\(1 private note not searched/);
await assert.rejects(tool('read_note').execute({ title: 'Clinic' }), /There's no note called "Clinic"/);
await assert.rejects(tool('write_note').execute({ title: 'Clinic', content: 'x', append: true }), /can't be added to from here/);
// the local route's calls see it
assert.match(await tool('search_notes').execute({ query: 'results' }, { seePrivate: true }), /- Clinic/);
assert.match(await tool('read_note').execute({ title: 'Clinic' }, { seePrivate: true }), /Ask about the results/);
// lifted: Claude sees it
fs.writeFileSync(path.join(vault, 'Notes', 'Clinic.md'), unmarkNote(fs.readFileSync(path.join(vault, 'Notes', 'Clinic.md'), 'utf8')));
assert.match(await tool('search_notes').execute({ query: 'results' }), /^- Clinic/);
// a daily note's lines from private exchanges (%%private%%): not there for Claude, there for the local route
fs.mkdirSync(path.join(vault, 'Daily'), { recursive: true });
fs.writeFileSync(path.join(vault, 'Daily', '2026-11-26.md'), '# Thursday\n### Private, summarised by the local model\n- Asked about the oncology results. %%private%%\n### Log\n- Met Bo about results.\n');
const found = await tool('search_notes').execute({ query: 'results' });
assert.doesNotMatch(found, /oncology/); assert.match(found, /Met Bo about results/);
assert.doesNotMatch(await tool('read_note').execute({ title: '2026-11-26' }), /oncology/);
assert.match(await tool('read_note').execute({ title: '2026-11-26' }, { seePrivate: true }), /oncology/);
// BROKEN M65: the mark is found however long the header is, and a note whose mark can't be known counts as private.
{
  const { markOf, privateFile } = await import('../privacy.mjs');
  const at = (t) => path.join(vault, 'Notes', `${t}.md`), put = (t, text) => fs.writeFileSync(at(t), text);
  const links = (n, chars) => Array.from({ length: n }, (_, k) => `[[Reading about the freezer ${String(k).padStart(2, '0')} ${'x'.repeat(chars - 28)}]]`);
  const search = (query, ctx) => tool('search_notes').execute({ query }, ctx);
  privNow = true;
  await tool('write_note').execute({ title: 'Long links', content: `Ask about the biopsy.\n${links(20, 100).join('\n')}` }, { seePrivate: true });
  privNow = false;
  assert.ok(fs.readFileSync(at('Long links'), 'utf8').indexOf('\nprivate: true\n') > 2048, 'the mark is past the first 2,048 bytes');
  put('Very long', `---\ncreated: 2026-12-01 10:00\naliases:\n${'  - a name for it, é\n'.repeat(12000)}private: true\n---\n\nThe biopsy again.\n`);
  put('Edge', `---\nabout: ${'é'.repeat(2030)}\nprivate: true\n---\n\nThe biopsy, a third time.\n`); // the mark across the end of a read
  put('Windows', '---\r\ncreated: 2026-12-01 10:00\r\nprivate: true\r\n---\r\n\r\nThe biopsy, from elsewhere.\r\n');
  put('With a BOM', '\uFEFF---\ncreated: 2026-12-01 10:00\nprivate: true\n---\n\nThe biopsy, with a mark before the header.\n');
  put('No end', '---\ncreated: 2026-12-01 10:00\nabout: the biopsy\n\nThe header never ends.\n');
  put('Too long', `---\nabout: the biopsy\n${'x: y\n'.repeat(300000)}---\n\nbiopsy\n`); // no end within what is read
  put('Unreadable', '---\ncreated: 2026-12-01 10:00\n---\n\nbiopsy\n'); fs.chmodSync(at('Unreadable'), 0);
  const hidden = ['Long links', 'Very long', 'Edge', 'Windows', 'With a BOM', 'No end', 'Too long', ...(process.getuid?.() === 0 ? [] : ['Unreadable'])];
  for (const t of hidden) assert.equal(privateFile(at(t)), true, t);
  assert.equal(privateFile(at('Not there')), true, 'gone since it was listed');
  assert.deepEqual(['Long links', 'Very long', 'Edge', 'Windows', 'With a BOM'].map((t) => markOf(at(t))), Array(5).fill('private'));
  assert.deepEqual(['No end', 'Too long', 'Not there'].map((t) => markOf(at(t))), Array(3).fill('unknown'));
  // the mark written another way (the owner, 2026-12-27): True, yes, and either in quotes
  const ways = ['True', 'TRUE', 'yes', 'Yes', '"true"', "'true'", '"True"', '"yes"'];
  for (const v of ways) {
    const text = `---\ncreated: 2026-12-01 10:00\nprivate: ${v}\n---\n\nThe tremor, in passing.\n`; put('Another way', text);
    assert.equal(markOf(at('Another way')), 'private', v); assert.ok(privateNote(text), v); assert.ok(privateNote(text.replace(/\n/g, '\r\n')), `${v}, from Windows`);
    const r = await search('tremor'); assert.doesNotMatch(r, /Another way|in passing/, v); await assert.rejects(tool('read_note').execute({ title: 'Another way' }), /There's no note called/, v);
    assert.equal(unmarkNote(text), text.replace(`private: ${v}`, 'private: false'), `${v}: lifted as the other is`);
  }
  for (const v of ['false', 'no', 'No', '"false"', '', 'yes, partly', 'truely', '"true', 'not yet']) { put('Another way', `---\nprivate: ${v}\n---\n\nx\n`); assert.equal(markOf(at('Another way')), 'open', v); }
  fs.rmSync(at('Another way'));
  // not private: no header, a whole header with no mark (short or long), the words in the body, an empty note
  put('Plain', 'The biopsy room is on the second floor.\nprivate: true\n---\n');
  put('Whole', '---\ncreated: 2026-12-01 10:00\n---\n\nbiopsy room\nprivate: true\n---\nmore\n');
  put('Whole and long', `---\ncreated: 2026-12-01 10:00\nlinks: [${links(20, 300).map((l) => `"${l}"`).join(', ')}]\n---\n\nbiopsy room\n`);
  put('Lifted', '---\ncreated: 2026-12-01 10:00\nprivate: false\n---\n\nbiopsy room\n');
  put('Header only', '---\ncreated: 2026-12-01 10:00\n---'); put('Empty', ''); put('Dashes', '----\nbiopsy room\n');
  for (const t of ['Plain', 'Whole', 'Whole and long', 'Lifted', 'Header only', 'Empty', 'Dashes']) assert.equal(markOf(at(t)), 'open', t);
  // Claude's and Venice's calls (no seePrivate): neither the titles nor the text
  for (const q of ['biopsy', '', 'header never ends']) { const r = await search(q); for (const t of hidden) assert.ok(!r.includes(t), `${q}: ${t}`); assert.doesNotMatch(r, /Ask about the biopsy|biopsy again|third time/); assert.match(r, new RegExp(`\\(${hidden.length} private notes not searched`)); }
  { const r = await search('biopsy'); for (const t of ['Plain', 'Whole', 'Lifted']) assert.ok(r.includes(`- ${t} (`), t); }
  for (const t of hidden) { await assert.rejects(tool('read_note').execute({ title: t }), /There's no note called/, t); await assert.rejects(tool('write_note').execute({ title: t, content: 'x', append: true }), /can't be added to from here/, t); assert.equal(notes.there(t), null); }
  assert.match(await tool('read_note').execute({ title: 'Long links' }, { seePrivate: true }), /Ask about the biopsy/, 'the local route sees it');
  // in private mode nothing is added to a note that counts as private only because its mark isn't known
  privNow = true;
  for (const t of ['No end', 'Too long']) { const was = fs.readFileSync(at(t), 'utf8'); await assert.rejects(tool('write_note').execute({ title: t, content: 'private words', append: true }, { seePrivate: true }), /can't tell whether .* is private/, t); assert.equal(fs.readFileSync(at(t), 'utf8'), was); }
  assert.match(await tool('write_note').execute({ title: 'Long links', content: 'more of it', append: true }, { seePrivate: true }), /^Added to the note "Long links"/);
  privNow = false;
  assert.equal(markOf(at('Long links')), 'private', 'still marked after an addition');
}

fs.rmSync(home, { recursive: true, force: true });
// after a Claude reply given a list or count of the to-dos (a list tool, or a reply that counts them), the app's line
{
  const { listedTodos, privateAfter } = await import('../privacy.mjs');
  assert.equal(listedTodos(['list_commitments'], 'Here you are.'), true);
  assert.equal(listedTodos(['show_day'], ''), true);
  assert.equal(listedTodos([], 'Four to-dos are open, sir, none overdue.'), true);
  assert.equal(listedTodos([], 'You have 3 open to-dos and two reminders.'), true);
  assert.equal(listedTodos(['remember_commitment'], 'Added it to your to-dos.'), false, 'no list, no count');
  assert.equal(listedTodos([], 'It is mild and dry.'), false);
  assert.equal(privateAfter(0), '');
  assert.equal(privateAfter(1), 'There is 1 private to-do or reminder; only the local model can show it.');
  assert.equal(privateAfter(3), 'There are 3 private to-dos or reminders; only the local model can show them.');
}

// The activity log's tool lines: names and lengths only (the owner, 2026-11-26)
{
  const { argLengths, resultLength } = await import('../privacy.mjs');
  assert.deepEqual(argLengths({ title: 'Call the oncologist', due: '2026-11-27T10:00', minutes: 30, tags: ['a', 'b'], when: null }), { title: 19, due: 16, minutes: 2, tags: 9, when: 4 });
  assert.deepEqual(argLengths(null), {}); assert.equal(resultLength('Saved "Call the oncologist".'), 28); assert.equal(resultLength({ ok: true }), 11);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /logLine\('tool', \{ turn, id: e\.toolCallId, name: e\.name, args: argLengths\(e\.args \?\? \{\}\) \}\);/);
  assert.match(side, /logLine\(e\.isError \? 'tool_error' : 'tool_done', \{ turn, id: e\.toolCallId, name: toolNames\.get\(e\.toolCallId\) \?\? '', ms: e\.durationMs, chars: resultLength\(e\.result\) \}\);/);
  assert.equal((side.match(/logLine\('tool/g) ?? []).length, 1, 'no other tool line in the log');
}

console.log('privacy tests passed');
