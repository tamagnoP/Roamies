// The owner, 2026-12-11: the bench names its model and never falls back to a default without saying so
// (bench/named.mjs); runs are compared task by task (bench/compare.mjs). Claude's route through the whole bench, with
// no MODEL: test/benchfailed-claude.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODELS } from '../models.mjs';
import { VENICE_MODEL, answeredBy, modelLine, namedModel } from '../bench/named.mjs';
import { compare, readRuns, report, side } from '../bench/compare.mjs';

// ---- named
assert.equal(MODELS.default.default, 'claude-opus-5-5', "the app's default: Opus 5.5 (the owner, 2026-12-11)");
assert.deepEqual(namedModel('claude', { MODEL: 'claude-sonnet-5-5' }), { model: 'claude-sonnet-5-5', from: 'MODEL' });
assert.deepEqual(namedModel('claude', {}), { model: 'claude-opus-5-5', from: "the app's default (MODEL not set)" });
assert.deepEqual(namedModel('claude', { MODEL: '  ' }), { model: 'claude-opus-5-5', from: "the app's default (MODEL not set)" }, 'blank is not set');
assert.deepEqual(namedModel('venice', {}), { model: VENICE_MODEL, from: "the bench's default for Venice (MODEL not set)" });
assert.deepEqual(namedModel('venice', { MODEL: 'other-model' }), { model: 'other-model', from: 'MODEL' });
assert.deepEqual(namedModel('local', { MODEL: 'ignored' }, 'gemma'), { model: 'gemma', from: 'the server' });
assert.throws(() => namedModel('elsewhere', {}));
assert.equal(modelLine(namedModel('claude', { MODEL: 'claude-opus-5-5' })), 'model claude-opus-5-5, named by MODEL');
assert.equal(modelLine(namedModel('claude', {})), "model claude-opus-5-5, the app's default (MODEL not set)");
assert.equal(modelLine({ model: 'gemma', from: 'the server' }), "model gemma, the server's");
const L = [{ kind: 'request', where: 'provider', model: 'claude-opus-5-5' }, { kind: 'own', where: 'provider', model: 'claude-haiku-5-5' }, { kind: 'request', where: 'provider', model: 'claude-opus-5-5' }];
assert.deepEqual(answeredBy(L, 'claude-opus-5-5'), { seen: ['claude-opus-5-5'], other: [] }, "the claude program's own calls are not the requests");
assert.deepEqual(answeredBy([...L, { kind: 'request', where: 'provider', model: 'claude-haiku-5-5' }], 'claude-opus-5-5').other, ['claude-haiku-5-5'], 'another model is said');
const both = fs.readFileSync(new URL('../bench/both.mjs', import.meta.url), 'utf8');
assert.ok(!/process\.env\.MODEL \|\|/.test(both), 'no silent default left in both.mjs');
assert.match(both, /d\.models\.default = \$\{JSON\.stringify\(CLAUDE_MODEL\.model\)\};/, "the throwaway home gets the model named, always");

// ---- compare
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchnamed-'));
try {
  const put = (name, run) => { fs.mkdirSync(path.join(dir, name), { recursive: true }); fs.writeFileSync(path.join(dir, name, `${run.rows[0].set}.json`), JSON.stringify(run)); };
  const row = (set, k, outcome, firstMs = null) => ({ set, k, outcome, firstMs });
  put('before', { route: 'claude', model: 'claude-opus-5-5', modelFrom: 'MODEL', requests: 5, rows: [row('A', 0, 'right', 2000), row('A', 1, 'savedRight', 4000), row('A', 2, 'miss', 3000), row('A', 3, 'byCode')] });
  put('before', { route: 'claude', model: 'claude-opus-5-5', modelFrom: 'MODEL', requests: 1, rows: [row('U', 0, 'byCode'), row('U', 1, 'right', 1000)] });
  put('after', { route: 'claude', model: 'claude-opus-5-5', modelFrom: 'MODEL', requests: 6, rows: [row('A', 0, 'right', 3000), row('A', 1, 'failed', 1000), row('A', 2, 'savedRight', 5000), row('A', 3, 'byCode')] });
  put('after', { route: 'claude', model: 'claude-opus-5-5', modelFrom: 'MODEL', requests: 1, rows: [row('U', 0, 'byCode'), row('U', 1, 'right', 2000)] });
  fs.writeFileSync(path.join(dir, 'after', 'notes.txt'), 'not a run');
  const b = side(readRuns(path.join(dir, 'before'))), a = side(readRuns(path.join(dir, 'after')));
  assert.deepEqual([b.requests, a.requests, b.models, a.routes], [6, 7, ['claude-opus-5-5 (MODEL)'], ['claude']]);
  const c = compare(b, a);
  assert.deepEqual(c.per.map((p) => [p.set, p.tasks.after, p.right.before, p.right.after, p.failed.after, p.firstMs.before, p.firstMs.after]), [['A', 4, 3, 3, 1, 3000, 3000], ['U', 2, 2, 2, 0, 1000, 2000]]);
  assert.deepEqual(c.changed, [{ task: 'A1', was: 'savedRight', now: 'failed', worse: true }, { task: 'A2', was: 'miss', now: 'savedRight', worse: false }]);
  const text = report(b, a);
  assert.match(text, /^before: claude; claude-opus-5-5 \(MODEL\); 6 requests$/m);
  assert.match(text, /^\| All \| 6 \| 5 \| 5 \| 0 \| 1 \| 2\.5 \| 2\.5 \| 0 \| 0 \|$/m); // MINI-1: the reply faults beside them
  assert.match(text, /^Worse: A1$/m);
  // the living table, step 4 (2026-12-27): another sentence in a task's place is another task: named apart, never better or worse
  const said = (words, outcome) => side([{ route: 'local', model: 'm', rows: [{ ...row('A', 0, outcome), said: words }, { ...row('A', 1, 'right'), said: 'the same' }] }]);
  const r = compare(said('Put it there.', 'right'), said('Slot it in.', 'miss'));
  assert.deepEqual([r.changed, r.reworded], [[], { tasks: ['A0'], right: { before: 1, after: 0 } }]);
  assert.match(report(said('Put it there.', 'right'), said('Slot it in.', 'miss')), /^Another sentence now, so not compared: A0 \(1; right 1 before, 0 after\)$/m);
  assert.deepEqual(compare(said('Put it there.', 'right'), said('Put it there.', 'miss')).changed.map((x) => x.task), ['A0']); assert.doesNotMatch(text, /Another sentence/);
  // a task run twice on one side is right there only when both runs are
  put('twice', { route: 'claude', model: 'm', rows: [row('A', 0, 'right'), row('A', 0, 'miss')] });
  assert.deepEqual(compare(side(readRuns(path.join(dir, 'twice'))), a).changed.find((x) => x.task === 'A0'), { task: 'A0', was: 'right/miss', now: 'right', worse: false });
  assert.deepEqual(side(readRuns(path.join(dir, 'twice'))).models, ['m (not named by the run)'], 'an old run that names no source says so');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('the bench names its model; runs compared task by task: passed');
