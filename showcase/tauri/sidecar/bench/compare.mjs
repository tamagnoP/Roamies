// The owner, 2026-12-11: one bench for every model, compared task by task. Two folders of bench/both.mjs results
// (before and after), each any number of runs on one route:
//   node bench/compare.mjs <before folder> <after folder>
// Prints the model each side ran on (and where its name came from), the requests, then per set the tasks, how many are
// right (score.mjs RIGHT) and failed on each side, and the median time to the first word of the tasks that reached a
// model (firstMs above 0); then every task whose outcome is right on one side and not on the other. A task run more
// than once on a side (a set in two runs) is right on that side only when every run of it is. Exit 0.
// The owner, 2026-12-25: with no results on a side the comparison was not made: said, nothing is called unchanged, exit 3.
// MINI-1 (the owner, 2026-12-22, his answer 2): the reply faults (score.mjs replyFaults), apart from the score: per set,
// before and after (a task's count is its most in any run), and every task with more of them after (worse).
// The living table, step 2: code's score and the model's, and the tasks that moved from one to the other.
// Step 4 (2026-12-27): a task whose sentence is another on the two sides is named apart, not compared.
// The living table, step 1 (the owner, 2026-12-25): then the wrong changes made with no yes, on each side (score.mjs wrongChange).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RIGHT, asksModel, replyFaults, wrongChange } from './score.mjs';

/** The results in a folder (the JSON files both.mjs writes). */
export const readRuns = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).filter((r) => Array.isArray(r?.rows));

const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** One side: its models, requests, and each task's outcomes and first-word times. */
export function side(runs) {
  const tasks = new Map();
  for (const run of runs) for (const r of run.rows) {
    const key = `${r.set}${r.k}`, t = tasks.get(key) ?? { set: r.set, k: r.k, outcomes: [], firstMs: [], faults: 0, faultRules: [], wrong: false, model: false, said: null };
    t.outcomes.push(r.outcome); t.said ??= r.said ?? null;
    if (wrongChange(r)) t.wrong = true;
    if (asksModel(r)) t.model = true;
    const f = replyFaults(r);
    if (f.length > t.faults) { t.faults = f.length; t.faultRules = f.map((x) => x.rule); }
    if (Number(r.firstMs) > 0) t.firstMs.push(Number(r.firstMs));
    tasks.set(key, t);
  }
  const models = [...new Set(runs.map((r) => `${r.model ?? 'unknown'}${r.modelFrom ? ` (${r.modelFrom})` : ' (not named by the run)'}`))];
  const requests = runs.reduce((a, r) => a + (Number(r.requests) || r.rows.reduce((b, x) => b + (Number(x.requests) || 0), 0)), 0);
  return { tasks, models, requests, routes: [...new Set(runs.map((r) => r.route))] };
}

const right = (t) => !!t && t.outcomes.length > 0 && t.outcomes.every((o) => RIGHT.has(o));
const SET_ORDER = (a, b) => a.localeCompare(b);

/** The comparison: per set and the tasks that changed. */
export function compare(before, after) {
  const sets = [...new Set([...before.tasks.values(), ...after.tasks.values()].map((t) => t.set))].sort(SET_ORDER);
  const per = sets.map((set) => {
    const of = (s) => [...s.tasks.values()].filter((t) => t.set === set);
    const b = of(before), a = of(after);
    return {
      set, tasks: { before: b.length, after: a.length },
      right: { before: b.filter(right).length, after: a.filter(right).length },
      failed: { before: b.filter((t) => t.outcomes.includes('failed')).length, after: a.filter((t) => t.outcomes.includes('failed')).length },
      firstMs: { before: median(b.flatMap((t) => t.firstMs)), after: median(a.flatMap((t) => t.firstMs)) },
      faults: { before: b.reduce((n, t) => n + t.faults, 0), after: a.reduce((n, t) => n + t.faults, 0) },
    };
  });
  const keys = [...new Set([...before.tasks.keys(), ...after.tasks.keys()])].sort((x, y) => SET_ORDER(x[0], y[0]) || Number(x.slice(1)) - Number(y.slice(1)));
  // step 4: a task that has another sentence now is another task: counted on its side, never called changed, better or worse
  const other = keys.filter((k) => { const [b, a] = [before.tasks.get(k), after.tasks.get(k)]; return b?.said && a?.said && b.said !== a.said; }), same = keys.filter((k) => !other.includes(k));
  const reworded = { tasks: other, right: { before: other.filter((k) => right(before.tasks.get(k))).length, after: other.filter((k) => right(after.tasks.get(k))).length } };
  const changed = same.map((key) => ({ key, b: before.tasks.get(key), a: after.tasks.get(key) })).filter(({ b, a }) => b && a && right(b) !== right(a))
    .map(({ key, b, a }) => ({ task: key, was: b.outcomes.join('/'), now: a.outcomes.join('/'), worse: right(b) && !right(a) }));
  const missing = keys.filter((k) => !before.tasks.has(k) || !after.tasks.has(k));
  const faulted = same.map((key) => ({ key, b: before.tasks.get(key), a: after.tasks.get(key) })).filter(({ b, a }) => b && a && b.faults !== a.faults)
    .map(({ key, b, a }) => ({ task: key, was: b.faults, now: a.faults, rules: a.faultRules.length ? a.faultRules : b.faultRules, worse: a.faults > b.faults }));
  const wrong = { before: keys.filter((k) => before.tasks.get(k)?.wrong), after: keys.filter((k) => after.tasks.get(k)?.wrong) };
  // the living table, step 2: code's tasks and the model's, apart (score.mjs twoScores), and those that moved
  const two = (s) => { const of = (list) => ({ right: list.filter(right).length, of: list.length }), ts = [...s.tasks.values()]; return { code: of(ts.filter((t) => !t.model)), model: of(ts.filter((t) => t.model)) }; };
  const moved = same.filter((k) => before.tasks.has(k) && after.tasks.has(k) && before.tasks.get(k).model !== after.tasks.get(k).model);
  const scores = { before: two(before), after: two(after), toCode: moved.filter((k) => !after.tasks.get(k).model), toModel: moved.filter((k) => after.tasks.get(k).model) };
  const all = (s) => median([...s.tasks.values()].flatMap((t) => t.firstMs));
  return { per, changed, reworded, missing, faulted, wrong, scores, firstMs: { before: all(before), after: all(after) } };
}

const s1 = (ms) => (ms == null ? '-' : (ms / 1000).toFixed(1));
/** The printed report. */
export function report(before, after, c = compare(before, after)) {
  const out = [`before: ${before.routes.join(', ')}; ${before.models.join('; ')}; ${before.requests} requests`, `after: ${after.routes.join(', ')}; ${after.models.join('; ')}; ${after.requests} requests`, '',
    '| Set | Tasks | Right before | Right after | Failed before | Failed after | First word before (s, median) | First word after (s, median) | Reply faults before | Reply faults after |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const p of c.per) out.push(`| ${p.set} | ${p.tasks.before === p.tasks.after ? p.tasks.after : `${p.tasks.before} / ${p.tasks.after}`} | ${p.right.before} | ${p.right.after} | ${p.failed.before} | ${p.failed.after} | ${s1(p.firstMs.before)} | ${s1(p.firstMs.after)} | ${p.faults.before} | ${p.faults.after} |`);
  const sum = (f) => c.per.reduce((a, p) => a + f(p), 0);
  out.push(`| All | ${sum((p) => p.tasks.after)} | ${sum((p) => p.right.before)} | ${sum((p) => p.right.after)} | ${sum((p) => p.failed.before)} | ${sum((p) => p.failed.after)} | ${s1(c.firstMs.before)} | ${s1(c.firstMs.after)} | ${sum((p) => p.faults.before)} | ${sum((p) => p.faults.after)} |`, '');
  const n2 = (x) => `${x.right} of ${x.of}`;
  out.push(`Code's score: ${n2(c.scores.before.code)} before, ${n2(c.scores.after.code)} after`, `The model's score: ${n2(c.scores.before.model)} before, ${n2(c.scores.after.model)} after`);
  const none = [['before', before], ['after', after]].filter(([, s]) => !s.tasks.size).map(([n]) => n);
  if (none.length) { out.push(`THE COMPARISON WAS NOT MADE: ${none.length === 2 ? 'neither side has any results' : `the ${none[0]} side has no results`}. Nothing can be said about what changed.`); return out.join('\n'); }
  out.push(`From the model to code: ${c.scores.toCode.join(', ') || 'none'}`, `From code to the model: ${c.scores.toModel.join(', ') || 'none'}`);
  out.push(c.changed.length ? 'Tasks that changed:' : 'Tasks that changed: none');
  for (const x of c.changed) out.push(`- ${x.task}: ${x.was} -> ${x.now} (${x.worse ? 'worse' : 'better'})`);
  if (c.reworded.tasks.length) out.push(`Another sentence now, so not compared: ${c.reworded.tasks.join(', ')} (${c.reworded.tasks.length}; right ${c.reworded.right.before} before, ${c.reworded.right.after} after)`);
  if (c.missing.length) out.push(`Run on one side only: ${c.missing.join(', ')}`);
  out.push(`Worse: ${c.changed.filter((x) => x.worse).map((x) => x.task).join(', ') || 'none'}`);
  out.push(c.faulted.length ? 'Reply faults that changed:' : 'Reply faults that changed: none');
  for (const x of c.faulted) out.push(`- ${x.task}: ${x.was} -> ${x.now} (${x.rules.join(', ')}; ${x.worse ? 'worse' : 'better'})`);
  out.push(`Worse on reply faults: ${c.faulted.filter((x) => x.worse).map((x) => x.task).join(', ') || 'none'}`);
  const alone = c.missing.length, both = c.per.length ? new Set([...before.tasks.keys(), ...after.tasks.keys()]).size - alone : 0;
  if (alone) for (const [i, l] of out.entries()) if (/^Worse(?: on reply faults)?: /.test(l)) out[i] = `${l} (of the ${both} task${both === 1 ? '' : 's'} run on both sides; ${alone} ${alone === 1 ? 'was' : 'were'} not compared)`;
  const list = (ks) => `${ks.length}${ks.length ? ` (${ks.join(', ')})` : ''}`;
  out.push(`Wrong changes with no yes: ${list(c.wrong.before)} before, ${list(c.wrong.after)} after`);
  return out.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [b, a] = process.argv.slice(2);
  if (!b || !a) { console.error('node bench/compare.mjs <before folder> <after folder>'); process.exit(2); }
  const [before, after] = [side(readRuns(b)), side(readRuns(a))];
  console.log(report(before, after));
  if (!before.tasks.size || !after.tasks.size) process.exitCode = 3;
}
