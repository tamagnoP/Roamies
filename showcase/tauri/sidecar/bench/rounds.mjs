// The standard way to compare variants on the local route (the owner, 2026-12-04): independent rounds, each running
// every variant once, in a shuffled order, with no warm-up. Ten runs of one variant in a row are not ten samples: the
// model server's prompt cache makes such a block one answer repeated (H9, 2026-12-04: the same code 10 of 10 right in one
// block, 0 of 10 in the next).
//   node bench/rounds.mjs <spec.json> [port]
// spec: { "tasks": ["H9"], "rounds": 10, "seed": 20261204, "out": "/tmp/rounds",
//         "variants": { "before": { "dir": "<a sidecar folder>", "env": { "FACTS": "1" } }, "now": { "dir": "…" } } }
// A variant is a sidecar folder (a worktree with the change) and the environment its runs get; each run is one
// `node <dir>/bench/both.mjs <port>` with ROUTE=local, WARM=0 and TASKS. The model server must be up. Per variant and
// task: the right answers of the rounds (score.mjs's RIGHT) and each run's outcome; `<out>/rounds.json` keeps the orders.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RIGHT } from './score.mjs';

/** A seeded shuffle (mulberry32), so the orders can be made again. */
export function orders(names, rounds, seed) {
  let a = seed >>> 0;
  const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Array.from({ length: rounds }, () => {
    const o = names.slice();
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), port = process.argv[3] || '8099';
  const names = Object.keys(spec.variants), out = spec.out || '/tmp/rounds', tasks = spec.tasks;
  const plan = orders(names, spec.rounds ?? 10, spec.seed ?? 1);
  fs.mkdirSync(out, { recursive: true });
  const runs = [];
  for (const [i, order] of plan.entries()) {
    for (const v of order) {
      const { dir, env = {} } = spec.variants[v], to = path.join(out, `${i + 1}-${v}`);
      fs.rmSync(to, { recursive: true, force: true });
      const log = execFileSync(process.execPath, [path.join(dir, 'bench', 'both.mjs'), port], { cwd: dir, env: { ...process.env, ...env, ROUTE: 'local', WARM: '0', TASKS: tasks.join(','), OUT: to }, maxBuffer: 1 << 26 }).toString();
      fs.writeFileSync(`${to}.log`, log);
      const file = fs.readdirSync(to).find((f) => f.endsWith('.json'));
      for (const r of JSON.parse(fs.readFileSync(path.join(to, file), 'utf8')).rows) runs.push({ round: i + 1, variant: v, task: `${r.set}${r.k}`, outcome: r.outcome });
      console.log(`round ${i + 1} ${v}: ${runs.filter((r) => r.round === i + 1 && r.variant === v).map((r) => `${r.task} ${r.outcome}`).join(', ')}`);
    }
  }
  const table = Object.fromEntries(names.map((v) => [v, Object.fromEntries(tasks.map((t) => {
    const mine = runs.filter((r) => r.variant === v && r.task === t);
    return [t, { right: mine.filter((r) => RIGHT.has(r.outcome)).length, of: mine.length, outcomes: mine.map((r) => r.outcome) }];
  }))]));
  fs.writeFileSync(path.join(out, 'rounds.json'), `${JSON.stringify({ spec, orders: plan, runs, table }, null, 2)}\n`);
  for (const v of names) console.log(`${v}: ${tasks.map((t) => `${t} ${table[v][t].right} of ${table[v][t].of}`).join(', ')}`);
}
