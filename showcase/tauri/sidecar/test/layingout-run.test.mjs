// Feature 45 (queue item 8c), with the real sidecar signed in to a stand-in Anthropic on this Mac (it answers 500, and
// nothing should reach it), the shell and the page played by this test, a stand-in hands helper (fake-find-hands.mjs)
// and spoken replies on, in the Mac's voice. "layingOut.minutesBefore" is 1. Run: npm run test:all (about 5 minutes).
// Four slots kept for to-dos today (Super Productivity isn't running, so they are slots kept, not booked):
//   - "Old talk", under way when the app starts: skipped, logged "started".
//   - "Grant budget", with two notes linked (one on its task page, one linking to it by hand): one line with the
//     count and "Shall I show them?"; Show puts both titles on the card; a pick shows the note in Finder (reveal),
//     nothing opened.
//   - "Read Stringer", which he named a minute before ("where is Read Stringer.pdf?", answered by code): skipped,
//     logged "spoke".
//   - "Dr Lee", private: shown with its title, spoken as "A private block starts at HH:MM.".
//   - "Board slides", with a note linked, its question left unanswered: it closes when the block starts (the owner,
//     2026-11-30, Q12), logged "closed".
// The log has counts and one-word reasons only, never a title. No request reaches the stand-in.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { SHOW_CHOICES, layLine } from '../layingout.mjs';
import { keepErr } from './keeperr.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 10 * 60_000) await sleep(left + 30_000); } // all four blocks on one day
{ const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m >= 3 * 60 + 50 && m < 4 * 60 + 10) await sleep((4 * 60 + 10 - m) * 60_000); } // away from the 04:00 day turn

const bodies = [];
const server = http.createServer((req, res) => { let raw = ''; req.on('data', (d) => { raw += d; }).on('end', () => { bodies.push(raw); res.writeHead(500); res.end(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'layingout-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const record = path.join(tmp, 'hands.jsonl'), items = path.join(tmp, 'items.json');
fs.writeFileSync(record, ''); fs.writeFileSync(items, '[]');
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1', ROAMIES_HANDS: path.join(SIDECAR, 'test', 'fake-find-hands.mjs'), FIND_RECORD: record, FIND_ITEMS: items };
const dir = path.join(home, 'Documents', 'roamies-pi'), vault = path.join(home, 'Documents', 'roamies-vault');
fs.mkdirSync(path.join(home, '.gg', 'sidekick'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${server.address().port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.briefings = {}; d.selfCheck.on = false; // clock-driven, off (LESSONS.md)
  d.layingOut.minutesBefore = 1;
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const T = Date.now(), iso = new Date(T).toISOString();
const START = { c4: T - 5 * 60_000, c1: T + 100_000, c3: T + 130_000, c2: T + 200_000, c5: T + 290_000 };
const TITLE = { c1: 'Grant budget', c2: 'Dr Lee', c3: 'Read Stringer', c4: 'Old talk', c5: 'Board slides' };
const slot = (id) => ({ id: `k${id}`, at: iso, todo: id, title: TITLE[id], start: START[id], minutes: 30 });
fs.mkdirSync(path.join(vault, 'Tasks'), { recursive: true }); fs.mkdirSync(path.join(vault, '.obsidian'));
fs.writeFileSync(path.join(vault, 'Tasks', 'Grant budget.md'), '# Grant budget\n\n- note [[Budget notes]]\n');
fs.writeFileSync(path.join(vault, 'Budget notes.md'), 'Travel line is too high.\n');
fs.writeFileSync(path.join(vault, 'Sheet ideas.md'), 'See [[Tasks/Grant budget]].\n');
fs.writeFileSync(path.join(vault, 'Tasks', 'Board slides.md'), '# Board slides\n\n- note [[Slide notes]]\n'); fs.writeFileSync(path.join(vault, 'Slide notes.md'), 'Three slides.\n');
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true, actions: ['c4', 'c1', 'c3', 'c2', 'c5'].map(slot) }, taskPages: { c1: { name: 'Grant budget', title: 'Grant budget' }, c5: { name: 'Board slides', title: 'Board slides' } } }));
const todo = (id, extra = {}) => ({ id, text: TITLE[id], due: null, createdAt: T, status: 'open', remindedAt: null, kind: 'commitment', ...extra });
fs.writeFileSync(path.join(home, '.gg', 'sidekick', 'memory.json'), JSON.stringify({ version: 1, facts: [], commitments: [todo('c1'), todo('c2', { private: true }), todo('c3'), todo('c4'), todo('c5')] }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'voice' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text.replace(/, sir(?=[.!?])/g, ''));
const spokeChars = (from) => page(from).filter((m) => m.kind === 'speech' && m.end && m.chars).map((m) => m.chars);
const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-8).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 90)).join(' / ')})`); };
const withSir = (line) => [line.length, line.replace(/\.$/, ', sir.').length, line.replace(/\?$/, ', sir?').length];
const reveals = () => fs.readFileSync(record, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.args[0] === 'reveal');
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);

  // "Old talk" is under way: skipped at the first look
  await waitFor(() => / laying_out_skipped \{"why":"started"\}\n/.test(logText()), 25_000, 'the block under way is skipped');

  // he names "Read Stringer" (answered by code: a file search, no model)
  let from = await typed('where is Read Stringer.pdf?');
  await waitFor(() => / find_file /.test(logText()), 10_000, 'the search');
  await sleep(1500);

  // "Grant budget": one line, the count, and the offer
  from = out.length;
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Grant budget starts at/.test(m.placeholder ?? '')), 75_000, 'the Grant budget line');
  const q = page(from).find((m) => m.kind === 'ask' && /^Grant budget starts at/.test(m.placeholder ?? ''));
  const line = layLine({ title: 'Grant budget', start: START.c1, notes: 2 });
  assert.equal(q.placeholder.split('\n')[0].replace(/, sir(?=[.!?])/g, ''), line.shown);
  assert.deepEqual(q.choices, [...SHOW_CHOICES]);
  assert.ok(Date.now() < START.c1 && Date.now() >= START.c1 - 60_000 - 1000, 'within the minute before it starts');
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'the line spoken');
  assert.ok(Math.abs(spokeChars(from)[0] - line.said.length) <= 8, `spoken in full (${spokeChars(from)} for ${line.said.length}; the form of address and the sentence joins aside)`);
  assert.match(logText(), / laying_out \{"notes":2\}\n/);
  // Show: the titles on the card
  from = out.length;
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => page(from).some((m) => m.kind === 'found' && m.rows), 5000, 'the card');
  const card = page(from).find((m) => m.kind === 'found' && m.rows);
  assert.deepEqual(card.rows.map((r) => [r.name, r.where, r.folder]).sort(), [['Budget notes', 'in the vault', false], ['Sheet ideas', 'in the vault', false]]);
  assert.equal(card.said, 'notes for Grant budget'); assert.equal(card.total, 2);
  assert.ok(!JSON.stringify(card).includes(vault), 'no path on the card');
  assert.match(logText(), / laying_out_show \{"show":true\}\n/);
  // a pick: shown in Finder, nothing opened
  from = out.length;
  const n = card.rows.find((r) => r.name === 'Budget notes').n;
  tell({ type: 'found_pick', id: card.id, n });
  await waitFor(() => said(from).includes('Showing Budget notes in Finder.'), 8000, 'shown in Finder');
  assert.deepEqual(reveals().map((r) => JSON.parse(r.input).path), [path.join(vault, 'Budget notes.md')]);

  // "Read Stringer": he named it a minute before: skipped
  await waitFor(() => / laying_out_skipped \{"why":"spoke"\}\n/.test(logText()), 60_000, 'the block he spoke about is skipped');
  assert.ok(!said(0).some((t) => /^Read Stringer starts/.test(t)));

  // "Dr Lee", private: shown with its title, spoken without it
  from = out.length;
  await waitFor(() => said(from).some((t) => /^Dr Lee starts at/.test(t)), 90_000, 'the private block\'s line');
  const p = layLine({ title: 'Dr Lee', start: START.c2, hidden: true });
  assert.equal(said(from).find((t) => /^Dr Lee starts at/.test(t)), p.shown);
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'spoken');
  assert.ok(withSir(p.said).includes(spokeChars(from)[0]), `"${p.said}" spoken, not the title (${spokeChars(from)})`);
  assert.ok(!page(from).some((m) => m.kind === 'ask'), 'no notes: no question');

  // "Board slides": the question left unanswered closes when the block starts (the owner, 2026-11-30, Q12)
  from = out.length;
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Board slides starts at/.test(m.placeholder ?? '')), 120_000, 'the Board slides line');
  const bq = page(from).find((m) => m.kind === 'ask' && /^Board slides starts at/.test(m.placeholder ?? ''));
  await waitFor(() => page(from).some((m) => m.kind === 'cancel_ask' && m.id === bq.id), START.c5 - Date.now() + 8000, 'the question closed at the start');
  assert.ok(Date.now() >= START.c5 - 500, 'not before the block starts');
  await waitFor(() => / laying_out_show \{"show":false,"closed":"started"\}\n/.test(logText()), 3000, 'logged');
  assert.ok(!page(from).some((m) => m.kind === 'found' && m.rows), 'no card');

  // the log: counts and one-word reasons only; nothing to a model
  assert.equal((logText().match(/ laying_out \{/g) ?? []).length, 3);
  assert.equal((logText().match(/ laying_out_skipped \{/g) ?? []).length, 2);
  assert.doesNotMatch(logText(), /Grant|budget|Dr Lee|Stringer|Old talk|Budget notes|Sheet ideas|Board slides|Slide notes/i, 'no title in the log');
  const st = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  assert.deepEqual(Object.keys(st.layingOut.done).sort(), ['c1', 'c2', 'c3', 'c4', 'c5'].map((id) => `${id}@${START[id]}`).sort(), 'kept by id and start');
  assert.doesNotMatch(JSON.stringify(st.layingOut), /Grant|Dr Lee|Stringer|Board/);
  assert.equal(bodies.length, 0, 'nothing sent to a model');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
  server.close();
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log('laying out, the sidecar run: passed');
