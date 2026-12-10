// The owner's second queue, item 4 (his yes to Q22, 2026-11-30): one call after a tool with a fixed-shape result
// (onecall.mjs), and its wiring in sidekick.mjs. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EXTRA_RESULTS, LINES, ONE_CALL_TOOLS, codeNote, createOneCall, endedNote, lineFor } from '../onecall.mjs';
import { ALREADY_A_TODO, NOW_A_TODO, STOPPED_BEFORE, TASK_STILL_OPEN } from '../calendar.mjs';
import { createForget } from '../facts.mjs';

// ---- each tool's fixed shape: its line, and what isn't of the shape
const line = (name, r, args = {}, look = {}) => lineFor(name, args, r, look);
const cases = [
  ['open', 'Opened Safari.', {}, 'Safari is open.'],
  ['open', 'Opened https://skool.com.', {}, 'The link is open in the browser.'],
  ['open', 'Opened https://skool.com in Safari.', {}, 'The link is open in Safari.'],
  ['open', 'Opened ~/Documents/Reports.', {}, 'Reports is open.'],
  ['show_list', 'The list is on screen.', {}, 'Your list is on screen.'],
  ['remember_commitment', 'Saved as c_12, due Tuesday 1 December, 10:00. I\'ll remind them when it is due.', { text: 'Call the bank' }, 'Saved: "Call the bank", due Tuesday 1 December, 10:00.'],
  ['remember_commitment', 'Saved as c_12. I\'ll remind them.', { text: 'Water the plants.' }, 'Saved: "Water the plants".'],
  ['unschedule_block', '"Grant slides" is off the calendar. It is still on the to-do list.', {}, '"Grant slides" is off the calendar. It is still on the to-do list.'],
  ['set_priority', '"Grant slides": urgent and important.', {}, '"Grant slides" is urgent and important.'],
  ['set_priority', '"Email": neither urgent nor important.', {}, '"Email" is neither urgent nor important.'],
  ['show_matrix', 'Urgent and important: 2\nImportant, not urgent: 1\nUrgent, not important: 0\nNeither urgent nor important: 4\nNot sorted yet: 3\nTitles: list_commitments with quadrant, when they ask.', {}, '2 urgent and important, 1 important but not urgent, 0 urgent but not important, 4 neither. 3 not sorted yet.'],
  ['show_pending', 'No question is waiting for an answer.', {}, 'Nothing is waiting for your answer.'],
  ['show_pending', '2 questions are waiting for an answer, oldest first:\n- book Friday\'s slot (asked 10:00)\n- send to pi (asked 11:30)', {}, '2 questions are waiting for your answer: book Friday\'s slot (asked 10:00); send to pi (asked 11:30).'],
  ['item_dealt_with', 'Closed "Answer Ana". The app has told Tiago which item it closed: don\'t repeat it.', {}, ''],
  ['item_dealt_with', 'They said to keep "Answer Ana" open.', {}, '"Answer Ana" stays open.'],
  ['write_note', 'Saved the note "Grant ideas" in the vault.', {}, 'Saved the note "Grant ideas".'],
  ['write_note', 'Added to the note "Grant ideas", linked to its to-do\'s page.', {}, 'Added to the note "Grant ideas", linked to its to-do.'],
  ['link_note', 'Linked the note "Grant ideas" to the to-do\'s page.', {}, '"Grant ideas" is linked to the to-do.'],
  ['undo_note_edit', 'Put back "Grant ideas" as it was before that edit; the version it replaced is kept too.', {}, '"Grant ideas" is back as it was before that edit; the version it replaced is kept too.'],
  ['forget_fact', 'Forgot: The owner prefers tea. (it is no longer given to you; the owner can delete it for good in Mission Control).', {}, 'Set aside. You can delete it for good in Mission Control.'],
  ['forget_fact', 'the owner said to keep it.', {}, 'It stays.'],
  ['stop_pi', 'Stopping pi.', {}, 'Stopping pi.'],
  ['switch_project', 'pi now works in halyard (~/Projects/halyard).', {}, 'Pi now works in halyard.'],
  ['ask_pi', 'Sent to pi (read only, in ~/Projects/halyard). It\'s working in the background and the app shows Tiago its steps. Say in a few words, your own way, that pi is on it, and stop: you\'ll be told when it has finished.', {}, 'Pi is on it.'],
];
for (const [name, r, args, want] of cases) assert.equal(line(name, r, args), want, `${name}: ${r}`);
// update_commitment: the title is looked up (before the change), never the id
assert.equal(line('update_commitment', 'c_3 is now done.', { id: 'c_3' }, { title: () => 'Grant slides' }), '"Grant slides" is done.');
assert.equal(line('update_commitment', 'c_3 is now dropped.', { id: 'c_3' }, { title: () => 'Grant slides' }), '"Grant slides" is off the list.');
assert.equal(line('update_commitment', 'c_3 is now open, due Fri 5 Dec, 09:00.', { id: 'c_3' }, { title: () => 'Grant slides' }), '"Grant slides" is now due Fri 5 Dec, 09:00.');
assert.equal(line('update_commitment', 'c_3 is now done.', { id: 'c_3' }, { title: () => null }), null, 'no title: the model words it');
// schedule_block, move_block, show_day: the tool's own line for the owner, when the result is one line
assert.equal(line('schedule_block', '"Grant slides" is on the calendar Monday 1 December, 10:00 to 11:00.', {}, { said: () => '"Grant slides" is on the calendar Monday 1 December, 10:00 to 11:00.' }), '"Grant slides" is on the calendar Monday 1 December, 10:00 to 11:00.');
// round 2, item 7 (his answer 3): a change's result with an extra sentence (calendar.mjs's) gets code's line too
for (const [k, v] of Object.entries({ stopped: STOPPED_BEFORE, taskOpen: TASK_STILL_OPEN, nowTodo: NOW_A_TODO, wasTodo: ALREADY_A_TODO })) assert.equal(EXTRA_RESULTS[k], v, `the extra ${k} is calendar.mjs's`);
assert.equal(line('move_block', `"Grant slides" is now Monday 1 December, 10:00 to 11:00.\n${STOPPED_BEFORE}`, {}, { said: () => '"Grant slides" is now Monday 1 December, 10:00 to 11:00.' }), '"Grant slides" is now Monday 1 December, 10:00 to 11:00. Super Productivity stopped answering before it got there: it is saved here and goes over at the next sync.', 'a sync that stopped: code\'s line too');
assert.equal(line('schedule_block', `"Grant slides" is on the calendar Monday 1 December, 10:00 to 11:00.\n${STOPPED_BEFORE}`, {}, { said: () => '"Grant slides" is on the calendar Monday 1 December, 10:00 to 11:00.' }), '"Grant slides" is on the calendar Monday 1 December, 10:00 to 11:00. Super Productivity stopped answering before it got there: it is saved here and goes over at the next sync.');
assert.equal(line('move_block', `"Grant slides" is now Monday 1 December, 10:00 to 11:00.\n${STOPPED_BEFORE}\nSomething else.`, {}, { said: () => 'x' }), null, 'any other extra: the model words it');
assert.equal(line('update_commitment', `c_3 is now dropped. ${TASK_STILL_OPEN}`, { id: 'c_3' }, { title: () => 'Grant slides' }), '"Grant slides" is off the list. Its task is still open in Super Productivity.');
assert.equal(line('update_commitment', `c_3 is now open, due Fri 5 Dec, 09:00. ${NOW_A_TODO}`, { id: 'c_3', kind: 'commitment' }, { title: () => 'Grant slides' }), '"Grant slides" is now due Fri 5 Dec, 09:00. It is a to-do now, not a reminder.');
assert.equal(line('update_commitment', `c_3 is now open. ${ALREADY_A_TODO}`, { id: 'c_3', kind: 'commitment' }, { title: () => 'Grant slides' }), '"Grant slides" is open. It already was a to-do.');
assert.equal(line('update_commitment', `c_3 is now dropped. ${TASK_STILL_OPEN} ${ALREADY_A_TODO}`, { id: 'c_3' }, { title: () => 'Grant slides' }), null, 'two extras: the model words it');
assert.equal(line('schedule_block', 'x', {}, {}), null, 'no line from the tool');
assert.equal(line('show_day', 'Today:\n10:00 to 11:00 (60 min): Grant slides [c_3]', {}, { said: () => 'Today: "Grant slides" 10:00 to 11:00.' }), 'Today: "Grant slides" 10:00 to 11:00.');

// ---- must not: more than the shape, an instruction, a question, another tool
const not = [
  ['open', 'Opened Safari.\nSomething else.'],
  ['remember_commitment', 'Saved as c_12. I\'ll remind them. It is a to-do now, not a reminder: it stays open until they say it is done.'],
  ['update_commitment', 'c_3 is now dropped. Its task is still open in Super Productivity: the app asks them itself whether to close it there too, so don\'t ask it or say it is gone there.'],
  ['unschedule_block', '"Grant slides" is off the calendar. It is still on the to-do list.\nDone in Super Productivity: "Email".'],
  ['set_priority', '"Grant slides": urgent and important.\nSuper Productivity stopped answering before this reached it: it is saved here and goes over at the next sync.'],
  ['show_matrix', 'Urgent and important: 2\nImportant, not urgent: 1\nUrgent, not important: 0\nNeither urgent nor important: 4\nNot sorted yet: 3\nTitles: list_commitments with quadrant, when they ask.\nA sync note.'],
  ['show_pending', '1 question is waiting for an answer, oldest first:\n- book Friday (asked 10:00)\n1 request is kept until Super Productivity is open. Not done yet: the app does it by itself then.\n- place "Slides" (asked 09:00)'],
  ['item_dealt_with', 'They gave no answer, so "Answer Ana" stays open. Don\'t ask about it again now.'],
  ['forget_fact', 'They gave no answer, so the fact stays. Don\'t ask about it again now.'],
  ['forget_fact', 'Forgot: The owner prefers tea.'],
  ['write_note', 'The note changed since I showed the change, so nothing was saved.'],
  ['ask_pi', 'They didn\'t say send, so nothing was sent.'],
  ['list_commitments', 'c_1: Grant slides'], ['read_note', '# Grant ideas\n\nText'], ['take_screenshot', 'a picture'], ['draw', 'Drawn.'], ['plan_day', 'Planned.'],
];
for (const [name, r] of not) assert.equal(line(name, r), null, `not of the shape: ${name}`);

// forget_fact: memory's own results (facts.mjs createForget), so a change in their wording shows here
{
  const fact = { id: 'f1', text: 'The owner prefers tea.' };
  const forget = (heard, answer) => createForget({ find: () => fact, retire: async () => {}, heard: () => heard, ask: async () => answer, userName: 'Tiago' })({ id: 'f1' });
  assert.equal(line('forget_fact', await forget('forget that I like tea')), 'Set aside. You can delete it for good in Mission Control.');
  assert.equal(line('forget_fact', await forget('I like coffee now', 'yes')), 'Set aside. You can delete it for good in Mission Control.');
  assert.equal(line('forget_fact', await forget('I like coffee now', null)), 'It stays.');
  const unanswered = await createForget({ find: () => fact, retire: async () => {}, ask: async () => { throw Object.assign(new Error('x'), { name: 'Unanswered' }); } })({ id: 'f1' });
  assert.equal(line('forget_fact', unanswered), null, 'no answer: the model words it');
}
assert.equal(lineFor('open', {}, { content: [{ type: 'text', text: 'Opened Safari.' }] }), null, 'only a text result');
for (const name of ['read_window', 'take_screenshot', 'see_photo', 'read_file', 'list_files', 'find_files', 'search_files', 'read_note', 'search_notes', 'notes_for', 'list_commitments', 'draw', 'plan_steps', 'plan_day', 'sort_tasks', 'stand_down', 'open_mission_control']) assert.ok(!ONE_CALL_TOOLS.includes(name), `the model reads ${name}'s result: never one call`);
assert.deepEqual(Object.keys(LINES), ONE_CALL_TOOLS);

// ---- one request: the call that asked for a tool had it alone; it waits for that call to end
{
  const oc = createOneCall({ waitMs: 300 });
  oc.begin(); oc.turnEnd(['a']);
  assert.equal(await oc.single('a'), true);
  oc.turnEnd(['b', 'c']);
  assert.equal(await oc.single('b'), false, 'two tools in the call');
  const t0 = Date.now(), later = oc.single('d'); setTimeout(() => oc.turnEnd(['d']), 50);
  assert.equal(await later, true, 'the call ended after the tool (Claude\'s route can run a tool before the message ends)'); assert.ok(Date.now() - t0 < 250);
  assert.equal(await oc.single('e'), false, 'never ended: not ended early');
  oc.turnEnd(null); assert.equal(await oc.single('f'), false, 'ids not known: not ended early');
  oc.end('a', 'Saved.'); assert.ok(oc.ends('a')); assert.ok(!oc.ends('b')); assert.equal(oc.line(), 'Saved.');
  oc.begin(); assert.equal(oc.line(), null, 'each request starts with none');
}

// ---- the wiring
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /const before = ctx\?\.toolCallId \? \{ priv: privateWords\(\), was: t\.name === 'update_commitment' \? titleOf\(String\(plain\?\.id \?\? ''\)\) \?\? storedTitle\(plain\?\.id\) : null \} : null;[^\n]*\n\s*let raw;\n(?:\s*\/\/[^\n]*\n)*\s*try \{ raw = await run\(plain, ctx, \.\.\.rest\); \} catch \(e\) \{ if \(e\?\.name === 'Unanswered' && e\.timedOut && before\) raw = QUESTION_LATE_RESULT; else throw e; \}\n\s*const r = redactResult\(raw, privateWords\(\)\);\n\s*return before \? endsHere\(t\.name, plain, raw, r, ctx, mk \? mk\.outDeep\(r, maskUse\) : r, before\) : \(mk \? mk\.outDeep\(r, maskUse\) : r\);/, 'decided on his words, before redacting and masking; the model gets the result as before');
assert.match(side, /if \(!ctx\?\.toolCallId \|\| typeof raw !== 'string' \|\| sent !== raw \|\| redact\(raw, before\.priv\) !== raw\) return out;/, 'a private title or id in the result, before or after the tool ran: the model words it');
assert.match(side, /if \(!change && raw !== QUESTION_LATE_RESULT && !\(await oneCall\.single\(ctx\.toolCallId\)\)\) \{ logLine\('one_call', \{ tool: name, ended: false \}\); return out; \}/, 'alone in its turn, but for a change Claude chose in his request (round 2, item 7)');
assert.match(side, /return agentRoute === 'api' \? \{ content: out, endRun: true \} : out;/, 'the API route: the agent loop ends the run');
assert.match(side, /if \(agentRoute !== 'api' && oneCall\.ends\(e\.toolCallId\)\) interruptQuietly\(\);/, 'Claude\'s route: ended once the tool has reported back');
assert.match(side, /const ids = e\.toolCalls !== undefined \? e\.toolCalls : agentRoute === 'api' \? callIds\(\) : null, [^\n]*\n(?:[^\n]*\n){0,3}\s*oneCall\.turnEnd\(ids, /);
assert.match(side, /if \(ended\) \{ const line = sir\(ended\); reply\.finish\(\); reply\.emit\(\{ type: 'text', text: `\$\{lastReply\.trim\(\) \? '\\n\\n' : ''\}\$\{line\}` \}\); lastReply = line; \}/, 'shown and said as the reply');
const ref = fs.readFileSync(new URL('../pi.mjs', import.meta.url), 'utf8');
assert.match(ref, /oneCall: \{\n\s*what: /, 'shown under reference');
// the owner, 2026-12-02 (the end-to-end pass): the next request is told what ended the last one
{
  const oc = createOneCall();
  oc.begin(); oc.end('t1', 'Your list is on screen.', { tool: 'show_list', result: 'The list is on screen.' });
  assert.deepEqual(oc.ended(), { tool: 'show_list', result: 'The list is on screen.', line: 'Your list is on screen.' });
  oc.begin(); assert.equal(oc.ended(), null, 'a new request starts with nothing ended');
  assert.equal(endedNote({ tool: 'show_list', result: 'The list is on screen.', line: 'Your list is on screen, sir.' }, { who: 'Tiago', program: true }),
    'The app\'s note on your last request, not Tiago\'s words: you called show_list, and its result was "The list is on screen.". The app ended that request there, as it does after that one call, and told Tiago "Your list is on screen, sir.". It worked; nothing was stopped ("[Request interrupted by user]" in your record marks where the app ended it).');
  assert.match(endedNote({ tool: 'item_dealt_with', result: 'Closed "x". The app has told the owner which item it closed: don\'t repeat it.', line: '' }), /and showed the owner the tool's own line\. It worked; nothing was stopped\.$/);
  assert.equal(endedNote({ tool: null, result: 'x', line: 'y' }), null);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /oneCall\.end\(ctx\.toolCallId, line, \{ tool: name, result: raw \}\);/);
  assert.match(side, /const quiz = takeQuizNote\(\), ended1 = takeEndedNote\(\), last = ownAsk && !briefing \? ended1 : null;/);
  assert.match(side, /\$\{last \? `\\n\(\$\{last\}\)` : ''\}\$\{coded \? `\\n\(\$\{coded\}\)` : ''\}\$\{namedLine \? `\\n\$\{namedLine\}` : ''\}`;/, 'on a line of its own after his words (and the follow-ups\' review\'s line naming what code resolved, 2026-12-09)');
  // the owner, 2026-12-04: what code did, for his next request: the tool, the to-do's id, the day and the times
  assert.equal(codeNote({ tool: 'schedule_block', args: { id: 'p2x7', date: 'Thursday 2026-11-26', start: '11:00', minutes: 45 } }, { who: 'Tiago' }),
    'The app\'s note on Tiago\'s last request, not Tiago\'s words: the app did it itself, without asking you: schedule_block (to-do p2x7, day Thursday 2026-11-26, start 11:00, 45 minutes). It worked.');
  assert.equal(codeNote({ tool: 'update_commitment', args: { id: 'c1', private: true, status: 'done' } }), 'The app\'s note on the owner\'s last request, not the owner\'s words: the app did it itself, without asking you: update_commitment (a private to-do, now done). It worked.');
  assert.match(codeNote({ tool: 'remember_commitment', args: { id: 'c2', kind: 'reminder', due: '2026-11-25T17:00:00' } }), /remember_commitment \(to-do c2, kind reminder, due 2026-11-25T17:00:00\)/);
  assert.equal(codeNote({}), null);
  assert.match(side, /const coded1 = takeCodeNote\(\), coded = ownAsk && !briefing \? coded1 : null;/, 'taken by any request, once');
}
console.log('one call after a fixed-shape tool: passed');
