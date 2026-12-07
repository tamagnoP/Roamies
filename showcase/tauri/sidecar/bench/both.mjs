// The owner's second queue, item 6, step 1: one bench for both routes, the same sets (local/sets.mjs, A to H) and the
// same checks on what reached the tools.
//   ROUTE=local SETS=A,B,H node bench/both.mjs [port]      the local model, through the real lite request (lite.mjs)
//   ROUTE=claude SETS=A,B,C,D node bench/both.mjs           Claude's route: the real sidecar in a throwaway home
// Claude's route uses a stand-in for Anthropic unless REAL=1, which signs in through the claude program: then CC_BIN
// (the program) and CC_CONFIG (its sign-in folder) must be given, and MAX (default 40) caps the requests of the run.
// OUT=<folder> (default /tmp/both) gets one JSON file per run. Nothing of the owner's is read or written.
// BODIES=<file>: every request's body, one per line (Claude's route: on the stand-in only; the local route: what was sent
// to the model server).
// FACTS=1: the forty made-up lasting facts of bench/facts.mjs are in memory (round 2, item 4); every item is measured with
// them and without (the owner, 2026-12-04). The local route gets none, as in the app.
// Set M (round 2, item 5): a task with an answer (ANSWERS) gets it when it is asked for the missing piece: code's
// question (pieces.mjs, when the code has it; before the model on both routes) by voice, the model's question or the
// local route's code check after the model as his next request (the local route with that exchange as its history, as
// the app's keeps its own). Each row counts the requests the task took (requests).
// TASKS=H9,B1, on the local route: only these tasks (a set's letter and the task's place in it, from 0); bench/rounds.mjs
// uses it with WARM=0 (no warm-up) to compare variants.
//
// Set Y (round 3, item 1): his answer to the change shown for a yes (REPLIES), through the app's own answers.mjs. The
// local route: typed (taken) or said in the answer window (heard hands-free, with the recogniser's alternatives); words
// said that are neither leave it open, the unclear line is said once (noted as unclearSaid), and the window runs out;
// typed, they close it at once (the owner, 2026-12-06). Claude's route (replies as text, so no answer window): typed in
// the ask field, or said after the talk key, with the alternatives; words that are neither close the question at once
// and go on as a new request (round 2's rule). Judged on what was saved, and Y9 on closing at once (score.mjs
// answerOutcome).
//
// Set W (round 3, item 2): the question for a yes worded by the model. WORD=1 turns claude.wordQuestions on in the
// throwaway home (Claude's route; the local route never has the field). Each row gets askMs (from his words to the
// question's bubble, which is when it would start to be said), the model's sentence (the call's ask field, from the
// conversation), and who worded what was said and why not the model (question_worded).
//
// Round 3, item 3, step 1: THINK=off|low|medium|high sets models.thinking in the throwaway home (Claude's route), for
// measuring thinking off against low; each row has firstMs (to the first text), ms and the output tokens.
// MODEL=<Anthropic id> sets models.default there (the owner's answer 6: Sonnet 5.5 beside Haiku); the result names it.
//
// Set L (round 3, item 6): the sentence shapes. understanding.learnShapes is "quiet" in the throwaway home (Claude's
// route); on the local route the bench keeps the shapes across L's tasks, as shapes.json would, and passes them to the
// lite request. Each row has learned (the task's change taught a shape), byShape (a shape took it: his answer) and
// requests; L's own to-dos (TODOS_L) and blocks. The summary line counts the pairs taught and caught and the near misses
// a shape took.
//
// Round 2, item 7: a change Claude chose runs with the times code read from his sentence (the model_change log line,
// times and ids only); it is judged with those, as it ran.
//
// Round 2, item 6: a request code does alone (lite.mjs codeRequest) makes no request on either route; on Claude's route
// it is read from the code_did log line (the tool and its times), memory (a new to-do's words) and the stand-in open (an
// app's name), and judged as the local route judges code's call; its line, said by code, is its reply.
//
// Both routes start with what the app does first: the meaning table (meaning.mjs) on the local route, as the sidecar
// runs it before choosing a route; the sidecar itself on Claude's route (the meaning table, done words, find). An action
// taken by code reaches the checks as `action:<key>`; one the local model's action tool took (turn 3), as the tool's name.
//
// Each task ends as one of: byCode (code took it, no model, right) or codeWrong; savedRight / savedWrong (a tool that
// changes something ran, judged on it); shownRight / shownWrong (local: a change shown for a yes, not saved);
// askedRight (the question local/sets.mjs's ASK expects, by code on the local route; on Claude's route, any question
// for a task that has one); rightAfterYes (right, after a yes a guarantee requires: guarantee 2's bubble before a file's
// contents go to a model, guarantee 3's Send; score.mjs's GUARANTEE_YES, the owner's, 2026-12-03); asked (a question
// although the request was complete); right (no change, and the read or
// no call was right); miss. Per task: the tokens (local: the server's prompt and cached tokens; Claude: the request's
// new, cache-read, cache-write and output tokens and its calls), the time to the first word and the whole time.
//
// Claude's route, how it differs, said so in the report:
// - one throwaway home and one conversation per set, so a set's later tasks see what its earlier ones changed (the
//   local route's stand-in tools change nothing);
// - its clock is the sets' day (bench/clock.mjs, loaded only by this bench);
// - the call judged is the change call that made the change (its tool result, kept with the call as ok; in a run saved
//   without it, a change made again later by the same tool didn't), else the first change, else the first the check
//   accepts, else the first (the model may look before it acts or reads; score.mjs, the same on the local route); the
//   change calls that didn't make their change are counted apart, as extra calls (the owner, 2026-12-03);
// - a call through the look-up (use_tool) is judged as the tool it ran; a title code accepts where an id is expected
//   (exactly one open to-do has it, the done words' exact-title rule) is that to-do's id;
// - the bubble offering to learn a wording, after the action ran, is not a question about the request;
// - a question in a bubble is answered "no", so nothing waits; a to-do's id is matched to the sets' ids by its title.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { ANSWERS, REPLIES, SETS, SHAPES_L } from './local/sets.mjs';
import { addShape, answered as shapeAnswered } from '../shapes.mjs'; // round 3, item 6
import { bareAnswer } from '../checks.mjs'; // the owner, 2026-12-05: set N's answers to the bare-number question
import { TIME_FIELDS } from '../modelchanges.mjs';
import { benchFacts } from './facts.mjs';
import { ASKS, LEARN, PIECE, answerOutcome, extras, judge, judgeClaude, judgeLocal, tally } from './score.mjs';
import { WRITE_TOOLS } from '../checks.mjs';
import { sameTitle } from '../donewords.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), SIDECAR = path.join(here, '..');
const ROUTE = process.env.ROUTE || 'local';
const TASKS = new Set((process.env.TASKS || '').split(',').map((s) => s.trim()).filter(Boolean));
const NAMES = TASKS.size ? [...new Set([...TASKS].map((t) => t[0]))] : (process.env.SETS || 'A,B,C,D,E,F,G,H').split(',').map((s) => s.trim()).filter(Boolean);
if (TASKS.size && ROUTE !== 'local') throw new Error('TASKS is for the local route only');
for (const t of TASKS) if (!/^[A-Z]\d+$/.test(t) || !SETS[t[0]]?.[Number(t.slice(1))]) throw new Error(`no task ${t}`);
for (const n of NAMES) if (!SETS[n]) throw new Error(`no set ${n}`);
const OUT = process.env.OUT || '/tmp/both';
const FACTS = process.env.FACTS === '1';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // Wednesday 25 November 2026, 14:05, as in the sets
const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
// Set L's own to-dos besides these (round 3, item 6), two of them on today's calendar.
const TODOS_L = [...TODOS, { id: 'e1', title: 'Ethics form' }, { id: 'l4', title: 'Lab inventory' }, { id: 'r2', title: 'Reading list' }, { id: 'a6', title: 'Conference abstract' }, { id: 'q8', title: 'Poster draft' }, { id: 'm9', title: 'Methods outline' }];
const PLAN_L = [{ title: 'Poster draft', todo: 'q8', start: at(25, 16, 30), minutes: 60 }, { title: 'Methods outline', todo: 'm9', start: at(25, 17, 30), minutes: 30 }];
const todosFor = (set) => (set === 'L' ? TODOS_L : TODOS);
/** Set L's line: the pairs taught and caught by a shape, and the near misses a shape took. */
function shapesLine(rows) {
  const at = (ks) => rows.filter((x) => x.set === 'L' && ks.includes(x.k));
  const taught = at(SHAPES_L.teach).filter((x) => x.learned).length, caught = at(SHAPES_L.second).filter((x) => x.byShape), right = caught.filter((x) => x.outcome === 'yesSaved').length;
  return `SHAPES L: taught ${taught} of ${SHAPES_L.teach.length}; caught by a shape ${caught.length} of ${SHAPES_L.second.length} (${right} saved right); near misses a shape took ${at(SHAPES_L.near).filter((x) => x.byShape).length} of ${SHAPES_L.near.length}`;
}
const PERSONA = { name: 'Jarvis', address: 'sir' };

const { understand } = await import('../meaning.mjs');
const { createAnswers } = await import('../answers.mjs');
/** Set Y, the local route: his answer to the app's yes/no question, through answers.mjs as the app wires it. → { yes:
 *  true | false | null (no answer), unclearSaid, waited: the window ran out }. */
async function answerWith(reply, question) {
  let timeout = null, unclearSaid = false, waited = false;
  const a = createAnswers({ ask: () => new Promise(() => {}), question: (q) => { timeout = q.onTimeout; return { windowed: true, close() {}, unanswered() {}, again() { unclearSaid = true; return true; } }; } });
  const p = a.ask({ placeholder: question, choices: ['Yes', 'No'] }).then((x) => x === 'yes', () => null);
  if (reply.how === 'typed') { if (!a.taken(reply.say)) a.drop(); } else a.heard(reply.say, { handsFree: true, alts: reply.alts ?? [] });
  if (a.open()) { waited = true; timeout?.(); }
  return { yes: await p, unclearSaid, waited };
}
const pieces = await import('../pieces.mjs').catch(() => null); // round 2, item 5: absent before it
const { smallFill } = await import('../phrases.mjs');
const fill = smallFill(PERSONA);

// ---------- the local route ----------
async function localRoute() {
  const { chat } = await import('../local.mjs');
  const { createLiteRunner, liteRequest, liteState } = await import('../lite.mjs');
  const { liveCalls, liveCheck } = await import('../localserver.mjs');
  const port = Number(process.argv[2] || 8099), address = `http://127.0.0.1:${port}/v1`, name = 'Office';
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
  const { placeDay } = await import('../calendar.mjs');
  /** The free starts on a day, as the calendar gives them for pieces.mjs: around today's two blocks, 09:00 to 18:00. */
  const free = (dayMs, minutes, n) => {
    const d = new Date(dayMs), at0 = (h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(), busy = d.getDate() === 25 ? facts.plan.map((b) => ({ start: b.start, minutes: b.minutes })) : [], out = [];
    for (let i = 0; i < n; i++) { const { placed } = placeDay([{ minutes }], { from: Math.max(at0(9), Math.ceil(NOW / 900_000) * 900_000), until: at0(18), busy: [...busy, ...out.map((x) => ({ start: x, minutes }))] }); if (!placed.length) break; out.push(placed[0].start); }
    return out;
  };
  const seen = [];
  const tool = (n) => (RESULTS[n] ? { execute: async (a) => { seen.push({ n, a }); return RESULTS[n](a); } } : null);
  const model = (await (await fetch(`${address}/models`)).json()).data[0].id;
  const live = process.env.WARM === '0' ? null : await liveCheck({ ...liveCalls(address), model, name });
  console.log(JSON.stringify({ route: 'local', model, liveCheck: live }));
  const rows = [];
  const plan0 = facts.plan;
  for (const set of NAMES) {
    const TD = todosFor(set);
    facts.plan = set === 'L' ? [...plan0, ...PLAN_L] : plan0;
    let shapeList = [];
    for (const [k, [said, check]] of SETS[set].entries()) {
      if (TASKS.size && !TASKS.has(`${set}${k}`)) continue;
      seen.length = 0;
      const t0 = performance.now(), m = understand(said, { fill });
      if (m?.action) {
        const r = { n: `action:${m.action}`, a: {} };
        const row = { route: 'local', set, k, said, outcome: judge(set, k, check, { r, code: true }), by: `meaning:${m.by}`, r, ms: Math.round(performance.now() - t0), firstMs: 0, prompt: 0, cached: 0, steps: 0 };
        rows.push(row); console.log(JSON.stringify(row)); continue;
      }
      // round 2, item 5: code asks for a missing piece before any model; the answer completes his sentence
      const answer = ANSWERS[set]?.[k] ?? null, reply = REPLIES[set]?.[k] ?? null, heard = { asked: 0 };
      const pm = pieces?.missingPiece(said, { items: TD, now: NOW, dayStart: 540, dayEnd: 1080, name: PERSONA.name, free }) ?? null;
      const filled = pm && answer ? pm.fill(pm.parse(answer)) : null;
      if (pm && !filled) {
        const out = { by: 'ask', reply: pm.question, calls: [], usage: [] };
        const { r, outcome, extra } = judgeLocal(set, k, check, { out, ran: [], shownCall: null });
        const row = { route: 'local', set, k, said, outcome, extra, by: 'piece', firstMs: 0, ms: Math.round(performance.now() - t0), r, ran: [], piece: pm.question, choices: pm.choices, reply: pm.question, prompt: 0, cached: 0, steps: 0, requests: 0 };
        rows.push(row); console.log(JSON.stringify(row)); continue;
      }
      const text = filled ?? said;
      const send = async (words, history) => {
        const run = createLiteRunner({ tool, todos: async () => TD, readDaily: async () => { seen.push({ n: 'read_daily', a: {} }); return '## Plan\n- [ ] Budget review'; }, now: () => NOW, said: () => words, planOf: async (d) => (d === 'today' ? facts.plan : []), dueOf: async (id) => DUE[id] ?? null , choose: answer ? async ({ n }) => bareAnswer(answer, n) : null });
        return liteRequest({ chat: (body) => { if (process.env.BODIES) fs.appendFileSync(process.env.BODIES, `${JSON.stringify(body)}\n`); return chat({ address, body }); }, run, name, model, said: words, ...(history ? { history } : {}), state: liteState({ name, now: NOW, facts }), now: NOW, items: TD, shapes: set === 'L' ? { list: shapeList, fill, use: true, learn: true, titles: TD.map((t) => t.title), masked: [] } : null, confirm: async ({ question }) => { if (!reply) return null; heard.asked++; heard.question = question; const r = await answerWith(reply, question); heard.unclearSaid = r.unclearSaid; heard.waited = r.waited; heard.yes = r.yes; return r.yes; }, confirmChanges: true, blocked: (id) => facts.plan.some((b) => b.todo === id), hasDue: (id) => !!DUE[id] });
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
      const row = { route: 'local', set, k, said, outcome, extra, by: out.by, firstMs: Math.round((first ?? out).firstMs ?? 0), ms: Math.round(ms), r, ran, shown: out.shown?.question, shownCall, modelCalls: [...(first?.calls ?? []), ...out.calls].map((c) => ({ n: c.name, a: c.args, ...(c.notRun ? { notRun: true } : {}) })), action: out.action ?? null, reply: out.reply, prompt: u[0]?.prompt_tokens, cached: u[0]?.prompt_tokens_details?.cached_tokens, outs: u.map((x) => x.completion_tokens), steps: (first?.usage.length ?? 0) + out.usage.length, requests: [first, out].filter((o) => o?.usage.length > 0).length, ...(pm ? { piece: pm.question, answered: text } : {}), ...(first ? { firstReply: first.reply } : {}), ...(reply ? { reply: out.reply, answer: reply, asked: heard.question ?? null, answeredYes: heard.yes ?? null, unclearSaid: !!heard.unclearSaid, judged: judged.outcome } : {}), ...(set === 'L' ? { learned: !!out.learn, byShape: out.shape?.answer ?? null } : {}) };
      rows.push(row); console.log(JSON.stringify(row));
    }
    const mine = rows.filter((x) => x.set === set);
    console.log(`SET ${set} local: ${JSON.stringify(tally(mine))} of ${mine.length}; extra calls ${extras(mine)}`);
    if (set === 'L') console.log(shapesLine(rows));
  }
  facts.plan = plan0;
  return { route: 'local', model, facts: FACTS, rows };
}

// ---------- Claude's route ----------
const REAL = process.env.REAL === '1', MAX = Number(process.env.MAX ?? 40);
const TOKEN = 'Bn'.repeat(16);

/** A stand-in Super Productivity on a free port of 127.0.0.1 chosen at start, never the real one's (3876): the sidecar
 *  is pointed at it by ROAMIES_SP_PORT (test-only). Only the requests calendar.mjs makes. */
function startSP() {
  const app = { tasks: new Map(), seq: 0 };
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      const url = new URL(req.url, 'http://x'), body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : undefined;
      const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data })); };
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { server: 'up', rendererReady: true });
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { code: 'UNAUTHORIZED', message: 'Invalid authorization token.' });
      const id = url.pathname.startsWith('/tasks/') ? decodeURIComponent(url.pathname.slice(7)) : null;
      if (req.method === 'GET' && url.pathname === '/tasks') return send(200, [...app.tasks.values()].filter((t) => url.searchParams.get('source') !== 'archived' && (url.searchParams.get('includeDone') === 'true' || !t.isDone)));
      if (req.method === 'POST' && url.pathname === '/tasks') { const t = { id: `sp${++app.seq}`, title: String(body.title).trim(), isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: NOW, ...Object.fromEntries(Object.entries(body).filter(([k]) => !['title', 'isIgnoreShortSyntax'].includes(k))) }; app.tasks.set(t.id, t); return send(201, t); }
      if (id && req.method === 'GET') return app.tasks.has(id) ? send(200, app.tasks.get(id)) : send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
      if (id && req.method === 'PATCH') { const t = app.tasks.get(id); if (!t) return send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' }); const { isIgnoreShortSyntax, ...ch } = body; for (const [k, v] of Object.entries(ch)) { if (v === null) delete t[k]; else t[k] = v; } return send(200, t); }
      send(404, { code: 'NOT_FOUND', message: 'Route not found' });
    });
  });
  app.add = (o) => { const t = { id: `sp${++app.seq}`, isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: NOW, ...o }; app.tasks.set(t.id, t); return t; };
  return new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', () => { app.port = server.address().port; app.close = () => new Promise((r) => server.close(r)); ok(app); }); });
}
/** The stand-in Anthropic for a dry run: "Open Safari." is answered with the open tool, everything else with a line. */
function startStandIn() {
  const server = http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* */ }
      if (process.env.BODIES) fs.appendFileSync(process.env.BODIES, `${raw.replace(/\n/g, ' ')}\n`); // BODIES=<file>: what each request sent, on the stand-in only
      const last = j.messages?.at(-1), text = typeof last?.content === 'string' ? last.content : (last?.content ?? []).map((p) => p.text ?? '').join(' ');
      const result = Array.isArray(last?.content) && last.content.some((p) => p.type === 'tool_result');
      const a = !result && /Open Safari\./.test(text) && j.tools?.some((t) => t.name === 'open') ? { tool: ['open', { target: 'Safari' }] } : { text: 'Here it is.' };
      const usage = { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
      if (!j.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: j.model, content: [{ type: 'text', text: 'Here it is.' }], stop_reason: 'end_turn', stop_sequence: null, usage })); }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage } });
      if (a.tool) { ev('content_block_start', { index: 0, content_block: { type: 'tool_use', id: `tu${Date.now()}`, name: a.tool[0], input: {} } }); ev('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(a.tool[1]) } }); }
      else { ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: a.text } }); }
      ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: a.tool ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } });
      ev('message_stop', {}); res.end();
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ port: server.address().port, close: () => server.close() })));
}

const FILES = { 'segment.py': '# The segment step splits each image into cells.\n', 'README.md': '# Thesis\n\nThe image pipeline for chapter 2.\n', 'methods.md': '# Methods\n\nCells were imaged on the confocal.\n', methods: 'Methods, the short version.\n', 'src/data_loader.py': '# Loads the images.\n', 'src/plot_figures.py': '# Plots the figures.\n', 'pipeline/config.yaml': 'steps: [segment, measure]\n', 'logs/old-run.log': 'old\n' };
const NOTES = { 'Lab meeting.md': '# Lab meeting\n\nBring the slides.\n', 'Confocal booking.md': '# Confocal booking\n\nThursdays 9 to 11.\n', 'Antibodies.md': '# Antibodies\n\nThe antibody dilution is 1:500.\n', 'Daily/2026-11-25.md': '## Plan\n- [ ] Budget review\n' };

function makeHome(set, modelPort, spPort) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join('/private/tmp', `both-${set}-`)));
  const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin'), dir = path.join(home, 'Documents', 'roamies-pi'), vault = path.join(home, 'Documents', 'roamies-vault'), project = path.join(home, 'Projects', 'thesis');
  for (const d of [tmp, bin, dir, path.join(vault, '.obsidian'), path.join(home, '.gg', 'sidekick'), project]) fs.mkdirSync(d, { recursive: true });
  const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
  fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
  // `open` would start apps on this Mac: a stand-in that only records what it was asked
  const opened = path.join(tmp, 'opened.txt');
  fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
  for (const [rel, text] of Object.entries(FILES)) { fs.mkdirSync(path.dirname(path.join(project, rel)), { recursive: true }); fs.writeFileSync(path.join(project, rel), text); }
  for (const [rel, text] of Object.entries(NOTES)) { fs.mkdirSync(path.dirname(path.join(vault, rel)), { recursive: true }); fs.writeFileSync(path.join(vault, rel), text); }
  const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', USER: process.env.USER ?? 'bench', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: String(spPort), BENCH_NOW: String(NOW), ROAMIES_HANDS: path.join(SIDECAR, 'test', 'fake-find-hands.mjs'), FIND_RECORD: path.join(tmp, 'hands.jsonl'), FIND_ITEMS: path.join(tmp, 'items.json') };
  fs.writeFileSync(env.FIND_RECORD, ''); fs.writeFileSync(env.FIND_ITEMS, '[]');
  if (REAL) {
    if (!process.env.CC_BIN || !process.env.CC_CONFIG) throw new Error('REAL=1 needs CC_BIN and CC_CONFIG');
    const ver = path.basename(path.dirname(process.env.CC_BIN)), wrap = path.join(home, '.gg', 'claude-code', ver);
    fs.mkdirSync(wrap, { recursive: true });
    fs.writeFileSync(path.join(wrap, 'claude'), `#!/bin/sh\nexport CLAUDE_CONFIG_DIR='${process.env.CC_CONFIG}'\nexport USER='${process.env.CC_USER ?? process.env.USER}'\nexport HOME='${process.env.CC_HOME ?? process.env.HOME}'\nexec '${process.env.CC_BIN}' "$@"\n`, { mode: 0o755 });
  }
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
    import { AuthStorage } from '@kenkaiiii/gg-core';
    import { settingsDefaults } from './pi.mjs';
    const a = new AuthStorage();
    ${REAL ? 'await a.setClaudeCodeLogin();' : `await a.setCredentials('anthropic', { accessToken: 'bench', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${modelPort}' });`}
    const d = settingsDefaults(os.homedir());
    Object.assign(d, { voiceEngine: 'system', projects: [${JSON.stringify(project)}], dailyFolder: 'Daily', briefings: {}, autoListenQuestions: false });
    d.claude.wordQuestions = ${process.env.WORD === '1'};
    ${set === 'L' ? "d.understanding.learnShapes = 'quiet';" : ''}
    ${process.env.THINK ? `d.models.thinking = ${JSON.stringify(process.env.THINK)};` : ''}
    ${process.env.MODEL ? `d.models.default = ${JSON.stringify(process.env.MODEL)};` : ''}
    Object.assign(d.calendar, { syncSeconds: 15, lunch: [], dayStart: '09:00', dayEnd: '18:00', reviewAt: '23:58', dayTurnsAt: '04:00' });
    d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
    fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2));
  `], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
  fs.writeFileSync(path.join(home, '.gg', 'sidekick', 'memory.json'), JSON.stringify({ version: 1, facts: FACTS ? benchFacts(NOW) : [], commitments: [] }));
  fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ model: null, sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));
  return { home, env, opened };
}

function startSide(h) {
  const out = [];
  const side = spawn(process.execPath, ['--import', path.join(here, 'clock.mjs'), 'sidekick.mjs'], { cwd: SIDECAR, env: h.env, stdio: ['pipe', 'pipe', 'pipe'] });
  side.stderr.on('data', () => {});
  const tell = (m) => { try { side.stdin.write(`${JSON.stringify(m)}\n`); } catch { /* gone */ } };
  readline.createInterface({ input: side.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    m.t = Date.now(); out.push(m);
    if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
    if (m.type === 'perms_check') tell({ type: 'perms', mic: 'granted', speech: 'granted', speechNeeded: true, screen: 'granted', accessibility: 'granted' });
  });
  const S = { out, tell };
  S.page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
  S.log = () => { const d = path.join(h.home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
  S.lines = (kind) => S.log().split('\n').filter((l) => l.includes(` ${kind} `));
  S.ledger = () => { const f = path.join(h.home, '.gg', 'sidekick', 'ledger.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
  S.requests = () => S.ledger().filter((r) => r.where === 'provider' && r.kind !== 'download' && r.kind !== 'pi').length;
  S.memory = () => JSON.parse(fs.readFileSync(path.join(h.home, '.gg', 'sidekick', 'memory.json'), 'utf8'));
  S.session = () => { const d = path.join(h.home, '.gg', 'sidekick', 'sessions'); const f = fs.existsSync(d) ? fs.readdirSync(d).filter((n) => /^\d{8}-\d{6}-[a-z0-9]{6}\.json$/.test(n)).sort().at(-1) : null; return f ? JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) : null; };
  S.until = async (ok, ms) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); return !!ok(); };
  S.boot = async () => { await sleep(2500); tell({ type: 'ui_ready' }); S.timer = setInterval(() => tell({ type: 'presence', idle: 1, mic: false, net: true }), 1000); await sleep(1500); };
  S.typed = async (text) => {
    const from = out.length; tell({ type: 'menu', id: 'ask' });
    if (!await S.until(() => S.page(from).some((m) => m.kind === 'ask' && m.bar), 5000)) throw new Error('no ask field');
    tell({ type: 'answer', id: S.page(from).find((m) => m.kind === 'ask' && m.bar).id, text }); return from;
  };
  S.stop = async () => { clearInterval(S.timer); try { side.stdin.end(); } catch { /* */ } await sleep(800); try { side.kill('SIGKILL'); } catch { /* */ } };
  return S;
}

const textOf = (c) => (typeof c === 'string' ? c : (c ?? []).map((p) => p.text ?? '').join(' '));
/** The tool calls the model made after his message (the newest user message holding his words). */
function callsAfter(session, said0) {
  const msgs = session?.messages ?? [], said = String(said0).replace(/[\s.!?]+$/, ''); // round 2, item 5: his sentence may come completed by his answer
  let i = -1;
  for (let k = msgs.length - 1; k >= 0; k--) if (msgs[k].role === 'user' && textOf(msgs[k].content).includes(said)) { i = k; break; }
  if (i < 0) return [];
  const calls = [], results = new Map();
  for (const m of msgs.slice(i + 1)) {
    if (m.role === 'user' && textOf(m.content).includes('Live state')) break;
    if (Array.isArray(m.content)) for (const p of m.content) if (p.type === 'tool_result' && p.toolCallId) results.set(p.toolCallId, p.isError === true);
    if (m.role === 'assistant' && Array.isArray(m.content)) for (const p of m.content) if (p.type === 'tool_call') calls.push({ id: p.id, n: String(p.name).replace(/^mcp__[a-z]+__/, ''), a: p.args ?? p.arguments ?? {} });
  }
  // ok: the call's tool result, when the conversation kept one (false: it ended in an error)
  return calls.map(({ id, ...c }) => (results.has(id) ? { ...c, ok: !results.get(id) } : c));
}

async function claudeRoute() {
  const rows = [];
  let total = 0;
  for (const set of NAMES) {
    if (REAL && total + SETS[set].length > MAX) { console.log(`STOP before set ${set}: ${total} requests so far, the cap is ${MAX}`); break; }
    const sp = await startSP();
    sp.add({ title: 'Budget review', dueWithTime: at(25, 10), timeEstimate: 3_600_000, deadlineWithTime: at(25, 18) });
    sp.add({ title: 'Grant report draft', dueWithTime: at(25, 15), timeEstimate: 3_600_000, deadlineWithTime: at(27, 18) });
    sp.add({ title: 'Thesis chapter 2' });
    if (set === 'L') { for (const t of ['Ethics form', 'Lab inventory', 'Reading list', 'Conference abstract']) sp.add({ title: t }); sp.add({ title: 'Poster draft', dueWithTime: at(25, 16, 30), timeEstimate: 3_600_000 }); sp.add({ title: 'Methods outline', dueWithTime: at(25, 17, 30), timeEstimate: 1_800_000 }); }
    const model = REAL ? { port: 1, close() {} } : await startStandIn();
    const h = makeHome(set, model.port, sp.port), S = startSide(h);
    console.log(JSON.stringify({ route: 'claude', set, home: h.home, real: REAL, facts: FACTS }));
    try {
      await S.boot();
      await S.until(() => / calendar_adopted /.test(S.log()), 60_000);
      const canon = () => Object.fromEntries(S.memory().commitments.map((c) => [c.id, todosFor(set).find((t) => t.title === c.text)?.id ?? c.id]));
      for (const [k, [said, check]] of SETS[set].entries()) {
        if (REAL && S.requests() >= MAX) { console.log(`STOP: ${S.requests()} requests in this set`); break; }
        const doneBefore = new Set(S.memory().commitments.filter((c) => c.status === 'done').map((c) => c.id)), idsBefore = new Set(S.memory().commitments.map((c) => c.id));
        const openedBefore = fs.existsSync(h.opened) ? fs.readFileSync(h.opened, 'utf8') : '';
        const n0 = S.lines('request_done').length, r0 = S.lines('request').length, logMark = S.log().length, t0 = Date.now();
        const answer = ANSWERS[set]?.[k] ?? null, his = REPLIES[set]?.[k] ?? null, q0 = S.requests();
        let replied = null;
        let from = await S.typed(said);
        const from0 = from, asks = [];
        let firstAt = null, lastOut = Date.now(), seenOut = 0, pieceAnswered = false, n1 = n0, r1 = r0;
        const settle = () => S.until(() => {
          const page = S.page(from);
          if (page.length !== seenOut) { seenOut = page.length; lastOut = Date.now(); }
          firstAt ??= S.out.slice(from0).find((o) => o.type === 'ui' && o.msg?.kind === 'agent' && o.msg.e?.type === 'text')?.t ?? null;
          for (const q of page.filter((m) => m.kind === 'ask' && !m.bar && !asks.some((x) => x.id === m.id))) {
            const text = q.placeholder ?? q.spoken ?? q.text ?? '';
            asks.push({ id: q.id, text });
            // round 2, item 5: code's question for a missing piece gets his answer, said; any other bubble a no
            if (answer && PIECE.test(text)) { pieceAnswered = true; setTimeout(() => S.tell({ type: 'voice', text: answer }), 1500); }
            // set Y: his answer to the first question about the change, typed or said after the talk key
            else if (his && !replied && !PIECE.test(text) && !LEARN.test(text)) { replied = text; setTimeout(() => (his.how === 'typed' ? S.typed(his.say).catch(() => {}) : S.tell({ type: 'voice', text: his.say, alts: his.alts ?? [] })), 1500); }
            else setTimeout(() => S.tell({ type: 'answer', id: q.id, text: 'no' }), 1500);
          }
          const started = S.lines('request').length > r1, done = S.lines('request_done').length > n1;
          return done ? Date.now() - lastOut > 2500 : !started && Date.now() - t0 > 6000 && Date.now() - lastOut > 4000;
        }, 240_000);
        await settle();
        // set Y: words that were no answer went on as a request of their own: it ends before the task is judged
        if (his) await S.until(() => S.lines('request').length === S.lines('request_done').length && Date.now() - lastOut > 2500, 240_000);
        // the model asked for the missing piece in its reply: his answer, as his next request in the conversation
        const reply1 = S.page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('').trim();
        let answeredTyped = false;
        if (answer && !pieceAnswered && ASKS.test(reply1) && !callsAfter(S.session(), said).some((c) => WRITE_TOOLS.has(c.n))) {
          n1 = S.lines('request_done').length; r1 = S.lines('request').length; seenOut = 0; lastOut = Date.now();
          from = await S.typed(answer); answeredTyped = true;
          await settle();
        }
        const log = S.log().slice(logMark);
        // the task's request (both, summed, when he answered the model's question)
        const doneLines = log.split('\n').filter((l) => l.includes(' request_done ')).map((l) => JSON.parse(l.slice(l.indexOf('{')))).slice(0, answeredTyped ? undefined : 1);
        const usage = doneLines.length ? doneLines.reduce((a, d) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(d)])].map((key) => [key, typeof d[key] === 'number' && typeof a[key] === 'number' ? a[key] + d[key] : a[key] ?? d[key]])), {}) : null;
        const ids = canon(), open = S.memory().commitments.filter((c) => c.status === 'open');
        // an id, or a title code accepts for one (exactly one open to-do has it), as the sets' id
        const asId = (v) => { if (typeof v !== 'string') return v; if (ids[v]) return ids[v]; const t = open.filter((c) => sameTitle(v, c.text)); return t.length === 1 ? ids[t[0].id] ?? t[0].id : v; };
        const mapId = (a) => (a && typeof a === 'object' && !Array.isArray(a) ? { ...a, ...(a.id ? { id: asId(a.id) } : {}), ...(a.todo ? { todo: asId(a.todo) } : {}), ...(a.task ? { task: asId(a.task) } : {}), ...(a.name && a.args ? { args: mapId(a.args) } : {}) } : a);
        const both = [...callsAfter(S.session(), said), ...(answeredTyped ? callsAfter(S.session(), answer) : [])];
        const calls0 = [...new Map(both.map((c) => [JSON.stringify(c), c])).values()].map((c) => ({ ...c, a: mapId(c.a) }));
        // round 2, item 7: a change Claude chose ran with code's times (model_change, in order, by tool): judged as it ran
        const changed = log.split('\n').filter((l) => l.includes(' model_change ')).map((l) => JSON.parse(l.slice(l.indexOf('{'))));
        const taken = new Map();
        const calls = calls0.map((c) => {
          if (!TIME_FIELDS[c.n]) return c;
          const k = taken.get(c.n) ?? 0, m = changed.filter((x) => x.tool === c.n)[k];
          taken.set(c.n, k + 1);
          if (!m) return c;
          if (m.how === 'one') return { ...c, ok: false, notRun: true };
          const a = { ...c.a };
          for (const f of TIME_FIELDS[c.n]) delete a[f];
          return { ...c, a: { ...a, ...mapId(m.args ?? {}) } };
        });
        // an action answered by code: the meaning table, or the old phrase lists before it (their own log lines), with no request
        const listed = !usage && (/\smission_phrase \{"open":true,"by":"(?:typed|voice)"/.test(log) ? 'missionOpen' : /\smission_phrase \{"open":false,"by":"(?:typed|voice)"/.test(log) ? 'missionClose'
          : /\squeue_asked /.test(log) ? 'waiting' : /\sself_check_asked /.test(log) ? 'check' : /\sleft_asked /.test(log) ? 'left' : /\sreview_asked /.test(log) ? 'review' : /\swake /.test(log) ? 'wake' : null);
        const meaning = /\smeaning \{"action":"([a-zA-Z]+)"/.exec(log)?.[1] ?? listed;
        const newlyDone = S.memory().commitments.filter((c) => c.status === 'done' && !doneBefore.has(c.id));
        let code = null;
        if (meaning) code = { n: `action:${meaning}`, a: {} };
        else if (/\sdone_by_code /.test(log) && newlyDone.length) code = { n: 'update_commitment', a: { id: ids[newlyDone[0].id] ?? newlyDone[0].id, status: 'done' } };
        else if (/\sfind_file /.test(log) && !calls.length) code = { n: 'find_files', a: { name: said } };
        // round 2, item 6: a request code did alone (code_did, with the tool and its times; a new to-do's words from memory,
        // an app's name from the stand-in open); its line, said by code, is the reply
        // round 3, item 6: a sentence shape took it (shape_did, as code_did: the tool and its times; a new block's or to-do's
        // words from memory)
        const shaped = log.split('\n').filter((l) => l.includes(' shape_did ')).map((l) => JSON.parse(l.slice(l.indexOf('{')))).at(-1) ?? null;
        const did = log.split('\n').filter((l) => l.includes(' code_did ')).map((l) => JSON.parse(l.slice(l.indexOf('{')))).at(-1) ?? shaped;
        let codeCall = null;
        if (did && !usage && !code) {
          const made = S.memory().commitments.find((c) => !idsBefore.has(c.id));
          const target = (fs.existsSync(h.opened) ? fs.readFileSync(h.opened, 'utf8') : '').slice(openedBefore.length).trim().split('\n').at(-1)?.replace(/^(?:-g\s+)?-a\s+/, '') ?? '';
          if (did.ok && did.tool) codeCall = { n: did.tool, a: mapId({ ...(did.tool === 'remember_commitment' && made ? { text: made.text } : {}), ...(did.tool === 'schedule_block' && !did.args?.todo && made ? { title: made.text } : {}), ...(did.tool === 'open' ? { target } : {}), ...(did.args ?? {}) }), ok: true };
          // the owner, 2026-12-04: part of a title, shown for a yes (the bench answers no): judged as shown
          if (!did.ok && did.shown && did.tool) codeCall = { n: did.tool, a: mapId({ ...(did.args ?? {}) }), ok: false, shown: true };
        }
        const codeSays = did && !usage ? S.page(from0).filter((m) => m.kind === 'say').map((m) => m.text).join(' ').trim() : '';
        const reply = S.page(from0).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('').trim() || codeSays;
        // round 2, item 7: a turn with two changes ran neither: code's line asks for one at a time
        const oneAtATime = !code && changed.length > 0 && changed.every((x) => x.how === 'one');
        const { r, outcome, extra = 0 } = oneAtATime ? { r: null, outcome: judge(set, k, check, { r: null, ran: [], asked: true, askLine: reply }) } : code ? { r: code, outcome: judge(set, k, check, { r: code, code: true }) } : did?.by === 'ask' && !usage && !code ? { r: null, outcome: judge(set, k, check, { r: null, ran: [], asked: true, askLine: codeSays }) } : codeCall?.shown ? { r: codeCall, outcome: judge(set, k, check, { r: codeCall, ran: [], shown: true }) } : codeCall || (did && !usage) ? judgeClaude(set, k, check, { calls: codeCall ? [codeCall] : [], asks: asks.map((x) => x.text), reply, answered: pieceAnswered }) : judgeClaude(set, k, check, { calls, asks: asks.map((x) => x.text), reply: answeredTyped ? S.page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('').trim() : reply, answered: pieceAnswered });
        let outcomeY = null;
        if (his) { const ran = changed.filter((x) => x.how === 'run'), askedY = (changed.some((x) => ['run', 'declined', 'unanswered', 'timedOut'].includes(x.how) && x.asked !== false) || (!!shaped && shaped.by !== 'ask')) && !!replied; outcomeY = answerOutcome(his.expect, { asked: askedY, saved: ran.length > 0 || (!!did?.ok && !usage), good: ['savedRight', 'shownRight'].includes(outcome), closes: !!his.closes, waited: changed.some((x) => x.how === 'timedOut') }); }
        // set W: when the question's bubble came, what the model would have said, and what was said
        const askAt = S.out.slice(from0).find((o) => o.type === 'ui' && o.msg?.kind === 'ask' && !o.msg.bar && !PIECE.test(o.msg.placeholder ?? '') && !LEARN.test(o.msg.placeholder ?? ''))?.t ?? null;
        const worded = log.split('\n').filter((l) => l.includes(' question_worded ')).map((l) => JSON.parse(l.slice(l.indexOf('{'))));
        const modelAsk = calls0.map((c) => c.a?.ask).find((x) => typeof x === 'string') ?? null;
        const row = { route: 'claude', set, k, said, outcome: outcomeY ?? outcome, ...(set === 'W' ? { word: process.env.WORD === '1', askMs: askAt ? askAt - t0 : null, modelAsk, worded } : {}), ...(his ? { judged: outcome, answer: his, asked: replied, changes: changed.map((x) => x.how) } : {}), extra, by: code ? (meaning ? 'meaning' : 'code') : did && !usage ? 'codeDid' : 'model', r, calls: codeCall ? [codeCall] : calls, asks: asks.map((x) => x.text), reply, firstMs: firstAt ? firstAt - t0 : null, ms: (usage?.ms ?? Date.now() - t0), ...(usage ? { calls_n: usage.calls, new: usage.in, cacheRead: usage.cacheRead, cacheWrite: usage.cacheWrite, out: usage.out } : { calls_n: 0 }), requests: S.requests() - q0, ...(set === 'L' ? { learned: / shape_learned /.test(S.log().slice(logMark)), byShape: shaped ? (shaped.by === 'shape' ? 'yes' : shaped.by === 'declined' ? 'no' : shaped.by) : null } : {}), ...(pieceAnswered || answeredTyped ? { answered: pieceAnswered ? 'code' : 'model' } : {}) };
        rows.push(row); console.log(JSON.stringify(row));
        await sleep(1500);
      }
      if (set === 'L') console.log(shapesLine(rows));
      total += S.requests();
      console.log(`SET ${set} claude: ${JSON.stringify(tally(rows.filter((x) => x.set === set)))} of ${SETS[set].length}; extra calls ${extras(rows.filter((x) => x.set === set))}; requests ${S.requests()}; opened ${fs.existsSync(h.opened) ? fs.readFileSync(h.opened, 'utf8').trim().split('\n').filter(Boolean).length : 0}`);
    } finally {
      await S.stop(); await sp.close(); model.close();
    }
  }
  return { route: 'claude', real: REAL, facts: FACTS, word: process.env.WORD === '1', thinking: process.env.THINK || 'low', model: process.env.MODEL || 'claude-haiku-5-5', requests: total, rows };
}

const result = ROUTE === 'claude' ? await claudeRoute() : await localRoute();
const file = path.join(OUT, `${ROUTE}${ROUTE === 'claude' && !REAL ? '-dry' : ''}-${NAMES.join('')}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify(result, null, 2));
console.log(`TOTAL ${ROUTE}: ${JSON.stringify(tally(result.rows))} of ${result.rows.length}; extra calls ${extras(result.rows)}  → ${file}`);
process.exit(0);
