// Round 4, E6c: what is still open in docs/BROKEN.md, fixed in his order — 27 (pi on the local and Venice routes),
// 20 (the local model's process stopped when an online model is chosen, and what private mode then costs), 31
// ("Put it on the list." with nothing mentioned), 34 (a note someone else read), 3 ("a note of sarcasm") and 4
// ("notes for the cleaner"). Written before the code for them.
//
// Every check here is code's own, with no model: the same answer on all three routes.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { notARead, readAsk } from '../readsask.mjs';
import { decideAction, noteAsked, todoByCode } from '../checks.mjs';
import { PI_ELSEWHERE, cantLocally, cantOnVenice, localNeeded, privateOnLine, wakeNote } from '../route.mjs';
import { liteSystem } from '../lite.mjs';
import { createModelServer } from '../modelserver.mjs';
import { DRAFTS, MODELS, TESTED, snapshotDir } from '../localserver.mjs';
import { settingsDefaults } from '../pi.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const ITEMS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];

// ---- 3 and 4: a note that is not his vault (the owner, 2026-12-12)
// "a note of sarcasm", "a note of panic in her voice": the word is about a tone, never about the vault.
for (const said of [
  'Is there a note of sarcasm in that?',
  'Was there a note of panic in her voice?',
  'There was a note of doubt in his email.',
  'I heard a note of impatience there.',
]) {
  assert.equal(notARead(said, 'notes'), true, said);
  assert.equal(readAsk(said, 'notes'), 'no', said);
}
// "Any notes for the cleaner?", "notes for the plumber": notes left for a person, not a search of his vault.
for (const said of ['Any notes for the cleaner?', 'Are there any notes for the plumber?', 'Any notes for my sister?']) {
  assert.equal(notARead(said, 'notes'), true, said);
  assert.equal(readAsk(said, 'notes'), 'no', said);
}
// ---- 34: a note someone else read (the owner, 2026-12-15)
for (const said of [
  'She read me the note on the door.',
  'He read out the note at the meeting.',
  'They read the note before I got there.',
  'My sister read me the note she left.',
]) {
  assert.equal(notARead(said, 'notes'), true, said);
  assert.equal(readAsk(said, 'notes'), 'no', said);
  assert.equal(noteAsked(said), null, said);
  assert.equal(decideAction(said, { items: ITEMS, now: NOW }), null, said);
}

// What must still work: his own wordings, unchanged (E4's set O and A2a's own frames).
for (const [said, want] of [
  ['Read me my note about the confocal booking.', 'yes'],
  ['Do I have a note on the freezer alarm?', 'yes'],
  ['Search my notes for the seminar room.', 'yes'],
  ['What do my notes say about the antibody dilution?', 'yes'],
  ['Any notes on the confocal booking?', 'yes'],
  ['Did I write anything about the confocal?', 'ask'],
  ['I took notes on the confocal booking yesterday.', 'no'],
]) {
  assert.equal(notARead(said, 'notes'), false, said);
  assert.equal(readAsk(said, 'notes'), want, said);
}
assert.equal(notARead('Read me my note about the door.', 'notes'), false, 'his own read of a note is untouched');
assert.ok(noteAsked('Read me my note about the confocal booking.'), 'E4\'s note frames still read');

// ---- 31: "Put it on the list." with nothing mentioned (the owner, 2026-12-13)
for (const said of ['Put it on the list.', 'Add that to my to-do list.', 'Stick it on my list.', 'Put them on the list.']) {
  const r = todoByCode(said, { items: ITEMS, now: NOW });
  assert.ok(r?.ask, `${said} → a question, nothing saved (${JSON.stringify(r)})`);
  assert.equal(r.ask, 'What goes on the list?');
  assert.equal(r.text, undefined, 'nothing is saved');
}
// A to-do whose words say what it is still goes on the list, by code alone.
for (const [said, words] of [
  ['Put the ethics form on my list.', /ethics form/i],
  ['Stick ordering the slides on the list.', /ordering the slides/i],
  ['Add a to-do: finish the figures.', /finish the figures/i],
]) {
  const r = todoByCode(said, { items: ITEMS, now: NOW });
  assert.ok(r?.text && words.test(r.text), `${said} → ${JSON.stringify(r)}`);
}

// ---- 27: pi, asked for on the local or Venice route (the owner, 2026-12-13)
// The line says plainly that pi is on Claude's route, and how to switch. It never says Jarvis can only keep to-dos.
for (const said of [
  'Ask pi to fix the failing test in segment.py.',
  'Can pi look at the build?',
  'Get pi to clean up the imports.',
  'Have pi run the tests.',
  'Hand this to pi.',
  'Give it to pi.',
  'pi, fix the segmentation script.',
  'Start a pi task for the figures.',
  'What is pi doing?',
  'Is pi still working?',
]) {
  const l = cantLocally(said), v = cantOnVenice(said);
  assert.ok(l && v, `${said} → a line on both routes`);
  assert.equal(l, PI_ELSEWHERE.local, said);
  assert.equal(v, PI_ELSEWHERE.venice, said);
}
for (const line of Object.values(PI_ELSEWHERE)) {
  assert.match(line, /\bpi\b/);
  assert.match(line, /Claude/, 'it says where pi runs');
  assert.match(line, /use Claude/, 'and how to switch');
  assert.match(line, /Nothing was sent\.$/);
  assert.doesNotMatch(line, /to-dos, reminders and notes/, 'never the old "I can only" line');
}
// Not pi: an ordinary sentence with those words in it changes nothing.
for (const said of ['The pie is in the oven.', 'What is the value of pi?', 'Ask Anna about the slides.', 'Pick up the parcel.']) {
  assert.equal(cantLocally(said), '', said);
  assert.equal(cantOnVenice(said), '', said);
}
// The prompt is left exactly as it was: code refuses before the model, so the model never sees a request for pi,
// and a line about pi in the prompt cost two bench tasks elsewhere (J6 and K2, measured 2026-12-19).
assert.doesNotMatch(liteSystem('Pierre'), /\bpi\b/);

// ---- 20: the local model's process, and what private mode costs in seconds (the owner's note 11)
// Needed: private mode, the local model chosen, or offline with local.whenOffline on. Nothing else keeps it awake.
assert.equal(localNeeded({ chosen: 'claude', privateMode: false, offline: false, whenOffline: true }), false);
assert.equal(localNeeded({ chosen: 'venice', privateMode: false, offline: false, whenOffline: true }), false);
assert.equal(localNeeded({ chosen: 'claude', privateMode: true, offline: false, whenOffline: false }), true);
assert.equal(localNeeded({ chosen: 'local', privateMode: false, offline: false, whenOffline: false }), true);
assert.equal(localNeeded({ chosen: 'claude', privateMode: false, offline: true, whenOffline: true }), true);
assert.equal(localNeeded({ chosen: 'claude', privateMode: false, offline: true, whenOffline: false }), false);

// The line for "keep this private" says what the wake costs, and only while it is asleep.
assert.equal(wakeNote(0), '');
assert.match(wakeNote(9), /about 9 seconds/);
assert.equal(privateOnLine(0), privateOnLine());
assert.doesNotMatch(privateOnLine(0), /seconds/);
assert.match(privateOnLine(12), /^Private mode is on: .* It is asleep, so the first answer takes about 12 seconds\.$/);
assert.match(privateOnLine(12.4), /about 12 seconds/, 'whole seconds');

// The server stops when an online model is chosen, and starts again when it is next needed.
{
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'e6c-home-')));
  for (const pin of [MODELS.e4b, DRAFTS.e4b]) {
    const snap = snapshotDir(home, pin), repo = path.dirname(path.dirname(snap)), store = path.join(home, '.cache', 'huggingface', 'hub', 'blobs', 'aa');
    fs.mkdirSync(snap, { recursive: true }); fs.mkdirSync(path.join(repo, 'blobs'), { recursive: true }); fs.mkdirSync(store, { recursive: true });
    for (const f of pin.files) {
      const blob = f === 'model.safetensors' ? pin.weights : `b-${f}`;
      fs.writeFileSync(path.join(store, `${pin.revision}-${f}`), 'x');
      fs.symlinkSync(path.join(store, `${pin.revision}-${f}`), path.join(repo, 'blobs', blob));
      fs.symlinkSync(`../../blobs/${blob}`, path.join(snap, f));
    }
  }
  const env = path.join(home, 'env'), python = path.join(env, 'bin', 'python');
  fs.mkdirSync(path.dirname(python), { recursive: true }); fs.writeFileSync(python, '');
  for (const [pkg, v] of Object.entries(TESTED)) { const dd = path.join(env, 'lib', 'python3.10', 'site-packages', `${pkg}-${v}.dist-info`); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, 'METADATA'), `Name: ${pkg}\nVersion: ${v}\n`); }
  const d = settingsDefaults(home);
  const local = { ...d.local, address: 'http://127.0.0.1:8080/v1', start: { ...d.local.start, python } };
  const logs = [];
  let clock = 0, answering = false;
  const spawnImpl = () => { const c = new EventEmitter(); c.pid = 4242; c.kill = () => {}; setTimeout(() => { answering = true; }, 5); return c; };
  const server = createModelServer({
    settings: () => ({ ...d, local }), home, spawnImpl, sandboxExec: '/usr/bin/sandbox-exec',
    log: (k, x) => logs.push([k, x]), now: () => clock, probeImpl: async () => (answering ? ['m'] : null), busyImpl: async () => false, startSeconds: 5, every: () => {},
  });
  assert.equal(await server.ensure(), '');
  assert.equal(server.running, true);
  assert.ok(server.wakeSeconds > 0, 'how long the wake took is kept, for the private line');
  server.stop('online'); // an online model was chosen
  assert.equal(server.running, false);
  assert.ok(logs.some(([k, x]) => k === 'model_server_stop' && x.why === 'online'), 'the stop says why');
  answering = false;
  assert.equal(await server.ensure(), '', 'started again when it is next needed');
  assert.equal(server.starts, 2);
  fs.rmSync(home, { recursive: true, force: true });
}

console.log('round 4, E6c: pi elsewhere, the local model\'s process, "put it on the list", a note someone else read, a note of sarcasm, notes for a person: passed');
