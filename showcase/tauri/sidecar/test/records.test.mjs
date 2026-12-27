// The owner, 2026-12-27, safety check 6: records survive odd line breaks (BROKEN M74). A record is one line of JSON, ended by
// "\n" and by nothing else: the line and paragraph separators (U+2028, U+2029) inside one, a "\r\n", a letter cut between two
// pieces, a last line with no end, and a line half written when the power went, each cost no other record. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { appendLine, createLines, linesFrom, mendEnd, rowsOf } from '../lines.mjs';
import { createLedger } from '../ledger.mjs';
import { readStream } from '../local.mjs';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ladoa-records-')));
const ODD = { type: 'text', text: 'one\u2028two\u2029three\u0085four\vfive\r\nsix café 🐧' };

// ---- what comes in a stream: the shell's messages, pi's events
{
  const got = [], l = createLines((x) => got.push(JSON.parse(x)));
  const bytes = Buffer.from(`${JSON.stringify(ODD)}\n${JSON.stringify({ n: 2 })}\r\n\n${JSON.stringify(ODD)}`);
  for (const b of bytes) l.push(Buffer.from([b])); // one byte at a time: every letter is cut
  assert.deepEqual(got, [ODD, { n: 2 }]); l.end(); l.end();
  assert.deepEqual(got, [ODD, { n: 2 }, ODD], 'the last line, with no end, once');
}
{
  const s = new PassThrough(), got = []; let closed = 0; linesFrom(s, (x) => got.push(x), () => { closed++; });
  s.write(`{"a":"x\u2028y"}\n{"b"`); s.end(':1}'); await new Promise((r) => { s.on('close', r); });
  assert.deepEqual(got, ['{"a":"x\u2028y"}', '{"b":1}']); assert.equal(closed, 1);
}
// ---- what is kept in a file: a half line from a power cut costs only itself
{
  const f = path.join(home, 'rows.jsonl');
  appendLine(f, JSON.stringify(ODD)); fs.appendFileSync(f, '{"t":1,"kin'); appendLine(f, '{"n":2}'); appendLine(f, '{"n":3}');
  assert.deepEqual(rowsOf(fs.readFileSync(f, 'utf8')), [ODD, { n: 2 }, { n: 3 }]);
  assert.equal(fs.statSync(f).mode & 0o777, 0o600);
  fs.appendFileSync(f, Buffer.alloc(40)); appendLine(f, '{"n":4}'); assert.equal(rowsOf(fs.readFileSync(f, 'utf8')).at(-1).n, 4, 'zeros at the end, as a cut can leave');
  const before = fs.readFileSync(f); mendEnd(f); assert.deepEqual(fs.readFileSync(f), before, 'a whole end is left as it is'); mendEnd(path.join(home, 'none')); assert.ok(!fs.existsSync(path.join(home, 'none')));
  assert.deepEqual(rowsOf('{"a":1}\r\n[1]\nnot json\n\n"x"\nnull\n{"b":2}'), [{ a: 1 }, { b: 2 }]);
}
{
  const f = path.join(home, 'ledger.jsonl'), at = new Date(2026, 11, 27, 12).getTime(), row = { t: at, kind: 'request', provider: 'anthropic', model: 'claude-x', tokens: { new: 10, cacheRead: 0, cacheWrite: 0, out: 1 } };
  const a = createLedger({ file: f, now: () => at }); a.record(row); fs.appendFileSync(f, '{"t":17');
  const b = createLedger({ file: f, now: () => at }); b.record(row); b.record(row);
  assert.equal(b.lines().length, 3, 'the request after a cut line is still in "What left the Mac today?"');
}
// ---- the local model's answer: its last piece with no line break after it
{
  const enc = (x) => Buffer.from(`data: ${JSON.stringify({ choices: [{ delta: { content: x } }] })}`);
  const r = await readStream({ body: (async function* () { yield enc('one\u2028'); yield Buffer.from('\r\n\r\n'); yield enc('two é').subarray(0, -14); yield enc('two é').subarray(-14); })() }, 0);
  assert.equal(r.content, 'one\u2028two é');
}
// ---- everyone reads and writes them this way
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), side = read('sidekick.mjs'), pi = read('pi.mjs');
assert.doesNotMatch(side, /createInterface\(\{ input: process\.stdin \}\)/); assert.match(side, /linesFrom\(process\.stdin, /);
assert.match(side, /const logLine = [^]{0,700}appendRow\(/); assert.match(side, /appendRow\(USAGE_FILE,/); assert.match(read('store.mjs'), /appendRow\(path\.join\(SESSIONS/); assert.match(read('ledger.mjs'), /appendLine\(file,/);
assert.match(pi, /createLines\(/); assert.doesNotMatch(pi, /d\.toString\('utf8'\)/);
fs.rmSync(home, { recursive: true, force: true });
console.log('records survive odd line breaks: passed');
