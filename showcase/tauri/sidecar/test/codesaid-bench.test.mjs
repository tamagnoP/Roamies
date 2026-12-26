// MINI-1, step 1 (BROKEN M21; the owner, 2026-12-22): the local leg of the bench records what code says for the tasks
// the app answers before any route (the meaning table's actions, the done words), from a dry sidecar in a throwaway
// home with the sets' world. A stand-in local model server; no request leaves the Mac. Made-up sentences only.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startFakeLocal } from './fakelocal.mjs';

const sidecar = new URL('..', import.meta.url).pathname, out = fs.mkdtempSync(path.join(os.tmpdir(), 'codesaid-'));
const model = await startFakeLocal({ answers: [] });
try {
  const p = spawn(process.execPath, ['bench/both.mjs', new URL(model.address).port], { cwd: sidecar, env: { ...process.env, MODEL: 'qwen-4-35b-a3b', ROUTE: 'local', WARM: '0', TASKS: 'H11,H12,P0,U20,U21', OUT: out }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; });
  const code = await new Promise((r) => p.on('close', r));
  assert.equal(code, 0, log.slice(-2000));
  const file = fs.readdirSync(out).find((f) => f.endsWith('.json'));
  const rows = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(out, file), 'utf8')).rows.map((r) => [`${r.set}${r.k}`, r]));
  // the owner's Venice run of 2026-12-25 (U21): MODEL names the run's own model, never the sidecar's that says code's lines
  assert.ok(!/settings file has a wrong value/.test(log), 'the stand-in app has the app\'s own model');
  assert.equal(rows.H11.codeSaid, '', 'Mission Control opens with nothing said');
  assert.match(rows.H12.codeSaid, /^Nothing is waiting/);
  assert.match(rows.P0.codeSaid, /^Good morning\b[\s\S]*"Budget review" at 10:00/, 'the briefing, from the sets\' world');
  assert.equal(rows.U21.by, 'done:beforeRoute');
  assert.match(rows.U21.codeSaid, /^"Budget review" and "Grant report draft" are done\b/, '"them": what the turn before named');
  assert.equal(rows.U20.codeSaid, undefined, 'a task a route answered has its own reply');
  assert.match(log, /^FAULTS U: reply faults 0 in 0 tasks; wrong changes with no yes 0$/m);
  assert.match(log, /^TOTAL local: [^\n]*; reply faults 0 in 0 tasks;/m);
} finally {
  await model.close();
  fs.rmSync(out, { recursive: true, force: true });
}
console.log('codesaid-bench ok');
