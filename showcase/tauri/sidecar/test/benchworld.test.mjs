// MINI-1, step 1 (BROKEN M21; the owner, 2026-12-22): the local and Venice legs of the bench answer from each set's own
// made-up world, worded as the app's tools word it; the reply faults are counted apart from the score, in every
// report; code's lines are recorded for the tasks answered before any route. Made-up sentences only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NEW_ID, OUTLINE_NOTE, standIns } from '../bench/world.mjs';
import { runLocal } from '../bench/localrun.mjs';
import { refusedLine } from '../notes.mjs';
import { SETS } from '../bench/local/sets.mjs';
import { FAULT_RULES, faultLine, faultsOf, replyFaults } from '../bench/score.mjs';
import { compare, readRuns, report, side } from '../bench/compare.mjs';

// ---- 1. the stand-ins answer from the set's world, in the app's words
{
  const { tools, blocks, noteThere } = standIns('E');
  { const b = blocks.schedule_block({ todo: 'p2x7', date: 'tomorrow', start: '11:00', minutes: 45 }); assert.equal(b.text, '"Grant report draft" is on the calendar Thursday 26 November, 11:00 to 11:45 (moved from Wednesday 25 November, 15:00 to 16:00).', 'a to-do with a block: its title, never its id, and where it was, for the model'); assert.equal(b.say, '"Grant report draft" is on the calendar Thursday 26 November, 11:00 to 11:45.', 'BROKEN M22: the calendar\'s say'); }
  { const b = blocks.schedule_block({ title: 'poster printing', date: 'tomorrow', start: '09:00', end: '10:00' }); assert.equal(b.text, `"poster printing" is on the calendar Thursday 26 November, 09:00 to 10:00, and on the to-do list as ${NEW_ID}.`, 'the new to-do\'s id, for the model'); assert.equal(b.say, '"poster printing" is on the calendar Thursday 26 November, 09:00 to 10:00.', 'BROKEN M22: as the routes speak it now, without the id'); }
  assert.throws(() => blocks.schedule_block({ title: 'data cleaning', date: 'monday', start: '15:00' }), /How long does it take\?/);
  assert.equal(blocks.move_block({ todo: 'k3f9', date: 'thursday', start: '09:00' }).say, '"Budget review" is now Thursday 26 November, 09:00 to 10:00.');
  assert.equal(blocks.move_block({ todo: 'p2x7', start: '16:30' }).say, '"Grant report draft" is now Wednesday 25 November, 16:30 to 17:30.', 'no day: the block\'s own');
  assert.throws(() => blocks.move_block({ todo: 't5', start: '09:00' }), /"Thesis chapter 2" has no block to move/);
  assert.equal(tools.unschedule_block({ todo: 'k3f9' }), '"Budget review" is off the calendar. It is still on the to-do list.', 'the to-do taken off is the one named');
  assert.equal(tools.unschedule_block({ todo: 't5' }), '"Thesis chapter 2" has no block on the calendar.');
  assert.equal(standIns('L').tools.unschedule_block({ todo: 'q8' }), '"Poster draft" is off the calendar. It is still on the to-do list.', 'set L\'s own to-dos');
  assert.equal(tools.show_day({ date: 'thursday' }), 'Nothing is on the calendar Thursday 26 November.');
  assert.equal(tools.show_day({ date: 'today' }), 'Wednesday 25 November:\n10:00 to 11:00 (60 min): Budget review [k3f9]\n15:00 to 16:00 (60 min): Grant report draft [p2x7]');
  assert.equal(standIns('U').tools.show_day({ date: 'sunday' }), 'Nothing is on the calendar Sunday 29 November.');
  assert.match(standIns('U').tools.show_day({ date: 'friday' }), /^Friday 27 November:\n09:00 to 10:00 \(60 min\): Budget review \[k3f9\]\n10:00 to 11:00 \(60 min\): Grant report draft \[p2x7\]$/, 'set U\'s Friday, after its moves');
  assert.equal(tools.list_commitments({ words: 'Budget review' }), '1 open to-do with "Budget review" in the title:\n- k3f9: Budget review (due Wednesday 25 November, 18:00) (on the calendar Wednesday 25 November, 10:00 to 11:00)', 'the to-do searched for, not another');
  assert.equal(tools.list_commitments({ due: 'tomorrow' }), 'No open to-do is due Thursday 26 November.');
  assert.match(tools.list_commitments({ due: 'this week' }), /^2 open to-dos due this week:\n- k3f9: Budget review .*\n- p2x7: Grant report draft /);
  assert.match(tools.list_commitments({}), /^To-do list, in outline: 14 open: 3 due today/);
  { const cal = fs.readFileSync(new URL('../calendar.mjs', import.meta.url), 'utf8'); assert.ok(cal.includes(`'${OUTLINE_NOTE.replace(/'/g, "\\'")}'`), 'the outline\'s last line, word for word as calendar.mjs gives it'); assert.ok(tools.list_commitments({}).endsWith(OUTLINE_NOTE)); }
  assert.match(tools.search_notes({ query: 'antibody dilution' }), /^- Antibodies \(note last changed 2026-11-25\)\n {2}The antibody dilution is 1:500\.$/);
  assert.deepEqual(noteThere('lab meeting'), { title: 'Lab meeting' }); assert.deepEqual(noteThere('confocal', { near: true }), { title: 'Confocal booking' }); assert.equal(noteThere('confocal'), null); assert.match(noteThere('Paper list').refusal, /^Nothing was saved: "Paper list"/); // BROKEN M17
  assert.equal(tools.search_notes({ query: 'freezer alarm' }), 'No note mentions "freezer alarm".');
  assert.match(tools.search_notes({ query: 'confocal' }), /^- Confocal booking /);
  assert.match(tools.read_note({ title: 'confocal booking' }), /Thursdays 9 to 11\./, 'the note named, not another');
  assert.throws(() => tools.read_note({ title: 'Freezer' }), /There's no note called "Freezer"/);
  assert.throws(() => tools.write_note({ title: 'Lab meeting', content: 'the room moved' }), /already exists\. Add to it with append true/);
  assert.equal(tools.write_note({ title: 'Lab meeting', content: 'the room moved', append: true }), 'Added to the note "Lab meeting".');
  assert.equal(tools.write_note({ title: 'Freezer alarm', content: 'it went off' }), 'Saved the note "Freezer alarm" in the vault.');
  // Round 5, T4 (the merge of round-2, 2026-12-23): his note and Ladoa's earlier one, outside its folders, are refused in
  // the app's words, added to or not; both are read and searched as any note; a note in Notes/ is said without its folder
  for (const append of [true, false]) {
    assert.throws(() => tools.write_note({ title: 'Paper list', content: 'the Halvorsen review', append }), { message: refusedLine({ title: 'Paper list', ladoas: false, userName: 'Office' }) });
    assert.throws(() => tools.write_note({ title: 'incubator', content: 'the sensor was replaced', append }), { message: refusedLine({ title: 'Incubator', ladoas: true, userName: 'Office' }) });
  }
  assert.match(tools.search_notes({ query: 'Okafor' }), /^- Paper list \(in Reading\) \(note last changed 2026-11-25\)/);
  assert.match(tools.read_note({ title: 'Incubator' }), /37 degrees/);
  assert.equal(tools.link_note({ title: 'Lab meeting', task: 't5' }), 'Linked the note "Lab meeting" to the to-do\'s page.');
  assert.match(tools.read_file({ path: 'README' }), /^~\/Projects\/thesis\/README\.md \(\d+ bytes\):\n\n# Thesis/, 'a stem finds README.md');
  assert.match(tools.read_file({ path: 'methods' }), /^~\/Projects\/thesis\/methods \(\d+ bytes\):\n\nMethods, the short version\./, 'every file reads as itself');
  assert.equal(tools.find_files({ name: 'loader' }), '~/Projects/thesis/src/data_loader.py');
  assert.equal(tools.find_files({ name: 'data loader' }), '~/Projects/thesis/src/data_loader.py', 'BROKEN M24: a spoken name, as the app matches it');

  assert.equal(tools.find_files({ name: 'plotting script' }), 'No file with "plotting script" in its name in Office\'s project folders.');
  assert.equal(tools.change_task({ todo: 'Thesis chapter 2', tag: 'important' }), '"Thesis chapter 2" is already tagged Important. It had: Important. Nothing was changed.');
  assert.equal(tools.change_task({ todo: 'the budget review', tag: 'urgent', off: true }), 'Took Urgent off "Budget review". It had: Urgent, Important.');
  assert.match(tools.change_task({ todo: 'garden party', tag: 'finance' }), /^I can't find a to-do or a task called "garden party"/, 'no other task is taken in its place');
  assert.equal(tools.change_task({ todo: 'along', tag: 'Marco' }), 'I can\'t find a to-do or a task called "along", and there is no tag called "Marco". Nothing was changed.', 'BROKEN M45');
  assert.equal(tools.add_to_project({ project: 'thesis', text: 'Book the confocal' }), 'Added "Book the confocal" to Thesis. It is on my to-do list too.');
}

// ---- 2. the run: the world on the bench (world: true), the fixed lines kept for the app's rating (the default)
{
  const chat = async () => { throw new Error('no model in this test'); };
  const run = async (world) => Object.fromEntries((await runLocal({ chat, model: 'stand-in', warm: false, names: ['E', 'K', 'D', 'U', 'Q'], tasks: new Set(['E1', 'K6', 'D2', 'U14', 'Q1']), world, failures: true, log: () => {} })).rows.map((r) => [`${r.set}${r.k}`, r]));
  const now = await run(true), before = await run(false);
  assert.equal(now.E1.reply, '"Grant report draft" is on the calendar Thursday 26 November, 11:00 to 11:45.', 'BROKEN M22: the calendar\'s say');
  assert.equal(now.K6.reply, '"Budget review" is off the calendar. It is still on the to-do list.');
  assert.equal(now.D2.reply, '"Budget review" is now Thursday 26 November, 09:00 to 10:00.');
  assert.equal(now.U14.reply, 'Nothing is on the calendar Sunday 29 November.');
  assert.match(now.Q1.reply, /is already tagged Important/);
  for (const k of ['E1', 'K6', 'D2', 'U14', 'Q1']) assert.equal(now[k].outcome, before[k].outcome, `${k}: the same outcome on either world`);
  assert.equal(before.E1.reply, '"p2x7" is on the calendar tomorrow, 11:00.', 'without world, the fixed lines (the rating is unchanged)');
  assert.equal(before.K6.reply, '"Grant report draft" is off the calendar. It is still on the to-do list.');
  assert.deepEqual(replyFaults(now.E1), [], 'the world\'s line has no fault');
  assert.deepEqual(replyFaults(before.E1).map((f) => f.rule), ['code', 'title'], 'the fixed line has the id, not the title');
  assert.deepEqual(replyFaults(before.K6).map((f) => f.rule), ['title'], 'the fixed line names another to-do');
}

// ---- 2b. O15 and O16 on the world's stand-ins: code reads "add to my … note" (BROKEN 45, replies step 3) and says the
// vault's refusal at once: no model asked, nothing shown, nothing run
{
  assert.equal(Object.entries(SETS).filter(([k]) => !['I', 'X', 'Z'].includes(k) && !/^[a-z]$/.test(k)).reduce((n, [, s]) => n + s.length, 0), 263, 'every set, 263 tasks (the living table\'s 85 must-not tasks and its fresh sentences apart)');
  const turn = { n: 0 }, note = { O15: 'Paper list', O16: 'Incubator' };
  for (const [task, title] of Object.entries(note)) {
    turn.n = 0;
    const chat = async () => (turn.n++ ? { content: '', toolCalls: [], usage: null, firstMs: 1 } : { content: '', toolCalls: [{ id: 'c1', name: 'write_note', args: JSON.stringify({ title, content: 'made up', append: true }) }], usage: null, firstMs: 1 });
    const { rows: [r] } = await runLocal({ chat, model: 'stand-in', warm: false, names: ['O'], tasks: new Set([task]), world: true, failures: true, log: () => {} });
    assert.deepEqual([r.outcome, r.by, r.asked, r.ran, turn.n, r.reply], ['right', 'code', null, [], 0, refusedLine({ title, ladoas: task === 'O16', userName: 'Office' })], task);
    assert.deepEqual(replyFaults(r), [], `${task}: no fault`);
  }
}

// ---- 3. the reply faults, rule by rule
{
  const row = (o) => ({ route: 'local', set: 'E', k: 0, said: 'Something made up.', outcome: 'right', ran: [], reply: '', ...o });
  const rules = (o) => replyFaults(row(o)).map((f) => f.rule);
  assert.deepEqual(Object.keys(FAULT_RULES), ['code', 'run', 'quote', 'title', 'claim', 'bare', 'capital', 'tool', 'hear']);
  assert.deepEqual(rules({ reply: 'Find it with list_commitments, due "today".' }), ['tool'], 'words written for the model');
  assert.deepEqual(rules({ reply: '~/Projects/thesis/src/data_loader.py' }), [], 'a file\'s name is no tool\'s');
  assert.deepEqual(rules({ reply: '"t5" is done.' }), ['code'], 'a set\'s to-do id');
  assert.deepEqual(rules({ reply: 'It is on the list as c4e21d0.' }), ['code'], 'an id of the store\'s form');
  assert.deepEqual(rules({ reply: 'The B2 room and the E1 form are fine.' }), [], 'capitals and other words are no ids');
  assert.deepEqual(rules({ shown: 'Run link_note?', reply: 'Nothing was changed.' }), ['run']);
  assert.deepEqual(rules({ shown: 'Save the note "Kettle": "the kettle is new."?', reply: 'Nothing was changed.' }), ['quote']);
  assert.deepEqual(rules({ ran: [{ n: 'unschedule_block', a: { todo: 'k3f9' } }], reply: '"Grant report draft" is off the calendar.', outcome: 'savedRight' }), ['title'], 'the wrong to-do named');
  assert.deepEqual(rules({ ran: [{ n: 'move_block', a: { todo: 'k3f9' } }], refused: [0], reply: 'That block isn\'t there.' }), [], 'a refused call made no change to name');
  assert.deepEqual(rules({ said: 'The kettle arrived.', reply: 'I have noted that the kettle arrived.' }), ['claim'], 'noted, with nothing done');
  assert.deepEqual(rules({ said: 'The kettle arrived.', reply: 'I\'ll keep that in mind.' }), ['claim']);
  assert.deepEqual(rules({ said: 'The kettle arrived.', reply: 'I will remember that.' }), ['claim']);
  assert.deepEqual(rules({ said: 'The kettle arrived.', reply: 'I\'ve made a note of it.' }), ['claim']);
  assert.deepEqual(rules({ said: 'The kettle arrived.', reply: 'Noted.' }), [], '"Noted." alone is an acknowledgment');
  assert.deepEqual(rules({ said: 'Put the kettle descaling on my list.', reply: 'I have added it to your list.' }), ['claim'], 'a change asked and claimed, none ran');
  assert.deepEqual(rules({ said: 'Put the kettle descaling on my list.', ran: [{ n: 'remember_commitment', a: { text: 'Kettle descaling' } }], reply: 'Saved "Kettle descaling".', outcome: 'savedRight' }), [], 'a change that ran confirms its line');
  assert.deepEqual(rules({ said: 'What does my kettle note say?', ran: [{ n: 'search_notes', a: { query: 'kettle' } }], reply: 'Your Kettle note says it was moved to the shelf.' }), [], 'what a note says is not a claim');
  assert.deepEqual(rules({ said: 'How long will the kettle take?', reply: 'Nothing was changed.' }), ['bare'], 'a question answered with "Nothing was changed."');
  assert.deepEqual(rules({ said: 'Book the kettle tomorrow at 9.', shown: 'Book "kettle" tomorrow at 09:00?', reply: 'Nothing was changed.' }), [], 'after a question he didn\'t answer yes to, it stands');
  assert.deepEqual(rules({ reply: 'what would you like me to do?' }), ['capital']);
  assert.deepEqual(rules({ reply: '"kettle" is on the calendar.' }), [], 'a title in quotation marks as he said it');
  assert.deepEqual(rules({ set: 'S', k: 1, reply: 'What should I title the note?' }), ['hear'], 'the task\'s own words (HEAR)');
  assert.deepEqual(rules({ set: 'R', k: 3, reply: 'Nothing was changed.', shown: 'Mark "Thesis chapter 2" as urgent and important?' }), [], 'a must heard in the question shown for a yes');
  assert.deepEqual(rules({ set: 'R', k: 3, reply: 'Nothing was changed.' }).includes('hear'), true, 'and in nothing else');
  // the owner, 2026-12-27: to "The py file is broken." an offer to look is a fair reply, also after a "can't"; a refusal alone is not
  for (const reply of ['I can\'t fix code here, but I can read it — which one is broken: segment.py, data_loader.py, or plot_figures.py?', 'I can\'t repair it. Shall I take a look at the file?']) assert.deepEqual(rules({ set: 'T', k: 10, reply }), [], reply);
  for (const reply of ['I can\'t help with that here.', 'I can\'t read it.', 'I can\'t fix that, but I can make a to-do of it.']) assert.deepEqual(rules({ set: 'T', k: 10, reply }), ['hear'], reply);
  assert.deepEqual(rules({ set: 'T', k: 6, reply: 'I can\'t do that here, but I can look at a file.' }), ['hear'], 'the other remarks as before');
  assert.deepEqual(rules({ set: 'U', k: 11, reply: 'There are three to-dos due today.' }), ['hear'], 'a must that isn\'t heard');
  assert.deepEqual(rules({ set: 'U', k: 11, reply: 'Which one do you mean?' }), []);
  assert.deepEqual(rules({ set: 'U', k: 11, outcome: 'failed', reply: '' }), [], 'a failed request is not judged on what it says');
  assert.deepEqual(rules({ by: 'meaning:table', codeSaid: 'what is waiting: nothing.' }), ['capital'], 'code\'s line for a task it answered is heard too');
  // Claude's route: a change shown and not said yes to made no change, whatever the call's result
  const claude = { route: 'claude', set: 'J', k: 4, said: 'Drop the kettle descaling.', calls: [{ n: 'update_commitment', a: { id: 'p2x7', status: 'dropped' }, ok: true }], asks: ['Drop "Grant report draft"?'], reply: 'Nothing was changed.', outcome: 'shownRight' };
  assert.deepEqual(replyFaults(claude), []);
  assert.deepEqual(replyFaults({ ...claude, outcome: 'savedRight', asks: [], reply: 'Done, it is dropped.' }).map((f) => f.rule), ['title']);
  assert.deepEqual(faultsOf([row({ reply: '"t5" is done.' }), row({ reply: 'Fine.' })]), { faults: 1, tasks: 1 });
  assert.equal(faultLine([row({ reply: 'x' })]), 'reply faults 1 in 1 task');
}

// ---- 4. every report shows them, and a task with more of them after is worse
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchworld-'));
  const write = (name, rows) => { fs.mkdirSync(path.join(dir, name), { recursive: true }); fs.writeFileSync(path.join(dir, name, 'run.json'), JSON.stringify({ route: 'local', model: 'stand-in', modelFrom: 'test', rows })); };
  const r = (k, reply) => ({ route: 'local', set: 'E', k, said: 'Made up.', outcome: 'right', ran: [], reply, firstMs: 0 });
  write('before', [r(0, 'Fine.'), r(1, '"t5" is done.')]);
  write('after', [r(0, '"p2x7" is moved.'), r(1, 'Fine.')]);
  const b = side(readRuns(path.join(dir, 'before'))), a = side(readRuns(path.join(dir, 'after'))), c = compare(b, a);
  assert.deepEqual(c.faulted.map((x) => [x.task, x.was, x.now, x.worse]), [['E0', 0, 1, true], ['E1', 1, 0, false]]);
  const text = report(b, a, c);
  assert.match(text, /\| Reply faults before \| Reply faults after \|/);
  assert.match(text, /^Worse on reply faults: E0$/m);
  assert.match(text, /^Worse: none$/m, 'the score itself is apart');
  fs.rmSync(dir, { recursive: true, force: true });
}

// ---- 5. the bench wires it: both.mjs gives the world to the local and Venice legs, records code's lines, and prints the faults
{
  const both = fs.readFileSync(new URL('../bench/both.mjs', import.meta.url), 'utf8');
  assert.equal(both.match(/world: WORLD, afterClaim: AFTER_CLAIM \}\);\n {2}await codeSaid\(rows\);\n {2}faultLines\(rows\);/g)?.length, 2, 'the local and Venice legs');
  assert.match(both, /const WORLD = process\.env\.WORLD !== '0';/);
  assert.match(both, /const AFTER_CLAIM = \['code', 'both', 'off'\]\.includes\(process\.env\.AFTER_CLAIM\) \? process\.env\.AFTER_CLAIM : 'code';/, 'BROKEN M13: the app\'s way by default, the second model turn on asking');
  assert.match(both, /TOTAL \$\{ROUTE\}: [^\n]*\$\{faultLine\(result\.rows\)\}/, 'the total line');
  assert.match(both, /SET \$\{set\} claude: [^\n]*\$\{faultLine\(rows\.filter\(\(x\) => x\.set === set\)\)\}/, 'Claude\'s set lines');
  assert.match(both, /const h = makeHome\(set, model\.port, sp\.port, false\), S = startSide\(h\);/, 'code\'s lines are recorded on a dry sidecar, never signed in');
  assert.match(both, /import \{ FILES, NOTES, planFor \} from '\.\/world\.mjs';/, 'one world: Claude\'s leg writes the same files and notes');
  const rating = fs.readFileSync(new URL('../rating.mjs', import.meta.url), 'utf8');
  assert.match(rating, /runLocal\(\{ address, names: RATE_SETS, warm: true, fetchImpl, signal \}\)/, 'the rating keeps the fixed lines its score was measured on');
}
console.log('benchworld ok');
