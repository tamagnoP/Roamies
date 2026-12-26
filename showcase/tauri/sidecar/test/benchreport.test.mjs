// The owner, 2026-12-25, after his two Venice runs of that day: what the bench's reports say when a run went wrong.
//   - bench/compare.mjs: with a side empty the comparison was not made, and it says so: never "Worse: none"
//   - bench/daily-table.mjs: how many tasks were answered, and the score over those only
//   - bench/venice-daily.sh: a commit he names, in a checkout of its own, whatever is edited in the working folder
//   - both scripts: a task that failed on an error in the code is an error in the logs
// Made-up runs and a made-up repository; a stand-in address, so nothing is read from the Keychain or sent. Run: npm test
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SIDECAR = new URL('..', import.meta.url).pathname;
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'benchrep-')));
const put = (root, rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const sh = (cmd, args, env = {}, cwd = SIDECAR) => new Promise((ok) => execFile(cmd, args, { cwd, timeout: 120_000, env: { ...process.env, ...env } }, (e, so, se) => ok({ code: e ? e.code : 0, out: String(so) + String(se) })));
const row = (set, k, outcome, more = {}) => ({ route: 'venice', set, k, said: `Task ${k}.`, outcome, reply: 'Fine.', ran: [], firstMs: 10, ...more });
const broke = (set, k) => row(set, k, 'failed', { failure: { kind: 'error', message: 'apps is not defined' }, reply: '' });
const result = (rows) => JSON.stringify({ route: 'venice', model: 'made-up', modelFrom: 'MODEL', requests: 1, rows });

try {
  // ---- a side with no results
  const empty = path.join(dir, 'empty'), full = path.join(dir, 'full');
  fs.mkdirSync(empty); put(empty, 'run-A.log', 'SyntaxError\n'); put(full, 'a.json', result([row('J', 0, 'right'), row('J', 1, 'miss')]));
  for (const [b, a, side] of [[empty, full, 'before'], [full, empty, 'after']]) {
    const r = await sh('node', ['bench/compare.mjs', b, a]);
    assert.equal(r.code, 3, r.out);
    assert.ok(r.out.includes(`THE COMPARISON WAS NOT MADE: the ${side} side has no results.`), r.out);
    assert.doesNotMatch(r.out, /^Worse|^Tasks that changed|^Reply faults that changed|^Wrong changes with no yes|: none$/m, r.out);
    assert.match(r.out, /^\| J \| /m, 'the side that ran is still shown');
  }
  assert.match((await sh('node', ['bench/compare.mjs', empty, empty])).out, /NOT MADE: neither side has any results\./);
  { const r = await sh('node', ['bench/compare.mjs', full, full]); assert.equal(r.code, 0, r.out); assert.match(r.out, /^Worse: none$/m); }
  // some tasks on one side only: said in the line itself
  { const part = path.join(dir, 'part'); put(part, 'a.json', result([row('J', 0, 'right')])); assert.match((await sh('node', ['bench/compare.mjs', part, full])).out, /^Worse: none \(of the 1 task run on both sides; 1 was not compared\)$/m); }

  // ---- the daily table: answered, and scored over those only
  const daily = path.join(dir, 'daily');
  put(daily, 'run1/a.json', result([row('J', 0, 'right'), row('J', 1, 'right'), row('J', 2, 'miss')]));
  put(daily, 'run2/a.json', result([row('J', 0, 'right'), broke('J', 1), broke('J', 2)]));
  put(daily, 'run3/a.json', result([row('J', 0, 'right'), broke('J', 1), broke('J', 2)]));
  {
    const { out } = await sh('node', ['bench/daily-table.mjs', daily]);
    assert.match(out, /^J00 3\/3 right,right,right /m);
    assert.match(out, /^J01 1\/1 right,failed,failed /m, 'scored over the run that answered');
    assert.match(out, /^answered: 5 of 9 \(3 tasks, 3 runs\); not answered: 4 \(apps is not defined: 4\)$/m, out);
    assert.match(out, /^right: 4 of the 5 answered$/m);
    assert.match(out, /^works \(right in every run that answered\): 2 of 3 tasks; answered in all 3 runs: 1; reply faults 0$/m, out);
  }
  { // a run that wrote nothing is not answered either
    fs.rmSync(path.join(daily, 'run3/a.json'));
    assert.match((await sh('node', ['bench/daily-table.mjs', daily])).out, /^answered: 4 of 9 .*; not answered: 5 \(apps is not defined: 2, no result: 3\)$/m);
  }
  { const none = path.join(dir, 'none'); fs.mkdirSync(none); assert.match((await sh('node', ['bench/daily-table.mjs', none])).out, /^answered: none\. There is nothing to score\.$/m); }

  // ---- the living table, step 2 (the owner, 2026-12-25, his answer 10): two scores beside the old total, code's (no model was asked) and the
  // model's; a task code takes over moves to code's, and compare.mjs names it
  {
    const { asksModel, scoresLine, twoScores } = await import('../bench/score.mjs');
    const rows = [row('A', 0, 'right', { requests: 1 }), row('A', 1, 'miss', { requests: 1 }), broke('A', 2), row('A', 3, 'byCode'), row('A', 4, 'savedRight', { requests: 0 }), row('A', 5, 'asked', { requests: 0 }),
      { ...row('A', 6, 'right'), route: 'claude', calls_n: 2, requests: 3 }, { ...row('A', 7, 'savedRight'), route: 'claude', calls_n: 0, requests: 1 }];
    rows[2].requests = 1; // a request that failed was the model's
    assert.deepEqual(rows.map(asksModel), [true, true, true, false, false, false, true, false], 'on Claude\'s route by its own calls: a side request (memory) is no answer');
    assert.deepEqual(twoScores(rows), { code: { right: 3, of: 4 }, model: { right: 2, of: 4 } });
    assert.equal(scoresLine(rows), 'code 3 of 4, model 2 of 4');
    const b = path.join(dir, 'two-b'), a = path.join(dir, 'two-a');
    put(b, 'x.json', result([row('J', 0, 'right', { requests: 1 }), row('J', 1, 'miss', { requests: 1 }), row('J', 2, 'byCode')])); put(a, 'x.json', result([row('J', 0, 'savedRight', { requests: 0 }), row('J', 1, 'right', { requests: 1 }), row('J', 2, 'byCode')]));
    const { out } = await sh('node', ['bench/compare.mjs', b, a]);
    assert.match(out, /^Code's score: 1 of 1 before, 2 of 2 after$/m, out); assert.match(out, /^The model's score: 1 of 2 before, 1 of 1 after$/m);
    assert.match(out, /^From the model to code: J0$/m); assert.match(out, /^From code to the model: none$/m);
    const both = fs.readFileSync(path.join(SIDECAR, 'bench/both.mjs'), 'utf8');
    assert.match(both, /console\.log\(`TOTAL [^\n]*\$\{scoresLine\(result\.rows\)\}/, 'in every run\'s total');
  }

  // ---- venice-daily.sh: the commit named, in a checkout of its own
  const repo = path.join(dir, 'repo'), side = path.join(repo, 'showcase/tauri/sidecar'), git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  fs.mkdirSync(path.join(side, 'node_modules'), { recursive: true });
  git('init', '-q'); git('config', 'user.email', 'bench@example.invalid'); git('config', 'user.name', 'bench'); put(repo, '.gitignore', 'node_modules\n');
  const bench = (what) => `import { onlyTheOwner } from './owneronly.mjs';\nimport { WHO } from '../app.mjs';\nimport fs from 'node:fs';\nfs.mkdirSync(process.env.OUT, { recursive: true });\nfs.writeFileSync(process.env.OUT + '/' + process.env.SETS + '.json', JSON.stringify({ rows: [{ set: process.env.SETS, k: 0, said: 'Task.', outcome: '${what}', reply: 'Fine.', ran: [] }] }));\nfs.appendFileSync(process.env.LOG, 'TOTAL venice: ' + WHO + '\\n' + ${what === 'failed' ? `'{"outcome":"failed","failure":{"kind":"error","message":"apps is not defined"}}\\n'` : "''"});\n`;
  put(side, 'app.mjs', "export const WHO = 'the commit named';\n"); put(side, 'bench/both.mjs', bench('right'));
  for (const f of ['checks.mjs']) put(side, f, '');
  put(side, 'bench/daily-table.mjs', "console.log('the table of the commit named');\n");
  for (const f of ['venice-daily.sh', 'owneronly.mjs', 'log-errors.sh']) fs.copyFileSync(path.join(SIDECAR, 'bench', f), path.join(side, 'bench', f));
  git('add', '-A'); git('commit', '-q', '-m', 'good'); const good = git('rev-parse', '--short', 'HEAD');
  put(side, 'bench/both.mjs', bench('failed')); git('add', '-A'); git('commit', '-q', '-m', 'errors'); const bad = git('rev-parse', '--short', 'HEAD');
  put(side, 'app.mjs', 'export const WHO = apps;\n'); put(side, 'bench/daily-table.mjs', "throw new Error('edited');\n"); // what is being edited in the working folder
  const run = (args, out) => sh('bash', [path.join(side, 'bench/venice-daily.sh'), ...args], { OUT: out, HANDS: '/nonexistent', VENICE_BASE: 'http://127.0.0.1:65001' }, side);
  {
    const out = path.join(dir, 'd1'), r = await run([good, 'J', 'K'], out);
    assert.equal(r.code, 0, r.out);
    assert.ok(r.out.includes(`commit ${good}, in its own checkout`), r.out);
    assert.equal((r.out.match(/TOTAL venice: the commit named/g) ?? []).length, 6, r.out);
    assert.match(r.out, /the table of the commit named/);
    assert.match(r.out, /errors in the logs \(should be none\):\n {2}none/);
    assert.deepEqual(fs.readdirSync(path.join(out, 'run2')).sort(), ['J.json', 'K.json']);
  }
  { // a task that failed on an error in the code is an error in the logs, with what it was
    const out = path.join(dir, 'd2'), r = await run([bad, 'J'], out);
    assert.match(r.out, /errors in the logs \(should be none\):\n(?: {2}.*run\d-J\.log: 1 task failed \(apps is not defined\)\n){3}/, r.out);
    assert.doesNotMatch(r.out, /errors in the logs \(should be none\):\n {2}none/);
  }
  for (const args of [[], ['J'], ['J', 'K'], ['no-such-commit', 'J']]) { // no commit named: said, and nothing is run
    const out = path.join(dir, 'd3'), r = await run(args, out);
    assert.equal(r.code, 2, r.out); assert.match(r.out, /usage: bash .*venice-daily\.sh <commit> \[sets\]/); assert.match(r.out, /Nothing was run\./);
    assert.ok(!fs.existsSync(out), 'nothing written');
  }
  // both scripts are read whole before they run, so an edit to one during a run changes nothing in it, and both name the errors
  for (const f of ['venice-daily.sh', 'venice-all.sh']) {
    const t = fs.readFileSync(path.join(SIDECAR, 'bench', f), 'utf8');
    assert.match(t, /^main\(\) \{$/m, f); assert.match(t, /^main "\$@"; exit \$\?\n$/m, f); assert.match(t, /log-errors\.sh|"kind":"error"/, f);
  }
  console.log('what the bench says when a run went wrong: passed');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
