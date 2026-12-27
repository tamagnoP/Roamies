// Local-only build: handing file work to pi (pi.mjs). pi is stood in for by a script that speaks its JSON event
// stream; the shell is /bin/sh.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { settingsDefaults } from '../pi.mjs';
import { codeReference, createPi, describeStep, forVoice, gateTools, isAppName, isHandoffRow, isResultRow, isDontSend, isSend, loadSettings, messageText, PI_OWN_PROVIDER, projectProblem, REMOVED, snapshot, macVoice } from '../pi.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pi-home-')));
const dir = path.join(home, 'Ladoa', 'state');
const work = placesIn(home).workspace; // pi's own folder: beside the settings, not the folder that holds them
const bin = path.join(home, 'bin'); fs.mkdirSync(bin);
// The stand-in: records how it was called, then plays a run. The prompt decides what happens.
const fakePi = path.join(bin, 'pi');
fs.writeFileSync(fakePi, `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2), prompt = args[args.length - 1];
fs.appendFileSync(${JSON.stringify(path.join(home, 'calls.log'))}, JSON.stringify({ args, cwd: process.cwd() }) + '\\n');
// a hand-off that can edit comes with Ladoa's extension (leftovers.mjs): loaded, it says it is ready in its record
if (args.includes('-e')) fs.appendFileSync(JSON.parse(/const RECORD = (".*?");/.exec(fs.readFileSync(args[args.indexOf('-e') + 1], 'utf8'))[1]), 'ready\\n');
const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
out({ type: 'session', version: 3, id: 'sess-1', cwd: process.cwd() });
out({ type: 'agent_start' });
if (prompt.includes('ODD LINES')) { // BROKEN M74: separators inside, a letter cut in two, and no line break at the end
  const b = Buffer.from(JSON.stringify({ type: 'message_end', message: { role: 'assistant', content: [{ type: 'text', text: 'One\u2028two caf\u00e9.' }], stopReason: 'stop' } })), cut = b.indexOf(0xc3) + 1;
  process.stdout.write(b.subarray(0, cut)); setTimeout(() => process.stdout.write(b.subarray(cut)), 60); return;
}
if (prompt.includes('HANG')) { setInterval(() => {}, 1000); return; }
if (prompt.includes('SLOW')) { out({ type: 'tool_execution_start', toolCallId: 's1', toolName: 'bash', args: { command: 'pip install pandas' } }); out({ type: 'tool_execution_end', toolCallId: 's1', toolName: 'bash', result: {}, isError: false }); setInterval(() => {}, 1000); return; }
if (prompt.includes('BOOM')) { process.stderr.write('auth: token expired\\n'); process.exit(3); }
out({ type: 'tool_execution_start', toolCallId: 'c1', toolName: 'read', args: { path: 'src/segment.py' } });
out({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 0, delta: 'x' } });
out({ type: 'tool_execution_end', toolCallId: 'c1', toolName: 'read', result: {}, isError: false });
const reply = prompt.includes('ASK') ? 'Which column holds the labels?' : 'It has **3** functions.\\n\`\`\`py\\nprint(1)\\n\`\`\`';
out({ type: 'message_end', message: { role: 'assistant', content: [{ type: 'text', text: reply }], stopReason: 'stop' } });
out({ type: 'agent_settled', aborted: false });
`, { mode: 0o755 });
process.env.PATH = `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`;

// ---- small pieces
assert.ok(isSend('send') && isSend('Send it.') && isSend('yes') && !isSend("don't send") && !isSend('wait, change it') && !isSend(null) && !isSend('ok, wait, change it') && !isSend('go back'));
assert.equal(describeStep('read', { path: '/a/b/notes.md' }), 'reading notes.md');
assert.equal(describeStep('bash', { command: 'ls   -la\n' }), 'running ls -la');
assert.equal(messageText({ content: [{ type: 'thinking', thinking: 'hm' }, { type: 'text', text: ' hi ' }] }), 'hi');
assert.equal(forVoice('# Title\n- **one** `two`\n```js\nx\n```\n[link](http://x)'), 'Title one two (code, shown on screen) link');
for (const n of ['read_file', 'write_file', 'run_command', 'search_files', 'list_files', 'fetch_url']) assert.ok(REMOVED.has(n));

// ---- settings: none made (round 3, item 4, answer 2: Ladoa never writes one); pi's workspace is the project
const s0 = loadSettings(home);
assert.equal(s0.project, work); assert.deepEqual(s0.projects, [{ name: 'workspace', dir: work }]);
assert.ok(fs.statSync(work).isDirectory());
assert.deepEqual(s0.neverLook.slice(0, 2), ['1Password', 'Bitwarden']); assert.equal(s0.keepLogsDays, 30);
assert.deepEqual(fs.readdirSync(placesIn(home).settings), [], 'no settings file is made'); assert.ok(fs.existsSync(placesIn(home).piRecords));
// the voice (feature 21: one look, one voice): British (Daniel) out of the box, "voice" sets it, '' is the system voice;
// "voices" is no longer read
const made = settingsDefaults(home);
assert.equal(made.voice, 'Daniel'); assert.ok(!('voices' in made));
assert.equal(macVoice(home), 'Daniel');
writeSettings(home, { voice: 'Samantha', voices: { jarvis: ' Jamie (Premium) ' } });
assert.equal(macVoice(home), 'Samantha', '"voices" is not read');
writeSettings(home, { voice: '' });
assert.equal(macVoice(home), '', 'the system voice');
writeSettings(home, { project: '~/Ladoa' });
assert.equal(macVoice(home), 'Daniel', 'a settings file without "voice" gets Daniel');
writeSettingsText(home, 'models', '{ broken');
assert.equal(macVoice(home), '', 'a broken file never stops the voice');
fs.rmSync(settingsFileOf(home, 'models'));
loadSettings(home);
assert.equal(projectProblem(work, home), '');
assert.match(projectProblem(dir, home), /is one of Ladoa's own folders/, 'guarantee 7: not a folder inside the root');
assert.match(projectProblem(path.join(home, 'Ladoa'), home), /holds Ladoa's own files/, 'nor the root');
assert.match(projectProblem(home, home), /whole home folder/);
assert.match(projectProblem('/etc', home), /outside the home folder/);
assert.match(projectProblem(path.join(home, 'nope'), home), /doesn't exist/);
const cells = path.join(home, 'Documents', 'cells'); fs.mkdirSync(cells, { recursive: true });
// autoSendReadOnly 0: every hand-off waits for Send, as the tests below expect (the countdown has its own test)
writeSettings(home, { project: '~/Ladoa', projects: ['~/Ladoa', '~/Documents/cells'], pi: fakePi, autoSendReadOnly: 0 });

// ---- a pi with a scripted user
const said = [], told = [], asked = [];
let lastResolve = null; // the open Send bubble's own answer, as the overlay would give it
let answer = 'yes'; // what the Send bubble gets: 'yes' (Send), null (Don't send), or a function for by-voice
const updates = []; let taskSaid = ''; // feature 41: the updates asked for, and his words for the task
let localNow = false; // round 3, item 3: the local model chosen
const pi = createPi({
  home, userName: 'Tiago', shell: '/bin/sh', localChosen: () => localNow,
  say: (t) => said.push(t), tell: (t, v) => told.push({ t, v }),
  update: (w) => { const d = w.digest(); updates.push(d); w.given(d, 'said'); }, taskWords: () => taskSaid,
  ask: (q, signal) => new Promise((resolve) => {
    asked.push(q); lastResolve = resolve;
    if (typeof answer === 'function') { signal?.addEventListener('abort', () => resolve(null)); setTimeout(answer, 10); } else setTimeout(() => resolve(answer), 5);
  }),
});
const tool = (n) => pi.tools.find((t) => t.name === n);
const settled = async () => { for (let i = 0; i < 400 && pi.busy(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(!pi.busy(), 'pi finished'); };
const calls = () => fs.readFileSync(path.join(home, 'calls.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const records = () => fs.readdirSync(placesIn(home).piRecords).sort().map((f) => fs.readFileSync(path.join(placesIn(home).piRecords, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)));

{ // Don't send: nothing runs
  answer = null;
  await assert.rejects(tool('ask_pi').execute({ prompt: 'Count the functions in segment.py', mode: 'read' }, {}), /didn't say send/);
  assert.ok(!fs.existsSync(path.join(home, 'calls.log')), 'pi was never started');
  assert.equal(records().length, 0);
  assert.match(asked[0].placeholder, /^Send to pi\?  Read only · in ~\/Ladoa\/pi\/workspace\n⚠ pi is started with: \S+\/bin\/pi\nSandboxed: pi can read 2 folders and write only in this project\.\n\nCount the functions in segment\.py$/);
  assert.deepEqual(asked[0].choices, ['Send', "Don't send"]);
  assert.match(told[0].v, /^For pi, read only\. Count the functions in segment\.py Say send to send it\.$/);
  assert.equal(told[0].t, null, 'the prompt is read out; the bubble is the Send bubble');
}
{ // Send: read only, in the project folder, the prompt passed as one argument; steps and the reply come from the app
  answer = 'yes'; told.length = 0;
  const r = await tool('ask_pi').execute({ prompt: 'Count the functions in "segment.py"; $(touch pwned) `x`', mode: 'read' }, {});
  assert.match(r, /^Sent to pi \(read only, in ~\/Ladoa\/pi\/workspace\)/);
  assert.ok(pi.busy());
  await assert.rejects(tool('ask_pi').execute({ prompt: 'another', mode: 'read' }, {}), /still working/);
  await settled();
  const c = calls()[0];
  assert.deepEqual(c.args, ['--mode', 'json', '--no-approve', '--tools', 'read,grep,find,ls', '--', 'Count the functions in "segment.py"; $(touch pwned) `x`']);
  assert.equal(c.cwd, work, 'a settings file that still names the settings folder means its workspace');
  assert.ok(!fs.existsSync(path.join(dir, 'pwned')), 'the prompt is never run as shell text');
  assert.deepEqual(said, ["Pi's reading segment.py…"]);
  const last = told.at(-1);
  assert.equal(last.t, "Here's what pi came back with:\n\nIt has **3** functions.\n```py\nprint(1)\n```");
  assert.equal(last.v, 'Pi says: It has 3 functions. (code, shown on screen)');
  const rec = records()[0];
  assert.equal(rec[0].type, 'ladoa_handoff'); assert.equal(rec[0].approved_by, 'click'); assert.equal(rec[0].mode, 'read');
  assert.ok(rec.some((e) => e.type === 'tool_execution_start') && !rec.some((e) => e.type === 'message_update'), 'events kept, streaming deltas left out');
  assert.equal(rec.at(-1).type, 'ladoa_result'); assert.equal(rec.at(-1).status, 'done');
  assert.match(pi.live(), /Last pi task \(done; read only\).*<<<It has \*\*3\*\* functions/s);
}
{ // approved by voice; pi asks back; the answer continues the same pi session, with editing allowed
  answer = () => assert.ok(pi.heard('send it'));
  await tool('ask_pi').execute({ prompt: 'ASK about the labels', mode: 'read' }, {});
  await settled();
  assert.equal(records().at(-1)[0].approved_by, 'voice');
  assert.equal(told.at(-1).t, "Here's what pi came back with:\n\nWhich column holds the labels?");
  assert.match(pi.live(), /ended with a question.*follow_up true/);
  answer = 'yes';
  await tool('ask_pi').execute({ prompt: 'The column is called label', mode: 'edit', follow_up: true }, {});
  await settled();
  assert.match(asked.at(-1).placeholder, /^Send to pi\?  CAN EDIT files and run commands · in ~\/Ladoa\/pi\/workspace · continues the last pi task\n⚠ pi is started with: \S+\nUndo snapshot taken\.\nSandboxed: pi can read 2 folders and write only in this project\.\n\nThe column/);
  assert.match(records().at(-1)[0].snapshot, /^refs\/ladoa\/\d{4}-\d\d-\d\d_\d{6}$/);
  assert.match(records().at(-1)[0].undo, /restore --source=refs\/ladoa\//);
  assert.match(pi.live(), /A snapshot from before pi's edits is kept as refs\/ladoa\//);
  const a = calls().at(-1).args;
  assert.deepEqual([...a.slice(0, 3), ...a.slice(5)], ['--mode', 'json', '--no-approve', '--session', 'sess-1', '--', 'The column is called label']);
  assert.equal(a[3], '-e'); assert.match(a[4], /\/ladoa-handoff-[^/]+\/ladoa-leftovers\.ts$/, 'can edit: started with the extension'); assert.ok(!fs.existsSync(a[4]), 'its folder is removed after');
  assert.equal(pi.heard('send'), false, 'no bubble open: speech is not an answer');
}
{ // talking while the Send bubble is open: the bubble closing is not a "no"; what's said decides
  assert.equal(pi.listening(), false, 'no bubble open: talking is just talking');
  const realAsk = answer;
  answer = () => { assert.equal(pi.listening(), true); lastResolve(null); setTimeout(() => assert.ok(pi.heard('Send it.')), 30); };
  await tool('ask_pi').execute({ prompt: 'spoken approval', mode: 'read' }, {});
  await settled();
  assert.equal(records().at(-1)[0].approved_by, 'voice');
  // ...and if nothing was heard once the bubble has gone, nothing is sent
  answer = () => { pi.listening(); lastResolve(null); setTimeout(() => assert.ok(pi.unheard()), 20); };
  await assert.rejects(tool('ask_pi').execute({ prompt: 'mumble', mode: 'read' }, {}), /didn't say send/);
  assert.equal(pi.unheard(), false);
  // ...nor after words that aren't "send"
  answer = () => { pi.listening(); lastResolve(null); setTimeout(() => assert.ok(pi.heard('maybe later')), 20); };
  await assert.rejects(tool('ask_pi').execute({ prompt: 'gone and unclear', mode: 'read' }, {}), /didn't say send/);
  answer = realAsk;
}
{ // Words that are neither "send" nor "no" leave the Send bubble exactly as it opened, any number of times
  assert.equal(pi.bubble(), null);
  const step = (fn) => new Promise((r) => setTimeout(() => { fn(); r(); }, 15));
  // Someone talks, says something unclear, and the bubble must be idle and still open afterwards.
  const unclear = async (words) => {
    const before = calls().length;
    await step(() => { assert.equal(pi.listening(), true); assert.equal(pi.bubble(), 'listening'); });
    await step(() => assert.equal(pi.heard(words), true, 'the words were for the bubble, not a new request'));
    await step(() => { assert.equal(pi.bubble(), 'idle', `after "${words}" the bubble is as it opened`); assert.equal(calls().length, before, 'nothing was sent'); assert.ok(!pi.busy()); });
  };
  const nothingHeard = async () => {
    await step(() => pi.listening());
    await step(() => assert.equal(pi.unheard(), true));
    await step(() => { assert.equal(pi.bubble(), 'idle', 'nothing heard: still open, nothing sent'); assert.equal(pi.unheard(), false, 'and that take is over'); });
  };
  const say = (words) => step(() => { assert.equal(pi.listening(), true); }).then(() => step(() => assert.equal(pi.heard(words), true)));
  const run = async (name, script, mode = 'read') => { let done = null; answer = () => { done = script(); }; const r = await tool('ask_pi').execute({ prompt: name, mode }, {}).then((value) => ({ value }), (e) => ({ error: e.message })); await done; assert.equal(pi.bubble(), null); return r; };
  const sentBy = () => records().at(-1)[0].approved_by;
  let n = calls().length, r;
  // an unclear phrase, then "send"
  r = await run('unclear then send', async () => { await unclear('maybe later'); await say('Send.'); });
  assert.match(r.value, /^Sent to pi/); await settled(); assert.equal(calls().length, ++n); assert.equal(sentBy(), 'voice');
  // three unclear phrases (and nothing heard, in between), then "send it"
  r = await run('three unclear then send', async () => { await unclear('hmm, what does it say?'); await unclear('I am not sure about this'); await nothingHeard(); await unclear('let me think'); await say('send it'); });
  assert.match(r.value, /^Sent to pi/); await settled(); assert.equal(calls().length, ++n); assert.equal(sentBy(), 'voice');
  // an unclear phrase, then "no"
  r = await run('unclear then no', async () => { await unclear('maybe later'); await say('No.'); });
  assert.match(r.error, /didn't say send/); assert.equal(calls().length, n);
  // an unclear phrase, then a click on each button: a click still works after talking
  r = await run('unclear then click send', async () => { await unclear('what is that'); await step(() => lastResolve('yes')); });
  assert.match(r.value, /^Sent to pi/); await settled(); assert.equal(calls().length, ++n); assert.equal(sentBy(), 'click');
  r = await run('unclear then click no', async () => { await unclear('what is that'); await unclear('and that'); await step(() => lastResolve(null)); });
  assert.match(r.error, /didn't say send/); assert.equal(calls().length, n);
  // the same for a hand-off that can edit
  r = await run('edit: unclear then send', async () => { await unclear('which files'); await say('send'); }, 'edit');
  assert.match(r.value, /^Sent to pi \(editing allowed/); await settled(); assert.equal(calls().length, ++n);
  // which words are which
  // ---- which words are which: nothing but send words sends, nothing but don't-send words declines
  const ref = codeReference();
  for (const w of ref.sendWords) for (const form of [w, `${w[0].toUpperCase()}${w.slice(1)}.`, `  ${w.toUpperCase()}!  `, `${w} please`, `Please, ${w}.`, `${w}, ${w}`]) { assert.ok(isSend(form), form); assert.ok(!isDontSend(form), form); }
  for (const w of ['send it please', 'Yes, send it.', 'OK, go ahead.', 'ok go', 'Yes yes yes', 'yeah do it please', 'Okay. Send.', 'yes']) assert.ok(isSend(w), w);
  for (const w of ref.dontSendWords) for (const form of [w, `${w[0].toUpperCase()}${w.slice(1)}.`, `${w} please`, `${w}, ${w}`]) { assert.ok(isDontSend(form), form); assert.ok(!isSend(form), form); }
  for (const w of ['No.', 'No, no.', 'No, stop.', 'Don’t.', 'don’t send it', 'No, don\'t send it please', 'cancel, never mind', 'nope']) assert.ok(isDontSend(w), w);
  const OPEN = ['ok wait', 'OK, wait, change the prompt', 'go back', 'Go back.', 'yes but change the prompt', 'send it to the other project', 'send it later', 'sender', 'gone', 'okay so what does it do', 'confirm the folder first', 'yes and no',
    'yes no', 'send, no wait', 'no, send it', 'ok cancel', 'stop, go ahead', 'no wait, read the other file', 'no not that one', 'stopwatch', 'maybe later', 'not sure', 'please', '', null];
  for (const w of OPEN) assert.ok(!isSend(w) && !isDontSend(w), `"${w}" is neither`);

  // ---- each send word alone sends, and so does "send it please"
  for (const w of [...ref.sendWords, 'send it please']) {
    r = await run(`send word: ${w}`, async () => { await say(w); });
    assert.match(r.value, /^Sent to pi/, w); await settled(); assert.equal(calls().length, ++n, w); assert.equal(sentBy(), 'voice');
  }
  // ---- words that only start like a send, and mixed ones, send nothing and leave the bubble open: read only and edit
  for (const mode of ['read', 'edit']) {
    r = await run(`${mode}: not quite send`, async () => { for (const w of ['ok wait', 'go back', 'yes but change the prompt', 'send it to the other project', 'OK, wait, change the prompt', 'yes no', 'send, no wait', 'no, send it']) await unclear(w); await step(() => lastResolve(null)); }, mode);
    assert.match(r.error, /didn't say send/); assert.equal(calls().length, n, `${mode}: pi was never started`);
    // ...and afterwards it still takes a plain send, or a plain no
    r = await run(`${mode}: then send`, async () => { await unclear('go back'); await unclear('ok wait'); await say('OK, send it.'); }, mode);
    assert.match(r.value, mode === 'edit' ? /^Sent to pi \(editing allowed/ : /^Sent to pi \(read only/); await settled(); assert.equal(calls().length, ++n); assert.equal(sentBy(), 'voice');
    r = await run(`${mode}: then no`, async () => { await unclear('yes but change the prompt'); await say('No, don\'t send it.'); }, mode);
    assert.match(r.error, /didn't say send/); assert.equal(calls().length, n);
  }
  answer = 'yes';
}
{ // "no" with more after it is not a plain no: the bubble stays open; a click on Don't send closes it
  answer = () => { assert.ok(pi.heard('no wait, read the other file')); setTimeout(() => { assert.equal(pi.bubble(), 'idle'); lastResolve(null); }, 20); };
  await assert.rejects(tool('ask_pi').execute({ prompt: 'x', mode: 'read' }, {}), /didn't say send/);
}
{ // a long prompt: the bubble holds the start, the whole of it is in pending.txt until answered
  let pendingSeen = '';
  answer = () => { pendingSeen = fs.readFileSync(placesIn(home).pending, 'utf8'); assert.ok(pi.heard('no')); };
  const long = 'word '.repeat(400).trim();
  await assert.rejects(tool('ask_pi').execute({ prompt: long, mode: 'read' }, {}), /didn't say send/);
  assert.ok(pendingSeen.includes(long));
  assert.match(asked.at(-1).placeholder, /… \(the whole text is in ~\/Ladoa\/pi\/pending\.txt\)$/);
  assert.ok(!fs.existsSync(placesIn(home).pending));
  await assert.rejects(tool('ask_pi').execute({ prompt: 'x'.repeat(8001), mode: 'read' }, {}), /over 8000/);
  await assert.rejects(tool('ask_pi').execute({ prompt: '  ', mode: 'read' }, {}), /empty/);
}
{ // pi fails: said plainly, with what it printed
  answer = 'yes';
  await tool('ask_pi').execute({ prompt: 'BOOM', mode: 'read' }, {});
  await settled();
  assert.match(told.at(-1).t, /^Pi hit a problem: auth: token expired/);
  assert.equal(records().at(-1).at(-1).status, 'error');
}
{ // stop: the task ends, and the other tools are refused only while pi works
  const others = [{ name: 'take_screenshot', execute: async () => 'shot' }, { name: 'show_list', execute: async () => 'list' }, { name: 'read_file', execute: async () => 'x' }];
  const gated = gateTools(others, pi);
  assert.deepEqual(gated.map((t) => t.name), ['take_screenshot', 'show_list', 'ask_pi', 'stop_pi', 'switch_project']);
  const g = (n) => gated.find((t) => t.name === n);
  assert.equal(await g('take_screenshot').execute({}), 'shot');
  await g('ask_pi').execute({ prompt: 'HANG', mode: 'read' }, {});
  await new Promise((r) => setTimeout(r, 150));
  await assert.rejects(g('take_screenshot').execute({}), /pi is working/);
  assert.equal(await g('show_list').execute({}), 'list', 'the to-do list still works');
  await assert.rejects(g('switch_project').execute({ name: 'cells' }, {}), /pi is working/);
  assert.match(pi.live(), /pi is WORKING now \(read only\) on: "HANG"/);
  assert.equal(await g('stop_pi').execute({}), 'Stopping pi.');
  await settled();
  assert.equal(told.at(-1).t, 'Stopped pi.');
  assert.equal(await g('stop_pi').execute({}), "pi isn't working on anything.");
  assert.equal(await g('take_screenshot').execute({}), 'shot');
}
{ // projects: only ones the user listed, only after a yes
  answer = 'yes';
  await assert.rejects(tool('switch_project').execute({ name: 'secrets' }, {}), /No project called "secrets"\. The list: workspace, cells/);
  answer = null;
  await assert.rejects(tool('switch_project').execute({ name: 'cells' }, {}), /said no/);
  assert.equal(loadSettings(home).project, work);
  answer = 'yes';
  const fileBefore = JSON.stringify(readSettings(home));
  assert.match(await tool('switch_project').execute({ name: 'Cells' }, {}), /pi now works in cells \(~\/Documents\/cells\)/);
  const s = loadSettings(home);
  assert.equal(s.project, cells); assert.equal(s.pi, fakePi, 'the rest of the file is kept');
  // the choice is kept in state.json; the settings files are the owner's and are left exactly as they were
  assert.equal(JSON.stringify(readSettings(home)), fileBefore);
  const state = fs.readFileSync(path.join(dir, 'state.json'), 'utf8');
  assert.deepEqual(JSON.parse(state), { project: '~/Documents/cells', projectWas: '~/Ladoa/pi/workspace' });
  const withSettings = (o) => { writeSettings(home, { pi: fakePi, autoSendReadOnly: 0, ...o }); return loadSettings(home).project; };
  const other = path.join(home, 'Documents', 'other'); fs.mkdirSync(other);
  // a choice that is no longer listed under "projects" falls back to "project" from the settings file
  assert.equal(withSettings({ project: '~/Ladoa', projects: ['~/Ladoa'] }), work);
  // "project" written another way but meaning the same folder is not a change: the choice still holds
  assert.equal(withSettings({ project: placesIn(home).workspace, projects: ['~/Ladoa', '~/Documents/cells'] }), cells);
  // the owner edits "project" by hand after the switch: their value wins, though the chosen folder is still listed
  assert.equal(withSettings({ project: '~/Documents/other', projects: ['~/Ladoa', '~/Documents/cells', '~/Documents/other'] }), other);
  assert.equal(withSettings({ project: '~/Documents/other', projects: ['~/Documents/cells'] }), other);
  // ...and switching again from there is remembered against the new value
  assert.match(await tool('switch_project').execute({ name: 'cells' }, {}), /pi now works in cells/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')), { project: '~/Documents/cells', projectWas: '~/Documents/other' });
  assert.equal(loadSettings(home).project, cells);
  // a choice stored without the remembered value, or a broken state.json, is not used
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ project: '~/Documents/cells' }));
  assert.equal(withSettings({ project: '~/Ladoa', projects: ['~/Ladoa', '~/Documents/cells'] }), work);
  fs.writeFileSync(path.join(dir, 'state.json'), '{ broken');
  assert.equal(loadSettings(home).project, work);
  fs.writeFileSync(path.join(dir, 'state.json'), state);
  writeSettings(home, JSON.parse(fileBefore));
  assert.equal(loadSettings(home).project, cells);
  assert.match(pi.live(), /pi works in: ~\/Documents\/cells\. Other projects Tiago listed: workspace\./);
  await tool('ask_pi').execute({ prompt: 'hello', mode: 'read', follow_up: true }, {});
  await settled();
  assert.ok(!asked.at(-1).placeholder.includes('has changed since the last hand-off'), 'a switch made through Ladoa is not a surprise');
  assert.equal(calls().at(-1).cwd, cells);
  assert.ok(!calls().at(-1).args.includes('--session'), 'a new project starts a new pi session');
}
{ // pi not installed where the settings say; and a settings file changed behind Ladoa's back is pointed out
  writeSettings(home, { project: '~/Documents/cells', pi: 'no-such-pi-anywhere' });
  await tool('ask_pi').execute({ prompt: 'hello', mode: 'read' }, {});
  await settled();
  assert.match(asked.at(-1).placeholder, /\n⚠ settings\/pi\.json has changed since the last hand-off\. Check the folder above\.\n⚠ pi is started with: no-such-pi-anywhere\nSandboxed: pi can read 1 folder and write only in this project\.\n\nhello$/);
  assert.match(told.at(-1).t, /couldn't start pi \("no-such-pi-anywhere" wasn't found\).*which pi/);
  writeSettingsText(home, 'models', '{ not json');
  await assert.rejects(tool('ask_pi').execute({ prompt: 'hello', mode: 'read' }, {}), /isn't valid JSON/);
}
{ // the app tools are narrowed at the gate: apps by name only, the front app only, no links from drawings
  for (const t of ['Zotero', 'Inkscape', 'Visual Studio Code', 'Notes.app']) assert.ok(isAppName(t), t);
  for (const t of ['https://example.com', 'example.com', 'www.bbc.co.uk/news', 'mailto:a@b.c', '~/Documents', '/etc/hosts', './x', 'file:///etc/passwd', 'a/b', '', 'C:\\Users']) assert.ok(!isAppName(t), t);
  // MINI-1, M2 (BROKEN M3): a name ending in a runnable extension is never an app name, on every platform
  for (const t of ['My Script.bat', 'Setup File.msi', 'run.ps1', 'evil.hta', 'shortcut.lnk', 'x.reg', 'page.webloc', 'Installer.pkg', 'Tool.AppImage', 'launch.desktop', 'FOO.EXE']) assert.ok(!isAppName(t), t);
  for (const t of ['Notes.APP', 'Final Cut Pro']) assert.ok(isAppName(t), t);
  const seen = [];
  const raw = [
    { name: 'open', execute: async (a) => { seen.push(['open', a]); return 'ok'; } },
    { name: 'act_in_app', execute: async (a) => { seen.push(['act', a.target]); return 'ok'; } },
    { name: 'draw', execute: async () => 'drawn' },
  ];
  const g = (n) => gateTools(raw, pi).find((t) => t.name === n);
  await g('open').execute({ target: ' Zotero ', app: 'Safari' });
  assert.deepEqual(seen.at(-1), ['open', { target: 'Zotero' }], 'the app argument (open a link in an app) is dropped');
  await assert.rejects(g('open').execute({ target: 'https://example.com' }), /only opens apps by name/);
  await assert.rejects(g('open').execute({ target: '~/Documents' }), /only opens apps by name/);
  await assert.rejects(g('open').execute({ target: 'My Script.bat' }), /only opens apps by name/, 'a runnable name never reaches open');
  await g('act_in_app').execute({ target: 'Mail', steps: [{ do: 'key', key: 'return' }] });
  assert.deepEqual(seen.at(-1), ['act', 'front']);
  await assert.rejects(g('draw').execute({ beats: [{ say: 'x', marks: [{ kind: 'open', url: 'https://example.com' }] }] }), /doesn't open links/);
  assert.equal(await g('draw').execute({ beats: [{ say: 'x', marks: [{ kind: 'ring' }] }] }), 'drawn');
  // round 4, the owner's answers to A1 (2026-12-11), answer 3: a button that would open a link is refused like the open mark
  await assert.rejects(g('draw').execute({ beats: [{ say: 'x', marks: [{ kind: 'button', text: 'Read more', action: { do: 'open', value: 'https://example.com' } }] }] }), /doesn't open links/);
  await assert.rejects(g('draw').execute({ beats: [{ say: 'x', marks: [{ kind: 'ring' }] }, { say: 'y', marks: [{ kind: 'note', text: 'n', action: { do: 'open', value: 'https://example.com' } }] }] }), /doesn't open links/, 'on any mark, in any beat');
  assert.equal(await g('draw').execute({ beats: [{ say: 'x', marks: [{ kind: 'button', text: 'More', action: { do: 'ask', value: 'Tell me more' } }, { kind: 'button', text: 'Copy', action: { do: 'copy', value: 'abc' } }] }] }), 'drawn', 'ask and copy buttons stay');
  // turn 3 (the owner, 2026-12-03): Mission Control is always Ladoa's own window; open never starts macOS's
  const shown = [], n = seen.length;
  const mc = (n2) => gateTools(raw, pi, [], { missionControl: async (a) => { shown.push(a); return 'Mission Control is open.'; } }).find((t) => t.name === n2);
  for (const target of ['Mission Control', 'mission control.app', 'macOS\'s Mission Control']) assert.equal(await mc('open').execute({ target }), 'Mission Control is open.', target);
  assert.equal(shown.length, 3); assert.equal(seen.length, n, 'the open tool never ran');
  await assert.rejects(g('open').execute({ target: 'Mission Control' }), /Ladoa's own window: use open_mission_control/, 'without the hook: refused, never macOS\'s');
  assert.equal(seen.length, n);
  await mc('open').execute({ target: 'Safari' }); assert.deepEqual(seen.at(-1), ['open', { target: 'Safari' }]);
}
{ // an app that relays the result itself (onDone) gets pi's words whole, and nothing is read out behind its back
  writeSettings(home, { project: '~/Documents/cells', pi: fakePi });
  const done = [], spoken = [];
  const pi2 = createPi({ home, userName: 'Tiago', shell: '/bin/sh', say: () => {}, tell: (t, v) => spoken.push({ t, v }), onDone: (r) => done.push(r), ask: async () => 'yes' });
  const run = async (prompt) => { await pi2.tools.find((t) => t.name === 'ask_pi').execute({ prompt, mode: 'read' }, {}); for (let i = 0; i < 400 && (pi2.busy() || !done.length); i++) await new Promise((r) => setTimeout(r, 10)); return done.pop(); };
  const ok = await run('Count things');
  assert.equal(ok.status, 'done'); assert.equal(ok.reply, 'It has **3** functions.\n```py\nprint(1)\n```');
  assert.equal(ok.shown, `Here's what pi came back with:\n\n${ok.reply}`);
  const bad = await run('BOOM');
  assert.equal(bad.status, 'error'); assert.match(bad.shown, /^Pi hit a problem: auth: token expired/);
  assert.deepEqual(spoken.filter((x) => x.t), [], 'only the Send prompt is read out by pi.mjs itself');
  // the extra tools an app adds (its notes) pass the gate and keep working while pi is busy
  const extra = [{ name: 'write_note', execute: async () => 'noted' }];
  const gated = gateTools([{ name: 'take_screenshot', execute: async () => 'shot' }], pi2, extra);
  assert.deepEqual(gated.map((t) => t.name), ['take_screenshot', 'write_note', 'ask_pi', 'stop_pi', 'switch_project']);
  await gated.find((t) => t.name === 'ask_pi').execute({ prompt: 'HANG', mode: 'read' }, {});
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(await gated.find((t) => t.name === 'write_note').execute({}), 'noted');
  await assert.rejects(gated.find((t) => t.name === 'take_screenshot').execute({}), /pi is working/);
  pi2.stop(); for (let i = 0; i < 400 && pi2.busy(); i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(loadSettings(home).vault, path.join(home, 'Ladoa', 'vault'));
}
{ // read-only tasks go by themselves after the countdown; ones that can edit never do
  writeSettings(home, { pi: fakePi, autoSendReadOnly: 0.05, progressSeconds: 0.05, routines: { 'Start a research session': ['open Zotero', 'ask pi to read TODO.md'], bad: [] }, briefings: { morning: '09:00', evening: '18:30' } });
  const s = loadSettings(home);
  assert.equal(s.autoSendReadOnly, 0.05); assert.deepEqual(s.routines, [{ name: 'Start a research session', steps: ['open Zotero', 'ask pi to read TODO.md'] }]); assert.deepEqual(s.briefings, { morning: 540, evening: 1110 });
  assert.match(pi.live(), /- Routine "Start a research session": 1\) open Zotero {2}2\) ask pi to read TODO\.md/);
  const never = () => {}; // the bubble is left alone: nobody clicks, nobody speaks
  answer = never; told.length = 0;
  await tool('ask_pi').execute({ prompt: 'auto one', mode: 'read' }, {});
  await settled();
  assert.match(asked.at(-1).placeholder, /^Asking pi in 0\.05 s {2}Read only · in ~\/Ladoa\/pi\/workspace\n/);
  assert.deepEqual(asked.at(-1).choices, ['Send now', "Don't send"]);
  assert.equal(told[0].v, 'Asking pi: auto one');
  assert.equal(records().at(-1)[0].approved_by, 'auto');
  // stopped in time: by a click on Don't send, or by saying anything but send
  answer = null;
  await assert.rejects(tool('ask_pi').execute({ prompt: 'auto two', mode: 'read' }, {}), /didn't say send/);
  answer = () => { pi.listening(); setTimeout(() => pi.heard('no, stop'), 120); }; // talking pauses the countdown; the words decide
  await assert.rejects(tool('ask_pi').execute({ prompt: 'auto three', mode: 'read' }, {}), /didn't say send/);
  // talking stops the countdown for good: after words that are neither "send" nor "no" it waits, and doesn't go by itself
  let went = false; answer = () => { pi.listening(); setTimeout(() => pi.heard('hmm, which folder is that'), 8); };
  const held = tool('ask_pi').execute({ prompt: 'auto four', mode: 'read' }, {}).then(() => { went = true; }, () => {});
  await new Promise((r) => setTimeout(r, 1600));
  assert.equal(went, false, 'well past the countdown: nothing was sent'); assert.equal(pi.bubble(), 'idle'); assert.ok(!pi.busy());
  pi.listening(); pi.heard('no'); await held; assert.equal(went, false);
  // one that can edit waits, however long
  let done = false; answer = never;
  const waiting = tool('ask_pi').execute({ prompt: 'edit something', mode: 'edit' }, {}).then(() => { done = true; });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(done, false); assert.match(asked.at(-1).placeholder, /^Send to pi\?  CAN EDIT/);
  lastResolve('yes'); await waiting; await settled();
  // feature 34: pi isn't masked. A read-only hand-off whose prompt holds words on the masking list: the bubble gives
  // their count (never the words), and the countdown is off, so it waits for Send
  const base = { pi: fakePi, autoSendReadOnly: 0.05, progressSeconds: 0.05, routines: { 'Start a research session': ['open Zotero', 'ask pi to read TODO.md'], bad: [] }, briefings: { morning: '09:00', evening: '18:30' } };
  writeSettings(home, { ...base, mask: { people: ['Zorbina Quell'], projects: ['Halyard'] } });
  let maskedSent = false; answer = never;
  const masked = tool('ask_pi').execute({ prompt: 'Ask Zorbina Quell about the Halyard data and the halyard notes', mode: 'read' }, {}).then(() => { maskedSent = true; }, () => {});
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(maskedSent, false, 'well past the countdown: nothing was sent');
  assert.match(asked.at(-1).placeholder, /^Send to pi\?  Read only · in [^\n]*\n(?:[^\n]*\n)*⚠ pi isn't masked: 3 words on your masking list are in this prompt\.\n/);
  assert.ok(!/Asking pi in/.test(asked.at(-1).placeholder)); assert.deepEqual(asked.at(-1).choices, ['Send', "Don't send"]);
  lastResolve(null); await masked;
  // a prompt with none of them, or masking off: the countdown as before, and no count
  answer = never;
  await tool('ask_pi').execute({ prompt: 'auto five', mode: 'read' }, {}); await settled();
  assert.match(asked.at(-1).placeholder, /^Asking pi in 0\.05 s/); assert.ok(!/isn't masked/.test(asked.at(-1).placeholder));
  writeSettings(home, { ...base, masking: false, mask: { people: ['Zorbina Quell'] } });
  await tool('ask_pi').execute({ prompt: 'auto six for Zorbina Quell', mode: 'read' }, {}); await settled();
  assert.match(asked.at(-1).placeholder, /^Asking pi in 0\.05 s/); assert.ok(!/isn't masked/.test(asked.at(-1).placeholder));
  writeSettings(home, base);
  // round 3, item 3 (the owner, 2026-12-07): while the local model is chosen the bubble says pi has its own provider;
  // otherwise it doesn't
  assert.ok(!asked.at(-1).placeholder.includes(PI_OWN_PROVIDER));
  localNow = true; answer = 'yes';
  await tool('ask_pi').execute({ prompt: 'auto seven', mode: 'read' }, {}); await settled();
  assert.match(asked.at(-1).placeholder, /\npi uses its own provider, which Ladoa doesn't set\.\n/);
  await tool('ask_pi').execute({ prompt: 'edit seven', mode: 'edit' }, {}); await settled();
  assert.ok(asked.at(-1).placeholder.includes(`\n${PI_OWN_PROVIDER}\n`));
  localNow = false;
  // feature 41: no code-worded progress line repeats a command any more; an update is asked for only when something
  // changed since the last one, with the task in his words
  answer = 'yes'; told.length = 0; updates.length = 0;
  await tool('ask_pi').execute({ prompt: 'HANG', mode: 'edit' }, {});
  await new Promise((r) => setTimeout(r, 260));
  assert.deepEqual(told.filter((x) => x.t === null && !/^For pi, /.test(x.v)), [], 'no progress lines from code (the Send bubble\'s own line aside)');
  assert.equal(updates.length, 0, 'nothing changed: no update');
  pi.stop(); await settled();
  taskSaid = 'Get the data ready';
  await tool('ask_pi').execute({ prompt: 'SLOW: install pandas and get the data ready', mode: 'edit' }, {});
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(updates.length, 1, 'one change, one update, however many ticks');
  assert.equal(updates[0].task, 'Get the data ready');
  assert.deepEqual(updates[0].toTell.map((e) => [e.kind, e.names, e.status]), [['install', ['pandas'], 'ok']]);
  assert.ok(!JSON.stringify(updates[0]).includes('pip install'), 'never the command');
  pi.stop(); await settled(); taskSaid = '';
  // briefings: due once a day, in their window, built from the day's records
  const at = (h, m) => new Date(2026, 10, 12, h, m);
  assert.equal(pi.briefing(at(8, 59)), null);
  const morning = pi.briefing(at(9, 0));
  assert.equal(morning.kind, 'morning'); assert.match(morning.note, /morning briefing.*What pi was asked yesterday:\n- nothing$/s);
  assert.equal(pi.briefing(at(13, 1)), null, 'four hours on, the morning one has lapsed');
  pi.briefing.done('morning', at(9, 0));
  assert.equal(pi.briefing(at(9, 5)), null, 'given once');
  const today = new Date(); const evening = pi.briefing(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 19, 0));
  assert.equal(evening.kind, 'evening'); assert.match(evening.note, /write no note, and call no tool.*What pi was asked today:\n- \d\d:\d\d \(read only, done\): /s); assert.ok(!/Daily log|write_note|list_commitments/.test(evening.note), 'feature 18: the daily note replaces the "Daily log" note');
  assert.ok(pi.tasksOn(today).some((t) => t.prompt === 'auto one' && t.status === 'done'));
  // round 5, T3: a record from before the rename, with the old type names, is still read
  const oldRec = path.join(placesIn(home).piRecords, `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}_235900_old_read.jsonl`);
  fs.writeFileSync(oldRec, `${JSON.stringify({ type: 'roamies_handoff', mode: 'read', prompt: 'from before the rename' })}\n${JSON.stringify({ type: 'roamies_result', status: 'done' })}\n`);
  assert.ok(pi.tasksOn(today).some((t) => t.prompt === 'from before the rename' && t.status === 'done'), 'an old record is read');
  { // BROKEN M74: a record cut off by a power cut is still a hand-off, unfinished
    const f = path.join(placesIn(home).piRecords, `${fs.readdirSync(placesIn(home).piRecords).sort().at(-1).slice(0, 17)}_998_read.jsonl`);
    fs.writeFileSync(f, `${JSON.stringify({ type: 'ladoa_handoff', at: today.toISOString(), mode: 'read', prompt: 'cut off by the power' })}\n{"type":"tool_exec`);
    assert.deepEqual(pi.tasksOn(today).filter((t) => t.prompt === 'cut off by the power').map((t) => t.status), ['unfinished']); fs.rmSync(f);
  }
  { // BROKEN M74: what pi says is whole
    answer = 'yes'; told.length = 0; await tool('ask_pi').execute({ prompt: 'ODD LINES', mode: 'read' }, {}); await settled();
    assert.equal(told.at(-1).t, "Here's what pi came back with:\n\nOne\u2028two caf\u00e9.");
  }
  fs.rmSync(oldRec);
  assert.ok(isHandoffRow({ type: 'ladoa_handoff' }) && isHandoffRow({ type: 'roamies_handoff' }) && !isHandoffRow({ type: 'handoff' }));
  assert.ok(isResultRow({ type: 'ladoa_result' }) && isResultRow({ type: 'roamies_result' }) && !isResultRow({ type: 'ladoa_handoff' }));
}
{ // the undo snapshot: everything as it was, kept as a ref, with the branch, the index and the files untouched
  const repo = path.join(home, 'Documents', 'repo'); fs.mkdirSync(repo);
  assert.deepEqual(snapshot(repo, 'x'), { why: 'not a git repository' });
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd: repo, encoding: 'utf8' });
  git('init', '-q');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'data/\n'); fs.writeFileSync(path.join(repo, 'a.py'), 'v1\n'); fs.writeFileSync(path.join(repo, 'gone.py'), 'here\n');
  git('add', '-A'); git('commit', '-qm', 'first');
  fs.writeFileSync(path.join(repo, 'a.py'), 'v2 (not committed)\n'); fs.writeFileSync(path.join(repo, 'new.md'), 'untracked\n');
  fs.writeFileSync(path.join(repo, 'big.tif'), Buffer.alloc(3 * 1024 * 1024)); fs.mkdirSync(path.join(repo, 'data')); fs.writeFileSync(path.join(repo, 'data', 'raw.csv'), 'ignored\n');
  const before = git('status', '--porcelain'), head = git('rev-parse', 'HEAD');
  const { ref } = snapshot(repo, '2026-11-12_101500');
  assert.equal(ref, 'refs/ladoa/2026-11-12_101500');
  assert.equal(git('status', '--porcelain'), before); assert.equal(git('rev-parse', 'HEAD'), head);
  assert.deepEqual(git('ls-tree', '-r', '--name-only', ref).trim().split('\n'), ['.gitignore', 'a.py', 'gone.py', 'new.md'], 'changed and new files in; ignored and over-2-MB files out');
  assert.equal(git('show', `${ref}:a.py`), 'v2 (not committed)\n');
  // pi "edits": the undo command from the record puts the files back
  fs.writeFileSync(path.join(repo, 'a.py'), 'broken by pi\n'); fs.rmSync(path.join(repo, 'gone.py')); fs.writeFileSync(path.join(repo, 'new.md'), 'rewritten\n');
  git('restore', `--source=${ref}`, '--worktree', '--', '.');
  assert.equal(fs.readFileSync(path.join(repo, 'a.py'), 'utf8'), 'v2 (not committed)\n'); assert.equal(fs.readFileSync(path.join(repo, 'gone.py'), 'utf8'), 'here\n'); assert.equal(fs.readFileSync(path.join(repo, 'new.md'), 'utf8'), 'untracked\n');
  assert.ok(fs.readdirSync(path.join(repo, '.git')).every((f) => !f.startsWith('ladoa-index')), 'no temporary index left behind');
}
{ // old hand-off records are cleared when a new one starts
  writeSettings(home, { pi: fakePi, keepLogsDays: 7 });
  const old = path.join(placesIn(home).piRecords, '2026-01-01_000000_001_read.jsonl'), recent = path.join(placesIn(home).piRecords, '2026-11-10_000000_001_read.jsonl');
  fs.writeFileSync(old, '{}\n'); fs.writeFileSync(recent, '{}\n');
  const days = (n) => new Date(Date.now() - n * 864e5);
  fs.utimesSync(old, days(40), days(40)); fs.utimesSync(recent, days(2), days(2));
  answer = 'yes';
  await tool('ask_pi').execute({ prompt: 'tidy', mode: 'read' }, {});
  await settled();
  assert.ok(!fs.existsSync(old) && fs.existsSync(recent));
}
{ // A click is judged by which button it was, never by what the button says
  // Each button, answered as the overlay answers ('yes' for the first, nothing for the other) and, should a page
  // ever hand back the label, by the label itself: the first button's label still means the first button.
  fs.rmSync(path.join(dir, 'state.json'), { force: true });
  const file = (auto) => writeSettings(home, { project: '~/Ladoa', projects: ['~/Ladoa', '~/Documents/cells'], pi: fakePi, autoSendReadOnly: auto });
  const labels = new Set();
  const pressing = (which, how) => () => { const c = asked.at(-1).choices; c.forEach((l) => labels.add(l)); lastResolve(how === 'label' ? c[which] : which === 0 ? 'yes' : null); };
  for (const [auto, mode, first] of [[0, 'read', 'Send'], [0, 'edit', 'Send'], [30, 'read', 'Send now'], [30, 'edit', 'Send']]) {
    file(auto);
    for (const how of ['position', 'label']) {
      const name = `${mode}, countdown ${auto}, by ${how}`;
      let n = calls().length;
      answer = pressing(0, how);
      assert.match(await tool('ask_pi').execute({ prompt: `click first: ${name}`, mode }, {}), /^Sent to pi/, `the first button sends: ${name}`);
      assert.deepEqual(asked.at(-1).choices, [first, "Don't send"]);
      await settled(); assert.equal(calls().length, n + 1, name); assert.equal(records().at(-1)[0].approved_by, 'click');
      answer = pressing(1, how);
      await assert.rejects(tool('ask_pi').execute({ prompt: `click second: ${name}`, mode }, {}), /didn't say send/, `the second button doesn't: ${name}`);
      assert.equal(calls().length, n + 1); assert.ok(!pi.busy());
    }
  }
  // "send now", said, sends (the countdown bubble's own button)
  file(30);
  answer = () => { pi.listening(); setTimeout(() => assert.ok(pi.heard('Send now.')), 10); };
  assert.match(await tool('ask_pi').execute({ prompt: 'said: send now', mode: 'read' }, {}), /^Sent to pi/); await settled(); assert.equal(records().at(-1)[0].approved_by, 'voice');
  assert.ok(codeReference().sendWords.includes('send now'));
  // the folder-change question
  file(0);
  for (const how of ['position', 'label']) {
    answer = pressing(1, how);
    await assert.rejects(tool('switch_project').execute({ name: 'cells' }, {}), /said no, so pi stays in/, how);
    assert.deepEqual(asked.at(-1).choices, ['Switch', "Don't switch"]); assert.equal(loadSettings(home).project, work);
    answer = pressing(0, how);
    assert.match(await tool('switch_project').execute({ name: 'cells' }, {}), /pi now works in cells/, how); assert.equal(loadSettings(home).project, cells);
    answer = pressing(0, how);
    assert.match(await tool('switch_project').execute({ name: 'workspace' }, {}), /pi now works in workspace/, how);
  }
  // No label is itself a word that would settle it: these tests pass only because the position decides.
  assert.deepEqual([...labels].sort(), ["Don't send", "Don't switch", 'Send', 'Send now', 'Switch']);
  assert.ok(!isSend('Switch') && !isDontSend("Don't switch"), 'a label judged as speech would not resolve: it never is');
  // Every bubble with buttons in the local-only files goes through the position rule, and none through a word check.
  for (const f of ['pi.mjs', 'calendar.mjs', 'notes.mjs', 'guard.mjs', 'reference.mjs', 'answers.mjs', 'daily.mjs']) {
    const src = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const line of src.split('\n').filter((l) => /choices:/.test(l) && !/^\s*(\/\/|\*)/.test(l) && /ask\(|yesTo\(/.test(l))) {
      assert.ok(/firstButton\(|whichButton\(|yesTo\(|\.then\(\(a\) => \{[^\n]*firstButton\(a, buttons\)|placeholder: `\$\{opts\.placeholder\}/.test(line), `${f}: a bubble's answer is not taken by button position: ${line.trim().slice(0, 90)}`);
      assert.ok(!/isSend\(|isYes\(|spokenAnswer\(/.test(line), `${f}: a click judged by words: ${line.trim().slice(0, 90)}`);
    }
    assert.ok(!/isSend\((a|yes|answer)\)/.test(src), `${f}: an answer from a bubble is passed to the spoken-word check`);
  }
  answer = 'yes';
}

// ---- Feature 24: nothing pi started is left. A stand-in for pi that starts a process of its own (which keeps
// pi's output open), run by the real createPi inside the real sandbox.
if (process.platform === 'darwin') {
  const { endGroup, watchParent, KILL_AFTER_MS, WATCH_SCRIPT } = await import('../pi.mjs');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const h = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pi-group-')));
  const proj = path.join(h, 'Documents', 'proj'), d = path.join(h, 'Ladoa', 'state'), bin = path.join(h, 'mytools');
  for (const x of [proj, d, bin]) fs.mkdirSync(x, { recursive: true });
  const fake = path.join(bin, 'pi');
  fs.writeFileSync(fake, `#!/bin/sh
for a in "$@"; do p="$a"; done
/bin/sleep 300 &
echo $! > "$PWD/child.pid"; echo $$ > "$PWD/pi.pid"
echo '{"type":"message_end","message":{"role":"assistant","content":[{"type":"text","text":"ok"}],"stopReason":"stop"}}'
case "$p" in
  finish) exit 0 ;;
  deaf) trap '' TERM; while :; do /bin/sleep 1; done ;;
  *) wait ;;
esac
`, { mode: 0o755 });
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const spawns = [];
  const { spawn: realSpawn } = await import('node:child_process');
  const run = async (prompt, maxMinutes, act) => {
    for (const f of ['pi.pid', 'child.pid']) fs.rmSync(path.join(proj, f), { force: true });
    writeSettings(h, { project: proj, projects: [proj], toolFolders: [bin], pi: fake, autoSendReadOnly: 0, maxMinutes });
    const done = [];
    const pi3 = createPi({ home: h, userName: 'T', shell: '/bin/sh', onDone: (r) => done.push({ ...r, at: Date.now() }), ask: async () => 'yes', spawnImpl: (c, a, o) => { spawns.push({ c, a, o }); return realSpawn(c, a, o); } });
    await pi3.tools.find((t) => t.name === 'ask_pi').execute({ prompt, mode: 'edit' }, {});
    for (let i = 0; i < 500 && !fs.existsSync(path.join(proj, 'child.pid')); i++) await sleep(10);
    await sleep(200);
    const ids = { pi: Number(fs.readFileSync(path.join(proj, 'pi.pid'), 'utf8')), child: Number(fs.readFileSync(path.join(proj, 'child.pid'), 'utf8')) };
    const t0 = Date.now();
    await act(pi3);
    for (let i = 0; i < 600 && !done.length; i++) await sleep(10);
    for (let i = 0; i < 300 && (alive(ids.pi) || alive(ids.child)); i++) await sleep(10);
    return { status: done[0]?.status, ms: (done[0]?.at ?? Date.now()) - t0, gone: !alive(ids.pi) && !alive(ids.child), pi3 };
  };
  let r = await run('finish', 60, async () => {});
  assert.equal(r.status, 'done', 'finished when pi exits, though what it started still held its output open');
  assert.ok(r.ms < 2000, `and soon (${r.ms} ms)`);
  assert.ok(r.gone, 'a hand-off that finishes: what pi started is ended with it');
  const pi = spawns.find((x) => x.a.includes(fake));
  assert.equal(pi.o.detached, true, 'pi is started as the leader of its own process group');
  assert.equal(pi.c, '/usr/bin/sandbox-exec', 'inside the sandbox, as before');
  assert.deepEqual(pi.a.slice(2, 6), ['/bin/sh', '-lc', 'exec "$0" "$@"', fake], 'by the same command');
  const watch = spawns.find((x) => x.c === '/bin/sh' && x.a[1] === WATCH_SCRIPT);
  assert.ok(watch && watch.a.length === 6 && watch.a[3] === String(process.pid) && /^\d+$/.test(watch.a[4]) && /\/ladoa-handoff-[^/]+$/.test(watch.a[5]), 'a watcher with a fixed script, two numbers and the hand-off\'s folder');
  assert.deepEqual(watch.o.env, { PATH: '/usr/bin:/bin' });
  assert.equal(spawns.length, 2, 'and nothing else is started');
  r = await run('hang', 60, async (p) => { assert.equal(await p.tools.find((t) => t.name === 'stop_pi').execute({}, {}), 'Stopping pi.'); });
  assert.equal(r.status, 'stopped'); assert.ok(r.gone, 'stop_pi: pi and what it started');
  r = await run('hang', 0.01, async () => {});
  assert.equal(r.status, 'error'); assert.ok(r.gone, 'the time limit: pi and what it started');
  r = await run('deaf', 60, async (p) => { p.stop(); });
  assert.equal(r.status, 'stopped'); assert.ok(r.gone, 'a pi that ignores the request to end is killed');
  assert.ok(r.ms >= KILL_AFTER_MS - 100 && r.ms < KILL_AFTER_MS + 1500, `after ${KILL_AFTER_MS} ms (${r.ms})`);
  r = await run('deaf', 60, async (p) => { const t = Date.now(); await p.stopAll(); assert.ok(Date.now() - t < KILL_AFTER_MS + 500, 'quit waits no longer than the kill'); });
  assert.ok(r.gone, 'quitting: nothing of pi is left when stopAll has resolved');
  r = await run('hang', 60, async (p) => { p.killNow(); });
  assert.ok(r.gone, 'as the process ends: killed outright');
  await sleep(1300);
  const left = spawnSync('/usr/bin/pgrep', ['-P', String(process.pid), '-f', 'while kill -0'], { encoding: 'utf8' }).stdout.trim();
  assert.equal(left, '', 'no watcher is left once its hand-off is over');
  // the pieces
  assert.equal(KILL_AFTER_MS, 2000);
  assert.match(WATCH_SCRIPT, /^while kill -0 "\$1" 2>\/dev\/null && kill -0 -- "-\$2" 2>\/dev\/null; do sleep 1; done\nkill -0 "\$1" 2>\/dev\/null && exit 0\n/);
  assert.ok(!/-E|\bps -[a-zA-Z]*e/.test(WATCH_SCRIPT) && WATCH_SCRIPT.includes('/bin/ps -x -o pid=,pgid=,etime= | /usr/bin/awk'), 'the watcher lists processes with fixed arguments, never their environment');
  assert.deepEqual(Object.keys(watchParent(0)), ['stop'], 'no group: no watcher');
  const g = endGroup({ pid: undefined, kill() {} }); assert.equal(g.alive(), false); await g.end();
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /process\.on\('exit', \(\) => \{ try \{ pi\.killNow\(\); \} catch \{ \/\* nothing running \*\/ \} \}\);/, 'a crash of the sidecar');
  assert.match(side, /Promise\.race\(\[Promise\.all\(\[flushWrites\(\), pi\.stopAll\(\)\]\), new Promise\(\(r\) => setTimeout\(r, 3000\)\)\]\)\.finally\(\(\) => process\.exit\(0\)\);/, 'the app quitting');
  assert.match(side, /else if \(id === 'quit'\) \{ pi\.stopAll\(\); kokoro\.stop\(\);/);
  fs.rmSync(h, { recursive: true, force: true });
}
fs.rmSync(home, { recursive: true, force: true });
console.log('pi hand-off tests: passed');
