// The recordings helper (bench/record.mjs, bench/record.swift; the owner, 2026-12-03). Not in the app. Checks, with
// scripted keys and a stand-in recorder in a temp folder (no microphone is opened):
//   - one line at a time; Enter records until a key, saved under the file name, then the next line;
//   - s skips (kept in .skipped, offered at the end), r records the last one again, t writes what he said into
//     my-recordings/sentences.tsv only (that line only; the plan's file untouched), q stops;
//   - a new run goes on where the last stopped; a silence line is recorded for 5 s by itself;
//   - an interrupted recording (Ctrl-C) or a failed one leaves no file; a refused microphone stops with the help;
//   - his copy of sentences.tsv is made once and never overwritten;
//   - record.swift type-checks (macOS); neither file reaches the network; nothing the app ships imports them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SILENCE_SECONDS, createKeys, ensureCopy, keyName, nextIndex, parseTsv, partName, realRecorder, session, setWords } from '../bench/record.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const bench = path.join(here, '..', 'bench');

const PLAN = 'a-1.m4a\tJarvis, wake up\nb-1.m4a\tIs anything waiting\nc-1.m4a\tSend it\nsilence-1.m4a\t\n';
assert.deepEqual(parseTsv(PLAN + '\n\r\n'), [
  { name: 'a-1.m4a', words: 'Jarvis, wake up' }, { name: 'b-1.m4a', words: 'Is anything waiting' },
  { name: 'c-1.m4a', words: 'Send it' }, { name: 'silence-1.m4a', words: '' },
]);
assert.equal(partName('a-1.m4a'), '.a-1.part.m4a');
assert.equal(keyName('\r'), 'enter'); assert.equal(keyName('\u0003'), 'ctrl-c'); assert.equal(keyName('S'), 's'); assert.equal(keyName('\u001b[A'), 'other');

/** A run: keys given one at a time when the session asks for one; the stand-in recorder writes when stopped. */
async function run(out, script, { answers = [], recorder = {} } = {}) {
  const keys = createKeys(), printed = [], calls = [];
  const next = keys.next.bind(keys);
  keys.next = () => { if (script.length) setImmediate(() => keys.push(script.shift())); return next(); };
  const record = (file, seconds) => {
    calls.push({ file: path.basename(file), seconds });
    if (recorder.refuse) return { done: Promise.resolve({ ok: false, error: 'microphone' }), stop() {}, cancel() {} };
    if (recorder.fail) return { done: Promise.resolve({ ok: false, error: 'could not start recording' }), stop() {}, cancel() {} };
    let resolve; const done = new Promise((r) => { resolve = r; });
    fs.writeFileSync(file, 'partial');
    const finish = (s) => { fs.writeFileSync(file, `audio ${s}`); resolve({ ok: true, seconds: s }); };
    if (seconds) setImmediate(() => { if (recorder.ctrlCInSilence) keys.push('ctrl-c'); else { keys.push('x'); finish(seconds); } });
    return { done, stop: () => finish(1.5), cancel: () => resolve({ ok: false, cancelled: true }) };
  };
  const res = await session({ lines: parseTsv(fs.readFileSync(path.join(out, '..', 'plan.tsv'), 'utf8')), out, keys, ask: async () => answers.shift() ?? '', record, print: (t) => printed.push(t) });
  return { res, printed, calls, left: script };
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'record-test-'));
const plan = path.join(tmp, 'plan.tsv'), out = path.join(tmp, 'my-recordings');
fs.writeFileSync(plan, PLAN);
const files = () => fs.readdirSync(out).sort();
const mine = () => fs.readFileSync(path.join(out, 'sentences.tsv'), 'utf8');

// ---- his copy: made once, never overwritten
ensureCopy(plan, out);
assert.equal(mine(), PLAN);
setWords(out, 'a-1.m4a', 'probe'); ensureCopy(plan, out);
assert.match(mine(), /^a-1\.m4a\tprobe$/m, 'not overwritten by a second run');
fs.writeFileSync(path.join(out, 'sentences.tsv'), PLAN);

// ---- first run: record a-1 (any key stops), skip b-1, then stop
{
  const { res, printed, calls } = await run(out, ['enter', 'x', 's', 'q']);
  assert.ok(res.stopped);
  assert.deepEqual(files(), ['.skipped', 'a-1.m4a', 'sentences.tsv']);
  assert.equal(fs.readFileSync(path.join(out, 'a-1.m4a'), 'utf8'), 'audio 1.5');
  assert.deepEqual(calls, [{ file: '.a-1.part.m4a', seconds: null }], 'recorded to the hidden part, until a key');
  assert.equal(fs.readFileSync(path.join(out, '.skipped'), 'utf8'), 'b-1.m4a\n');
  assert.ok(printed.includes('[1/4] a-1.m4a') && printed.includes('  Say:  Jarvis, wake up'), 'the file name and the words');
  assert.ok(printed.includes('  Saved a-1.m4a (1.5 s).'));
  assert.ok(printed.includes('[3/4] c-1.m4a'), 'after the skip, the next line');
  assert.ok(printed.includes('  Enter record · s skip · r redo a-1.m4a · t type what you said in a-1.m4a · q stop'));
  assert.equal(printed.at(-1), 'Stopped. 1 of 4 recorded. Run the same command to go on from c-1.m4a.');
}

// ---- second run: goes on at c-1; t on the last one (a-1) writes his words; r records a-1 again; then c-1, silence;
// then the skipped one, offered at the end, recorded
{
  const { res, printed, calls } = await run(out, ['t', 'r', 'enter', 'k', 'enter', ' ', 'enter', 'enter', 'enter', 'x'], { answers: ['Jarvis\twake up please'] });
  assert.ok(printed.includes('[3/4] c-1.m4a'), 'starts where it stopped');
  assert.ok(!printed.includes('[1/4] a-1.m4a'), 'a-1 is only shown again for the redo');
  assert.match(mine(), /^a-1\.m4a\tJarvis wake up please$/m, 'what he said, tab taken out');
  assert.equal(mine().split('\n').filter((l) => !l.startsWith('a-1')).join('\n'), PLAN.split('\n').filter((l) => !l.startsWith('a-1')).join('\n'), 'only that line changed');
  assert.equal(fs.readFileSync(plan, 'utf8'), PLAN, 'the plan\'s file untouched');
  assert.ok(printed.includes('[1/4] a-1.m4a (again)') && printed.includes('  (You wrote that you said: Jarvis wake up please)'));
  assert.deepEqual(calls.map((c) => [c.file, c.seconds]), [['.a-1.part.m4a', null], ['.c-1.part.m4a', null], ['.silence-1.part.m4a', SILENCE_SECONDS], ['.b-1.part.m4a', null]]);
  assert.equal(SILENCE_SECONDS, 5);
  assert.ok(printed.includes('  Say nothing: 5 seconds of the room, recorded by itself after Enter.'));
  assert.ok(printed.includes('  Saved silence-1.m4a (5 s).'));
  assert.ok(printed.includes('1 skipped: b-1.m4a.'), 'the skipped ones offered at the end');
  assert.ok(printed.includes('[2/4] b-1.m4a'), 'a key pressed during the silence was not taken as the answer to the offer');
  assert.deepEqual(res, { done: true, recorded: 4 });
  assert.deepEqual(files(), ['a-1.m4a', 'b-1.m4a', 'c-1.m4a', 'sentences.tsv', 'silence-1.m4a']);
}

// ---- a run with nothing left; and q at the offer of the skipped ones
{
  const { printed } = await run(out, []);
  assert.equal(printed.at(-1), `All 4 lines are recorded in ${out}.`);
  assert.ok(!fs.existsSync(path.join(out, '.skipped')), 'the skipped list cleared once recorded');
  fs.rmSync(path.join(out, 'b-1.m4a')); fs.writeFileSync(path.join(out, '.skipped'), 'b-1.m4a\n');
  const r = await run(out, ['q']);
  assert.ok(r.printed.includes('1 skipped: b-1.m4a.') && r.res.stopped);
  assert.equal(r.printed.at(-1), 'Stopped. 3 of 4 recorded. Run the same command to record the skipped: b-1.m4a.');
  fs.writeFileSync(path.join(out, 'b-1.m4a'), 'audio'); fs.rmSync(path.join(out, '.skipped'));
}

// ---- Ctrl-C while recording, in a silence, a failure and a refused microphone: no file left behind
{
  fs.rmSync(path.join(out, 'c-1.m4a')); fs.rmSync(path.join(out, 'silence-1.m4a'));
  let r = await run(out, ['enter', 'ctrl-c']);
  assert.ok(r.res.stopped && r.printed.includes('  Not saved.'));
  assert.ok(!files().some((f) => f.startsWith('.c-1') || f === 'c-1.m4a'), 'Ctrl-C: no file');
  fs.writeFileSync(path.join(out, 'c-1.m4a'), 'audio');
  r = await run(out, ['enter'], { recorder: { ctrlCInSilence: true } });
  assert.ok(r.res.stopped && !files().some((f) => f.includes('silence')), 'Ctrl-C in a silence: no file');
  r = await run(out, ['enter', 'q'], { recorder: { fail: true } });
  assert.ok(r.printed.includes('  Not saved: could not start recording. Press Enter to try again.') && !files().some((f) => f.includes('silence')));
  r = await run(out, ['enter'], { recorder: { refuse: true } });
  assert.equal(r.res.microphone, 'refused');
  assert.ok(r.printed.some((t) => /Privacy & Security > Microphone, turn on Terminal/.test(t)));
  assert.ok(!files().some((f) => f.includes('silence')));
}

// ---- nextIndex: done and skipped left out in 'new', only skipped in 'skipped'
{
  const lines = parseTsv(PLAN);
  assert.equal(nextIndex(lines, out, new Set(['silence-1.m4a']), 0, 'new'), -1);
  assert.equal(nextIndex(lines, out, new Set(['silence-1.m4a']), 0, 'skipped'), 3);
  assert.equal(nextIndex(lines, out, new Set(), 0, 'skipped'), -1);
}

// ---- the recorder as started: a line on stdin stops it, --seconds is passed, a cancel kills it, an odd end is told
if (process.platform !== 'win32') {
  const fake = path.join(tmp, 'fake-recorder');
  fs.writeFileSync(fake, `#!${process.execPath}
const fs = require('node:fs'); const [file, flag, n] = process.argv.slice(2);
if (file === 'odd') { process.stderr.write('some noise\\nit broke\\n'); process.exit(3); }
fs.writeFileSync(file, 'audio');
if (flag === '--seconds') { console.log(JSON.stringify({ ok: true, seconds: Number(n) })); process.exit(0); }
process.stdin.once('data', () => { console.log('log noise'); console.log(JSON.stringify({ ok: true, seconds: 2.4 })); process.exit(0); });
`, { mode: 0o755 });
  const rec = realRecorder(fake), f = path.join(tmp, 'x.m4a');
  let h = rec(f, null); await new Promise((r) => setTimeout(r, 300)); h.stop();
  assert.deepEqual(await h.done, { ok: true, seconds: 2.4 });
  assert.deepEqual(await rec(f, 5).done, { ok: true, seconds: 5 });
  h = rec(f, null); await new Promise((r) => setTimeout(r, 300)); h.cancel();
  assert.deepEqual(await h.done, { ok: false, cancelled: true });
  assert.deepEqual(await rec('odd', null).done, { ok: false, error: 'it broke' });
}
fs.rmSync(tmp, { recursive: true, force: true });

// ---- the recorder type-checks; nothing reaches the network; nothing the app ships imports it
{
  const swift = fs.readFileSync(path.join(bench, 'record.swift'), 'utf8'), js = fs.readFileSync(path.join(bench, 'record.mjs'), 'utf8');
  for (const [name, text] of [['record.swift', swift], ['record.mjs', js]]) assert.ok(!/https?:|fetch\(|node:net|node:dns|node:http|URLSession|NWConnection/.test(text), `${name}: no network`);
  assert.deepEqual([...js.matchAll(/from '([^']+)'/g)].map((m) => m[1]).filter((m) => !m.startsWith('node:')), [], 'node: modules only');
  for (const f of fs.readdirSync(path.join(here, '..')).filter((f) => f.endsWith('.mjs'))) assert.ok(!/bench\/record/.test(fs.readFileSync(path.join(here, '..', f), 'utf8')), `${f} doesn't import it`);
  assert.ok(!/bench/.test(fs.readFileSync(path.join(here, '..', 'bundle.sh'), 'utf8')), 'bundle.sh copies nothing of bench/');
  assert.match(fs.readFileSync(path.join(bench, '.gitignore'), 'utf8'), /^record$/m, 'the built recorder is not committed');
  if (process.platform === 'darwin' && fs.existsSync('/usr/bin/swiftc')) execFileSync('/usr/bin/swiftc', ['-typecheck', path.join(bench, 'record.swift')], { stdio: 'pipe' });
}

console.log('the recordings helper: passed');
