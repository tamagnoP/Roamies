// The local route's run of the bench sets (local/sets.mjs), shared by the bench (both.mjs, ROUTE=local) and the app's
// rating of a local model (rating.mjs, round 3, item 3, step 2): the local model through the real lite request
// (lite.mjs), the sets' own made-up to-dos and clock, and stand-in tools that change nothing and read nothing of his.
// Moved here unchanged from both.mjs (2026-12-07); the bench's results are the same (109 of 109).
import { ANSWERS, REPLIES, SETS, SHAPES_L } from './local/sets.mjs';
import { ASKS, answerOutcome, extras, judge, judgeLocal, tally } from './score.mjs';
import { addShape, answered as shapeAnswered } from '../shapes.mjs';
import { WRITE_TOOLS, bareAnswer } from '../checks.mjs';
import { understand } from '../meaning.mjs';
import { createAnswers } from '../answers.mjs';
import * as pieces from '../pieces.mjs';
import { smallFill } from '../phrases.mjs';
import { chat as chatOnce } from '../local.mjs';
import { createLiteRunner, liteRequest, liteState } from '../lite.mjs';
import { liveCalls, liveCheck } from '../localserver.mjs';
import { placeDay } from '../calendar.mjs';

export const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // Wednesday 25 November 2026, 14:05, as in the sets
export const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
export const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
// Set L's own to-dos besides these (round 3, item 6), two of them on today's calendar.
export const TODOS_L = [...TODOS, { id: 'e1', title: 'Ethics form' }, { id: 'l4', title: 'Lab inventory' }, { id: 'r2', title: 'Reading list' }, { id: 'a6', title: 'Conference abstract' }, { id: 'q8', title: 'Poster draft' }, { id: 'm9', title: 'Methods outline' }];
export const PLAN_L = [{ title: 'Poster draft', todo: 'q8', start: at(25, 16, 30), minutes: 60 }, { title: 'Methods outline', todo: 'm9', start: at(25, 17, 30), minutes: 30 }];
export const todosFor = (set) => (set === 'L' ? TODOS_L : TODOS);
/** Set L's line: the pairs taught and caught by a shape, and the near misses a shape took. */
export function shapesLine(rows) {
  const at = (ks) => rows.filter((x) => x.set === 'L' && ks.includes(x.k));
  const taught = at(SHAPES_L.teach).filter((x) => x.learned).length, caught = at(SHAPES_L.second).filter((x) => x.byShape), right = caught.filter((x) => x.outcome === 'yesSaved').length;
  return `SHAPES L: taught ${taught} of ${SHAPES_L.teach.length}; caught by a shape ${caught.length} of ${SHAPES_L.second.length} (${right} saved right); near misses a shape took ${at(SHAPES_L.near).filter((x) => x.byShape).length} of ${SHAPES_L.near.length}`;
}
export const PERSONA = { name: 'Jarvis', address: 'sir' };

/** Set Y, the local route: his answer to the app's yes/no question, through answers.mjs as the app wires it. → { yes:
 *  true | false | null (no answer), unclearSaid, waited: the window ran out }. */
export async function answerWith(reply, question) {
  let timeout = null, unclearSaid = false, waited = false;
  const a = createAnswers({ ask: () => new Promise(() => {}), question: (q) => { timeout = q.onTimeout; return { windowed: true, close() {}, unanswered() {}, again() { unclearSaid = true; return true; } }; } });
  const p = a.ask({ placeholder: question, choices: ['Yes', 'No'] }).then((x) => x === 'yes', () => null);
  if (reply.how === 'typed') { if (!a.taken(reply.say)) a.drop(); } else a.heard(reply.say, { handsFree: true, alts: reply.alts ?? [] });
  if (a.open()) { waited = true; timeout?.(); }
  return { yes: await p, unclearSaid, waited };
}
export const fill = smallFill(PERSONA);

/** The local route's run of the sets: the local model at address, through the real lite request, with the stand-in
 *  tools (nothing of his is read or written). names: the sets; tasks: only these (H9, B1); warm: the live check first;
 *  fetchImpl: every request to the server (the app's guarded one); onBody(body): each request's body; log(line): each
 *  row and each set's line; signal: stops between tasks.
 *  Round 3, item 3, step 4: chat(body, signal) and model in place of the server at address (Venice's route, the same
 *  lite request and stand-in tools; route names the rows); stop() → true ends the run before the next task.
 *  more: tools added to the lite set that end the request as an action (bench/venicetools.mjs, TOOLS=actions).
 *  → { model, live, rows, stopped } */
export async function runLocal({ address, names, tasks = new Set(), warm = true, fetchImpl = fetch, onBody = null, log = () => {}, signal = null, chat = null, model: given = null, route = 'local', stop = () => false, more = [] } = {}) {
  const name = 'Office';
  const facts = { open: 14, today: 3, week: 6, overdue: 1, none: 4, plan: [{ title: 'Budget review', todo: 'k3f9', start: at(25, 10), minutes: 60 }, { title: 'Grant report draft', todo: 'p2x7', start: at(25, 15), minutes: 60 }] };
  const DUE = { k3f9: { ms: at(25, 0), dayOnly: true }, p2x7: { ms: at(27, 0), dayOnly: true } };
  const RESULTS = { // the stand-ins of local/run.mjs, unchanged
    remember_commitment: (a) => `Saved as c1${a.due ? `, due ${a.due}` : ''}.`,
    update_commitment: (a) => `${a.id} is now ${a.status ?? 'open'}${a.due ? `, due ${a.due}` : ''}.`,
    list_commitments: () => '1 open to-do with "thesis" in the title:\n- t5: Thesis chapter 2',
    schedule_block: (a) => `"${a.title ?? a.todo}" is on the calendar ${a.date}, ${a.start}${a.end ? ` to ${a.end}` : ''}.`,
    move_block: (a) => `"${facts.plan.find((b) => b.todo === a.todo)?.title ?? a.todo}" is moved to ${a.date ?? 'today'}, ${a.start ?? ''}.`,
    unschedule_block: () => '"Grant report draft" is off the calendar. It is still on the to-do list.',
    show_day: (a) => `${a.date}:\n09:00 to 10:00 (60 min): Lab meeting [m1]`,
    write_note: (a) => `Saved the note "${a.title}".`,
    search_notes: () => 'Found 1 note: "Confocal booking".',
    read_note: () => 'Lab meeting: bring the slides.',
    open: (a) => `Opened ${a.target}.`,
    read_file: (a) => `~/Projects/thesis/${a.path} (96 bytes):\n\nThe segment step splits each image into cells and writes one mask per image.\n\n[End of the file.]`,
    find_files: (a) => `~/Projects/thesis/src/${a.name}`,
  };
  /** The free starts on a day, as the calendar gives them for pieces.mjs: around today's two blocks, 09:00 to 18:00. */
  const free = (dayMs, minutes, n) => {
    const d = new Date(dayMs), at0 = (h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(), busy = d.getDate() === 25 ? facts.plan.map((b) => ({ start: b.start, minutes: b.minutes })) : [], out = [];
    for (let i = 0; i < n; i++) { const { placed } = placeDay([{ minutes }], { from: Math.max(at0(9), Math.ceil(NOW / 900_000) * 900_000), until: at0(18), busy: [...busy, ...out.map((x) => ({ start: x, minutes }))] }); if (!placed.length) break; out.push(placed[0].start); }
    return out;
  };
  const seen = [];
  const tool = (n) => (RESULTS[n] ? { execute: async (a) => { seen.push({ n, a }); return RESULTS[n](a); } } : null);
  const model = given ?? (await (await fetchImpl(`${address}/models`, signal ? { signal } : {})).json())?.data?.[0]?.id;
  if (!model) throw new Error('The local model server lists no model yet.');
  const live = warm && !chat ? await liveCheck({ ...liveCalls(address, fetchImpl), model, name }) : null;
  log(JSON.stringify({ route, model, liveCheck: live }));
  const rows = [];
  let stopped = null;
  const plan0 = facts.plan;
  for (const set of names) {
    const TD = todosFor(set);
    facts.plan = set === 'L' ? [...plan0, ...PLAN_L] : plan0;
    let shapeList = [];
    for (const [k, [said, check]] of SETS[set].entries()) {
      if (tasks.size && !tasks.has(`${set}${k}`)) continue;
      if (signal?.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      if (stop()) { stopped = `${set}${k}`; log(`STOP before ${stopped}: the run's cap of requests`); break; }
      seen.length = 0;
      const t0 = performance.now(), m = understand(said, { fill });
      if (m?.action) {
        const r = { n: `action:${m.action}`, a: {} };
        const row = { route, set, k, said, outcome: judge(set, k, check, { r, code: true }), by: `meaning:${m.by}`, r, ms: Math.round(performance.now() - t0), firstMs: 0, prompt: 0, cached: 0, steps: 0 };
        rows.push(row); log(JSON.stringify(row)); continue;
      }
      // round 2, item 5: code asks for a missing piece before any model; the answer completes his sentence
      const answer = ANSWERS[set]?.[k] ?? null, reply = REPLIES[set]?.[k] ?? null, heard = { asked: 0 };
      const pm = pieces?.missingPiece(said, { items: TD, now: NOW, dayStart: 540, dayEnd: 1080, name: PERSONA.name, free }) ?? null;
      const filled = pm && answer ? pm.fill(pm.parse(answer)) : null;
      if (pm && !filled) {
        const out = { by: 'ask', reply: pm.question, calls: [], usage: [] };
        const { r, outcome, extra } = judgeLocal(set, k, check, { out, ran: [], shownCall: null });
        const row = { route, set, k, said, outcome, extra, by: 'piece', firstMs: 0, ms: Math.round(performance.now() - t0), r, ran: [], piece: pm.question, choices: pm.choices, reply: pm.question, prompt: 0, cached: 0, steps: 0, requests: 0 };
        rows.push(row); log(JSON.stringify(row)); continue;
      }
      const text = filled ?? said;
      const send = async (words, history) => {
        const run = createLiteRunner({ tool, todos: async () => TD, readDaily: async () => { seen.push({ n: 'read_daily', a: {} }); return '## Plan\n- [ ] Budget review'; }, now: () => NOW, said: () => words, planOf: async (d) => (d === 'today' ? facts.plan : []), dueOf: async (id) => DUE[id] ?? null , choose: answer ? async ({ n }) => bareAnswer(answer, n) : null });
        return liteRequest({ chat: (body) => { onBody?.(body); return chat ? chat(body, signal) : chatOnce({ address, body, fetchImpl, signal }); }, run, name, model, said: words, ...(history ? { history } : {}), state: liteState({ name, now: NOW, facts }), now: NOW, items: TD, shapes: set === 'L' ? { list: shapeList, fill, use: true, learn: true, titles: TD.map((t) => t.title), masked: [] } : null, confirm: async ({ question }) => { if (!reply) return null; heard.asked++; heard.question = question; const r = await answerWith(reply, question); heard.unclearSaid = r.unclearSaid; heard.waited = r.waited; heard.yes = r.yes; return r.yes; }, confirmChanges: true, blocked: (id) => facts.plan.some((b) => b.todo === id), hasDue: (id) => !!DUE[id], more });
      };
      let out = await send(text), first = null;
      if (set === 'L') { if (out.learn) shapeList = addShape(shapeList, out.learn, NOW + k); if (out.shape && ['yes', 'no'].includes(out.shape.answer)) shapeList = shapeAnswered(shapeList, out.shape.id, out.shape.answer === 'yes', NOW + k).shapes; }
      // the answer to a question after the model (code's check, or the model's own), as his next request
      if (answer && !filled && !seen.some((x) => WRITE_TOOLS.has(x.n)) && (['ask', 'one'].includes(out.by) || ASKS.test(out.reply ?? ''))) { first = out; out = await send(answer, [{ said: text, reply: out.reply }]); }
      const ms = performance.now() - t0, ran = seen.map((s) => ({ n: s.n, a: s.a })), shownCall = out.shown ? { n: out.shown.tool, a: out.shown.args } : null;
      const judged = judgeLocal(set, k, check, { out, ran, shownCall });
      const { r, extra } = judged;
      const outcome = reply ? answerOutcome(reply.expect, { asked: heard.asked > 0, saved: ran.some((x) => WRITE_TOOLS.has(x.n)), good: ['savedRight', 'shownRight'].includes(judged.outcome), closes: !!reply.closes, waited: !!heard.waited }) : judged.outcome;
      const u = [...(first?.usage ?? []), ...out.usage].filter(Boolean);
      const row = { route, set, k, said, outcome, extra, by: out.by, firstMs: Math.round((first ?? out).firstMs ?? 0), ms: Math.round(ms), r, ran, shown: out.shown?.question, shownCall, modelCalls: [...(first?.calls ?? []), ...out.calls].map((c) => ({ n: c.name, a: c.args, ...(c.notRun ? { notRun: true } : {}) })), action: out.action ?? null, reply: out.reply, prompt: u[0]?.prompt_tokens, cached: u[0]?.prompt_tokens_details?.cached_tokens, outs: u.map((x) => x.completion_tokens), steps: (first?.usage.length ?? 0) + out.usage.length, requests: [first, out].filter((o) => o?.usage.length > 0).length, ...(pm ? { piece: pm.question, answered: text } : {}), ...(first ? { firstReply: first.reply } : {}), ...(reply ? { reply: out.reply, answer: reply, asked: heard.question ?? null, answeredYes: heard.yes ?? null, unclearSaid: !!heard.unclearSaid, judged: judged.outcome } : {}), ...(set === 'L' ? { learned: !!out.learn, byShape: out.shape?.answer ?? null } : {}) };
      rows.push(row); log(JSON.stringify(row));
    }
    const mine = rows.filter((x) => x.set === set);
    log(`SET ${set} ${route}: ${JSON.stringify(tally(mine))} of ${mine.length}; extra calls ${extras(mine)}`);
    if (set === 'L') log(shapesLine(rows));
    if (stopped) break;
  }
  facts.plan = plan0;
  return { model, live, rows, stopped };
}
