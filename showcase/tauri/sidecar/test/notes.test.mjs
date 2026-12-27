// Local-only build: notes in an Obsidian vault (notes.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NOTE_TOOLS, VaultRefused, createNotes, createVault, noteName } from '../notes.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'notes-home-')));
const vault = path.join(home, 'Ladoa', 'vault');
let clock = new Date(2026, 10, 11, 9, 5).getTime();
const notes = createNotes({ home, userName: 'Tiago', now: () => clock });
const tool = (n) => notes.tools.find((t) => t.name === n);
const read = (name) => fs.readFileSync(path.join(vault, name), 'utf8');

// A title is only ever a file name inside the vault.
assert.equal(noteName('  Cell   segmentation ideas.md '), 'Cell segmentation ideas');
assert.equal(noteName('../../.ssh/authorized_keys'), 'ssh authorized_keys');
assert.equal(noteName('a/b\\c:d*e?f"g<h>i|j#k^l[m]n'), 'a b c d e f g h i j k l m n');
assert.equal(noteName('...'), ''); assert.equal(noteName('x'.repeat(300)).length, 100);

assert.match(notes.live(), /^- Notes vault: ~\/Ladoa\/vault \(0 notes\)\.$/);
assert.equal(await tool('search_notes').execute({ query: 'anything' }), 'The vault has no notes yet.');

// A new note: front matter with the date, the text as given, nothing outside the vault.
assert.equal(await tool('write_note').execute({ title: 'Cellpose thresholds', content: 'Try flow threshold 0.6 on the dense images. See [[Random forest features]].' }), 'Saved the note "Cellpose thresholds" in the vault.');
assert.equal(read('Notes/Cellpose thresholds.md'), '---\ncreated: 2026-11-11 09:05\nabout: Try flow threshold 0.6 on the dense images. See [[Random forest features]].\nlinks: ["[[Random forest features]]"]\n---\n\nTry flow threshold 0.6 on the dense images. See [[Random forest features]].\n'); // round 4, E4: the header (about from the first line when no model gave one)
await tool('write_note').execute({ title: '../../escape', content: 'still inside' });
assert.ok(fs.existsSync(path.join(vault, 'Notes', 'escape.md')) && !fs.existsSync(path.join(home, 'escape.md')) && !fs.existsSync(path.join(home, 'Documents', 'escape.md')));

// An existing note is never written over: only added to, and only when asked.
await assert.rejects(tool('write_note').execute({ title: 'cellpose THRESHOLDS', content: 'x' }), /already exists.*append true/);
clock = new Date(2026, 10, 12, 14, 30).getTime();
assert.equal(await tool('write_note').execute({ title: 'cellpose thresholds', content: '0.6 worked.', append: true }), 'Added to the note "Cellpose thresholds".');
assert.ok(read('Notes/Cellpose thresholds.md').endsWith('See [[Random forest features]].\n\n## 2026-11-12 14:30\n\n0.6 worked.\n'));
assert.equal(await tool('write_note').execute({ title: 'Random forest features', content: 'Area, eccentricity, mean intensity.', append: true }), 'Saved the note "Random forest features" in the vault.', 'append to a note that is not there makes it');
await assert.rejects(tool('write_note').execute({ title: '  ', content: 'x' }), /needs a title/);
await assert.rejects(tool('write_note').execute({ title: 'a', content: '  ' }), /empty/);
await assert.rejects(tool('write_note').execute({ title: 'a', content: 'x'.repeat(20_001) }), /over 20000/);

// Notes made in Obsidian (in folders too) are found; Obsidian's own folders are not.
fs.mkdirSync(path.join(vault, 'Papers')); fs.writeFileSync(path.join(vault, 'Papers', 'Stringer 2021.md'), 'Cellpose: a generalist algorithm for cell segmentation.\nThresholds matter.\n');
fs.mkdirSync(path.join(vault, '.obsidian')); fs.writeFileSync(path.join(vault, '.obsidian', 'secret.md'), 'thresholds');
const hits = await tool('search_notes').execute({ query: 'threshold cellpose' });
assert.match(hits, /^- Cellpose thresholds \(note last changed \d{4}-\d\d-\d\d\)\n {2}Try flow threshold 0\.6/, 'BROKEN M26: the day the note was changed is said to be that');
assert.ok(!/\((?!note last changed )[^)]*\d{4}-\d\d-\d\d\)/.test(hits), 'no date stands unlabelled');
assert.match(hits, /- Stringer 2021 \(in Papers\)/);
assert.ok(!hits.includes('secret'));
assert.match(await tool('search_notes').execute({ query: 'eccentricity zebra' }), /^No note has all of those words; these have some:\n- Random forest features/);
assert.equal(await tool('search_notes').execute({ query: 'zebra' }), 'No note mentions "zebra".');
assert.match(await tool('search_notes').execute({ query: '' }), /^4 notes\. Most recently changed:\n- /);

// Reading: by title in any case, or the one note that contains it.
assert.match(await tool('read_note').execute({ title: 'stringer' }), /^# Stringer 2021\n\nCellpose: a generalist/);
assert.match(await tool('read_note').execute({ title: 'RANDOM FOREST FEATURES' }), /Area, eccentricity/);
await assert.rejects(tool('read_note').execute({ title: 'e' }), /Several notes match/);
await assert.rejects(tool('read_note').execute({ title: 'nope' }), /no note called "nope"/);
await assert.rejects(tool('read_note').execute({ title: '../../../etc/passwd' }), /no note called/);

// A note that is really a link out of the vault is left alone.
fs.writeFileSync(path.join(home, 'outside.txt'), 'private');
fs.symlinkSync(path.join(home, 'outside.txt'), path.join(vault, 'Notes', 'Linked.md'));
await assert.rejects(tool('write_note').execute({ title: 'Linked', content: 'x', append: true }), /already in the vault/);
assert.equal(fs.readFileSync(path.join(home, 'outside.txt'), 'utf8'), 'private');

// Feature 18: the one writer of the vault. It makes a file or adds to its end, and nothing else.
const box = createVault({ home, userName: 'Tiago' });
assert.equal(box.create('Daily/2026-11-26.md', '# Thursday\n'), true, 'its folder is made');
assert.equal(box.create('Daily/2026-11-26.md', 'over it'), false, 'a file that is there is never written over');
assert.equal(read('Daily/2026-11-26.md'), '# Thursday\n');
assert.equal(box.append('Daily/2026-11-26.md', '- 10:00 Done: x\n'), true);
fs.appendFileSync(path.join(vault, 'Daily', '2026-11-26.md'), 'typed by hand, no newline');
assert.equal(box.append('Daily/2026-11-26.md', '- 11:00 Done: y\n'), true);
assert.equal(read('Daily/2026-11-26.md'), '# Thursday\n- 10:00 Done: x\ntyped by hand, no newline\n- 11:00 Done: y\n', 'what was typed by hand stays, and an added line starts on a line of its own');
assert.equal(box.append('Daily/missing.md', 'x'), false, 'adding to a file that is not there makes nothing');
assert.ok(!fs.existsSync(path.join(vault, 'Daily', 'missing.md')));
assert.equal(box.read('Daily/2026-11-26.md').startsWith('# Thursday'), true); assert.equal(box.read('Daily/none.md'), null);
for (const bad of ['../escape.md', 'Daily/../../escape.md', '.obsidian/x.md', 'Daily/.hidden.md', '/etc/x.md', 'Daily//x.md', 'Daily/x.txt', 'a\\b.md']) {
  assert.throws(() => box.create(bad, 'x'), VaultRefused, bad);
}
assert.ok(!fs.existsSync(path.join(home, 'escape.md')) && !fs.existsSync(path.join(home, 'Documents', 'escape.md')));
// A folder or a file that is a link is never followed.
fs.mkdirSync(path.join(home, 'elsewhere'));
fs.symlinkSync(path.join(home, 'elsewhere'), path.join(vault, 'Tasks'));
assert.throws(() => box.create('Tasks/A.md', 'x'), VaultRefused); assert.deepEqual(fs.readdirSync(path.join(home, 'elsewhere')), []);
assert.equal(box.read('Tasks/A.md'), null);
fs.writeFileSync(path.join(home, 'elsewhere', 'B.md'), 'private');
fs.symlinkSync(path.join(home, 'elsewhere', 'B.md'), path.join(vault, 'Daily', 'B.md'));
assert.throws(() => box.append('Daily/B.md', 'x'), VaultRefused); assert.equal(box.create('Daily/B.md', 'x'), false);
assert.equal(fs.readFileSync(path.join(home, 'elsewhere', 'B.md'), 'utf8'), 'private'); assert.equal(box.read('Daily/B.md'), null);
fs.writeFileSync(path.join(vault, 'Plain'), 'a file, not a folder');
assert.throws(() => box.create('Plain/x.md', 'x'), VaultRefused);
// write_note goes through it: a note in a linked folder is not added to.
fs.mkdirSync(path.join(home, 'elsewhere', 'Sub')); fs.writeFileSync(path.join(home, 'elsewhere', 'Sub', 'Far.md'), 'far');
fs.symlinkSync(path.join(home, 'elsewhere', 'Sub'), path.join(vault, 'Sub'));
assert.equal(await tool('write_note').execute({ title: 'Far', content: 'x', append: true }), 'Saved the note "Far" in the vault.', 'a linked folder is not looked in: a note of its own is made');
assert.ok(fs.existsSync(path.join(vault, 'Notes', 'Far.md')));
assert.equal(fs.readFileSync(path.join(home, 'elsewhere', 'Sub', 'Far.md'), 'utf8'), 'far');
fs.mkdirSync(path.join(vault, 'Papers', 'Deep'), { recursive: true }); fs.writeFileSync(path.join(vault, 'Papers', 'Deep', 'Inner.md'), 'inner');
await assert.rejects(tool('write_note').execute({ title: 'Inner', content: 'more', append: true }), /Nothing was saved: "Inner" is Tiago's own note, outside Ladoa's folders, and Ladoa never adds to a note there\. It can be saved as a new note under another title\.$/, 'round 5, T4 (Q4): a note of his is never added to, said plainly');
await assert.rejects(tool('write_note').execute({ title: 'Inner', content: 'more' }), /Tiago's own note/, 'nor given a namesake');
assert.equal(read('Papers/Deep/Inner.md'), 'inner');

// Feature 18: each note made or added to is told to the daily note, by its title.
const told = [];
const notes2 = createNotes({ home, userName: 'Tiago', now: () => clock, onNote: (t) => told.push(t) });
await notes2.tools.find((t) => t.name === 'write_note').execute({ title: 'Told once', content: 'x' });
await notes2.tools.find((t) => t.name === 'write_note').execute({ title: 'told once', content: 'y', append: true });
await assert.rejects(notes2.tools.find((t) => t.name === 'write_note').execute({ title: 'Told once', content: 'z' }));
assert.deepEqual(told, ['Told once', 'Told once'], 'made and added to; a refused one is not told');

// ---- Feature 18: task pages, "Tasks/<title>.md", made when the first note is linked (as agreed on 2026-11-21)
{
  const todos = [{ id: 'c1', text: 'Send slides', kind: 'commitment', status: 'open', due: new Date(2026, 10, 13, 17).getTime() }, { id: 'c2', text: 'Send  slides', kind: 'commitment', status: 'open' }, { id: 'r1', text: 'Stretch', kind: 'reminder', status: 'open' }];
  const logs = [], told3 = [];
  const n3 = createNotes({ home, userName: 'Tiago', now: () => clock, todos: () => todos, log: (k, d) => logs.push([k, d]), onNote: (t, task) => told3.push([t, task]) });
  const t3 = (n) => n3.tools.find((t) => t.name === n);
  const pagesState = () => JSON.parse(fs.readFileSync(path.join(home, 'Ladoa', 'state', 'state.json'), 'utf8')).taskPages;
  const day12 = '[[Daily/2026-11-12|Thursday 12 November]]';
  assert.deepEqual(n3.tools.map((t) => t.name), NOTE_TOOLS);
  assert.equal(await t3('notes_for').execute({ task: 'c1' }), 'No note is linked to that to-do yet.');
  // "Tasks" is a link (above): no page is made through it, and the note isn't written either.
  await assert.rejects(t3('write_note').execute({ title: 'Slide ideas', content: 'x', task: 'c1' }), VaultRefused);
  assert.ok(!fs.existsSync(path.join(vault, 'Notes', 'Slide ideas.md'))); assert.deepEqual(fs.readdirSync(path.join(home, 'elsewhere')).filter((f) => f.endsWith('.md')), ['B.md']);
  fs.unlinkSync(path.join(vault, 'Tasks'));
  await assert.rejects(t3('write_note').execute({ title: 'Slide ideas', content: 'x', task: 'nope' }), /no to-do with the id "nope"/);
  assert.ok(!fs.existsSync(path.join(vault, 'Notes', 'Slide ideas.md')) && !fs.existsSync(path.join(vault, 'Tasks')), 'checked before anything is written');
  // A new note for a to-do: the page is made, with the title and due time; the note links the page and the day.
  assert.equal(await t3('write_note').execute({ title: 'Slide ideas', content: 'Open with the result.', task: 'c1' }), 'Saved the note "Slide ideas" in the vault, linked to its to-do\'s page.');
  assert.equal(read('Notes/Slide ideas.md'), '---\ncreated: 2026-11-12 14:30\nabout: Open with the result.\ntask: "[[Tasks/Send slides]]"\nday: "[[Daily/2026-11-12]]"\n---\n\nOpen with the result.\n');
  assert.equal(read('Tasks/Send slides.md'), `---\ntodo: c1\ncreated: 2026-11-12 14:30\n---\n\n# Send slides\n\nDue 2026-11-13 17:00. Ladoa adds a line here for each note linked to this to-do and for each day it was planned, worked on or finished; links added by hand count too.\n\n- ${day12}: note [[Slide ideas]]\n`);
  assert.deepEqual(pagesState(), { c1: { name: 'Send slides', title: 'Send slides' } });
  assert.deepEqual(told3, [['Slide ideas', 'c1']], 'the daily note\'s Log files the note under its to-do');
  // Another to-do with the same title: "(2)". A note already there gets one line at its end, linking the page and the day.
  const before = read('Papers/Stringer 2021.md');
  assert.equal(await t3('link_note').execute({ title: 'stringer', task: 'c2' }), 'Linked the note "Stringer 2021" to the to-do\'s page.');
  assert.equal(read('Papers/Stringer 2021.md'), before, 'round 5, T4 (Q4): his note is linked from the page only, and never added to');
  assert.ok(read('Tasks/Send slides (2).md').startsWith('---\ntodo: c2\n'));
  assert.equal(await t3('link_note').execute({ title: 'Stringer 2021', task: 'c2' }), '"Stringer 2021" is already linked to that to-do.');
  assert.equal(await t3('write_note').execute({ title: 'cellpose thresholds', content: 'For the slides.', append: true, task: 'c2' }), 'Added to the note "Cellpose thresholds", linked to its to-do\'s page.');
  assert.ok(read('Notes/Cellpose thresholds.md').endsWith(`\n## 2026-11-12 14:30\n\nFor the slides.\n\nFor [[Tasks/Send slides (2)|Send slides]], ${day12}.\n`));
  await assert.rejects(t3('link_note').execute({ title: 'Send slides', task: 'c1' }), /no note called/, 'a page is not one of the notes');
  // A reminder has a page too.
  await t3('write_note').execute({ title: 'Stretch routine', content: 'Neck, then back.', task: 'r1' });
  assert.ok(read('Tasks/Stretch.md').includes('\n# Stretch\n\nA reminder. Ladoa adds a line here for each note linked to this reminder'));
  // The days: planned or finished (daily.mjs), once a day each; a new title adds a line and keeps the page.
  assert.equal(n3.pages.day('c1', 'planned'), true); assert.equal(n3.pages.day('c1', 'planned'), false, 'once');
  assert.equal(n3.pages.day('c3', 'planned'), false, 'no page: nothing');
  todos[0].text = 'Send the slides';
  n3.pages.day('c1', 'done', '2026-11-13');
  assert.ok(read('Tasks/Send slides.md').endsWith(`- ${day12}: note [[Slide ideas]]\n- ${day12}: planned\n- ${day12}: renamed "Send the slides"\n- [[Daily/2026-11-13|Friday 13 November]]: done\n`));
  assert.equal(pagesState().c1.name, 'Send slides'); assert.equal(n3.pages.renames(), false, 'once');
  // notes_for: the page's links, and the notes that link to the page, by hand too. Daily notes don't count.
  fs.writeFileSync(path.join(vault, 'By hand.md'), 'See [[Send slides (2)|the slides]].\n');
  fs.writeFileSync(path.join(vault, 'Other.md'), 'See [[Tasks/Send slides]] and [[Send slides]].\n');
  fs.writeFileSync(path.join(vault, 'Daily', '2026-11-12.md'), '- Done: [[Tasks/Send slides|Send slides]]\n');
  fs.appendFileSync(path.join(vault, 'Tasks', 'Send slides.md'), '- [[Random forest features]]\n- [[Not there]]\n');
  const for1 = await t3('notes_for').execute({ task: 'c1' }), for2 = await t3('notes_for').execute({ task: 'c2' });
  assert.match(for1, /^3 notes about that to-do:\n/); for (const t of ['Slide ideas', 'Other', 'Random forest features']) assert.ok(for1.includes(`- ${t}\n`) || for1.endsWith(`- ${t}`), t);
  assert.ok(!for1.includes('2026-11-12'), 'a daily note is not one of the notes');
  assert.match(for2, /^3 notes about that to-do:\n/); for (const t of ['By hand', 'Cellpose thresholds', 'Stringer 2021 (in Papers)']) assert.ok(for2.includes(`- ${t}`), t);
  // Feature 45: the same notes, from the one shared function laying out uses; private ones only when asked for
  assert.deepEqual(n3.linkedNotes('c1').map((n) => n.title).sort(), ['Other', 'Random forest features', 'Slide ideas']);
  assert.deepEqual(n3.linkedNotes('c2').map((n) => n.rel).sort(), ['By hand.md', path.join('Notes', 'Cellpose thresholds.md'), path.join('Papers', 'Stringer 2021.md')]);
  fs.writeFileSync(path.join(vault, 'Secret plan.md'), '---\nprivate: true\n---\n\nSee [[Tasks/Send slides]].\n');
  assert.equal(n3.linkedNotes('c1').length, 3, 'a private note is left out'); assert.equal(n3.linkedNotes('c1', { seePrivate: true }).length, 4);
  fs.rmSync(path.join(vault, 'Secret plan.md'));
  fs.writeFileSync(path.join(vault, 'Secret plan.md'), `---\nabout: ${'x'.repeat(3000)}\nprivate: true\n---\n\nSee [[Tasks/Send slides]].\n`); // BROKEN M65: the mark past the first 2,048 bytes
  assert.doesNotMatch(await t3('notes_for').execute({ task: 'c1' }), /Secret plan/); assert.match(await t3('notes_for').execute({ task: 'c1' }, { seePrivate: true }), /Secret plan/);
  fs.rmSync(path.join(vault, 'Secret plan.md'));
  assert.deepEqual(n3.linkedNotes('c9'), [], 'no page: none');
  // A page deleted by hand is made again at the next link, named for the title it has now.
  fs.rmSync(path.join(vault, 'Tasks', 'Send slides.md'));
  assert.equal(await t3('notes_for').execute({ task: 'c1' }), 'No note is linked to that to-do yet.');
  await t3('link_note').execute({ title: 'Other', task: 'c1' });
  assert.ok(read('Tasks/Send the slides.md').endsWith(`\n\n- ${day12}: note [[Other]]\n`));
  assert.equal(n3.pages.link('c1', 'Send the slides'), '[[Tasks/Send the slides|Send the slides]]'); assert.equal(n3.pages.link('c9', 'Gone'), 'Gone');
  for (const [k, d] of logs) assert.ok(!/slide|stringer|other|cellpose|stretch/i.test(JSON.stringify(d)), `${k}: counts only`);
}

// ---- Round 5, T4 (the owner's Q4 and Q5): Ladoa makes and adds to files only in its four folders; the rest is his.
{
  const b = createVault({ home, userName: 'Tiago' });
  fs.writeFileSync(path.join(vault, 'Mine.md'), 'mine\n'); fs.mkdirSync(path.join(vault, 'Lab'), { recursive: true }); fs.writeFileSync(path.join(vault, 'Lab', 'Deep.md'), 'deep\n');
  for (const rel of ['Top.md', 'Lab/New.md', 'Mine.md', 'Lab/Deep.md', 'Notesx/A.md', 'notes/A.md']) {
    assert.throws(() => b.create(rel, 'x'), (e) => e instanceof VaultRefused && /Tiago's own part of the vault: Ladoa makes and adds to notes only in its folders \(Daily, Tasks, Projects and Notes\)/.test(e.message), rel);
    assert.throws(() => b.append(rel, 'x'), VaultRefused, rel);
  }
  assert.throws(() => b.replace('Mine.md', 'mine\n', 'refreshed\n'), VaultRefused, 'the link refresh, outside: refused');
  assert.equal(read('Mine.md'), 'mine\n'); assert.equal(read('Lab/Deep.md'), 'deep\n');
  assert.ok(!fs.existsSync(path.join(vault, 'Top.md')) && !fs.existsSync(path.join(vault, 'Lab', 'New.md')) && !fs.existsSync(path.join(vault, 'Notesx')));
  assert.equal(b.replace('Mine.md', 'mine\n', 'changed after his save\n', { saved: true }), true, 'a change he named and saved: anywhere (edit_note)');
  assert.equal(read('Mine.md'), 'changed after his save\n');
  for (const rel of ['Daily/2026-12-21.md', 'Tasks/T.md', 'Projects/P.md', 'Notes/N.md', 'Notes/Sub/Deeper.md']) { assert.equal(b.create(rel, 'x\n'), true, rel); assert.equal(b.append(rel, 'y\n'), true, rel); }
  assert.equal(b.replace('Notes/N.md', 'x\ny\n', 'z\n'), true, 'inside: the link refresh still works');
  assert.equal(b.ours('Notes/N.md'), true); assert.equal(b.ours('N.md'), false); assert.equal(b.ours('Notes'), false);
  // the daily notes' folder is the one in the settings
  const was = currentSettings(home);
  changeSettings(home, { dailyFolder: 'Journal' });
  assert.equal(b.create('Journal/2026-12-21.md', 'x'), true); assert.throws(() => b.create('Daily/2026-12-22.md', 'x'), VaultRefused);
  writeSettings(home, was);
  // write_note: a new free note goes in Notes; one of his by that title is never added to; one in Notes is
  const n = createNotes({ home, userName: 'Tiago', now: () => clock });
  const w = (a) => n.tools.find((t) => t.name === 'write_note').execute(a);
  assert.equal(await w({ title: 'Fresh idea', content: 'one' }), 'Saved the note "Fresh idea" in the vault.');
  assert.ok(read('Notes/Fresh idea.md').endsWith('\none\n') && !fs.existsSync(path.join(vault, 'Fresh idea.md')));
  assert.equal(await w({ title: 'fresh IDEA', content: 'two', append: true }), 'Added to the note "Fresh idea".');
  await assert.rejects(w({ title: 'Mine', content: 'more', append: true }), /Tiago's own note/); assert.equal(read('Mine.md'), 'changed after his save\n');
  await assert.rejects(w({ title: 'Deep', content: 'more' }), /Tiago's own note/); assert.ok(!fs.existsSync(path.join(vault, 'Notes', 'Deep.md')));
  fs.writeFileSync(path.join(vault, 'Notes', 'Both.md'), 'ours\n'); fs.writeFileSync(path.join(vault, 'Both.md'), 'his\n');
  assert.equal(await w({ title: 'Both', content: 'added', append: true }), 'Added to the note "Both".', 'with one of each, the one in Notes');
  assert.equal(read('Both.md'), 'his\n'); assert.match(read('Notes/Both.md'), /added\n$/);
  // a note Ladoa wrote before its folders (its header says so), at the top level: not added to, and offered as a
  // change for him to see and save; one with a header of his own is his
  const old = '---\ncreated: 2026-11-30 10:00\nabout: the freezer alarm\nsource: voice\n---\nIt went off.\n';
  fs.writeFileSync(path.join(vault, 'Freezer.md'), old); fs.writeFileSync(path.join(vault, 'Recipe.md'), '---\ncreated: 2026-11-30\nabout: soup\nserves: 4\n---\nLeeks.\n');
  await assert.rejects(w({ title: 'Freezer', content: 'It was the door.', append: true }), (e) => e.message === 'Nothing was saved: "Freezer" is outside Ladoa\'s folders, so Ladoa no longer adds to it, though it wrote it. The change can be shown for Tiago to see and save instead, or saved as a new note under another title.');
  assert.equal(read('Freezer.md'), old);
  await assert.rejects(w({ title: 'Recipe', content: 'x', append: true }), /Tiago's own note/, 'a field that isn\'t one of the ten: his');
  // BROKEN M17 (replies step 3): what a title means before anything is shown: the note there, whether Ladoa may add to it
  assert.deepEqual(n.there('fresh idea'), { title: 'Fresh idea' });
  assert.deepEqual(n.there('Both'), { title: 'Both' }, 'with one of each, the one in Notes, as write_note takes it');
  assert.equal(n.there('Nothing by this name'), null);
  assert.equal(n.there('fresh'), null, 'part of a title is another note, unless he named one to add to');
  assert.deepEqual(n.there('fresh', { near: true }), { title: 'Fresh idea' });
  assert.equal(n.there(''), null);
  assert.match(n.there('Mine').refusal, /^Nothing was saved: "Mine" is Tiago's own note/);
  assert.match(n.there('Freezer').refusal, /^Nothing was saved: "Freezer" is outside Ladoa's folders/);
  assert.equal(b.create('Daily/2026-12-19.md', 'x\n'), true); assert.equal(n.there('2026-12-19'), null, 'the daily notes are kept by the app');
  await w({ title: 'Fresh paint', content: 'blue' });
  assert.deepEqual(n.there('fresh', { near: true }).which.sort(), ['Fresh idea', 'Fresh paint']);
  // a private one is there only for a route that may see it
  fs.writeFileSync(path.join(vault, 'Notes', 'Quiet.md'), '---\ncreated: 2026-11-30 10:00\nabout: quiet\nprivate: true\n---\nHush.\n');
  assert.equal(n.there('Quiet'), null); assert.deepEqual(n.there('Quiet', { seePrivate: true }), { title: 'Quiet' });
  // BROKEN M65: a title on another route, with the mark past the first 2,048 bytes
  fs.writeFileSync(path.join(vault, 'Notes', 'Quiet and long.md'), `---\ncreated: 2026-11-30 10:00\nabout: quiet\nlinks: ["[[${'x'.repeat(3000)}]]"]\nprivate: true\n---\nHush.\n`);
  assert.equal(n.there('Quiet and long'), null); fs.rmSync(path.join(vault, 'Notes', 'Quiet and long.md'));
  for (const f of ['Quiet.md', 'Fresh paint.md']) fs.rmSync(path.join(vault, 'Notes', f));
  // shown without the Notes folder, as before
  assert.match(await n.tools.find((t) => t.name === 'search_notes').execute({ query: 'fresh' }), /^- Fresh idea \(note last changed \d{4}/);
}

// A vault set outside the home folder is refused.
writeSettings(home, { vault: '/tmp' });
await assert.rejects(tool('write_note').execute({ title: 'a', content: 'b' }), /inside the home folder/);
assert.match(notes.live(), /not usable/);
writeSettings(home, { vault: '~/Notes/Lab' });
await tool('write_note').execute({ title: 'Moved', content: 'here' });
assert.ok(fs.existsSync(path.join(home, 'Notes', 'Lab', 'Notes', 'Moved.md')));

fs.rmSync(home, { recursive: true, force: true });
console.log('notes tests: passed');
