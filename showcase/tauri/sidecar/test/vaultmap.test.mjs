// The map of the vault (docs/reports/mini/memory-plan.md, steps 1.2 to 1.4), on a made-up vault in a temporary folder: what is in it, who may
// see what, "What is in my vault?", and a search in the folder or the kind he names. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KINDS } from '../header.mjs';
import { settingsDefaults } from '../pi.mjs';
import { smallFill } from '../phrases.mjs';
import { createNotes } from '../notes.mjs';
import { isVaultAsk } from '../vaultmap.mjs';
import { writeSettings } from './settingsfiles.mjs';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vaultmap-'))), box = path.join(home, 'Vault'), outside = path.join(home, 'elsewhere');
const put = (rel, text, day = 1) => { const f = path.join(box, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); const t = new Date(2026, 10, day, 12); fs.utimesSync(f, t, t); };
const head = (kind, extra = '') => `---\nkind: ${kind}\n${extra}---\n`;
try {
  const d = settingsDefaults(home); d.vault = box; writeSettings(home, d);
  put('Daily/2026-11-20.md', '# Plan', 20); put('Tasks/Budget review.md', 'page', 3);
  put('Notes/Lab ideas.md', `${head('idea')}Try the agarose trick.`, 5); put('Notes/Group meeting.md', `${head('meeting')}The agarose order is late.`, 9); put('Notes/Kiln log.md', `${head('meeting')}The kiln.`, 8);
  put('Teaching/Osmosis.md', 'Agarose for the first years.', 2); put('Teaching/Autumn/Marks.md', 'Agarose marks.', 4);
  put('Papers/Stringer 2021.md', 'Agarose gels, reviewed.', 6); put('Papers/Hidden thoughts.md', `${head('note', 'private: true\n')}Agarose, privately.`, 7);
  put('Diary/Secret.md', `${head('note', 'private: true\n')}Agarose, in secret.`, 7); put('Loose.md', 'Nothing much.', 1);
  fs.mkdirSync(outside); fs.writeFileSync(path.join(outside, 'Outside.md'), 'agarose outside'); fs.symlinkSync(outside, path.join(box, 'Linked')); fs.symlinkSync(path.join(outside, 'Outside.md'), path.join(box, 'Papers', 'Alias.md'));
  let heard = ''; const notes = createNotes({ home, heard: () => heard });
  const search = (query, ctx = {}) => notes.tools.find((t) => t.name === 'search_notes').execute({ query }, ctx);
  const tree = () => fs.readdirSync(home, { recursive: true }).map(String).sort().map((f) => { const s = fs.lstatSync(path.join(home, f)); return `${f} ${s.size} ${s.mtimeMs}`; }).join('\n');

  // ---- 1.2: folders, counts, days, whose; made only when asked for; nothing written; no title in it; a link never followed
  assert.equal(notes.map.made(), null, 'not made by itself'); notes.live(); assert.equal(notes.map.made(), null, 'nor by what Claude is told');
  const was = tree(); notes.mapNow(); assert.equal(tree(), was, 'making it writes nothing'); assert.ok(notes.map.made());
  const of = (o) => notes.map.folders(o).map((f) => [f.name, f.mine, f.n, new Date(f.newest).getDate()]);
  assert.deepEqual(of({ seePrivate: true }), [['Daily', true, 1, 20], ['Notes', true, 3, 9], ['Tasks', true, 1, 3], ['Diary', false, 1, 7], ['Papers', false, 2, 7], ['Teaching', false, 2, 4], ['Teaching/Autumn', false, 1, 4], ['', false, 1, 1]]);
  assert.deepEqual(notes.map.folders({ seePrivate: true }).find((f) => f.name === 'Notes').kinds, [['meeting', 2], ['idea', 1]]);
  assert.deepEqual(of({}).map((x) => x[0]), ['Daily', 'Notes', 'Tasks', 'Papers', 'Teaching', 'Teaching/Autumn', ''], 'a folder with only private notes has no line');
  assert.equal(notes.map.folders({}).find((f) => f.name === 'Papers').n, 1);
  const whole = JSON.stringify([notes.map.folders({ seePrivate: true }), notes.map.rows({ seePrivate: true }), notes.map.line(), notes.map.answer({ seePrivate: true })]);
  for (const t of ['Lab ideas', 'Group meeting', 'Osmosis', 'Stringer', 'Hidden', 'Secret', 'Outside', 'Alias', 'Linked', 'garose']) assert.ok(!whole.includes(t), t);
  // the number Claude is told leaves the private ones out
  assert.match(notes.live(), /\(9 notes\)/); assert.ok(!/Papers|Teaching|Diary/.test(notes.live()));
  // made again when a file changed, and only that one's header is read again
  put('Teaching/New.md', 'x', 21); notes.mapNow(); assert.equal(notes.map.folders({}).find((f) => f.name === 'Teaching').n, 3); assert.equal(notes.map.make(), false, 'nothing changed: not made again');
  // the panel
  assert.deepEqual(notes.map.rows({}).his.map((r) => r.name), ['Papers', 'Teaching', '  Autumn', 'In no folder']); assert.ok(notes.map.rows({ seePrivate: true }).his.some((r) => r.name === 'Diary')); assert.equal(notes.map.rows({}).mine.find((r) => r.name === 'Notes').kinds, 'meeting 2, idea 1');

  // ---- 1.3: "What is in my vault?", said alone
  const fill = smallFill({ name: 'Jarvis', address: 'sir' });
  for (const x of ['What is in my vault?', 'Jarvis, what\'s in my vault?', 'What folders are in my vault?']) assert.equal(isVaultAsk(x, fill), true, x);
  for (const x of ['What is in my vault about antibodies?', 'Don\'t tell me what is in my vault.', 'What\'s in the vault at the bank?', 'My vault is a mess.', 'Is anything in my vault?']) assert.equal(isVaultAsk(x, fill), false, x);
  assert.equal(notes.map.answer({ seePrivate: true }), 'Your vault has 12 notes. Ladoa writes in Daily (1), Notes (3) and Tasks (1). Yours: Diary (1), Papers (2) and Teaching (3). 1 note is in no folder.');
  assert.equal(notes.map.answer(), 'Your vault has 10 notes. Ladoa writes in Daily (1), Notes (3) and Tasks (1). Yours: Papers (1) and Teaching (3). 1 note is in no folder. 2 private notes aren\'t counted.');

  // ---- 1.4: a search in the folder, or of the kind, he names
  const titles = (t) => [...t.matchAll(/^- (.+?)(?: \(in [^)]+\))? \(note last changed/gm)].map((m) => m[1]).sort();
  heard = 'What do my notes say about agarose?'; assert.deepEqual(titles(await search('agarose')), ['Group meeting', 'Lab ideas', 'Marks', 'Osmosis', 'Stringer 2021'], 'none named: as always');
  heard = 'Search my Teaching notes for agarose.'; let r = await search('teaching agarose'); assert.deepEqual(titles(r), ['Marks', 'Osmosis']); assert.match(r, /Osmosis \(in Teaching\)/, 'the folder of a note found is still said');
  heard = 'Is there anything about agarose in the Autumn folder?'; assert.deepEqual(titles(await search('agarose')), ['Marks']);
  heard = 'What do my meeting notes say about agarose?'; assert.deepEqual(titles(await search('agarose')), ['Group meeting']);
  heard = 'What do my meeting notes say about osmosis?'; assert.deepEqual(titles(await search('osmosis')), ['Osmosis'], 'most of his own notes have no kind: none of that kind has it, so all are searched');
  heard = 'Search my Gardening notes for agarose.'; assert.equal(titles(await search('agarose')).length, 5, 'no such folder: as always');
  heard = 'Search my Teaching notes for the kiln.'; assert.match(await search('kiln'), /^No note in Teaching mentions "kiln"\./);
  // a folder that holds only private notes: on Claude's and Venice's routes it isn't there, and is never named; the local route finds it
  for (const said of ['Search my Diary notes for agarose.', 'Is there anything about agarose in the Diary folder?']) { heard = said; const c = await search('agarose'); assert.ok(!/Diary|Secret|Hidden/.test(c.replace(/\(2 private notes[^)]*\)/, '')), said); assert.equal(titles(c).length, 5); }
  assert.deepEqual(titles(await search('agarose', { seePrivate: true, local: true, heard })), ['Secret']);
  // after an empty search the local model gets the one line; Claude and Venice get none of it
  heard = 'What do my notes say about zeppelins?';
  const l = await search('zeppelins', { seePrivate: true, local: true, heard }); assert.match(l, /Folders in the vault, with their notes: Daily 1, Notes 3, Tasks 1, Diary 1, Papers 2, Teaching 3\./);
  for (const ctx of [{}, { local: true, heard }]) assert.ok(!/Folders in the vault|Teaching|Papers|Diary/.test(await search('zeppelins', ctx)));
  assert.ok(!/Folders in the vault/.test(await search('agarose', { seePrivate: true, local: true, heard })), 'only when nothing was found');
  assert.ok(KINDS.includes('meeting'));
  // his own request only: words the model gives name no folder
  heard = ''; assert.equal(titles(await search('teaching notes agarose')).length > 0, true);
} finally { fs.rmSync(home, { recursive: true, force: true }); }
console.log('the map of the vault: passed');
