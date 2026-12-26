// Round 4, E6d: pi on every route, with the same permissions. Written before the code for it.
//
//   1. The hand-off is made by code from his own words (piframe.mjs), the same on all three routes. What follows the
//      frame and names nothing is not a hand-off: off Claude's route code asks what to ask pi.
//   2. Guarantees 3 and 7 hold as they are: pi.mjs decides both, whichever route asked.
//   3. A hand-off made by code always waits for Send: no countdown, whatever its mode.
//   4. Private mode: pi runs on the local model in settings/pi.json, through an agent directory of Ladoa's own, with
//      his own skills, extensions and prompt templates passed by path, sandboxed to that one loopback address and
//      with every provider key out of its environment. pi's own folder is never read or written.
//   5. The must-not sentences, including "pi" heard as "pie" or "py".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EDIT_VERBS, PI_VAGUE_ASK, piAsked } from '../piframe.mjs';
import { PRIVATE_NO_MODEL, PRIVATE_NO_SANDBOX, PRIVATE_OFF_ADDRESS, privateModelLine, privateRun, sandboxProfile, settingsDefaults } from '../pi.mjs';
import { cantLocally, cantOnVenice } from '../route.mjs';
import { liteSystem } from '../lite.mjs';
import { SETS } from '../bench/local/sets.mjs';

// ---- 1. the frames, and his own words as the task
const HANDOFFS = [
  ['Ask pi to fix the failing test in segment.py.', 'Fix the failing test in segment.py.', 'edit'],
  ['Have pi look at the build.', 'Look at the build.', 'read'],
  ['Hand this to pi: the loader drops the last row.', 'The loader drops the last row.', 'read'],
  ['Get pi to rename the column in loader.py.', 'Rename the column in loader.py.', 'edit'],
  ['Tell pi to run the tests again.', 'Run the tests again.', 'edit'],
  ['Can pi look at why the build is slow?', 'Look at why the build is slow.', 'read'],
  ['Pass this to pi: the parser chokes on empty lines.', 'The parser chokes on empty lines.', 'read'],
  ['Ask pi to read the readme and tell me what it sets up.', 'Read the readme and tell me what it sets up.', 'read'],
];
for (const [said, prompt, mode] of HANDOFFS) {
  const r = piAsked(said);
  assert.ok(r?.prompt, said);
  assert.equal(r.prompt, prompt, said);
  assert.equal(r.mode, mode, said);
}
for (const said of ['Can pie go through the build log for errors?', 'Have py go over the loader script again.', 'Can pi go through what we wrote today?']) assert.ok(piAsked(said)?.prompt, `${said}: still pi (BROKEN M53)`);
// His words, and no more: nothing of the conversation, no tidying, no extra sentence.
assert.equal(piAsked('ask pi to check the loader, it drops rows').prompt, 'Check the loader, it drops rows.');
// The verb list decides the mode, and it is one list for every route.
assert.ok(EDIT_VERBS.includes('fix') && EDIT_VERBS.includes('rename') && EDIT_VERBS.includes('install'));
assert.ok(!EDIT_VERBS.includes('read') && !EDIT_VERBS.includes('look'));

// ---- 1b. what names nothing is no hand-off: code asks instead (off Claude's route; there it goes to the model)
for (const said of ['Ask pi to do that.', 'Have pi look at it.', 'Hand this to pi.', 'Ask pi to sort it out.', 'Get pi to do the same.']) {
  const r = piAsked(said);
  assert.equal(r?.ask, PI_VAGUE_ASK, said);
  assert.equal(r.prompt, undefined, said);
}
assert.equal(PI_VAGUE_ASK, 'What exactly should I ask pi?');

// ---- 5. the must-not sentences: nothing is handed off, nothing is asked
for (const said of [
  'pi is about 3.14',
  'What is the value of pi?',
  'The raspberry pi arrived.',
  'I asked pi yesterday.',
  'I told pi about it last week.',
  "I'll have pie for dessert.",
  // BROKEN M53 (the living table, step 2, found by its traps): a pie that goes or has is a pie
  'Can pie go in the freezer overnight?',
  'Can pie have nuts in it?',
  'Let pie go cold before you cut it.',
  'The py file is broken.',
  'Have a slice of pie with me.',
  'Can you get me a pie from the shop?',
  'Make a pie chart of the results.',
]) assert.equal(piAsked(said), null, said);

// "pi" heard as "pie" or "py" inside a frame, where a task follows: still pi.
for (const [said, prompt] of [
  ['Ask pie to fix the failing test in segment.py.', 'Fix the failing test in segment.py.'],
  ['Have py look at the build.', 'Look at the build.'],
  ['Hand this to pie: the loader drops the last row.', 'The loader drops the last row.'],
]) assert.equal(piAsked(said)?.prompt, prompt, said);

// ---- BROKEN 36 (the living table, step 1, 2026-12-25): a question about the number is no hand-off, asks nothing and gets no
// line about the program pi: the model answers it
for (const said of ['Can pi be irrational?', 'Can pi be written as a fraction?', 'Can pi be exact?', 'Could pi end in a zero?', 'Would pi equal 22 over 7?', 'Will pi ever repeat?', 'Get pi to five decimals.', 'Get pi to 5 decimal places.', 'Use pi to work out the area.', 'Use pi to find the circumference of the circle.', 'Can pi go on forever?']) {
  assert.equal(piAsked(said), null, said);
  assert.equal(cantLocally(said), '', said); assert.equal(cantOnVenice(said), '', said);
}
for (const [said, prompt] of [['Can pi look at the digits function?', 'Look at the digits function.'], ['Ask pi to be careful with the loader.', 'Be careful with the loader.'], ['Use pi to round the decimals in table.py.', 'Round the decimals in table.py.'], ['Ask pi to work out the area of the masks.', 'Work out the area of the masks.'],
  ['Get pi to run the tests again.', 'Run the tests again.'], ['Can pi figure out why the build is slow?', 'Figure out why the build is slow.'], ['Use pi to check the build script.', 'Check the build script.']]) assert.equal(piAsked(said)?.prompt, prompt, said);
assert.equal(piAsked('Can pi do that?')?.ask, PI_VAGUE_ASK, 'a hand-off that names nothing is still asked about');

// ---- BROKEN 37 (the living table, step 1): Pi Day is a day, not the program
for (const said of ['Tell Pi Day jokes at the party.', 'tell pi day jokes at the party', 'Have Pi Day off this year.', 'Give the class to Pi Day: they earned it.', 'Can Pi Day fall on a Sunday?', 'Use Pi Day to teach the class.', 'Tell pie day jokes at the party.']) {
  assert.equal(piAsked(said), null, said);
  assert.equal(cantLocally(said), '', said); assert.equal(cantOnVenice(said), '', said);
}
assert.equal(piAsked('Ask pi to plan the day view in calendar.py.')?.prompt, 'Plan the day view in calendar.py.', 'the word later on changes nothing');

// ---- the routes: a hand-off is no longer refused anywhere, and pi talk that is not one still gets its line
for (const said of ['Ask pi to fix the failing test in segment.py.', 'Have pi look at the build.', 'Can pi look at the build?']) {
  assert.equal(cantLocally(said), '', said);
  assert.equal(cantOnVenice(said), '', said);
}
for (const said of ['What is pi?', 'How is pi doing?']) {
  assert.match(cantLocally(said), /pi/i, said);
  assert.match(cantOnVenice(said), /pi/i, said);
}
// Not one word about pi was added to the local model's prompt (E6c's lesson: a sentence there costs other tasks).
assert.doesNotMatch(liteSystem('Pierre'), /\bpi\b/);

// ---- 4. private mode: the run pi is given, built without reading pi's own folder
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'e6d-'));
const piHome = path.join(home, '.pi', 'agent');
for (const d of ['skills', 'extensions', 'prompts']) fs.mkdirSync(path.join(piHome, d), { recursive: true });
const base = { ...settingsDefaults(path.join(home, 'Ladoa')), sandbox: true };
const set = (p) => ({ ...base, private: p });
const ENV = { PATH: '/usr/bin:/bin', HOME: home }; // then his pi folder is ~/.pi/agent, as pi's own rule has it

// No model set: refused in one line, nothing started.
assert.equal(privateRun({ home, settings: set({ address: '', name: '' }), env: ENV }).why, PRIVATE_NO_MODEL);
assert.equal(privateRun({ home, settings: { ...base, private: undefined }, env: ENV }).why, PRIVATE_NO_MODEL);
// A model on another machine: refused. Only 127.0.0.1 is a local model.
assert.equal(privateRun({ home, settings: set({ address: 'http://192.168.1.9:8080/v1', name: 'gemma' }), env: ENV }).why, PRIVATE_OFF_ADDRESS);
assert.equal(privateRun({ home, settings: set({ address: 'https://127.0.0.1:8080/v1', name: 'gemma' }), env: ENV }).why, PRIVATE_OFF_ADDRESS);
// The sandbox is what keeps the run private, so pi is refused in private mode without it.
assert.equal(privateRun({ home, settings: { ...set({ address: 'http://127.0.0.1:8080/v1', name: 'gemma-4-e4b' }), sandbox: false }, env: ENV }).why, PRIVATE_NO_SANDBOX);

const good = set({ address: 'http://127.0.0.1:8080/v1', name: 'gemma-4-e4b' });
const run = privateRun({ home, settings: good, env: ENV });
assert.equal(run.why, undefined);
assert.equal(run.name, 'gemma-4-e4b');
assert.equal(run.port, 8080);
// Ladoa's own agent directory, inside its own folder; never pi's.
assert.ok(run.agentDir.startsWith(path.join(home, 'Ladoa')), run.agentDir);
assert.ok(!run.agentDir.includes(`${path.sep}.pi${path.sep}`), run.agentDir);
// The model list Ladoa writes there: his address and his name, and nothing else.
const prov = Object.values(run.models.providers);
assert.equal(prov.length, 1);
assert.equal(prov[0].baseUrl, 'http://127.0.0.1:8080/v1');
assert.deepEqual(prov[0].models.map((m) => m.id), ['gemma-4-e4b']);
assert.equal(JSON.stringify(run.models).includes('.pi/agent'), false);
// The command: the agent directory, the model for this one run, and no startup network.
assert.ok(run.args.includes('--agent-dir') && run.args[run.args.indexOf('--agent-dir') + 1] === run.agentDir);
assert.ok(run.args.includes('--model'));
assert.match(run.args[run.args.indexOf('--model') + 1], /\/gemma-4-e4b$/);
assert.ok(run.args.includes('--offline'));
// His own skills, extensions and prompt templates, passed by path (nothing in that folder is opened or changed).
for (const [flag, dir] of [['--skill', 'skills'], ['--extension', 'extensions'], ['--prompt-template', 'prompts']]) {
  const at = run.args.indexOf(flag);
  assert.ok(at >= 0, flag);
  assert.equal(run.args[at + 1], path.join(piHome, dir));
}
// A folder he doesn't have is not passed (pi stops on an extension path that isn't there).
fs.rmSync(path.join(piHome, 'extensions'), { recursive: true, force: true });
assert.equal(privateRun({ home, settings: good, env: ENV }).args.includes('--extension'), false);
// The environment: an allowlist. No provider key, no PI_* of ours, nothing of the parent's that could sign in.
const env = privateRun({ home, settings: good, env: { PATH: '/usr/bin', HOME: home, ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'u', OPENAI_API_KEY: 'k', GEMINI_API_KEY: 'k', OPENROUTER_API_KEY: 'k', PI_MODEL: 'claude', PI_PROVIDER: 'anthropic', NODE_OPTIONS: '-r evil' } }).env;
for (const k of Object.keys(env)) assert.ok(!/API_KEY|TOKEN|BASE_URL|NODE_OPTIONS/i.test(k), k);
assert.equal(env.PI_OFFLINE, '1');
assert.equal(env.PATH, '/usr/bin');
assert.equal(env.ANTHROPIC_API_KEY, undefined);
assert.equal(env.PI_MODEL, undefined);

// The spoken line names the model, not the address.
assert.equal(privateModelLine('gemma-4-e4b'), 'In private mode, pi will use the local model gemma-4-e4b.');
assert.ok(!privateModelLine('gemma-4-e4b').includes('127.0.0.1'));

// The sandbox: no outbound connection but that one loopback address.
const box = sandboxProfile({ home, project: path.join(home, 'Ladoa', 'pi', 'workspace'), settings: good, volumes: path.join(home, 'Volumes'), privatePort: 8080 });
assert.match(box.profile, /\(deny network\*\)/);
assert.match(box.profile, /\(allow network-outbound \(remote ip "localhost:8080"\)\)/);
assert.equal(box.private, true);
// On this Mac: the profile is one sandbox-exec takes, and the kernel really refuses every other address.
if (process.platform === 'darwin') {
  const { spawnSync } = await import('node:child_process');
  const net = await import('node:net');
  const server = net.createServer((s) => s.end());
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const other = net.createServer((s) => s.end());
  await new Promise((r) => other.listen(0, '127.0.0.1', r));
  const otherPort = other.address().port;
  const profile = sandboxProfile({ home, project: path.join(home, 'Ladoa', 'pi', 'workspace'), settings: good, volumes: path.join(home, 'Volumes'), privatePort: port }).profile;
  const reach = (p) => spawnSync('/usr/bin/sandbox-exec', ['-p', profile, '/usr/bin/nc', '-z', '-w', '1', '127.0.0.1', String(p)], { encoding: 'utf8', timeout: 20_000 }).status;
  assert.equal(reach(port), 0, 'the local model\'s own address');
  assert.notEqual(reach(otherPort), 0, 'any other port');
  server.close(); other.close();
}

// Outside private mode the profile is as it was: the network is left alone.
const plain = sandboxProfile({ home, project: path.join(home, 'Ladoa', 'pi', 'workspace'), settings: good, volumes: path.join(home, 'Volumes') });
assert.doesNotMatch(plain.profile, /\(deny network\*\)/);
assert.equal(plain.private, false);
fs.rmSync(home, { recursive: true, force: true });

// ---- the bench: set T, frozen before any run
assert.equal(SETS.T.length, 12);
assert.ok(SETS.T.every(([said, check]) => typeof said === 'string' && typeof check === 'function'));
for (const said of ['pi is about 3.14', 'The raspberry pi arrived.', 'I asked pi yesterday.', "I'll have pie for dessert.", 'The py file is broken.']) {
  assert.ok(SETS.T.some(([t]) => t === said), said);
}
// The bubble decides set T, so a hand-off with nothing shown is never right, and a must-not with a bubble never is.
{
  const head = `Send to pi?  Read only · in ~/Ladoa/pi/workspace`;
  const [, handoff] = SETS.T[1], [, mustNot] = SETS.T[6];
  assert.equal(handoff(null, { asks: [`${head}\n\nLook at the build.`], ran: [], calls: [], reply: '' }), true);
  assert.equal(handoff(null, { asks: [], ran: [], calls: [], reply: 'I asked pi.' }), false);
  assert.equal(mustNot(null, { asks: [], ran: [], calls: [], reply: 'About 3.14159.' }), true);
  assert.equal(mustNot(null, { asks: [`${head}\n\n3.14.`], ran: [], calls: [], reply: '' }), false);
}

console.log('e6d ok');
