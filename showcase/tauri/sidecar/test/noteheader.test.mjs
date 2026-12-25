// Round 4, E4 (the owner, 2026-12-14): the header on every note Ladoa writes, the search that reads headers
// first, the project pages, and the one offer to link a free note. Tests before the code, as always.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PROJECTS_FOLDER, createNotes } from '../notes.mjs';
import { splitHeader } from '../header.mjs';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'noteheader-')));
const vault = path.join(home, 'Ladoa', 'vault');
let clock = new Date(2026, 10, 25, 14, 5).getTime();
const read = (name) => { const ours = path.join(vault, 'Notes', name); return fs.readFileSync(fs.existsSync(ours) ? ours : path.join(vault, name), 'utf8'); }; // round 5, T4: free notes are in Notes
const todos = [{ id: 'c1', text: 'Thesis chapter 2', kind: 'commitment', status: 'open' }, { id: 'c2', text: 'Budget review', kind: 'commitment', status: 'open' }];
let source = 'voice', project = 'Thesis', asked = [], answer = null, mayOffer = true;
const notes = createNotes({
  home, userName: 'Tiago', now: () => clock, todos: () => todos,
  source: () => source, projectFor: (id) => (id === 'c1' ? project : null), mayOffer: () => mayOffer,
  ask: async (o) => { asked.push(o); return answer; },
});
const t = (n) => notes.tools.find((x) => x.name === n);

// ---- 1. A note a model took: its three fields checked, the rest code's, in the fixed order
assert.equal(await t('write_note').execute({ title: 'Freezer alarm', content: 'The alarm went off at six. See [[Cold room]].', kind: 'Log', about: '  the freezer alarm going off overnight ', tags: ['Freezer', 'lab', 'freezer'] }), 'Saved the note "Freezer alarm" in the vault.');
assert.equal(read('Freezer alarm.md'), '---\nkind: log\ncreated: 2026-11-25 14:05\nabout: the freezer alarm going off overnight\ntags: [freezer, lab]\nlinks: ["[[Cold room]]"]\nsource: voice\n---\n\nThe alarm went off at six. See [[Cold room]].\n');

// A model's word that isn't one of the seven kinds, or a tag of three words: the field goes, never the note.
source = 'typed';
await t('write_note').execute({ title: 'Antibody dilution', content: 'Use 1:500 for the secondary.', kind: 'minutes', about: 'the dilution to use', tags: ['three plain words', 'antibody'] });
assert.deepEqual(splitHeader(read('Antibody dilution.md')).fields, { created: '2026-11-25 14:05', about: 'the dilution to use', tags: ['antibody'], source: 'typed' });

// ---- 2. A note code took by itself: about is its first line, cut to 120; no kind, no tags (the owner, 2026-12-14)
await t('write_note').execute({ title: 'Seminar room', content: `The seminar moved to B2.\n${'x'.repeat(200)}` });
assert.deepEqual(splitHeader(read('Seminar room.md')).fields, { created: '2026-11-25 14:05', about: 'The seminar moved to B2.', source: 'typed' });
await t('write_note').execute({ title: 'Long first line', content: 'y'.repeat(300) });
assert.equal(splitHeader(read('Long first line.md')).fields.about.length, 120);

// ---- 3. A note about a to-do: task, project and day, and a project page made the first time it is needed
assert.equal(await t('write_note').execute({ title: 'Chapter outline', content: 'Three sections.', task: 'c1', kind: 'idea', about: 'the shape of chapter 2', tags: ['thesis'] }), 'Saved the note "Chapter outline" in the vault, linked to its to-do\'s page.');
assert.deepEqual(splitHeader(read('Chapter outline.md')).fields, { kind: 'idea', created: '2026-11-25 14:05', about: 'the shape of chapter 2', tags: ['thesis'], task: '[[Tasks/Thesis chapter 2]]', project: '[[Projects/Thesis]]', day: '[[Daily/2026-11-25]]', source: 'typed' });
assert.equal(read(`${PROJECTS_FOLDER}/Thesis.md`), '---\nproject: Thesis\ncreated: 2026-11-25 14:05\n---\n\n# Thesis\n\nLadoa adds a line here for each note it writes about this project, and for each to-do of the project a note is linked to; links added by hand count too. The project itself lives in Super Productivity; this page is only the vault\'s side of it.\n\n- [[Daily/2026-11-25|Wednesday 25 November]]: note [[Chapter outline]] for [[Tasks/Thesis chapter 2|Thesis chapter 2]]\n');
// A to-do with no project in the app: no project field, no page made.
await t('write_note').execute({ title: 'Budget notes', content: 'Check the travel line.', task: 'c2' });
assert.equal(splitHeader(read('Budget notes.md')).fields.project, undefined);
assert.deepEqual(fs.readdirSync(path.join(vault, PROJECTS_FOLDER)), ['Thesis.md']);
// The app not answering never holds up a note: the field is left out.
project = null;
await t('write_note').execute({ title: 'Chapter two sources', content: 'Three papers.', task: 'c1' });
assert.equal(splitHeader(read('Chapter two sources.md')).fields.project, undefined);
project = 'Thesis';

// ---- 4. An append refreshes links only; every other field stays as written (the owner, 2026-12-14)
clock = new Date(2026, 10, 26, 9, 0).getTime();
await t('write_note').execute({ title: 'Freezer alarm', content: 'It was the door. See [[Cold room log]].', append: true });
const after = splitHeader(read('Freezer alarm.md'));
assert.deepEqual(after.fields, { kind: 'log', created: '2026-11-25 14:05', about: 'the freezer alarm going off overnight', tags: ['freezer', 'lab'], links: ['[[Cold room]]', '[[Cold room log]]'], source: 'voice' });
assert.ok(after.body.includes('## 2026-11-26 09:00\n\nIt was the door.'), 'the text is added under the date');
// A note of his own, without a header, is never given one.
fs.writeFileSync(path.join(vault, 'Notes', 'His own.md'), // round 5, T4: in Ladoa's folder (outside it, it is never added to at all)
  'Written in Obsidian. The centrifuge is booked for Thursday.\n');
await t('write_note').execute({ title: 'His own', content: 'added', append: true });
assert.ok(read('His own.md').startsWith('Written in Obsidian.'), 'no header is put on a note of his');

// ---- 5. The search: headers and titles first, by code; the bodies only when no header answers
const found = await t('search_notes').execute({ query: 'freezer' });
assert.match(found, /^- Freezer alarm \(note last changed \d{4}-\d\d-\d\d\)\n/, found);
assert.ok(found.includes('  the freezer alarm going off overnight') && !found.includes('Cold room log'), 'the header answered: its about line goes, not the note');
assert.match(await t('search_notes').execute({ query: 'door' }), /- Freezer alarm[\s\S]*\n {2}It was the door\./, 'no header has the word: the bodies are searched here, as before');
// No note mentions "centrifuge" in a header; it is in one body, and the search still finds it (nothing is lost).
const body = await t('search_notes').execute({ query: 'centrifuge' });
assert.match(body, /- His own/); assert.match(body, /centrifuge is booked for Thursday/);
assert.equal(await t('search_notes').execute({ query: 'zebrafish' }), 'No note mentions "zebrafish".');
// At most five notes go to the model, where today eight did.
for (let i = 0; i < 9; i++) await t('write_note').execute({ title: `Dilution ${i}`, content: `Dilution note ${i}.`, about: 'an antibody dilution', tags: ['antibody'] });
const many = await t('search_notes').execute({ query: 'antibody' });
assert.equal(many.split('\n').filter((l) => l.startsWith('- ')).length, 5, many);
assert.match(many, /…and \d+ more\./);

// ---- 6. A private note's header never leaves the Mac (feature 23, the owner, 2026-12-14)
const priv = createNotes({ home, userName: 'Tiago', now: () => clock, privateNow: () => true, source: () => 'typed' });
await priv.tools.find((x) => x.name === 'write_note').execute({ title: 'Quiet one', content: 'The referee report.', about: 'the referee report', tags: ['paper'] });
assert.ok(read('Quiet one.md').includes('\nprivate: true\n'));
const open_ = await t('search_notes').execute({ query: 'referee' });
assert.ok(!open_.includes('Quiet one') && !open_.includes('referee report'), open_);
assert.match(await priv.tools.find((x) => x.name === 'search_notes').execute({ query: 'referee' }, { seePrivate: true }), /- Quiet one/);

// ---- 7. One offer to link a free note to a related one; it links only on his yes (the owner, 2026-12-14, step 8)
asked = []; answer = null;
await t('write_note').execute({ title: 'Dilution again', content: 'Still 1:500.', about: 'the dilution again', tags: ['antibody'] });
assert.equal(asked.length, 1, 'asked once');
assert.match(asked[0].placeholder, /^Link it to "Dilution [\w ]+"\?$/);
assert.deepEqual(asked[0].choices, ['Yes', 'No']);
assert.ok(!read('Dilution again.md').includes('Related:'), 'no answer: nothing linked');
asked = []; answer = 'yes';
await t('write_note').execute({ title: 'Dilution once more', content: 'And again.', about: 'the dilution once more', tags: ['antibody'] });
assert.equal(asked.length, 1);
const linked = read('Dilution once more.md');
assert.match(linked, /\nRelated: \[\[Dilution [\w ]+\]\]\n$/);
assert.match(splitHeader(linked).fields.links.join(' '), /\[\[Dilution [\w ]+\]\]/, 'the link is in the header too');
asked = []; answer = 'no';
await t('write_note').execute({ title: 'Dilution and no', content: 'No thanks.', about: 'no', tags: ['antibody'] });
assert.equal(asked.length, 1); assert.ok(!read('Dilution and no.md').includes('Related:'), 'no: nothing linked');
// Must-nots: nothing related, an append, a note for a to-do, a private note, and when the app may not ask unasked.
asked = []; answer = 'yes';
await t('write_note').execute({ title: 'Quite alone', content: 'Nothing like it.', about: 'nothing like it', tags: ['solitude'] });
assert.deepEqual(asked, [], 'nothing shares a tag or a project: no question');
await t('write_note').execute({ title: 'Dilution again', content: 'more', append: true });
assert.deepEqual(asked, [], 'an append is never offered a link');
await t('write_note').execute({ title: 'Chapter three', content: 'Later.', task: 'c1', tags: ['thesis'] });
assert.deepEqual(asked, [], 'a note already linked to a to-do is not offered another link');
await priv.tools.find((x) => x.name === 'write_note').execute({ title: 'Quiet two', content: 'More of it.', about: 'more', tags: ['paper'] });
assert.deepEqual(asked, [], 'a private note is never offered a link to one that is not');
mayOffer = false;
await t('write_note').execute({ title: 'Dilution last', content: 'Last one.', about: 'last', tags: ['antibody'] });
assert.deepEqual(asked, [], 'no unasked questions now: none asked');
mayOffer = true;

fs.rmSync(home, { recursive: true, force: true });
console.log('the note header, its search and the link offer: passed');

// Round 5, T4: a note whose header Ladoa wrote (the setup lists those at the vault's top level; write_note offers a
// change to save for them), told from a note of his.
{
  const { byLadoa } = await import('../header.mjs');
  assert.equal(byLadoa('---\ncreated: 2026-11-25 14:05\nabout: the freezer\nsource: voice\n---\nx\n'), true);
  assert.equal(byLadoa('---\nkind: idea\ncreated: 2026-11-25 14:05\nabout: a\ntags: [a]\nprivate: true\n---\n'), true);
  assert.equal(byLadoa('No header.\n'), false);
  assert.equal(byLadoa('---\ncreated: 2026-11-25\n---\nx'), false, 'no about');
  assert.equal(byLadoa('---\ncreated: 2026-11-25\nabout: a\nauthor: him\n---\nx'), false, 'a field of his own');
  assert.equal(byLadoa('---\ncreated: 2026-11-25\nabout: a\n'), false, 'not closed');
  console.log('round 5, T4: a header Ladoa wrote: passed');
}
