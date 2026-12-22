// Round 4, step E1: the daily sets (J, K, O) over three runs, task by task.
//   node bench/daily-table.mjs <folder with run1, run2, run3>
// Reads every JSON the bench wrote under the folder and prints one line per task: how many of the runs were right,
// each run's outcome, its reply faults (the most in any run; MINI-1, score.mjs replyFaults) and the sentence. A task is
// "works" only at 3 of 3. The faults are counted apart from it.
import fs from 'node:fs';
import path from 'node:path';
import { RIGHT, replyFaults } from './score.mjs';

const root = process.argv[2];
if (!root) { console.error('usage: node bench/daily-table.mjs <folder>'); process.exit(2); }
const files = [];
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.json')) files.push(p); } };
walk(root);
const rows = new Map();
for (const f of files.sort()) {
  const result = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of result.rows ?? []) {
    const key = `${r.set}${String(r.k).padStart(2, '0')}`;
    if (!rows.has(key)) rows.set(key, { said: r.said, out: [], faults: 0 });
    rows.get(key).out.push(r.outcome);
    rows.get(key).faults = Math.max(rows.get(key).faults, replyFaults(r).length);
  }
}
let works = 0, faults = 0;
for (const [key, { said, out, faults: f }] of [...rows].sort()) {
  faults += f;
  const ok = out.filter((x) => RIGHT.has(x)).length;
  if (ok === out.length && out.length >= 3) works++;
  console.log(`${key} ${ok}/${out.length} ${out.join(',').padEnd(42)} faults ${f} ${said}`);
}
console.log(`works (right in every run): ${works} of ${rows.size}; reply faults ${faults}`);
