// The owner, 2026-12-10 (after the sign-in): test/benchfailed.test.mjs on Claude's route, through the whole bench
// (bench/both.mjs, a dry run: the real sidecar in a throwaway home, the stand-in Anthropic refusing every request).
// Written before the change.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SIDECAR = new URL('..', import.meta.url).pathname;
function bench(sets, fail) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'benchfailed-'));
  return new Promise((ok) => execFile(process.execPath, [path.join(SIDECAR, 'bench', 'both.mjs')], { cwd: SIDECAR, env: { ...process.env, ROUTE: 'claude', SETS: sets, OUT: out, STANDIN_FAIL: fail, REAL: '', BODIES: '' }, timeout: 900_000, maxBuffer: 64 << 20 }, (err, stdout) => {
    const lines = String(stdout).split('\n'), rows = lines.filter((l) => l.startsWith('{"route":"claude","set"') && l.includes('"outcome"')).map((l) => JSON.parse(l));
    const file = fs.readdirSync(out).find((f) => f.endsWith('.json'));
    ok({ err, lines, rows, saved: file ? JSON.parse(fs.readFileSync(path.join(out, file), 'utf8')) : null });
  }));
}
// any other refusal: G0, G1, G4 and G5 reach the model (G2 and G3 are code's, with no request); G4, which expects
// nothing done, was judged right with no reply. The run goes on.
{
  const { err, lines, rows, saved } = await bench('G', 'error');
  assert.equal(err, null, lines.slice(-5).join('\n'));
  assert.equal(rows.length, 6, 'every task of G');
  for (const r of rows) assert.deepEqual([r.k, r.outcome, r.failure?.kind ?? null], [r.k, ...([2, 3].includes(r.k) ? ['byCode', null] : ['failed', 'error'])], `G${r.k} (${JSON.stringify(r).slice(0, 200)})`);
  assert.equal(rows[4].failure.judged, 'right', 'G4 as it was judged before: right');
  assert.ok(lines.some((l) => /^SET G claude: \{"failed":4,"byCode":2\} of 6;.*; failed 4$/.test(l)), 'the set\'s line counts the failed apart');
  assert.ok(rows.every((r) => r.ms < 60_000), 'a failure ends the task when it is shown, not after the wait for an end');
  assert.equal(saved.stopped, null);
  // the owner, 2026-12-11: no MODEL given, so the app's default, and the run says so (bench/named.mjs)
  assert.deepEqual([saved.model, saved.modelFrom], ['claude-opus-5-5', "the app's default (MODEL not set)"]);
  assert.ok(lines.includes("model claude-opus-5-5, the app's default (MODEL not set)"), 'said at the start');
  assert.ok(lines.some((l) => /^TOTAL claude: .*; model claude-opus-5-5, the app's default \(MODEL not set\)  → /.test(l)), 'and in the total');
}
// the sign-in refused: U0 to U8 are code's (no request); U9 is the first to reach the model. The run stops there.
{
  const { err, lines, rows, saved } = await bench('U,G', 'signin');
  assert.equal(err, null, lines.slice(-5).join('\n'));
  const last = rows.at(-1);
  assert.deepEqual([last.set, last.k, last.outcome, last.failure?.kind], ['U', 9, 'failed', 'signin'], 'U9 failed on the sign-in');
  assert.ok(rows.slice(0, -1).every((r) => r.outcome !== 'failed'), 'the tasks before it as before');
  assert.ok(lines.some((l) => l.startsWith('STOP at U9: the request failed on the sign-in')), 'the run says so');
  assert.ok(!rows.some((r) => r.set === 'G'), 'and runs no later set');
  assert.equal(saved.stopped, 'U9');
}
// no credit left: failed, counted apart; the run goes on
{
  const { err, lines, rows } = await bench('G', 'credit');
  assert.equal(err, null, lines.slice(-5).join('\n'));
  assert.deepEqual(rows.map((r) => `${r.outcome} ${r.failure?.kind ?? ''}`.trim()), ['failed credit', 'failed credit', 'byCode', 'byCode', 'failed credit', 'failed credit']);
  assert.equal(rows.length, 6);
}
console.log('a request that failed, in the bench, on Claude\'s route: passed (3 dry runs)');
