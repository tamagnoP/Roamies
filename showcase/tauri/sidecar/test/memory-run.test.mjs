// The owner's second queue, item 3 (2026-11-30): memory, with the real sidecar signed in to a stand-in Anthropic on
// this Mac; the shell and the page played by this test. Run: npm run test:all (about a minute). Clock-driven settings
// are off or far away (LESSONS.md). No real model request is made.
//   - The one-time rewrite at start: copies first (memory.json.before-names, state.json "handoverBeforeNames"); then
//     "the owner" for his name, Jarvis for "the companion"; a fact about testing set aside, one whose date has passed
//     set aside, a future date kept as its tie; an open item about testing marked; nothing deleted.
//   - A request: the prompts call him by ownerName; only the facts that share words with his words go, as [facts] in
//     the newest message, at most limits.factsPerRequest (15), none set aside, each once in a conversation, none when
//     none fits; the first block says how many there are (round 2, item 4).
//   - A memory pass ("new conversation"): "the owner" and "Jarvis" in its prompt and transcript; what comes back gets
//     the names on disk, a fact about testing is dropped, a correction sets the old fact aside, a to-do tie is kept.
//   - Mission Control, Memory: "Sir …"; the old facts with their reasons; Keep brings one back; Forget deletes it for
//     good; no request, no ledger line.
//   - The model's forget_fact: at once when his words say forget; otherwise a bubble, and "no" keeps it. Never deleted.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, ledgerOf } from './runlog.mjs';
import { dayWords } from '../when.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DAY = 864e5, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const words = (ms) => { const d = new Date(ms); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const T0 = Date.now(), PAST = T0 - 5 * DAY, AHEAD = T0 + 3 * DAY;
let forgetId = null, forgetAgain = null;
const bodies = [], sides = [];
async function standIn() {
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    if (/pick out what to remember/.test(sys)) return { side: true, text: JSON.stringify({ facts: [
      { text: "Tiago's sister lives in Rome." }, { text: 'Tiago wants the companion to answer in two sentences.' },
      { text: 'Tiago is trying out Mission Control for testing.' }, { text: 'The grant was submitted today.' },
      { text: 'Tiago must finish the grant budget slides.' }, { text: 'Tiago gives a talk at the institute.' },
    ] }) };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'Very well.' };
    if (/sister lives/.test(said) && forgetId) return { tools: [['forget_fact', { id: forgetId }]] };
    if (/two sentences/.test(said) && forgetAgain) return { tools: [['forget_fact', { id: forgetAgain }]] };
    return { text: 'Hello.' };
  };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const a = answer(j);
      (a.side ? sides : bodies).push(raw);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}_${sides.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      let index = 0;
      if (a.text) { ev('content_block_start', { index, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index, delta: { type: 'text_delta', text: a.text } }); ev('content_block_stop', { index }); index++; }
      for (const [name, input] of a.tools ?? []) {
        ev('content_block_start', { index, content_block: { type: 'tool_use', id: `toolu_${bodies.length}_${index}`, name, input: {} } });
        ev('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } });
        ev('content_block_stop', { index }); index++;
      }
      ev('message_delta', { delta: { stop_reason: a.tools ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'memory-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state, side_ = P.records, memFile = P.memoryFile, ledgerLines = ledgerOf(P.records);
fs.mkdirSync(side_, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.tools.core.push('forget_fact'); /* round 2, item 3: the stand-in calls them directly */ d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.briefings = {}; d.talkKeys = false;
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.ownerName = 'Tiago';
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const handover = { items: [
  { id: 'oi-1', text: 'Tiago still has to answer Ana about the venue', day: '2026-11-19', todo: null, askedAt: null },
  { id: 'oi-2', text: 'Check whether ask_pi works after the fix', day: '2026-11-19', todo: null, askedAt: null },
], partOne: {}, last: { day: '2026-11-19', decided: ['Tiago decided to drop the poster.'], remember: [] }, given: null };
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ handover }));
const fillers = Array.from({ length: 20 }, (_, i) => ({ id: `fz${i}`, text: `Zq${i}a zq${i}b zq${i}c.`, createdAt: T0 - DAY + i }));
const seeded = { version: 1, commitments: [{ id: 'c1', text: 'Grant budget slides', status: 'open', createdAt: T0, kind: 'commitment', due: null, remindedAt: null }], facts: [
  { id: 'f1', text: 'Tiago prefers short replies.', createdAt: T0 - 60_000 }, // the newest: among the 5 always sent
  { id: 'f2', text: "Tiago is testing Jarvis's voice settings.", createdAt: T0 - 3 * DAY },
  { id: 'f3', text: `Tiago's talk is on ${words(PAST)}.`, createdAt: T0 - 10 * DAY },
  { id: 'f4', text: `The grant is due ${words(AHEAD)}.`, createdAt: T0 - 2 * DAY },
  ...fillers,
] };
fs.writeFileSync(memFile, JSON.stringify(seeded));
const seededText = fs.readFileSync(memFile, 'utf8');
fs.writeFileSync(P.appFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } out.push(m); });
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const pages = (from = 0) => out.slice(from).filter((o) => o.type === 'mission' && o.msg?.kind === 'page').map((o) => o.msg.page);
const log = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8'));
const fact = (id) => mem().facts.find((f) => f.id === id);
const waitFor = async (ok, ms, what) => { if (!await log.until(ok, ms) && process.env.SHOW_ERR) console.log(JSON.stringify(page(Math.max(0, out.length - 40)).filter((m) => m.kind === 'ask')), (await log.settled()).split('\n').slice(-8).join('\n')); return log.waitFor(ok, 0, what); };
const done = (t, n) => (t.match(/ request_done \{/g) ?? []).length >= n;
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const textOf = (raw) => JSON.stringify(JSON.parse(raw));
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);

  // ---- the one-time rewrite
  await waitFor((t) => / memory_rewrite \{/.test(t), 10_000, 'the rewrite at start');
  await sleep(500);
  assert.equal(fs.readFileSync(`${memFile}.before-names`, 'utf8'), seededText, 'memory.json as it was, kept beside it');
  assert.deepEqual(state().handoverBeforeNames, handover, 'the handover as it was, kept in state.json');
  assert.equal(fact('f1').text, 'The owner prefers short replies.');
  assert.deepEqual([fact('f2').text, fact('f2').retired?.why], ["The owner is testing Jarvis's voice settings.", 'testing']);
  assert.deepEqual([fact('f3').retired?.why, fact('f3').retired?.date], ['ended', dayWords(PAST)], 'its date has passed (one wording for dates, the owner, 2026-12-02)');
  assert.ok(fact('f4').until > Date.now() && !fact('f4').retired, 'a date ahead: tied, still sent');
  assert.equal(mem().facts.length, seeded.facts.length, 'nothing deleted');
  const items = state().handover.items;
  assert.equal(items[0].text, 'The owner still has to answer Ana about the venue'); assert.equal(items[1].testing, true); assert.equal(items.length, 2);
  assert.deepEqual(state().handover.last.decided, ['The owner decided to drop the poster.']);
  await log.has(/ memory_rewrite \{"names":3,"tied":2,"testing":1,"items":1,"itemsMarked":1\}/);
  assert.equal(bodies.length + sides.length, 0, 'the rewrite asks no model');

  // ---- a request: his name from ownerName; the facts that share words with his, none set aside
  let from = await typed('hello there, my talk at the institute is on Friday; short replies, please');
  await waitFor((t) => done(t, 1), 20_000, 'the reply');
  const req = textOf(bodies[0]);
  assert.match(req, /You are Jarvis, Tiago's own assistant/);
  const factLines = (req.match(/\\n- f[a-z0-9]+: /g) ?? []).length;
  assert.equal(factLines, 1, 'only the fact that shares words with his');
  assert.match(req, /\[facts\] What you know about Tiago that bears on this message \(in these, \\"the owner\\" is Tiago\):\\n- f1: The owner prefers short replies\./);
  assert.match(req, /\[memory\] Memory \(the to-do list in outline, and how many lasting things you know; [\s\S]*?\\nYou know 22 things about Tiago\./, 'the first block: how many');
  assert.doesNotMatch(req, /f2: |f3: |voice settings|talk is on/, 'set aside: never sent');

  // ---- the memory pass
  tell({ type: 'menu', id: 'new' });
  await waitFor((t) => / memory \{/.test(t), 15_000, 'the memory pass');
  await sleep(500);
  const pass = textOf(sides[0]);
  assert.match(pass, /a conversation between the owner and Jarvis, his assistant/); assert.match(pass, /Nothing about trying out, testing or fixing the assistant or the app/);
  assert.match(pass, /The owner: \[[^\]]*\] hello there/); assert.match(pass, /Jarvis: Hello\./); assert.doesNotMatch(pass, /Assistant: /);
  const texts = mem().facts.map((f) => f.text);
  assert.ok(texts.includes("The owner's sister lives in Rome.") && texts.includes('The owner wants Jarvis to answer in two sentences.'), 'the names on disk');
  assert.ok(!texts.some((t) => /trying out Mission Control/.test(t)), 'about testing: dropped');
  const sub = mem().facts.find((f) => f.text === 'The grant was submitted today.');
  assert.deepEqual([fact('f4').retired?.why, fact('f4').retired?.by], ['replaced', sub.id], 'the correction sets the old one aside');
  assert.equal(mem().facts.find((f) => /budget slides/.test(f.text)).todo, 'c1', 'tied to its to-do');
  assert.ok(seeded.facts.every((f) => fact(f.id)), 'nothing deleted');
  // the owner, 2026-12-02: the pass left out the date he gave; code puts it back from his own words, and ties it
  const talk = mem().facts.find((f) => /talk at the institute/.test(f.text));
  assert.match(talk.text, /^The owner gives a talk at the institute, on Friday \d{1,2} [A-Z][a-z]+\.$/, talk.text);
  assert.ok(talk.until > Date.now() && /^Friday \d{1,2} [A-Z][a-z]+$/.test(talk.dateText), 'tied to that date');
  await log.has(/ fact_dropped \{"why":"testing","n":1\}/); await log.has(/ fact_replaced \{"n":1\}/);

  // ---- Mission Control, Memory: shown with his form of address; Keep and Forget; no request, no ledger line
  const reqs = bodies.length + sides.length, ledger = await ledgerLines.settledText();
  from = out.length;
  tell({ type: 'mission_open', page: 'day', tab: 'items' }); // round 3, item 5: the Memory page's panels are under Day
  for (const t of ['items', 'handover', 'remembered']) { if (t !== 'items') tell({ type: 'mission_page', page: 'day', tab: t }); await waitFor(() => pages(from).some((p) => p.tab === t), 3000, `Day → ${t}`); } // a page asked for while one is being built is sent once, as the last asked
  const mp = ['items', 'handover', 'remembered'].map((t) => JSON.stringify(pages(from).filter((p) => p.tab === t).at(-1))).join('');
  assert.match(mp, /Sir prefers short replies\./); assert.match(mp, /Sir still has to answer Ana about the venue/); assert.match(mp, /Sir decided to drop the poster\./);
  assert.match(mp, /about testing: not handed over, asked about at the evening review/);
  assert.match(mp, /Old facts: keep or forget\? · 3/);
  assert.match(mp, /Sir is testing Jarvis's voice settings\.[^}]*about testing Jarvis or the app/);
  assert.match(mp, new RegExp(`its date, ${dayWords(PAST)}, has passed`));
  assert.match(mp, /replaced by: The grant was submitted today\./);
  assert.match(mp, /"act":"fact_keep"/);
  tell({ type: 'mission_act', act: 'fact_keep', id: 'f2' });
  await waitFor(() => fact('f2') && !fact('f2').retired && Number.isFinite(fact('f2').keptAt), 3000, 'Keep: back');
  tell({ type: 'mission_act', act: 'fact_forget', id: 'f3' });
  await sleep(800); assert.ok(fact('f3'), 'Forget without the yes: nothing');
  tell({ type: 'mission_act', act: 'fact_forget', id: 'f3', confirmed: true });
  await waitFor(() => !fact('f3'), 3000, 'his Forget deletes for good');
  await sleep(500);
  assert.equal(bodies.length + sides.length, reqs, 'no request');
  assert.equal(await ledgerLines.settledText(), ledger, 'no ledger line');
  assert.ok(!mem().oldList, 'not gone through yet: one is still on the list');
  tell({ type: 'mission_act', act: 'fact_forget', id: 'f4', confirmed: true }); // (Keep would bring it back beside the one that replaced it: a look-alike pair, listed)
  await waitFor(() => Number.isFinite(mem().oldList?.doneAt), 3000, 'the list gone through');
  await waitFor(() => !/Old facts: keep or forget/.test(JSON.stringify(pages(from).at(-1))), 3000, 'and not shown until next month');
  tell({ type: 'mission_closed' }); tell({ type: 'mission_shut' });

  // ---- the model's forget_fact
  const sister = mem().facts.find((f) => /sister lives/.test(f.text)).id, two = mem().facts.find((f) => /two sentences/.test(f.text)).id;
  forgetId = sister;
  from = await typed('Forget that my sister lives in Rome.');
  await waitFor(() => fact(sister)?.retired?.why === 'forget', 20_000, 'set aside at once');
  assert.equal(fact(sister).retired.how, 'words'); assert.ok(!page(from).some((m) => m.kind === 'ask' && !m.bar), 'no question');
  await waitFor((t) => done(t, 2), 20_000, 'its reply');
  forgetAgain = two; forgetId = null;
  from = await typed('I said two sentences, right');
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Forget "Sir wants Jarvis to answer in two sentences\."\?\n/.test(m.placeholder ?? '')), 20_000, 'the question');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && /^Forget/.test(m.placeholder ?? '')).id, text: 'no' });
  await waitFor((t) => done(t, 3), 20_000, 'its reply');
  assert.ok(!fact(two).retired, 'no: kept');
  await log.has(/ fact_forget_asked \{"answer":"no"\}/); await log.has(/ fact_set_aside \{"how":"words"\}/);
  assert.ok(seeded.facts.filter((f) => f.id !== 'f3' && f.id !== 'f4').every((f) => fact(f.id)), 'only his Forget deleted');

  // ---- the facts that bear on a request: at most 15, each once in a conversation, none when none fits; earlier
  // messages unchanged
  const lastUser = (raw) => { const m = JSON.parse(raw).messages.filter((x) => x.role === 'user').at(-1); return typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? '').join(''); };
  const lines = (t) => (t.match(/\n- f[a-z0-9]+: /g) ?? []).map((x) => x.slice(3, -2));
  const zq = Array.from({ length: 20 }, (_, i) => `zq${i}a`).join(' ');
  from = await typed(zq);
  await waitFor((t) => done(t, 4), 20_000, 'its reply');
  const first = lastUser(bodies.at(-1));
  assert.deepEqual(lines(first), Array.from({ length: 15 }, (_, i) => `fz${i + 5}`), 'limits.factsPerRequest: the 15 newest of those that fit');
  from = await typed(`${zq} again`);
  await waitFor((t) => done(t, 5), 20_000, 'its reply');
  assert.deepEqual(lines(lastUser(bodies.at(-1))), ['fz0', 'fz1', 'fz2', 'fz3', 'fz4'], 'only those not given yet');
  const users = JSON.parse(bodies.at(-1)).messages.filter((x) => x.role === 'user').map((m) => (typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? '').join('')));
  assert.equal(users.at(-2), first, 'the earlier message as it was sent');
  from = await typed('nothing in common here');
  await waitFor((t) => done(t, 6), 20_000, 'its reply');
  assert.doesNotMatch(lastUser(bodies.at(-1)), /\[facts\]|What you know about/, 'none when none fits');

  // the log: counts and one-word reasons only
  assert.doesNotMatch(await log.settled(), /sister|Rome|grant|Tiago|voice settings|two sentences|venue|poster/i, 'no fact in the log');
  console.log('memory, the sidecar run: passed');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(500); try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
