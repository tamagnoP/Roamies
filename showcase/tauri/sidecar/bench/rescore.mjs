// A saved run of bench/both.mjs judged again with today's checks (local/sets.mjs) and rules (score.mjs), with no
// request to any model: node bench/rescore.mjs <run.json>... [OUT=<file.json> writes the run with its new outcomes]
// Prints each set's tally before and after, and every task whose outcome changed. A task the saved run can't be judged
// again from keeps its outcome, and is listed: a task taken by code in a run saved before the call judged was kept
// (row.r), and on the local route a change shown for a yes in such a run (its arguments weren't kept).
import fs from 'node:fs';
import { SETS } from './local/sets.mjs';
import { extras, judge, judgeClaude, judgeLocal, tally } from './score.mjs';

export function rescore(run) {
  const kept = [];
  const rows = run.rows.map((x) => {
    const check = SETS[x.set][x.k][1];
    let outcome = x.outcome, extra = x.extra ?? 0;
    if (x.route === 'claude') {
      if (x.by !== 'model') { if (x.r) outcome = judge(x.set, x.k, check, { r: x.r, code: true }); else kept.push(`${x.set}${x.k}`); }
      else ({ outcome, extra } = judgeClaude(x.set, x.k, check, { calls: x.calls, asks: x.asks ?? [], reply: x.reply ?? '', text: ['U', 'V', 'O', 'C', 'H', 'T'].includes(x.set) ? x.reply ?? '' : null }));
    } else if (String(x.by).startsWith('meaning:')) {
      if (x.r) outcome = judge(x.set, x.k, check, { r: x.r, code: true }); else kept.push(`${x.set}${x.k}`);
    } else if ((x.shown && !x.shownCall) || (x.by === 'action' && !x.r)) kept.push(`${x.set}${x.k}`);
    else ({ outcome, extra } = judgeLocal(x.set, x.k, check, { out: { by: x.by, reply: x.reply ?? '', calls: (x.modelCalls ?? x.ran).map((c) => ({ name: c.n, args: c.a })), action: x.action ?? null }, ran: x.ran, shownCall: x.shownCall ?? null }));
    return { ...x, outcome, extra, was: x.outcome };
  });
  return { ...run, rows, kept };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = [];
  for (const f of process.argv.slice(2)) {
    const run = rescore(JSON.parse(fs.readFileSync(f, 'utf8')));
    all.push(...run.rows);
    console.log(`${f}${run.kept.length ? ` (kept as saved: ${run.kept.join(', ')})` : ''}`);
    for (const set of [...new Set(run.rows.map((x) => x.set))]) {
      const mine = run.rows.filter((x) => x.set === set);
      console.log(`  SET ${set}: ${JSON.stringify(tally(mine.map((x) => ({ outcome: x.was }))))} → ${JSON.stringify(tally(mine))}; extra calls ${extras(mine)}`);
    }
    for (const x of run.rows.filter((r) => r.outcome !== r.was)) console.log(`  ${x.set}${x.k} ${x.was} → ${x.outcome}: ${x.said}`);
    if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(run, null, 2));
  }
  console.log(`TOTAL: ${JSON.stringify(tally(all.map((x) => ({ outcome: x.was }))))} → ${JSON.stringify(tally(all))}; extra calls ${extras(all)}`);
}
