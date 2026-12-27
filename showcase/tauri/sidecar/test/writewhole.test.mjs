// The follow-ups' review (the owner, 2026-12-09, item 3): state.json and shapes.json (pi.mjs writeWhole) and memory.json
// (store.mjs writeJson) are written to a temporary file renamed over the old one, so a read in another process, or a
// crash mid-write, never sees half a file. Run in a throwaway folder; nothing of his is read or written.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeWhole } from '../pi.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ladoa-whole-'));
const leftovers = () => fs.readdirSync(dir).filter((n) => n.endsWith('.tmp'));

try {
  // 1. Whole, private, nothing left beside it.
  const f = path.join(dir, 'state.json');
  fs.writeFileSync(f, '{"old":true}\n', { mode: 0o644 });
  writeWhole(f, '{"new":true}\n');
  assert.equal(fs.readFileSync(f, 'utf8'), '{"new":true}\n');
  assert.equal(fs.statSync(f).mode & 0o777, 0o600, 'private');
  assert.deepEqual(leftovers(), [], 'no temporary file left');

  // 2. A write that fails keeps the old file and leaves no temporary one.
  const d = path.join(dir, 'a-folder');
  fs.mkdirSync(d);
  assert.throws(() => writeWhole(d, '{}'));
  assert.ok(fs.statSync(d).isDirectory(), 'the old one is still there');
  assert.deepEqual(leftovers(), [], 'no temporary file left after a failure');

  // 3. Another process writes the three files over and over (large, so a write in place would be seen half done); this
  //    one reads them all the while: every read is whole JSON.
  const big = (i) => ({ i, pending: Array.from({ length: 400 }, (_, k) => ({ id: `q${k}`, text: `a question kept unanswered, number ${k}`.repeat(3) })) });
  const files = { state: path.join(dir, 'state.json'), shapes: path.join(dir, 'shapes.json'), memory: path.join(dir, 'memory.json') };
  for (const file of Object.values(files)) fs.writeFileSync(file, JSON.stringify(big(-1)));
  const script = `
    import { writeState, writeShapes } from ${JSON.stringify(path.join(SIDECAR, 'pi.mjs'))};
    import { writeJson, flushWrites } from ${JSON.stringify(path.join(SIDECAR, 'store.mjs'))};
    const big = ${big.toString()};
    for (let i = 0; i < 300; i++) { writeState(${JSON.stringify(dir)}, big(i)); writeShapes(${JSON.stringify(dir)}, big(i)); writeJson(${JSON.stringify(files.memory)}, big(i)); if (i % 20 === 0) await flushWrites(); }
    await flushWrites();
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], { cwd: SIDECAR, env: { ...process.env, HOME: dir }, stdio: ['ignore', 'ignore', 'inherit'] });
  const done = new Promise((r) => child.on('exit', (code) => r(code)));
  let reads = 0, ended = false;
  done.then(() => { ended = true; });
  while (!ended) {
    for (const [name, file] of Object.entries(files)) {
      const t = fs.readFileSync(file, 'utf8');
      try { JSON.parse(t); } catch { assert.fail(`${name} read half written (${t.length} bytes) at read ${reads}`); }
      reads++;
    }
    await new Promise((r) => setImmediate(r));
  }
  assert.equal(await done, 0, 'the writer finished');
  assert.ok(reads > 30, `read while it wrote (${reads} reads)`);
  for (const file of Object.values(files)) assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).i, 299, 'the last write is there');

  // 4. A crash mid-write (the writer killed at once, over and over): the file is always whole after it.
  for (let n = 0; n < 5; n++) {
    const c = spawn(process.execPath, ['--input-type=module', '-e', `
      import { writeState } from ${JSON.stringify(path.join(SIDECAR, 'pi.mjs'))};
      const big = ${big.toString()};
      process.stdout.write('go\\n');
      for (let i = 0; ; i++) writeState(${JSON.stringify(dir)}, big(i));
    `], { cwd: SIDECAR, env: { ...process.env, HOME: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((r) => c.stdout.once('data', r));
    await new Promise((r) => setTimeout(r, 30 + n * 20));
    c.kill('SIGKILL');
    await new Promise((r) => c.on('exit', r));
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(files.state, 'utf8')), `whole after a crash (${n + 1})`);
  }

  // 5. In the sources: no write of state.json or shapes.json in place.
  const pi = fs.readFileSync(path.join(SIDECAR, 'pi.mjs'), 'utf8');
  assert.match(pi, /export const writeState = \(dir, state\) => \{\n  if \(writesHeld\) return;\n(?:  [^\n]*\n){2,3}  writeWhole\(/);
  assert.match(pi, /export const writeShapes = \(dir, data\) => \{ if \(!writesHeld\) writeWhole\(/);
  for (const name of fs.readdirSync(SIDECAR).filter((n) => n.endsWith('.mjs'))) {
    const t = fs.readFileSync(path.join(SIDECAR, name), 'utf8');
    assert.doesNotMatch(t, /writeFileSync\([^)\n]*(?:PATHS\.(?:state|shapes)|stateFile|shapesFile|memoryFile|'state\.json'|'shapes\.json'|'memory\.json')/, `${name}: state.json, shapes.json or memory.json written in place`);
  }
  console.log('state.json, shapes.json and memory.json written whole: passed');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
