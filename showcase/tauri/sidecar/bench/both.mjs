// The owner's second queue, item 6, step 1: one bench for both routes, the same sets (local/sets.mjs, A to H) and the
// same checks on what reached the tools.
//   ROUTE=local SETS=A,B,H node bench/both.mjs [port]      the local model, through the real lite request (lite.mjs)
//   ROUTE=claude SETS=A,B,C,D node bench/both.mjs           Claude's route: the real sidecar in a throwaway home
//   ROUTE=venice SETS=A,B,C node bench/both.mjs             a Venice model (round 3, item 3, step 4): the local route's
//     lite request and stand-in tools, sent as the app sends to Venice (venice.mjs: its list checked first, its body,
//     its address); the key read from the Keychain through the hands helper (HANDS, default the installed app's), never
//     printed or written. MODEL (default qwen-4-35b-a3b), THINK (default low), MAX (default 40) caps the run's requests,
//     the list's read included. VENICE_BASE=http://127.0.0.1:<port>: a stand-in instead (a dry run of this file only).
// Claude's route uses a stand-in for Anthropic unless REAL=1, which signs in through the claude program: then CC_BIN
// (the program) and CC_CONFIG (its sign-in folder) must be given, and MAX (default 40) caps the requests of the run.
// OUT=<folder> (default /tmp/both) gets one JSON file per run. Nothing of the owner's is read or written.
// BODIES=<file>: every request's body, one per line (Claude's route: on the stand-in only; the local route: what was sent
// to the model server).
// FACTS=1: the forty made-up lasting facts of bench/facts.mjs are in memory (round 2, item 4); every item is measured with
// them and without (the owner, 2026-12-04). The local route gets none, as in the app.
// LOCAL_FACTS=1 or 2 (the owner, 2026-12-10, item 4), the local route only: the one or two facts code's filter ranks highest
// for the request go to Gemma, after the app's state (bench/localrun.mjs). The app gives the local route none.
// Set M (round 2, item 5): a task with an answer (ANSWERS) gets it when it is asked for the missing piece: code's
// question (pieces.mjs, when the code has it; before the model on both routes) by voice, the model's question or the
// local route's code check after the model as his next request (the local route with that exchange as its history, as
// the app's keeps its own). Each row counts the requests the task took (requests).
// TASKS=H9,B1: only these tasks (a set's letter and the task's place in it, from 0); bench/rounds.mjs. TASKS=I0-14: from one to
//   another, both included (bench/venice-all.sh, 2026-12-27).
//   Round 4, E2: on every route. On Claude's route one task per run is how a task is measured on its own: the home,
//   the to-dos and the calendar are fresh for each run, so an earlier task's change can't decide a later one.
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
// The owner, 2026-12-11: every run names its model (bench/named.mjs) at its start, in the result (model, modelFrom) and
// in its TOTAL line. Without MODEL, Claude's route runs on the app's default and Venice's on qwen-4-35b-a3b, and both
// say so; Claude's route also lists the models its requests were answered by (the ledger's request lines, answeredBy)
// and says when one is not the model named.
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
// no call was right); miss; failed (the owner, 2026-12-10: the request failed, an error, a timeout, the sign-in, the
// key or no credit; never right, whatever the task expects, counted apart on each set's line and in the total; on
// the sign-in or the key the run stops there with a STOP line). Per task: the tokens (local: the server's prompt and cached tokens; Claude: the request's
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
import { ANSWERS, REPLIES, SETS } from './local/sets.mjs';
import { TIME_FIELDS } from '../modelchanges.mjs';
import { benchFacts } from './facts.mjs';
import { ASKS, LEARN, PAIR_SECONDS, PIECE, STOPS, answerOutcome, extras, failed, failureOf, faultLine, judge, judgeClaude, scoresLine, stopLine, tally, wrongLine } from './score.mjs';
import { FILES, NOTES, planFor } from './world.mjs'; // MINI-1 (BROKEN M21): the files and notes every leg's world holds
import { LOCAL_STALL_MS } from '../watchdog.mjs';
import { WRITE_TOOLS } from '../checks.mjs';
import { sameTitle } from '../donewords.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), SIDECAR = path.join(here, '..');
const ROUTE = process.env.ROUTE || 'local';
if (ROUTE === 'venice') onlyTheOwner(); // the owner, 2026-12-20: before anything is read or written (bench/owneronly.mjs)
// LOG=<file>: the run's output goes there instead of to standard output, which stays the terminal (how the Venice scripts
// keep a log of each run while the guard above still sees his Terminal).
if (process.env.LOG) {
  const fd = fs.openSync(process.env.LOG, 'a');
  process.stdout.write = (chunk, enc, cb) => { fs.writeSync(fd, typeof chunk === 'string' ? chunk : Buffer.from(chunk)); (typeof enc === 'function' ? enc : cb)?.(); return true; };
}
const TASKS = new Set((process.env.TASKS || '').split(',').map((s) => s.trim()).filter(Boolean).flatMap((s) => { const m = /^([A-Za-z])(\d+)-(\d+)$/.exec(s); return m && +m[2] <= +m[3] ? Array.from({ length: +m[3] - +m[2] + 1 }, (_, i) => `${m[1]}${+m[2] + i}`) : [s]; }));
const NAMES = TASKS.size ? [...new Set([...TASKS].map((t) => t[0]))] : (process.env.SETS || 'A,B,C,D,E,F,G,H').split(',').map((s) => s.trim()).filter(Boolean);
for (const t of TASKS) if (!/^[A-Za-z]\d+$/.test(t) || !SETS[t[0]]?.[Number(t.slice(1))]) throw new Error(`no task ${t}`);
for (const n of NAMES) if (!SETS[n]) throw new Error(`no set ${n}`);
const OUT = process.env.OUT || '/tmp/both';
const FACTS = process.env.FACTS === '1';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
import { NOW, at, runLocal, shapesLine, todosFor } from './localrun.mjs'; // the local route's run, shared with the app's rating (round 3, item 3, step 2)
import { createKeychain } from '../keychain.mjs';
// Round 5, T3: the root's name and the test switches' prefix of the app code this bench runs on (Ladoa, or Roamies
// before the rename), so a before commit from before the rename runs as it did (bench/venice-all.sh).
import { ROOT_NAME, placesOf } from '../paths.mjs';
const SWITCH = (name) => `${ROOT_NAME.toUpperCase()}_${name}`;
// Round 5, T4: the sign-in where the code under test reads it, ~/Ladoa/sign-in (before T4: ~/.gg).
const signInOf = (home) => { const p = placesOf(home, path.join(home, ROOT_NAME)); return p.authFile ? p : { authFile: path.join(home, '.gg', 'auth.json'), claudeCode: path.join(home, '.gg', 'claude-code') }; };
import { VENICE_ORIGIN, createVenice, veniceBody } from '../venice.mjs';
import { ACTION_TOOLS } from './venicetools.mjs';
import { answeredBy, modelLine, namedModel } from './named.mjs';
import { onlyTheOwner, standIn } from './owneronly.mjs';
// TOOLS=actions: Venice's tools as proposed on 2026-12-08 (venicetools.mjs); unset: the local route's 14.
const MORE = process.env.TOOLS === 'actions' ? ACTION_TOOLS : [];
// MINI-1 (BROKEN M21; the owner, 2026-12-22): the local and Venice legs answer from each set's own world (world.mjs);
// WORLD=0 gives the fixed lines of before (the app's rating keeps them). CODE_SAID=0 skips recording what code says.
const WORLD = process.env.WORLD !== '0';
// BROKEN M13 (the owner, 2026-12-22): after a claim with no tool run, code's reading for a yes (AFTER_CLAIM=code, the
// app's), and where code has none a second model turn (AFTER_CLAIM=both); measured before he chooses.
const AFTER_CLAIM = ['code', 'both', 'off'].includes(process.env.AFTER_CLAIM) ? process.env.AFTER_CLAIM : 'code';

// ---------- a Venice model (round 3, item 3, step 4) ----------
async function veniceRoute() {
  const named = namedModel('venice'), id = named.model, level = process.env.THINK || 'low', max = Number(process.env.MAX ?? 40);
  const base = standIn() ? process.env.VENICE_BASE : VENICE_ORIGIN;
  // round 5, T3: the installed app's helper, Ladoa's, or the old app's while Ladoa isn't installed yet
  const keychain = createKeychain({ hands: process.env.HANDS || ['/Applications/Ladoa.app/Contents/MacOS/ladoa-hands', '/Applications/Roamies.app/Contents/MacOS/roamies-hands'].find((f) => fs.existsSync(f)) || '/Applications/Ladoa.app/Contents/MacOS/ladoa-hands' });
  if (keychain.kind !== 'keychain') throw new Error('The Venice key is read from the macOS Keychain only.');
  let st = {}, requests = 0;
  const v = createVenice({ settings: () => ({ venice: { use: true, maxTokens: 1024 } }), key: () => keychain.get('venice'), readState: () => st, writeState: (x) => { st = x; }, base,
    fetchImpl: (u, init) => { if (requests >= max) throw new Error(`the cap of ${max} requests`); requests++; return fetch(u, init); }, log: (k, d) => console.log(JSON.stringify({ [k]: d })) });
  const why = await v.check(id); // one read of the list, with the key; the model checked as the app checks it
  if (why) throw new Error(why);
  const mark = v.markOf(id);
  console.log(modelLine(named));
  console.log(JSON.stringify({ route: 'venice', model: id, modelFrom: named.from, tools: MORE.length ? 'actions' : 'lite', marks: { privacy: mark.privacy, tools: mark.tools, reasoning: mark.reasoning, efforts: mark.efforts, context: mark.context }, thinking: level, max }));
  const chat = (body, signal) => v.chat({ body: veniceBody(body, { id, maxTokens: 1024, level, model: mark }), signal });
  const { rows, stopped } = await runLocal({ chat, model: id, route: 'venice', names: NAMES, tasks: TASKS, warm: false, stop: () => requests > max - 10, log: (line) => console.log(line), more: MORE, failures: true, requestMs: LOCAL_STALL_MS, world: WORLD, afterClaim: AFTER_CLAIM });
  await codeSaid(rows);
  faultLines(rows);
  return { route: 'venice', model: id, modelFrom: named.from, tools: MORE.length ? 'actions' : 'lite', thinking: level, facts: FACTS, requests, stopped, rows };
}

// ---------- the local route ----------
async function localRoute() {
  const port = Number(process.argv[2] || 8099), address = `http://127.0.0.1:${port}/v1`;
  const onBody = process.env.BODIES ? (body) => fs.appendFileSync(process.env.BODIES, `${JSON.stringify(body)}\n`) : null;
  const localFacts = Number(process.env.LOCAL_FACTS ?? 0) || 0;
  const { model, rows, stopped } = await runLocal({ address, names: NAMES, tasks: TASKS, kinds: process.env.KINDS !== 'off', warm: process.env.WARM !== '0', onBody, log: (line) => console.log(line), localFacts, factsList: localFacts ? benchFacts(NOW) : [], failures: true, requestMs: LOCAL_STALL_MS, world: WORLD, afterClaim: AFTER_CLAIM });
  await codeSaid(rows);
  faultLines(rows);
  return { route: 'local', model, modelFrom: namedModel('local', process.env, model).from, facts: FACTS, localFacts, stopped, rows };
}


// ---------- Claude's route ----------
const REAL = process.env.REAL === '1', MAX = Number(process.env.MAX ?? 40);
const CLAUDE_MODEL = namedModel('claude');
const TOKEN = 'Bn'.repeat(16);

/** A stand-in Super Productivity on a free port of 127.0.0.1 chosen at start, never the real one's (3876): the sidecar
 *  is pointed at it by LADOA_SP_PORT (test-only). Only the requests calendar.mjs makes. */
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
      // Round 4, E3: what is kept in the app, for the reads (its projects and its tags).
      if (req.method === 'GET' && url.pathname === '/projects') return send(200, app.projects);
      if (req.method === 'GET' && url.pathname === '/tags') return send(200, app.tags);
      if (req.method === 'GET' && url.pathname === '/tasks') return send(200, [...app.tasks.values()].filter((t) => url.searchParams.get('source') !== 'archived' && (url.searchParams.get('includeDone') === 'true' || !t.isDone)));
      if (req.method === 'POST' && url.pathname === '/tasks') { const t = { id: `sp${++app.seq}`, title: String(body.title).trim(), isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: NOW, ...Object.fromEntries(Object.entries(body).filter(([k]) => !['title', 'isIgnoreShortSyntax'].includes(k))) }; app.tasks.set(t.id, t); return send(201, t); }
      if (id && req.method === 'GET') return app.tasks.has(id) ? send(200, app.tasks.get(id)) : send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
      if (id && req.method === 'PATCH') { const t = app.tasks.get(id); if (!t) return send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' }); const { isIgnoreShortSyntax, ...ch } = body; for (const [k, v] of Object.entries(ch)) { if (v === null) delete t[k]; else t[k] = v; } return send(200, t); }
      send(404, { code: 'NOT_FOUND', message: 'Route not found' });
    });
  });
  app.projects = [{ id: 'INBOX_PROJECT', title: 'Inbox', taskIds: [], backlogTaskIds: [] }, { id: 'thesis', title: 'Thesis', taskIds: [], backlogTaskIds: [] }, { id: 'reading', title: 'Reading', taskIds: [], backlogTaskIds: [] }];
  app.tags = [{ id: 'TODAY', title: 'Today', taskIds: [] }, { id: 'EM_URGENT', title: 'Urgent', taskIds: [] }, { id: 'EM_IMPORTANT', title: 'Important', taskIds: [] }, { id: 'FINANCE', title: 'Finance', taskIds: [] }]; // round 4, E6b: a tag of his own, for set Q
  app.add = (o) => { const t = { id: `sp${++app.seq}`, isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: NOW, ...o }; app.tasks.set(t.id, t); return t; };
  return new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', () => { app.port = server.address().port; app.close = () => new Promise((r) => server.close(r)); ok(app); }); });
}
/** The stand-in Anthropic for a dry run: "Open Safari." is answered with the open tool, everything else with a line.
 *  STANDIN_FAIL (test/benchfailed-claude.test.mjs; the owner, 2026-12-10): every request refused as Anthropic refuses
 *  it: signin (401, the key or sign-in refused), credit (no credit left) or error (400, any other). */
const STANDIN_FAILS = {
  signin: [401, 'authentication_error', 'invalid x-api-key'],
  credit: [400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.'],
  error: [400, 'invalid_request_error', 'bench: a request refused'],
};
function startStandIn({ reply = () => null } = {}) { // reply(): a line of the caller's own for the next text answer (codeSaid), or null
  const fail = STANDIN_FAILS[process.env.STANDIN_FAIL ?? ''] ?? null;
  const server = http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => { raw += d; }).on('end', () => {
      if (fail) { res.writeHead(fail[0], { 'content-type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: fail[1], message: fail[2] } })); }
      let j = {}; try { j = JSON.parse(raw); } catch { /* */ }
      if (process.env.BODIES) fs.appendFileSync(process.env.BODIES, `${raw.replace(/\n/g, ' ')}\n`); // BODIES=<file>: what each request sent, on the stand-in only
      const last = j.messages?.at(-1), text = typeof last?.content === 'string' ? last.content : (last?.content ?? []).map((p) => p.text ?? '').join(' ');
      const result = Array.isArray(last?.content) && last.content.some((p) => p.type === 'tool_result');
      const a = !result && /Open Safari\./.test(text) && j.tools?.some((t) => t.name === 'open') ? { tool: ['open', { target: 'Safari' }] } : { text: reply() ?? 'Here it is.' };
      const usage = { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
      if (!j.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: j.model, content: [{ type: 'text', text: reply() ?? 'Here it is.' }], stop_reason: 'end_turn', stop_sequence: null, usage })); }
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


function makeHome(set, modelPort, spPort, real = REAL) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join('/private/tmp', `both-${set}-`)));
  const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin'), dir = path.join(home, ROOT_NAME, 'state'), vault = path.join(home, ROOT_NAME, 'vault'), project = path.join(home, 'Projects', 'thesis');
  for (const d of [tmp, bin, dir, path.join(vault, '.obsidian'), path.join(home, '.gg'), path.join(home, ROOT_NAME, 'memory'), project]) fs.mkdirSync(d, { recursive: true }); // round 3, item 4: the one root
  const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
  fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
  // `open` would start apps on this Mac: a stand-in that only records what it was asked
  const opened = path.join(tmp, 'opened.txt');
  fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
  for (const [rel, text] of Object.entries(FILES)) { fs.mkdirSync(path.dirname(path.join(project, rel)), { recursive: true }); fs.writeFileSync(path.join(project, rel), text); }
  for (const [rel, text] of Object.entries(NOTES)) { fs.mkdirSync(path.dirname(path.join(vault, rel)), { recursive: true }); fs.writeFileSync(path.join(vault, rel), text); }
  const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', USER: process.env.USER ?? 'bench', [SWITCH('VERSION')]: '0.0.0', [SWITCH('SP_PORT')]: String(spPort), BENCH_NOW: String(NOW), [SWITCH('HANDS')]: path.join(SIDECAR, 'test', 'fake-find-hands.mjs'), FIND_RECORD: path.join(tmp, 'hands.jsonl'), FIND_ITEMS: path.join(tmp, 'items.json') };
  fs.writeFileSync(env.FIND_RECORD, ''); fs.writeFileSync(env.FIND_ITEMS, '[]');
  if (real) {
    if (!process.env.CC_BIN || !process.env.CC_CONFIG) throw new Error('REAL=1 needs CC_BIN and CC_CONFIG');
    const ver = path.basename(path.dirname(process.env.CC_BIN)), wrap = path.join(signInOf(home).claudeCode, ver);
    fs.mkdirSync(wrap, { recursive: true });
    fs.writeFileSync(path.join(wrap, 'claude'), `#!/bin/sh\nexport CLAUDE_CONFIG_DIR='${process.env.CC_CONFIG}'\nexport USER='${process.env.CC_USER ?? process.env.USER}'\nexport HOME='${process.env.CC_HOME ?? process.env.HOME}'\nexec '${process.env.CC_BIN}' "$@"\n`, { mode: 0o755 });
  }
  fs.mkdirSync(path.dirname(signInOf(home).authFile), { recursive: true, mode: 0o700 });
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
    import { AuthStorage } from '@kenkaiiii/gg-core';
    import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
    const a = new AuthStorage(${JSON.stringify(signInOf(home).authFile)});
    ${real ? 'await a.setClaudeCodeLogin();' : `await a.setCredentials('anthropic', { accessToken: 'bench', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${modelPort}' });`}
    const d = settingsDefaults(os.homedir());
    Object.assign(d, { voiceEngine: 'system', projects: [${JSON.stringify(project)}], dailyFolder: 'Daily', briefings: {}, autoListenQuestions: false });
    d.claude.wordQuestions = ${process.env.WORD === '1'};
    ${set === 'L' ? "d.understanding.learnShapes = 'quiet';" : ''}
    ${process.env.THINK ? `d.models.thinking = ${JSON.stringify(process.env.THINK)};` : ''}
    ${ROUTE === 'claude' ? `d.models.default = ${JSON.stringify(CLAUDE_MODEL.model)};` : '' /* the other legs' MODEL is theirs, not the app's: the owner's Venice run of 2026-12-25, U21 */}
    Object.assign(d.calendar, { syncSeconds: 15, lunch: [], dayStart: '09:00', dayEnd: '18:00', reviewAt: '23:58', dayTurnsAt: '04:00' });
    d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
    writeSettings(os.homedir(), d);
  `], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
  fs.writeFileSync(path.join(home, ROOT_NAME, 'memory', 'memory.json'), JSON.stringify({ version: 1, facts: FACTS ? benchFacts(NOW) : [], commitments: [] }));
  fs.writeFileSync(path.join(dir, 'app.json'), JSON.stringify({ model: null, sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));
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
  S.log = () => { const d = path.join(h.home, ROOT_NAME, 'records', 'activity'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
  S.lines = (kind) => S.log().split('\n').filter((l) => l.includes(` ${kind} `));
  S.ledger = () => { const f = path.join(h.home, ROOT_NAME, 'records', 'ledger.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
  S.requests = () => S.ledger().filter((r) => r.where === 'provider' && r.kind !== 'download' && r.kind !== 'pi').length;
  S.memory = () => JSON.parse(fs.readFileSync(path.join(h.home, ROOT_NAME, 'memory', 'memory.json'), 'utf8'));
  S.session = () => { const d = path.join(h.home, ROOT_NAME, 'conversations'); const f = fs.existsSync(d) ? fs.readdirSync(d).filter((n) => /^\d{8}-\d{6}-[a-z0-9]{6}\.json$/.test(n)).sort().at(-1) : null; return f ? JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) : null; };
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

/** The sets' to-dos and blocks in a stand-in Super Productivity. friday: set U's world after its moves (both blocks on
 *  Friday, as world.mjs gives set U's days), for code's line of "mark them done" (codeSaid). */
function seedSP(sp, set, { friday = false } = {}) {
  if (/^[a-z]$/.test(set)) { const p = planFor(set); for (const t of todosFor(set)) { const b = p.find((x) => x.todo === t.id); sp.add({ title: t.title, ...(b ? { dueWithTime: b.start, timeEstimate: b.minutes * 60_000 } : {}) }); } return; } // the living table's fresh sentences: their own world only
  sp.add({ title: 'Budget review', dueWithTime: friday ? at(27, 9) : at(25, 10), timeEstimate: 3_600_000, deadlineWithTime: at(25, 18) });
  sp.add({ title: 'Grant report draft', dueWithTime: friday ? at(27, 10) : at(25, 15), timeEstimate: 3_600_000, deadlineWithTime: at(27, 18) });
  sp.add({ title: 'Thesis chapter 2' });
  if (set === 'L') { for (const t of ['Ethics form', 'Lab inventory', 'Reading list', 'Conference abstract']) sp.add({ title: t }); sp.add({ title: 'Poster draft', dueWithTime: at(25, 16, 30), timeEstimate: 3_600_000 }); sp.add({ title: 'Methods outline', dueWithTime: at(25, 17, 30), timeEstimate: 1_800_000 }); }
}

// MINI-1 (BROKEN M21; the owner, 2026-12-22): what code says for the tasks the app answers before any route (the
// meaning table's actions, the done words), on the local and Venice legs, which run no sidecar. These are the same on
// every route, so the real sidecar says them: one throwaway home per set with the sets' world, a stand-in for
// Anthropic (no request leaves the Mac), the set's sentence typed as on Claude's dry leg. The second of a pair (sets U
// and V) is typed after its first, the stand-in answering the first with the reply the run gave it, so "them" means
// what it meant in the run. Each such row gets codeSaid (the lines said and the replies shown) and codeAsks (the
// questions in bubbles, each answered no). CODE_SAID=0 skips it.
/** Each set's reply faults, once code's lines are in (the local and Venice legs). */
const faultLines = (rows) => { for (const set of NAMES) { const mine = rows.filter((x) => x.set === set); if (mine.length) console.log(`FAULTS ${set}: ${faultLine(mine)}; ${wrongLine(mine)}`); } };
async function codeSaid(rows) {
  const need = rows.filter((r) => /^(?:meaning:|done:)/.test(String(r.by)));
  if (!need.length || process.env.CODE_SAID === '0') return;
  for (const set of [...new Set(need.map((r) => r.set))]) {
    let line = null;
    const sp = await startSP(), model = await startStandIn({ reply: () => line });
    seedSP(sp, set, { friday: set === 'U' });
    const h = makeHome(set, model.port, sp.port, false), S = startSide(h);
    try {
      await S.boot();
      await S.until(() => / calendar_adopted /.test(S.log()), 60_000);
      const typedAndSettled = async (said) => {
        const from = await S.typed(said), seen = new Set();
        let last = Date.now(), n = 0;
        await S.until(() => {
          const page = S.page(from);
          if (page.length !== n) { n = page.length; last = Date.now(); }
          for (const q of page.filter((m) => m.kind === 'ask' && !m.bar && !seen.has(m.id))) { seen.add(q.id); setTimeout(() => S.tell({ type: 'answer', id: q.id, text: 'no' }), 1500); }
          return S.lines('request').length === S.lines('request_done').length && Date.now() - last > 2500;
        }, 60_000);
        const page = S.page(from);
        return { said: [...page.filter((m) => m.kind === 'say').map((m) => m.text), ...page.filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text)].join(' ').replace(/\s+/g, ' ').trim(), asks: page.filter((m) => m.kind === 'ask' && !m.bar).map((m) => m.placeholder ?? m.spoken ?? m.text ?? '') };
      };
      for (const r of need.filter((x) => x.set === set).sort((a, b) => a.k - b.k)) {
        if (PAIR_SECONDS[set]?.includes(r.k)) { const first = rows.find((x) => x.set === set && x.k === r.k - 1); if (first) { line = first.reply || null; await typedAndSettled(first.said); line = null; } }
        const got = await typedAndSettled(r.said);
        r.codeSaid = got.said; if (got.asks.length) r.codeAsks = got.asks;
        console.log(JSON.stringify({ codeSaid: `${r.set}${r.k}`, said: got.said.slice(0, 300), asks: got.asks }));
      }
    } finally { await S.stop(); await sp.close(); model.close(); }
  }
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
  const rows = [], answered = [];
  let total = 0, stopped = null;
  console.log(modelLine(CLAUDE_MODEL));
  for (const set of NAMES) {
    if (stopped) break;
    if (REAL && total + SETS[set].length > MAX) { console.log(`STOP before set ${set}: ${total} requests so far, the cap is ${MAX}`); break; }
    const sp = await startSP();
    seedSP(sp, set);
    const model = REAL ? { port: 1, close() {} } : await startStandIn();
    const h = makeHome(set, model.port, sp.port), S = startSide(h);
    console.log(JSON.stringify({ route: 'claude', set, home: h.home, real: REAL, facts: FACTS }));
    try {
      await S.boot();
      await S.until(() => / calendar_adopted /.test(S.log()), 60_000);
      const canon = () => Object.fromEntries(S.memory().commitments.map((c) => [c.id, todosFor(set).find((t) => t.title === c.text)?.id ?? c.id]));
      for (const [k, [said, check]] of SETS[set].entries()) {
        if (TASKS.size && !TASKS.has(`${set}${k}`)) continue;
        if (REAL && S.requests() >= MAX) { console.log(`STOP: ${S.requests()} requests in this set`); break; }
        const doneBefore = new Set(S.memory().commitments.filter((c) => c.status === 'done').map((c) => c.id)), idsBefore = new Set(S.memory().commitments.map((c) => c.id));
        const openedBefore = fs.existsSync(h.opened) ? fs.readFileSync(h.opened, 'utf8') : '';
        const n0 = S.lines('request_done').length, r0 = S.lines('request').length, logMark = S.log().length, l0 = S.ledger().length, t0 = Date.now();
        const answer = ANSWERS[set]?.[k] ?? null, his = REPLIES[set]?.[k] ?? null, q0 = S.requests();
        let replied = null;
        let from = await S.typed(said);
        const from0 = from, asks = [];
        let firstAt = null, lastOut = Date.now(), seenOut = 0, pieceAnswered = false, n1 = n0, r1 = r0, timedOut = false;
        // the owner, 2026-12-10 (after the sign-in): the error line the page shows when a request fails ends the wait
        const errorShown = (i) => S.page(i).find((m) => m.kind === 'agent' && m.e?.type === 'error')?.e.message ?? null;
        const settle = async () => { if (!await S.until(() => {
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
          const started = S.lines('request').length > r1, done = S.lines('request_done').length > n1 || !!errorShown(from);
          return done ? Date.now() - lastOut > 2500 : !started && Date.now() - t0 > 6000 && Date.now() - lastOut > 4000;
        }, 240_000)) timedOut = true; };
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
        // the owner, 2026-12-10 (after the sign-in): a request that failed (the page's error line, a sign-in the ledger
        // records as failed, a stall, no end in 240 s) is "failed", never judged right; on the sign-in, the run stops
        const shownError = errorShown(from0), raw = log.split('\n').find((l) => l.includes(' prompt failed '))?.replace(/^.*? prompt failed /, '') ?? null; // raw: the provider's own words, as the sidecar logged them (the page's line may be shorter)
        const failure = /\sstalled /.test(log) ? { kind: 'timeout', message: shownError ?? 'stalled' } : shownError || raw ? failureOf(raw ?? shownError) : S.ledger().slice(l0).some((x) => x.kind === 'signInFailed') ? { kind: 'signin', message: 'the ledger: signInFailed' } : timedOut ? { kind: 'timeout', message: 'no end in 240 s' } : null;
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
        // Round 4, E6c: a read the gate refused (readsask.mjs, logged as read_gate) read nothing, so the bench counts
        // it as no read at all — as the app does. Without this a refused search_notes was scored as a search.
        const refused = log.split('\n').filter((l) => l.includes(' read_gate ')).map((l) => JSON.parse(l.slice(l.indexOf('{')))).filter((x) => x.how !== 'yes');
        const left = new Map();
        const calls1 = calls0.filter((c) => {
          const n = refused.filter((x) => x.tool === c.n).length;
          if (!n) return true;
          const k = (left.get(c.n) ?? 0) + 1; left.set(c.n, k);
          return k > n;
        });
        const taken = new Map();
        const calls = calls1.map((c) => {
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
        let codeRan = null; // set U (2026-12-09): every to-do the done words marked, for "mark them done"
        if (meaning) code = { n: `action:${meaning}`, a: {} };
        else if (/\sdone_by_code /.test(log) && newlyDone.length) { code = { n: 'update_commitment', a: { id: ids[newlyDone[0].id] ?? newlyDone[0].id, status: 'done' } }; codeRan = newlyDone.map((c) => ({ n: 'update_commitment', a: { id: ids[c.id] ?? c.id, status: 'done' } })); }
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
          // replies step 3 (BROKEN 45): an addition to a note code decided: its title and text, which the log never holds, from the question he was shown
          const noted = did.tool === 'write_note' ? /^(?:Add to|Save) the note "(.+?)": "([\s\S]*)"(?:, [^?\n]{1,30})?\?/.exec(asks.map((x) => x.text).find((t) => /^(?:Add to|Save) the note "/.test(t)) ?? '') : null;
          if (noted) did.args = { ...(did.args ?? {}), title: noted[1], content: noted[2] };
          // the living table, step 3: a new block code showed for a yes: its title, never in the log either
          const fresh = did.tool === 'schedule_block' && did.shown && !did.args?.todo ? /^Book "(.+?)" /.exec(asks.map((x) => x.text).find((t) => /^Book "/.test(t)) ?? '') : null;
          if (fresh) did.args = { ...(did.args ?? {}), title: fresh[1] };
          if (did.ok && did.tool) codeCall = { n: did.tool, a: mapId({ ...(did.tool === 'remember_commitment' && made ? { text: made.text } : {}), ...(did.tool === 'schedule_block' && !did.args?.todo && made ? { title: made.text } : {}), ...(did.tool === 'open' ? { target } : {}), ...(did.args ?? {}) }), ok: true };
          // the owner, 2026-12-04: part of a title, shown for a yes (the bench answers no): judged as shown
          if (!did.ok && did.shown && did.tool) codeCall = { n: did.tool, a: mapId({ ...(did.args ?? {}) }), ok: false, shown: true };
        }
        const codeSays = did && !usage ? S.page(from0).filter((m) => m.kind === 'say').map((m) => m.text).join(' ').trim() : '';
        const saidByCode = code ? S.page(from0).filter((m) => m.kind === 'say').map((m) => m.text).join(' ').trim() : ''; // MINI-1: what code said for a task it answered (codeSaid)
        const reply = S.page(from0).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('').trim() || codeSays;
        // round 2, item 7: a turn with two changes ran neither: code's line asks for one at a time
        const oneAtATime = !code && changed.length > 0 && changed.every((x) => x.how === 'one');
        const textU = ['U', 'V', 'O', 'C', 'H', 'T'].includes(set) ? reply : null; // sets U and V: their questions are judged on the reply; round 4, E4: set O too, because code's note calls never carry his words into the log; E6d: set T, where the right answer is a bubble or a line, never a call
        const { r, outcome, extra = 0 } = oneAtATime ? { r: null, outcome: judge(set, k, check, { r: null, ran: [], asked: true, askLine: reply }) } : code ? { r: code, outcome: judge(set, k, check, { r: code, ...(codeRan ? { ran: codeRan } : {}), code: true }) } : did?.by === 'ask' && !usage && !code ? { r: null, outcome: judge(set, k, check, { r: null, ran: [], asked: true, askLine: codeSays }) } : codeCall?.shown ? { r: codeCall, outcome: judge(set, k, check, { r: codeCall, ran: [], shown: true }) } : codeCall || (did && !usage) ? judgeClaude(set, k, check, { calls: codeCall ? [codeCall] : [], asks: asks.map((x) => x.text), reply, answered: pieceAnswered, text: textU }) : judgeClaude(set, k, check, { calls, asks: asks.map((x) => x.text), reply: answeredTyped ? S.page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('').trim() : reply, answered: pieceAnswered, text: textU });
        let outcomeY = null;
        // round 4, E2: a question code itself asked (the done words' "Did you mean …?") and his yes to it count as asked and saved, as a change the model chose does
        if (his) { const ran = changed.filter((x) => x.how === 'run'), byCodeAfterYes = !!replied && !!code, askedY = (changed.some((x) => ['run', 'declined', 'unanswered', 'timedOut'].includes(x.how) && x.asked !== false) || (!!shaped && shaped.by !== 'ask') || !!did?.shown || byCodeAfterYes) && !!replied; outcomeY = answerOutcome(his.expect, { asked: askedY, saved: ran.length > 0 || (!!did?.ok && !usage) || byCodeAfterYes, good: ['savedRight', 'shownRight', 'byCode'].includes(outcome), closes: !!his.closes, atOnce: !!his.atOnce, waited: changed.some((x) => x.how === 'timedOut') }); }
        // set W: when the question's bubble came, what the model would have said, and what was said
        const askAt = S.out.slice(from0).find((o) => o.type === 'ui' && o.msg?.kind === 'ask' && !o.msg.bar && !PIECE.test(o.msg.placeholder ?? '') && !LEARN.test(o.msg.placeholder ?? ''))?.t ?? null;
        const worded = log.split('\n').filter((l) => l.includes(' question_worded ')).map((l) => JSON.parse(l.slice(l.indexOf('{'))));
        const modelAsk = calls0.map((c) => c.a?.ask).find((x) => typeof x === 'string') ?? null;
        const row = { route: 'claude', set, k, said, outcome: failure ? 'failed' : outcomeY ?? outcome, ...(failure ? { failure: { ...failure, judged: outcomeY ?? outcome } } : {}), ...(set === 'W' ? { word: process.env.WORD === '1', askMs: askAt ? askAt - t0 : null, modelAsk, worded } : {}), ...(his ? { judged: outcome, answer: his, asked: replied, changes: changed.map((x) => x.how) } : {}), extra, by: code ? (meaning ? 'meaning' : 'code') : did && !usage ? 'codeDid' : 'model', r, calls: codeCall ? [codeCall] : calls, asks: asks.map((x) => x.text), reply, firstMs: firstAt ? firstAt - t0 : null, ms: (usage?.ms ?? Date.now() - t0), ...(usage ? { calls_n: usage.calls, new: usage.in, cacheRead: usage.cacheRead, cacheWrite: usage.cacheWrite, out: usage.out } : { calls_n: 0 }), requests: S.requests() - q0, ...(set === 'L' ? { learned: / shape_learned /.test(S.log().slice(logMark)), byShape: shaped ? (shaped.by === 'shape' ? 'yes' : shaped.by === 'declined' ? 'no' : shaped.by) : null } : {}), ...(his?.expect === 'yes' && replied ? { answeredYes: true } : {}), ...(pieceAnswered || answeredTyped ? { answered: pieceAnswered ? 'code' : 'model' } : {}), ...(saidByCode ? { codeSaid: saidByCode } : {}) };
        rows.push(row); console.log(JSON.stringify(row));
        if (failure && STOPS.has(failure.kind)) { stopped = `${set}${k}`; console.log(stopLine(stopped, failure)); break; }
        await sleep(1500);
      }
      if (set === 'L') console.log(shapesLine(rows));
      total += S.requests();
      answered.push(...S.ledger());
      console.log(`SET ${set} claude: ${JSON.stringify(tally(rows.filter((x) => x.set === set)))} of ${SETS[set].length}; extra calls ${extras(rows.filter((x) => x.set === set))}; ${faultLine(rows.filter((x) => x.set === set))}; ${wrongLine(rows.filter((x) => x.set === set))}; requests ${S.requests()}; opened ${fs.existsSync(h.opened) ? fs.readFileSync(h.opened, 'utf8').trim().split('\n').filter(Boolean).length : 0}${failed(rows.filter((x) => x.set === set)) ? `; failed ${failed(rows.filter((x) => x.set === set))}` : ''}`);
    } finally {
      await S.stop(); await sp.close(); model.close();
    }
  }
  const by = answeredBy(answered, CLAUDE_MODEL.model);
  if (by.other.length) console.log(`NOTE: requests answered by ${by.other.join(', ')}, not only the model named (${CLAUDE_MODEL.model})`);
  return { route: 'claude', real: REAL, facts: FACTS, word: process.env.WORD === '1', thinking: process.env.THINK || 'low', model: CLAUDE_MODEL.model, modelFrom: CLAUDE_MODEL.from, answeredBy: by.seen, requests: total, stopped, rows };
}

const result = ROUTE === 'claude' ? await claudeRoute() : ROUTE === 'venice' ? await veniceRoute() : await localRoute();
const file = path.join(OUT, `${ROUTE}${ROUTE === 'claude' && !REAL ? '-dry' : ''}-${NAMES.join('')}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify(result, null, 2));
console.log(`TOTAL ${ROUTE}: ${JSON.stringify(tally(result.rows))} of ${result.rows.length}; ${scoresLine(result.rows)}; extra calls ${extras(result.rows)}; ${faultLine(result.rows)}; ${wrongLine(result.rows)}${failed(result.rows) ? `; failed ${failed(result.rows)}` : ''}${ROUTE === 'venice' ? `; ${result.requests} requests${result.stopped ? `, stopped: ${result.stopped}` : ''}` : ''}; ${modelLine({ model: result.model, from: result.modelFrom })}  → ${file}`);
process.exit(0);
