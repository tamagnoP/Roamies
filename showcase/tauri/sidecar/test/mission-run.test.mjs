// Feature 21, part b: Mission Control with the real sidecar, signed in to a stand-in Anthropic on this Mac, the shell
// and the page played by this test. Guarantee 11: opening it, or any page of it, makes no request to any model, sends
// nothing anywhere, adds no line to the ledger and writes no setting. Run: npm run test:all. Clock-driven settings are
// off or far away (LESSONS.md).
//   - "bring up Mission Control" typed: the shell is told to open it; typed while stood down and while settings.json
//     can't be used: the same. "close Mission Control": told to close it.
//   - Every page, opened and chosen, refreshed on its timer: no request, no ledger line, no file written.
//   - Controls that need nothing waiting: Say a test line, Show private items here and Hide them, Open by a name that
//     isn't on the list; Stand down, as the phrase does.
//   - Closed: nothing more is sent to the window, and its timer stops.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, ledgerOf } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, settingsFileOf, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)

/** A stand-in for Anthropic's messages API, streamed; every body kept. */
async function standIn() {
  const bodies = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      bodies.push(raw);
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? '');
      const text = /pick out what to remember/.test(sys) ? '{"facts": []}' : /You compress the older part/.test(sys) ? '{"summary": "A short talk.", "facts": []}' : 'Hello.';
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
      ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, bodies, port: server.address().port };
}

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mission-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const bin = path.join(home, 'bin'), opened = path.join(home, 'opened.txt');
fs.mkdirSync(bin);
for (const name of ['open', 'xdg-open']) fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "$@" >> ${JSON.stringify(opened)}\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state, configFile = P.appFile, settingsFile = settingsFileOf(home, 'privacy'); // allowActions and missionControl are in it
const ledger = ledgerOf(P.records);
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.limits.missionRefreshSeconds = 1; d.talkKeys = false;
  d.mask = { people: ['Alice Example'], organisations: [], projects: ['Project Zebra'], other: [] }; d.masking = true;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
// A private to-do: its title is shown only after Show them here.
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [{ id: 'c1', text: 'Call the clinic about the results', status: 'open', private: true, createdAt: clock.now(), kind: 'reminder' }] }));
fs.writeFileSync(configFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } out.push(m); });
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say' || m.kind === 'notice').map((m) => m.text);
const log = activityLog(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const refusals = (t) => [...t.matchAll(/ provider_refused (\{[^\n]*\})/g)].map((m) => JSON.parse(m[1]));
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const pages = (from = 0) => out.slice(from).filter((o) => o.type === 'mission' && o.msg?.kind === 'page').map((o) => o.msg.page);
const told = (from, type) => out.slice(from).filter((o) => o.type === type).length;
/** A save of a settings file, made and seen by the sidecar (its settings_seen line). */
const saveSeen = async (write) => { const n = ((await log.settled()).match(/ settings_seen \{/g) ?? []).length; write(); await waitFor((t) => (t.match(/ settings_seen \{/g) ?? []).length > n, 10_000, 'the save seen'); };
const files = () => [configFile, settingsFile, path.join(home, '.gg', 'auth.json')].map((f) => (fs.existsSync(f) ? `${f}:${fs.statSync(f).mtimeMs}:${fs.readFileSync(f, 'utf8').length}` : `${f}:none`)).join('|');
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- missionControl.hideFromSharing: told at start (true by default)
  assert.deepEqual(out.filter((m) => m.type === 'mission_sharing'), [{ type: 'mission_sharing', hide: true }], 'hidden from sharing by default, said once');

  // ---- the phrase, typed (and "open", "show me", "could you"; "hide" to close)
  let from = await typed('Jarvis, could you show me the Mission Control, please');
  await waitFor(() => told(from, 'mission_show') === 1, 4000, 'show me');
  from = await typed('hide Mission Control');
  await waitFor(() => told(from, 'mission_hide') === 1, 4000, 'hide');
  from = await typed('Jarvis, bring up the Mission Control, please');
  await waitFor(() => told(from, 'mission_show') === 1, 4000, 'told to open');
  assert.equal(anthropic.bodies.length, 0, 'the phrase went to no model');
  from = await typed('bring up the mission control slides');
  await waitFor(() => anthropic.bodies.length === 1, 20_000, 'an everyday sentence goes to the model');
  assert.equal(told(from, 'mission_show'), 0);
  await waitFor(() => page(from).some((m) => m.kind === 'agent' && m.e?.type === 'done'), 20_000, 'its reply');
  await log.settled();

  // ---- open, every page, the timer: no request, no ledger line, no file written
  const bodies = anthropic.bodies.length, before = files(), ledgerBefore = await ledger.settledText();
  from = out.length;
  tell({ type: 'mission_open', page: 'now' });
  await waitFor(() => pages(from).length >= 1, 3000, 'Now');
  assert.equal(pages(from)[0].id, 'now');
  // round 3, item 5: every entry and every tab; a tab another entry has, or none, gives the entry's first
  const TABS_ALL = [['day', 'plan'], ['day', 'items'], ['day', 'handover'], ['day', 'remembered'], ['systems', 'models'], ['systems', 'voice'], ['systems', 'pi'], ['systems', 'tools'], ['systems', 'mac'], ['privacy', 'today'], ['privacy', 'modes'], ['privacy', 'guarantees'], ['settings', 'files'], ['settings', 'values'], ['settings', 'keys'], ['settings', 'about']];
  for (const [p, t] of TABS_ALL) { tell({ type: 'mission_page', page: p, tab: t }); await waitFor(() => pages(from).some((x) => x.id === p && x.tab === t), 3000, `${p}/${t}`); }
  { const f = out.length; tell({ type: 'mission_page', page: 'day', tab: 'models' }); await waitFor(() => pages(f).length > 0, 3000, 'day, another entry\'s tab'); assert.equal(pages(f).at(-1).tab, 'plan'); }
  { const f = out.length; tell({ type: 'mission_page', page: 'overview' }); await log.settled(); assert.equal(pages(f).length, 0, 'an old page name asks for nothing'); }
  for (const p of pages(from)) assert.doesNotMatch(JSON.stringify(p), /couldn't be built/, `${p.id}/${p.tab} builds`);
  { // round 2, item 2: the Tools page, from the sidecar's own tools: every tool has a row, and every row a tool
    const boxes = pages(from).filter((x) => x.tab === 'tools').at(-1).columns.flat(), cat = boxes.find((b) => b.title === 'The catalogue');
    assert.ok(cat && !cat.tone && /^Every tool has a row, and every row a tool \(59 rows\)\.$/.test(cat.note), `the catalogue and the tools agree (${JSON.stringify(cat)})`); // round 4, E6b: change_task and add_to_project
    assert.match(pages(from).filter((x) => x.tab === 'tools').at(-1).lead, /to forget one, go to Settings → Keys and wordings\.$/, 'where a wording is forgotten');
    assert.match(boxes.find((b) => b.title === 'What is sent').rows[0].v, /^29 tools, about [\d,]+ tokens$/, 'Claude\'s core set and the look-up (round 4, E5: two more)');
    assert.match(boxes.find((b) => b.title === 'What is sent').rows[1].v, /^22 tools, about [\d,]+ tokens$/, 'through the look-up (round 4, E6b: two more rare ones)');
    assert.match(boxes.find((b) => b.title === 'What is sent').rows[2].v, /^14 tools, about [\d,]+ tokens$/, 'the local model\'s');
    assert.match(boxes.find((b) => b.title === 'The core set').note, /^Reviewed once 30 days/);
  }
  // (written once its first sound plays or 8 s on: replies here are text only)
  { const box = () => pages(from).filter((p) => p.tab === 'models').at(-1)?.columns.flat().find((x) => x.title === 'The last request, in seconds');
    // asked again at each tick of Mission Control's timer (measure_memory), until the timing is there
    let tick = told(from, 'measure_memory'); tell({ type: 'mission_page', page: 'systems', tab: 'models' });
    await waitUntil(() => { if (box()) return true; const k = told(from, 'measure_memory'); if (k > tick) { tick = k; tell({ type: 'mission_page', page: 'systems', tab: 'models' }); } return false; }, 15_000, 'the last request\'s timing');
    const b = box();
    assert.ok(b, 'the typed request before: its timing, kept in memory with measuring off'); assert.match(b.note, /^Claude Haiku 5\.5 at Anthropic, thought \(low\), at \d\d:\d\d\. Typed, so there is no hearing time\./); // addition (a): by its name and where it runs // round 3, item 3, step 1: the level it thought at
    assert.ok(!/ timing \{/.test(await log.settled()), 'and not written to the log'); }
  const pv = pages(from).filter((p) => p.id === 'privacy');
  assert.match(JSON.stringify(pv), /1 people, 1 projects/); assert.ok(!/Alice Example|Project Zebra/.test(JSON.stringify(pages(from))), 'never a masked word');
  assert.match(JSON.stringify(pv), /"14:\d\d"|"\d\d:\d\d","request","Anthropic/, 'the earlier request is in the ledger table');
  { // round 3, item 5: Last heard, in memory only: the reply to the typed request (shown; replies here are text only), and his words, typed
    const nw = pages(from).find((p) => p.id === 'now').now; // the new look: "said" in Jarvis's half, "typed" in his
    assert.match(nw.jarvis.said.label, /^shown \d\d:\d\d ›$/, `the reply, marked shown (${JSON.stringify(nw.jarvis.said)})`); assert.deepEqual([nw.you.last.label.replace(/\d/g, '0'), nw.you.last.text], ['typed 00:00 ›', 'bring up the mission control slides']);
    assert.ok(Array.isArray(nw.tracks.marks) && nw.tracks.marks.some((m) => !m.coming && / answered you/.test(m.tip)), `Jarvis's track: the typed request answered, from the activity log (${JSON.stringify(nw.tracks.marks)})`); }
  tell({ type: 'mission_page', page: 'now' });
  const t0 = pages(from).length;
  await waitUntil(() => pages(from).length - t0 >= 2, ticks(1), 'Now refreshes on its timer (every second here)');
  assert.ok(told(from, 'measure_memory') >= 2, 'and asks the shell for memory');
  // Footprint: by part, from the shell's reading (round 3, item 5, answer 7)
  tell({ type: 'memory', asked: 'mission', processes: [{ pid: 1, parent: 0, name: 'roamies', mb: 91 }, { pid: side.pid, parent: 1, name: 'node', mb: 50 }, { pid: 77, parent: 1, name: 'roamies-voice', mb: 34 }, { pid: 78, parent: side.pid, name: 'claude', mb: 20 }], webkit: [{ pid: 9, name: 'WebKit', mb: 80 }], pressure: 1, swapMB: 0 });
  await waitFor(() => pages(from).at(-1)?.now?.tiles?.find((b) => b.title === 'Footprint')?.big === '275 MB', 3000, 'the Footprint tile on Now');
  { const f = out.length; tell({ type: 'mission_page', page: 'systems', tab: 'mac' }); await waitFor(() => pages(f).length > 0, 3000, 'This Mac');
    const fp = pages(f).at(-1).columns[0][0];
    assert.deepEqual(fp.rows.map((r) => [r.k, r.v]), [['Shell', '91 MB'], ['Sidecar', '50 MB'], ['The claude program', '20 MB'], ['Hearing helper', '34 MB'], ["The pages' web content", '80 MB']], 'the sidecar known by its own pid');
    const t2 = pages(f).length; await waitUntil(() => pages(f).length - t2 >= 1, ticks(1), 'This Mac refreshes on its timer'); }
  { const f = out.length; tell({ type: 'mission_page', page: 'settings', tab: 'files' }); await waitUntil(() => pages(f).length > 0, 3000, 'Settings'); }
  { const t1 = pages(from).length; await log.settled(); // its timer doesn't run for a page with no live value (no measure_memory either)
    assert.equal(pages(from).length, t1, 'a page with no live value is not sent again'); }

  // ---- controls that need nothing waiting
  tell({ type: 'mission_page', page: 'privacy', tab: 'today' }); await log.settled();
  // A private to-do: its title only after Show them here, and hidden again when a call starts (the microphone is on)
  { const f = out.length; tell({ type: 'mission_page', page: 'privacy', tab: 'modes' }); await waitFor(() => pages(f).length > 0, 3000, 'privacy');
    assert.ok(!/Call the clinic/.test(JSON.stringify(pages(f))), 'no private title before it is asked for');
    tell({ type: 'mission_act', act: 'show_private' }); await waitFor(() => /Call the clinic/.test(JSON.stringify(pages(f).at(-1))), 3000, 'shown when asked');
    clearInterval(timer); tell({ type: 'presence', idle: 1, mic: true, net: true });
    await waitFor(() => !/Call the clinic/.test(JSON.stringify(pages(f).at(-1))), 3000, 'hidden again when a call starts');
    await log.has(/ mission_private_hidden \{"why":"call"\}/);
    assert.ok(!(await log.settled()).includes('Call the clinic'), 'never in the log');
    beat(); timer = setInterval(beat, 1000); }
  tell({ type: 'mission_act', act: 'show_private' }); tell({ type: 'mission_act', act: 'hide_private' });
  tell({ type: 'mission_act', act: 'open', id: '../../etc/passwd' }); tell({ type: 'mission_act', act: 'open', id: 'reference' }); tell({ type: 'mission_act', act: 'rm_rf' });
  tell({ type: 'mission_act', act: 'test_line' });
  await waitFor(() => said(from).some((t) => /This is how I sound/.test(t)), 3000, 'the test line');
  await log.settled();
  assert.equal(anthropic.bodies.length, bodies, 'no request: opening, pages, timer, controls');
  assert.equal(await ledger.settledText(), ledgerBefore, 'no ledger line');
  assert.equal(files(), before, 'no file written: sidekick.json, settings/privacy.json, the ledger, auth.json');
  assert.ok(!fs.existsSync(opened) || !/passwd/.test(fs.readFileSync(opened, 'utf8')), 'a name not on the list opens nothing');
  assert.ok(!/rm_rf/.test(await log.settled()), 'an unknown control isn\'t even logged');

  // ---- Stand down from it, then the phrase while stood down; then with settings.json broken
  tell({ type: 'mission_act', act: 'stand_down' });
  await waitFor((t) => / stand_down \{"by":"mission"/.test(t), 3000, 'stood down by Mission Control');
  await waitFor(() => pages(from).at(-1)?.header?.state === 'Stood down', 3000, 'shown stood down');
  from = await typed('bring up Mission Control');
  await waitFor(() => told(from, 'mission_show') === 1, 3000, 'opens while stood down');
  { const f = out.length; tell({ type: 'mission_page', page: 'now' }); await waitFor(() => pages(f).length > 0, 3000, 'a page'); assert.equal(pages(f).at(-1).header.state, 'Stood down', 'and stand down goes on'); assert.equal(pages(f).at(-1).now.jarvis.title, 'Stood down', 'Jarvis\'s half says so'); }
  const good = fs.readFileSync(settingsFile, 'utf8');
  fs.writeFileSync(settingsFile, good.replace('{', '{ oops'));
  await log.settled();
  from = await typed('bring up Mission Control');
  await waitFor(() => told(from, 'mission_show') === 1, 3000, 'opens while settings.json can\'t be used');
  from = out.length;
  tell({ type: 'mission_page', page: 'settings', tab: 'files' });
  await waitFor(() => /A file can't be used/.test(JSON.stringify(pages(from).at(-1) ?? {})), 3000, 'its Settings page shows the line');
  { const f = out.length; tell({ type: 'mission_page', page: 'now' }); await waitFor(() => pages(f).length > 0, 3000, 'Now'); assert.match(pages(f).at(-1).now.jarvis.title, /^Requests are refused/, 'first on Now, before stand down'); }
  { const f = out.length; tell({ type: 'mission_open', page: 'settings' }); await log.settled();
    assert.equal(told(f, 'mission_sharing'), 0, 'while the file can\'t be used, nothing changes (still hidden)'); }
  // (readable again: said then, or at the next open, whichever comes first; once either way)
  { const f = out.length; const d = JSON.parse(good); d.missionControl = { hideFromSharing: false }; await saveSeen(() => fs.writeFileSync(settingsFile, JSON.stringify(d, null, 2)));
    tell({ type: 'mission_open', page: 'settings' }); await waitFor(() => told(f, 'mission_sharing') === 1, 3000, 'the setting turned off'); await log.settled();
    assert.equal(told(f, 'mission_sharing'), 1);
    assert.deepEqual(out.slice(f).find((m) => m.type === 'mission_sharing'), { type: 'mission_sharing', hide: false }); }
  { const f = out.length; await saveSeen(() => fs.writeFileSync(settingsFile, good)); tell({ type: 'mission_open', page: 'settings' }); await waitFor(() => told(f, 'mission_sharing') === 1, 3000, 'back on');
    assert.deepEqual(out.slice(f).find((m) => m.type === 'mission_sharing'), { type: 'mission_sharing', hide: true }); }
  from = await typed('close Mission Control');
  await waitFor(() => told(from, 'mission_hide') === 1, 3000, 'told to close');

  // ---- the switches. Queue item 5 (the owner, 2026-11-29): the four that protect something are set in settings.json,
  // greyed in the menu, and change nothing when clicked; the Settings page shows them in their own box.
  { const menuNow = () => out.filter((m) => m.type === 'menu' && Array.isArray(m.items)).at(-1).items;
    const ids = menuNow().map((i) => i.id).filter(Boolean);
    for (const id of ['mission', 'models', 'setup', 'replies', 'moved_head', 'actions', 'sound', 'logs', 'diagnostics', 'quit']) assert.ok(ids.includes(id), `the menu has ${id}`);
    assert.ok(!ids.includes('panel'), 'no Open Panel…');
    assert.deepEqual(menuNow().find((i) => i.id === 'moved_head'), { id: 'moved_head', label: 'Set in the settings files', enabled: false });
    assert.ok(ids.indexOf('moved_head') > ids.indexOf('sound') && ids.indexOf('actions') > ids.indexOf('moved_head'), 'under the heading, after the menu\'s own switches');
    assert.deepEqual(menuNow().find((i) => i.id === 'models').items.map((i) => [i.id, i.checked]).find(([id]) => id === 'choose:claude-haiku-5-5'), ['choose:claude-haiku-5-5', true], 'the models settings/models.json lists, the current one ticked (round 3, item 3, step 1)');
    assert.deepEqual(menuNow().find((i) => i.id === 'actions'), { id: 'actions', label: 'Allow File Edits & Commands', checked: false, enabled: false });
    const f = out.length; tell({ type: 'mission_page', page: 'settings', tab: 'values' });
    await waitFor(() => pages(f).length > 0, 3000, 'the Settings page');
    const box = (t) => pages(f).at(-1).columns.flat().find((b) => b.title === t);
    assert.ok(box('In the settings files') && !box('In the settings files').actions && box('In the menu') && !box('In the menu').actions, 'two boxes, with no controls');
    assert.match(JSON.stringify(box('In the settings files').rows), /allowActions[^\]]*off/); assert.match(JSON.stringify(box('In the menu').rows), /Sound cues/);
    const sk = fs.readFileSync(configFile, 'utf8');
    for (const id of ['actions', 'autolisten', 'mutetalk', 'voice']) tell({ type: 'menu', id });
    tell({ type: 'set_actions', on: true }); tell({ type: 'set_keys', summon: 'Control+Alt+KeyQ' });
    await waitFor((t) => (t.match(/switch_refused/g) ?? []).length === 6, 3000, 'each refused, and logged');
    assert.equal(fs.readFileSync(configFile, 'utf8'), sk, 'sidekick.json unchanged'); assert.equal(menuNow().find((i) => i.id === 'actions').checked, false, 'still off');
    assert.match(JSON.stringify(pages(f).at(-1)), /allowActions[^\]]*off/);
    // set in settings/models.json: shown at the next look, and the tools follow at the next use
    fs.writeFileSync(settingsFile, good.replace('"allowActions": false', '"allowActions": true'));
    const g = out.length; tell({ type: 'mission_page', page: 'settings', tab: 'files' }); tell({ type: 'mission_page', page: 'settings', tab: 'values' });
    await waitFor(() => pages(g).length > 0 && /allowActions[^\]]*allowed/.test(JSON.stringify(pages(g).at(-1))), 3000, 'Mission Control shows it');
    // while settings.json can't be used: the strict side (file edits off), whatever the file said
    fs.writeFileSync(settingsFile, good.replace('"allowActions": false', '"allowActions": true').replace('{', '{ oops'));
    const h = out.length; tell({ type: 'mission_page', page: 'settings', tab: 'files' }); tell({ type: 'mission_page', page: 'settings', tab: 'values' });
    await waitFor(() => pages(h).length > 0 && /allowActions[^\]]*off/.test(JSON.stringify(pages(h).at(-1))), 3000, 'the strict side while the file is broken');
    await saveSeen(() => fs.writeFileSync(settingsFile, good));
    from = out.length; tell({ type: 'menu', id: 'mission' }); await waitFor(() => told(from, 'mission_show') === 1, 3000, 'Open Mission Control in the menu'); }

  // ---- closed: nothing more is sent
  tell({ type: 'mission_page', page: 'now' }); await log.settled();
  tell({ type: 'mission_closed', why: 'phrase' });
  from = out.length; await log.settled();
  assert.equal(pages(from).length, 0, 'nothing sent after closing'); assert.equal(told(from, 'measure_memory'), 0, 'its timer stopped');
  tell({ type: 'mission_act', act: 'test_line' }); tell({ type: 'mission_page', page: 'systems', tab: 'pi' }); await log.settled();
  assert.equal(pages(from).length, 0, 'and a stray message from the page does nothing');
  assert.equal(anthropic.bodies.length, bodies, 'still no request');
  assert.ok(!/ uncaught| unhandled/.test(await log.settled()), 'nothing uncaught');
  assert.equal(side.exitCode, null, 'still running');
  console.log('  the phrase (typed; stood down; settings broken), every entry and tab, the timers, the controls: no request, no ledger line, nothing written; closed: nothing sent');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('Mission Control, the sidecar run: passed');
process.exit(0);
