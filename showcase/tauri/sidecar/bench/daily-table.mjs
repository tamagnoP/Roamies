// Round 4, step E1: the daily sets (J, K, O) over three runs, task by task.
//   node bench/daily-table.mjs <folder with run1, run2, run3>
// Reads every JSON the bench wrote under the folder and prints one line per task: how many of the runs that answered were
// right, each run's outcome, its reply faults (the most in any run; MINI-1, score.mjs replyFaults) and the sentence.
// The owner, 2026-12-25: a task that failed (an error, a timeout) or that a run has no result for was not answered. The
// table says how many were answered and why the others weren't, and scores the answered ones only. A task "works" when
// every run that answered it is right; how many were answered in every run is said beside it. The faults are counted apart.
import fs from 'node:fs';
import path from 'node:path';
import { RIGHT, replyFaults } from './score.mjs';

const root = process.argv[2];
if (!root) { console.error('usage: node bench/daily-table.mjs <folder>'); process.exit(2); }
const files = [];
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.json')) files.push(p); } };
walk(root);
const rows = new Map(), why = new Map();
for (const f of files.sort()) {
  const result = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of result.rows ?? []) {
    const key = `${r.set}${String(r.k).padStart(2, '0')}`;
    if (!rows.has(key)) rows.set(key, { said: r.said, out: [], faults: 0 });
    rows.get(key).out.push(r.outcome);
    if (r.outcome === 'failed') { const m = String(r.failure?.message ?? 'failed').slice(0, 80); why.set(m, (why.get(m) ?? 0) + 1); }
    rows.get(key).faults = Math.max(rows.get(key).faults, replyFaults(r).length);
  }
}
const RUNS = Math.max(3, ...[...rows.values()].map((r) => r.out.length));
const many = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
let works = 0, faults = 0, answered = 0, right = 0, whole = 0, some = 0;
for (const [key, { said, out, faults: f }] of [...rows].sort()) {
  faults += f;
  const got = out.filter((x) => x !== 'failed'), ok = got.filter((x) => RIGHT.has(x)).length;
  answered += got.length; right += ok;
  if (got.length) some++;
  if (got.length === RUNS) whole++;
  if (got.length && ok === got.length) works++;
  console.log(`${key} ${ok}/${got.length} ${out.join(',').padEnd(42)} faults ${f} ${said}`);
}
if (!answered) console.log('answered: none. There is nothing to score.');
else {
  const all = rows.size * RUNS, gone = all - [...rows.values()].reduce((n, r) => n + r.out.length, 0);
  if (gone) why.set('no result', gone);
  console.log(`answered: ${answered} of ${all} (${many(rows.size, 'task')}, ${many(RUNS, 'run')})${all > answered ? `; not answered: ${all - answered} (${[...why].map(([m, n]) => `${m}: ${n}`).join(', ')})` : ''}`);
  console.log(`right: ${right} of the ${answered} answered`);
  console.log(`works (right in every run that answered): ${works} of ${many(some, 'task')}; answered in all ${RUNS} runs: ${whole}; reply faults ${faults}`);
}
