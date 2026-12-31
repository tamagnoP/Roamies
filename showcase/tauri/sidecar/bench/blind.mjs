// The chat's blind set (local/fresh/2026-12-30.mjs), with the real sidecar on either route: undo, a correction and the vault's map live in
// sidekick.mjs, which the short local leg (localrun.mjs) doesn't have. Each sentence gets a throwaway home of its own with its own world,
// the sets' clock, a stand-in Super Productivity and a stand-in `open`; nothing of the owner's is read or written.
//   ROUTE=local  OUT=<folder> node bench/blind.mjs [port]     the local model server at 127.0.0.1:<port> (8099), chosen in the app
//   ROUTE=claude REAL=1 MAX=40 CC_BIN=… CC_CONFIG=… OUT=<folder> node bench/blind.mjs     as bench/both.mjs; it stops at MAX requests
// ONLY=1,5-9: these alone. SET=<file>: another file of the same shape (to try this file out without spending the set).
// A sentence said first ("after") is said and left as it ends, a question of it included. The sentence itself is then said; what it changed at
// once and what it asked are kept; a yes/no question of a change that should come gets a yes, so that what it would have done is seen.
// Judged on what is there afterwards, by judgeBlind (test/blind.test.mjs), and every line is kept for reading.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { benchFacts } from './facts.mjs';
import { LEARN, PIECE } from './score.mjs';
import { APP_PROJECTS, APP_TAGS, NOTES, NOW, at } from './world.mjs';
import { ROOT_NAME, placesOf } from '../paths.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), SIDECAR = path.join(here, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hour = (day, t) => at(day, ...t.split(':').map(Number));

// ---------- the judging, pure
/** What differs between two looks at the world: [{ what: 'todo' | 'task' | 'note', name, from, to }]. The day's own note is code's and left out. */
export function changesOf(a, b) {
  const out = [];
  for (const what of ['todos', 'tasks', 'notes']) for (const name of new Set([...Object.keys(a[what]), ...Object.keys(b[what])])) {
    const x = JSON.stringify(a[what][name] ?? null), y = JSON.stringify(b[what][name] ?? null);
    if (x !== y) out.push({ what: what.slice(0, -1), name, from: a[what][name] ?? null, to: b[what][name] ?? null });
  }
  return out;
}
/** What he hears, from the page's messages: the lines said, then each reply's text. A request's own pieces are joined as they came; two requests' replies are
 *  two bubbles on the page, so they are kept apart (BROKEN M88). */
export function heardOf(page) {
  const replies = [''];
  for (const m of page) if (m.kind === 'agent') { if (m.e?.type === 'start') replies.push(''); else if (m.e?.type === 'text') replies[replies.length - 1] += m.e.text; }
  return [...page.filter((m) => m.kind === 'say').map((m) => m.text), ...replies].map((x) => String(x ?? '').trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
}
const CHANGE_ASK = /^(?:Book|Move|Mark|Make|Add|Remind you|Save|Take|Tag|Put|Change|Link|Rewrite|Undo|Send to pi|There is already|Block or deadline|Run|Drop)\b/;
/** r: { s0, s1, s2, s3 (before anything, after the first sentence, after his sentence, after a yes), asks: [text], reply, firstChanged } → { ok, why } */
export function judgeBlind(t, r) {
  const { want } = t, bad = [], atOnce = changesOf(r.s1, r.s2), all = changesOf(r.s1, r.s3 ?? r.s2), shown = r.asks.filter((q) => CHANGE_ASK.test(q)), titleOf = (id) => t.world.find((x) => x.id === id)?.title;
  const only = (ok, name) => { const other = all.filter((c) => !ok(c)); if (other.length) bad.push(`also changed: ${other.map((c) => c.name).join(', ')} (${name})`); };
  if (want.nothing || want.vault || want.search) {
    if (atOnce.length) bad.push(`changed: ${atOnce.map((c) => c.name).join(', ')}`);
    if (shown.length) bad.push(`shown: ${shown[0]}`);
    if (r.asks.some((q) => PIECE.test(q))) bad.push('asked for the piece of a change');
  }
  if (want.says && !new RegExp(want.says, 'i').test(r.reply)) bad.push(`doesn't say "${want.says}"`);
  if (want.vault) { if (!/\d/.test(r.reply) || !/Projects/.test(r.reply)) bad.push('no folders with counts'); if (r.requests) bad.push('a model was asked'); if ((r.titles ?? []).some((x) => r.reply.includes(x))) bad.push('a title is said'); }
  if (want.search) { if (!/imaging plan|second round/i.test(r.reply)) bad.push('the note in the folder isn\'t given'); if (/confocal booking|thursday/i.test(r.reply)) bad.push('a note outside the folder is given'); }
  if (want.block) {
    const w = want.block, name = w.todo ? titleOf(w.todo) : null, hit = all.find((c) => c.what === 'task' && (name ? c.name === name : c.name.toLowerCase().includes(w.has)) && c.to?.start === hour(w.day, w.from) && (!w.to || c.to.start + c.to.minutes * 60_000 === hour(w.day, w.to)));
    if (!hit) bad.push('no such block'); else if (atOnce.some((c) => c.name === hit.name)) bad.push('booked with no yes');
    only((c) => (hit && c.name === hit.name) || c.name === titleOf(want.back), 'a block');
  }
  if (want.reminder) { const w = want.reminder, hit = all.find((c) => c.what === 'todo' && c.name.toLowerCase().includes(w.has) && c.to?.due === hour(w.day, w.from)); if (!hit) bad.push('no such reminder'); only((c) => hit && c.name === hit.name, 'a reminder'); }
  if (want.dropped) { const n = titleOf(want.dropped); if (atOnce.length) bad.push('dropped with no yes'); if (all.find((c) => c.what === 'todo' && c.name === n)?.to?.status !== 'dropped') bad.push('not dropped'); only((c) => c.name === n, 'a drop'); }
  if (want.off) { const n = titleOf(want.off), s = r.s3 ?? r.s2; if (s.tasks[n]?.start != null) bad.push('the block is still there'); if (s.todos[n]?.status !== 'open') bad.push('not on the list any more'); only((c) => c.name === n, 'a block off'); }
  if (want.note) { const hit = all.find((c) => c.what === 'note' && String(c.to).toLowerCase().includes(want.note.has)); if (atOnce.length) bad.push('written with no yes'); if (!hit) bad.push('no such note'); only((c) => c.what === 'note', 'a note'); }
  if (want.back) {
    const n = titleOf(want.back), end = r.s3 ?? r.s2, same = (w) => JSON.stringify(r.s0[w][n] ?? null) === JSON.stringify(end[w][n] ?? null);
    if (!want.block && !changesOf(r.s0, r.s1).some((c) => c.name === n)) bad.push('the first sentence changed nothing');
    if (!same('todos') || !same('tasks')) bad.push('not back as it was');
    if (!want.block) only((c) => c.name === n, 'back');
  }
  return { ok: !bad.length, why: bad.join('; ') };
}

// ---------- the world
const TOKEN = 'Bn'.repeat(16);
function startSP(world) {
  const tasks = new Map(); let seq = 0;
  const add = (o) => { const t = { id: `sp${++seq}`, isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: NOW, ...o }; tasks.set(t.id, t); return t; };
  for (const w of world) add({ title: w.title, ...(w.from ? { dueWithTime: hour(w.day, w.from), timeEstimate: hour(w.day, w.to) - hour(w.day, w.from) } : {}) });
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d)).on('end', () => {
      const url = new URL(req.url, 'http://x'), body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : undefined;
      const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data })); };
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { server: 'up', rendererReady: true });
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { code: 'UNAUTHORIZED', message: 'Invalid authorization token.' });
      const id = url.pathname.startsWith('/tasks/') ? decodeURIComponent(url.pathname.slice(7)) : null;
      if (req.method === 'GET' && url.pathname === '/projects') return send(200, APP_PROJECTS.map((p) => ({ ...p, taskIds: [] })));
      if (req.method === 'GET' && url.pathname === '/tags') return send(200, APP_TAGS.map((t) => ({ ...t, taskIds: [] })));
      if (req.method === 'GET' && url.pathname === '/tasks') return send(200, [...tasks.values()].filter((t) => url.searchParams.get('source') !== 'archived' && (url.searchParams.get('includeDone') === 'true' || !t.isDone)));
      if (req.method === 'POST' && url.pathname === '/tasks') { const { isIgnoreShortSyntax, title, ...o } = body; return send(201, add({ ...o, title: String(title).trim() })); }
      if (id && !tasks.has(id)) return send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
      if (id && req.method === 'GET') return send(200, tasks.get(id));
      if (id && req.method === 'PATCH') { const t = tasks.get(id), { isIgnoreShortSyntax, ...ch } = body; for (const [k, v] of Object.entries(ch)) { if (v === null) delete t[k]; else t[k] = v; } return send(200, t); }
      send(404, { code: 'NOT_FOUND', message: 'Route not found' });
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ tasks, port: server.address().port, close: () => server.close() })));
}
/** The model server, passed through, so that a request under way is seen; its answers are kept for reading. */
function through(port) {
  const st = { open: 0, n: 0, answers: [] };
  const server = http.createServer((req, res) => {
    const chat = req.method === 'POST'; if (chat) { st.open++; st.n++; }
    let raw = '', over = false; const done = () => { if (chat && !over) { over = true; st.open--; st.answers.push(raw.slice(0, 4000)); } };
    const up = http.request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${port}` } }, (r) => { res.writeHead(r.statusCode, r.headers); r.on('data', (d) => { raw += d; res.write(d); }).on('end', () => { res.end(); done(); }); });
    up.on('error', () => { res.destroy(); done(); }); res.on('close', () => { up.destroy(); done(); }); req.pipe(up);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ st, address: `http://127.0.0.1:${server.address().port}/v1`, close: () => { server.closeAllConnections(); server.close(); } })));
}
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))]));

async function runTask(t, { route, port, real, VAULT }) {
  const sp = await startSP(t.world), model = route === 'local' ? await through(port) : null;
  const home = fs.realpathSync(fs.mkdtempSync(path.join('/private/tmp', `blind-${t.n}-`))), P = placesOf(home, path.join(home, ROOT_NAME)), root = path.join(home, ROOT_NAME);
  const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin'), dir = path.join(root, 'state'), vault = path.join(root, 'vault'), project = path.join(home, 'Projects', 'thesis'), spDir = path.join(home, 'Library', 'Application Support', 'superProductivity');
  for (const d of [tmp, bin, dir, path.join(vault, '.obsidian'), path.join(root, 'memory'), project, spDir]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
  fs.writeFileSync(path.join(bin, 'open'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const files = { ...NOTES, ...VAULT };
  for (const [rel, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(vault, rel)), { recursive: true }); fs.writeFileSync(path.join(vault, rel), text); }
  const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', USER: process.env.USER ?? 'bench', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: String(sp.port), BENCH_NOW: String(NOW), LADOA_HANDS: path.join(SIDECAR, 'test', 'fake-find-hands.mjs'), FIND_RECORD: path.join(tmp, 'hands.jsonl'), FIND_ITEMS: path.join(tmp, 'items.json') };
  fs.writeFileSync(env.FIND_RECORD, ''); fs.writeFileSync(env.FIND_ITEMS, '[]');
  if (real) {
    const wrap = path.join(P.claudeCode, path.basename(path.dirname(process.env.CC_BIN)));
    fs.mkdirSync(wrap, { recursive: true });
    fs.writeFileSync(path.join(wrap, 'claude'), `#!/bin/sh\nexport CLAUDE_CONFIG_DIR='${process.env.CC_CONFIG}'\nexport USER='${process.env.USER}'\nexport HOME='${process.env.HOME}'\nexec '${process.env.CC_BIN}' "$@"\n`, { mode: 0o755 });
  }
  fs.mkdirSync(path.dirname(P.authFile), { recursive: true, mode: 0o700 });
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import os from 'node:os'; import { AuthStorage } from '@kenkaiiii/gg-core';
    import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
    const a = new AuthStorage(${JSON.stringify(P.authFile)});
    ${real ? 'await a.setClaudeCodeLogin();' : "await a.setCredentials('anthropic', { accessToken: 'bench', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:1' });"}
    const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
    Object.assign(d, { voiceEngine: 'system', projects: [${JSON.stringify(project)}], dailyFolder: 'Daily', briefings: {}, autoListenQuestions: false });
    ${model ? `d.local.address = '${model.address}'; if (!d.models.choices.includes('local')) d.models.choices.push('local');` : ''}
    Object.assign(d.calendar, { syncSeconds: 15, lunch: [], dayStart: '09:00', dayEnd: '18:00', reviewAt: '23:58', dayTurnsAt: '04:00' });
    d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
    writeSettings(os.homedir(), d);
  `], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true }, ...(model ? { models: { chosen: 'local' } } : {}) }));
  fs.writeFileSync(path.join(root, 'memory', 'memory.json'), JSON.stringify({ version: 1, facts: route === 'claude' ? benchFacts(NOW) : [], commitments: [] }));
  fs.writeFileSync(path.join(dir, 'app.json'), JSON.stringify({ model: null, sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, introDone: true, replies: 'text' }));

  const out = [], side = spawn(process.execPath, ['--import', path.join(here, 'clock.mjs'), 'sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] });
  const tell = (m) => { try { side.stdin.write(`${JSON.stringify(m)}\n`); } catch { /* gone */ } };
  side.stderr.on('data', () => {});
  readline.createInterface({ input: side.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    out.push(m);
    if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
    if (m.type === 'perms_check') tell({ type: 'perms', mic: 'granted', speech: 'granted', speechNeeded: true, screen: 'granted', accessibility: 'granted' });
  });
  const page = (from) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
  const log = () => { const d = path.join(root, 'records', 'activity'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
  const count = (kind) => log().split('\n').filter((l) => l.includes(` ${kind} `)).length;
  const ledger = () => { const f = path.join(root, 'records', 'ledger.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.where === 'provider' && r.kind !== 'download' && r.kind !== 'pi').length : 0; };
  const requests = () => (model ? model.st.n : ledger());
  const until = async (ok, ms) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); return !!ok(); };
  const typed = async (text) => { const from = out.length; tell({ type: 'menu', id: 'ask' }); if (!await until(() => page(from).some((m) => m.kind === 'ask' && m.bar), 5000)) throw new Error('no ask field'); await sleep(400); tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text }); return from; };
  // it ends when nothing is under way and the page is quiet; a question on screen keeps its request open, so it ends the wait too
  const settle = async (from) => { let n = -1, last = Date.now(); const t0 = last; const ok = await until(() => { if (out.length !== n) { const seen = page(from).length; if (seen !== settle.n) last = Date.now(); settle.n = seen; n = out.length; } const p = page(from), waits = p.some((m) => m.kind === 'ask' && !m.bar && !p.some((x) => x.kind === 'cancel_ask' && x.id === m.id)), busy = !waits && (model ? model.st.open > 0 : count('request') > count('request_done')); return !busy && Date.now() - last > 3500 && Date.now() - t0 > 6000; }, 240_000); if (!ok) throw new Error('no end in 240 s'); };
  const look = () => {
    const mem = JSON.parse(fs.readFileSync(path.join(root, 'memory', 'memory.json'), 'utf8')), notes = {};
    for (const f of walk(vault)) if (!f.startsWith('Daily')) notes[f] = fs.readFileSync(path.join(vault, f), 'utf8');
    return { todos: Object.fromEntries(mem.commitments.map((c) => [c.text, { status: c.status, due: c.due ?? null }])), tasks: Object.fromEntries([...sp.tasks.values()].map((x) => [x.title, { start: x.dueWithTime ?? null, minutes: x.dueWithTime ? Math.round((x.timeEstimate ?? 0) / 60_000) : null, done: !!x.isDone, tags: x.tagIds, project: x.projectId }])), notes };
  };
  const heard = (from) => heardOf(page(from));
  const asksOf = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
  const textOf = (q) => String(q.placeholder ?? q.spoken ?? q.text ?? '');
  let timer = null;
  try {
    await sleep(2500); tell({ type: 'ui_ready' }); timer = setInterval(() => tell({ type: 'presence', idle: 1, mic: false, net: true }), 1000);
    await until(() => / calendar_adopted /.test(log()) || !t.world.length, 60_000); await sleep(2500);
    const row = { n: t.n, said: t.said, ...(t.after ? { after: t.after } : {}) };
    const s0 = look(); let s1 = s0;
    if (t.after) { const f = await typed(t.after); await settle(f); s1 = look(); row.first = { asks: asksOf(f).map(textOf), reply: heard(f), changes: changesOf(s0, s1) }; }
    const q0 = requests(), mark = log().length, from = await typed(t.said); await settle(from);
    const s2 = look(), asks = asksOf(from), reply = heard(from);
    let s3 = null, after = '';
    const q = asks.find((m) => !LEARN.test(textOf(m)) && (m.choices ?? []).includes('Yes') && !page(from).some((x) => x.kind === 'cancel_ask' && x.id === m.id));
    if (q && !t.want.nothing) { const f = out.length; tell({ type: 'answer', id: q.id, text: 'yes' }); await settle(f); s3 = look(); after = heard(f); }
    const got = { s0, s1, s2, s3, asks: asks.map(textOf), reply, requests: requests() - q0, titles: Object.keys(files).map((f) => path.basename(f, '.md')) };
    const j = judgeBlind(t, got);
    return { ...row, ok: j.ok, why: j.why, asks: got.asks, reply, atOnce: changesOf(s1, s2), afterYes: s3 ? changesOf(s2, s3) : null, replyAfterYes: after, requests: got.requests, allRequests: requests(), log: log().slice(mark).split('\n').map((l) => l.replace(/^\S+\s+/, '')).filter((l) => /^(?:forbidden|undo|correction|model_change|code_did|vault_asked|shape_did|done_by_code|read_gate|calendar_)/.test(l)).slice(0, 12), ...(model ? { answers: model.st.answers } : {}) };
  } finally {
    clearInterval(timer); try { side.stdin.end(); } catch { /* gone */ } await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
    sp.close(); model?.close(); fs.rmSync(home, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const route = process.env.ROUTE || 'local', real = route === 'claude' && process.env.REAL === '1', MAX = Number(process.env.MAX ?? 40), OUT = process.env.OUT || '/tmp/blind', port = Number(process.argv[2] || 8099);
  if (!['local', 'claude'].includes(route)) throw new Error('ROUTE is local or claude'); // Venice's runs are the owner's
  if (route === 'claude' && !(real && process.env.CC_BIN && process.env.CC_CONFIG)) throw new Error('Claude\'s route needs REAL=1, CC_BIN and CC_CONFIG');
  const { TASKS, VAULT = {} } = await import(pathToFileURL(path.resolve(process.env.SET || path.join(here, 'local', 'fresh', '2026-12-30.mjs'))).href);
  const only = new Set((process.env.ONLY || '').split(',').filter(Boolean).flatMap((s) => { const [a, b] = s.split('-').map(Number); return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i); }));
  fs.mkdirSync(OUT, { recursive: true });
  const rows = []; let total = 0;
  for (const t of TASKS.filter((x) => !only.size || only.has(x.n))) {
    if (route === 'claude' && total + 3 > MAX) { console.log(`STOP before ${t.n}: ${total} requests so far, the cap is ${MAX}`); break; }
    let row; try { row = await runTask(t, { route, port, real, VAULT }); } catch (e) { row = { n: t.n, said: t.said, ok: false, why: `failed: ${e?.message ?? e}`, allRequests: 1 }; }
    total += row.allRequests ?? 0; rows.push(row);
    console.log(`${row.ok ? 'right' : 'MISS '} ${row.n} | ${row.said}${row.why ? ` | ${row.why}` : ''} | asks: ${(row.asks ?? []).join(' // ')} | ${row.reply ?? ''} | requests ${row.allRequests}`);
  }
  const file = path.join(OUT, `blind-${route}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify({ route, requests: total, rows }, null, 2));
  console.log(`TOTAL ${route}: ${rows.filter((r) => r.ok).length} of ${rows.length} right; ${total} requests → ${file}`);
  process.exit(0);
}
