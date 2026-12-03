// Feature 21, part b: Mission Control's pages (mission.mjs), its phrases, and how the sidecar wires it. Guarantee 11:
// opening it makes no request, sends nothing, adds no ledger line and writes no setting. Run: node test/mission.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ACTS, OPENABLE, PAGES, TIMED, TITLES, buildPage, clock, dial, guarantees, hearingRows, localState, maskGroups, maskingState, sandboxState, voiceName, workingDay } from '../mission.mjs';
import { toolsSnapshot } from '../catalogue.mjs';
import { isMissionClose, isMissionOpen } from '../phrases.mjs';
import { STAND_FILL, isStandDown } from '../standdown.mjs';

const sidecar = new URL('..', import.meta.url).pathname;
const src = fs.readFileSync(path.join(sidecar, 'mission.mjs'), 'utf8');
const side = fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8');

// ---- 1. it imports nothing: no model, network, file or process can be reached from it
assert.doesNotMatch(src, /^\s*import\b/m, 'mission.mjs imports nothing');
assert.doesNotMatch(src, /\brequire\(|\bimport\(|\bfetch\(|process\.|globalThis/, 'and loads nothing at run time');

// ---- 2. the phrases, by code: with the small words, typed or said; and the everyday sentences that must not open it
const fill = [...STAND_FILL, 'jarvis', 'sir'];
for (const t of ['bring up Mission Control', 'Jarvis, bring up the Mission Control, please', 'Jarvis, please bring up the Mission Control', 'Bring up mission control, sir.', 'okay jarvis bring up mission control now',
  'open Mission Control', 'open the mission control', 'show Mission Control', 'show me the Mission Control', 'Jarvis, show me mission control, please', 'can you bring up mission control',
  'Jarvis, could you open the Mission Control, please?', 'could you please show me mission control', 'can you show me the mission control sir'])
  assert.ok(isMissionOpen(t, fill), `opens: ${t}`);
for (const t of ['bring up the mission control slides', 'what is mission control?', 'bring up the mission', 'close the control panel', 'bring up Mission Control and the calendar',
  'bring up mission control bring up mission control', 'mission control', '', 'please', 'show me the mission control slides', 'open the mission control app', 'show the mission',
  'you bring up mission control', 'can bring up mission control', 'could open mission control', 'can you', 'show me', 'open mission control can you open mission control',
  'show me how mission control works', 'open a mission control', 'bring mission control up', 'up mission control', 'hide mission control', 'close mission control'])
  assert.ok(!isMissionOpen(t, fill), `doesn't open: ${t}`);
for (const t of ['close Mission Control', 'Jarvis, close the Mission Control, please', 'hide Mission Control', 'hide the mission control, sir', 'could you close mission control', 'Jarvis, can you hide the Mission Control please'])
  assert.ok(isMissionClose(t, fill), `closes: ${t}`);
for (const t of ['close the control panel', 'close mission control and the browser', 'close mission', 'bring up mission control', 'hide the mission', 'hide my mission control notes', 'you close mission control', 'open mission control'])
  assert.ok(!isMissionClose(t, fill), `doesn't close: ${t}`);
// the same matching as the stand-down phrase
for (const t of ['jarvis bring up mission control please', 'bring up mission control slides']) assert.equal(isMissionOpen(t, fill), isStandDown(t, ['bring', 'up', 'mission', 'control'], fill));

// ---- 3. every page from a fixture
const now = new Date(2026, 10, 27, 14, 5).getTime(), at = (h, m) => new Date(2026, 10, 27, h, m).getTime();
const fx = {
  now, name: 'Jarvis', state: 'Speaking', stood: false, budget: { spoken: 2, perHour: 4 }, providerLabel: 'Anthropic',
  recent: [{ kind: 'said', text: 'Epoch 40 of 60, sir.', at: at(14, 4) }, { kind: 'ask', text: 'How is the run going?', at: at(14, 4) }],
  approval: { prompt: 'Add a plot of Dice per epoch to report.md', mode: 'edit', project: '~/Projects/seg', followUp: false, auto: 0 },
  queue: [{ kind: 'checkin', text: 'Check-in: figure for panel 2' }],
  calendar: { dayStart: 540, dayEnd: 1080, lunch: [750, 810] }, // as loadSettings keeps it: minutes since midnight
  blocks: [{ start: at(14, 0), end: at(15, 30), title: 'Retrain on plate 4', done: false }, { start: at(16, 0), end: at(17, 30), title: '[private]', done: false }, { start: at(9, 0), end: at(10, 30), title: 'State of the art', done: true }],
  dueItems: [{ title: 'Finish the state of the art', when: 'today 20:00', overdue: false }], due: { today: 1, overdue: 0 },
  pending: [{ brief: 'Send to pi: create flow.txt', at: at(13, 42) }],
  openItems: [{ id: 'oi-1', text: 'Decide the loss for the boundary class', day: '2026-11-17' }],
  handover: { day: '2026-11-26', decided: ['train on plates 1 to 4'], remember: ['the grant office wants PDFs'] },
  ledger: [ // as the file has them, oldest first
    { t: now - 864e5, kind: 'request', where: 'provider', provider: 'anthropic', tokens: { new: 5 }, captures: {} },
    { t: at(13, 20), kind: 'pi', where: 'provider', provider: '', tokens: {}, captures: {} },
    { t: at(13, 41), kind: 'request', where: 'mac', provider: '', model: 'e4b', tokens: { new: 1200, cacheRead: 0, cacheWrite: 0, out: 110 }, captures: { marked: 0, screenshots: 0, photos: 0 }, private: true },
    { t: at(14, 4), kind: 'request', where: 'provider', provider: 'anthropic', model: 'claude-haiku-5-5', tokens: { new: 1000, cacheRead: 30000, cacheWrite: 0, out: 204 }, captures: { marked: 0, screenshots: 0, photos: 0 }, windowTexts: 0, fileTexts: 0, fileChars: 0, swaps: 2, swapsBack: 1, private: false },
  ],
  answering: 'Claude Haiku 5.5', model: 'Claude Haiku 5.5', reach: 'your Claude subscription', conversation: 'since 09:02 · 12,400 of 40,000 tokens',
  local: { address: 'http://127.0.0.1:8080/v1', own: true, running: false, model: 'e4b', last: null }, voice: { engine: 'kokoro', kokoro: 'bm_george', mac: 'Daniel' }, voiceHelper: 'ready · 675 MB',
  hearing: { keys: '⌃⌥', seconds: 10, questions: false, snap: 'Control+Option+A', snapSeconds: 12 }, mic: false, phrases: ['stand down', 'bring up Mission Control'], timing: null,
  memory: { page: 86 * 2 ** 20, shell: 25 * 2 ** 20, sidecar: 62 * 2 ** 20 }, machine: { total: 16 * 2 ** 30, used: 11.2 * 2 ** 30, diskFree: 212 * 2 ** 30, swap: 0 },
  privateMode: false, privateItems: { todos: 1, notes: 0 }, privateShown: null,
  masking: { setting: true, groups: maskGroups({ people: ['Alice Example', 'Bob Example'], organisations: ['Acme Example'], projects: [] }) }, sandbox: true,
  facts: [{ id: 'f1', text: 'Figures go out as PDF' }], vault: '~/Documents/vault', dailyNote: 'Daily/2026-11-27',
  pi: { busy: false, today: [{ at: at(13, 20), task: 'Tidy the imports', mode: 'edit', status: 'done · 41 s' }], undo: { when: '13:20', command: 'git -C "/Users/x/p" restore --source=refs/roamies/2026-11-27_132000 --worktree -- .' }, project: '~/Projects/seg', projects: 3, readOnly: 2, maxMinutes: 60, docker: false, sandbox: true },
  guards: { lastSnapshot: 'today, 13:20', neverLook: 6, neverLookNames: ['1Password', 'Messages'], answerWindow: 10 },
  tools: toolsSnapshot({ sizes: new Map([['open', 400], ['show_day', 800]]), toolUse: { open: { model: 2, code: 0, last: '2026-11-27' } }, wordings: [] }),
  settingsProblem: null, missing: ['mask', 'limits.findMatches'], settings: { rows: [['Working day', '09:00 to 18:00', true]] }, keys: [['Talk', 'hold ⌃⌥']], build: '0.1.34',
};
assert.deepEqual(PAGES, ['overview', 'today', 'privacy', 'models', 'pi', 'memory', 'tools', 'safeguards', 'settings'], 'the spec\'s order, with the Tools page (round 2, item 2)');
for (const id of PAGES) {
  const p = buildPage(id, fx);
  assert.equal(p.id, id); assert.equal(p.title, TITLES[id]); assert.ok(Array.isArray(p.columns) && p.columns.length >= 2, `${id}: columns`);
  assert.deepEqual(p.nav.map((n) => n.id), PAGES);
  assert.equal(p.header.name, 'Jarvis'); assert.equal(p.header.when, 'Friday 27 November · 14:05'); assert.equal(p.header.unasked, 'Spoke unasked 2 of 4 this hour');
  assert.equal(p.header.standDown.act, 'stand_down');
  assert.equal(p.timed, TIMED.has(id));
  const text = JSON.stringify(p);
  assert.doesNotMatch(text, /couldn't be built/, `${id} builds`);
  for (const w of ['Alice Example', 'Bob Example', 'Acme Example']) assert.ok(!text.includes(w), `${id}: never a masked word`);
  for (const a of text.matchAll(/"act":"([a-z_]+)"/g)) assert.ok(ACTS.includes(a[1]), `${id}: ${a[1]} is a known control`);
  for (const o of text.matchAll(/"act":"open"[^}]*"id":"([^"]+)"/g)) assert.ok(OPENABLE.includes(o[1]), `${id}: opens ${o[1]} by name`);
}
assert.deepEqual([...TIMED].sort(), ['models', 'overview', 'today'], 'the pages with a time-driven value');
// Stood down: the state, no Stand down button.
const sd = buildPage('overview', { ...fx, stood: true });
assert.equal(sd.header.state, 'Stood down'); assert.equal(sd.header.standDown, null); assert.equal(sd.header.tone, 'grey');
// A part that fails says so; the page still comes.
assert.match(JSON.stringify(buildPage('privacy', { ...fx, ledger: 7 })), /couldn't be built/);
assert.equal(buildPage('nonsense', fx).id, 'overview');

// Overview
const ov = buildPage('overview', fx), ovt = JSON.stringify(ov);
assert.match(ovt, /How is the run going\?/); assert.match(ovt, /Epoch 40 of 60/); assert.match(ovt, /"pi_send"/); assert.match(ovt, /Quiet queue · 1/);
assert.match(ovt, /"big":"1","bigNote":"requests to Anthropic · 31,000 tokens"/, 'today\'s requests only, and their tokens sent');
assert.match(ovt, /page 86 MB · shell 25 MB · sidecar 62 MB/);
// Today: the dial is the working day
const d = dial(fx);
assert.deepEqual([d.start, d.end, d.now], [540, 1080, 845]); assert.deepEqual(d.lunch, [750, 810]); assert.equal(d.blocks.length, 3);
assert.equal(dial({ ...fx, now: at(20, 0) }).now, null, 'after the working day: no now line');
const tt = JSON.stringify(buildPage('today', fx));
assert.match(tt, /"text":"Retrain on plate 4","sub":"14:00 to 15:30","tag":"Now"/); assert.match(tt, /"\[private\]"/); assert.match(tt, /"tag":"Done"/);
// Privacy: the ledger, today's lines only, never content; private titles only when asked
const pv = buildPage('privacy', fx), pvt = JSON.stringify(pv);
const table = pv.columns[0][1].table;
assert.deepEqual(table.head, ['Time', 'Kind', 'Went to', 'Tokens']); assert.equal(table.rows.length, 3, 'yesterday\'s line isn\'t shown');
assert.deepEqual(table.rows[0], ['14:04', 'request', 'Anthropic · 2 words masked', '31,204']);
assert.deepEqual(table.rows[1], ['13:41', 'request', 'this Mac, e4b · private', '1,310']);
assert.deepEqual(table.rows[2], ['13:20', 'hand-off', 'pi', 'not seen']);
assert.match(pvt, /2 people, 1 organisations/); assert.match(pvt, /"act":"show_private"/); assert.doesNotMatch(pvt, /"act":"hide_private"/);
{ // the claude program's download (the owner, 2026-11-28 19:24): its own row, never in the tokens sent
  const dl = { t: new Date(2026, 10, 27, 14, 1).getTime(), kind: 'download', where: 'provider', provider: 'registry.npmjs.org', model: 'claude program', tokens: { new: 0, cacheRead: 0, cacheWrite: 0, out: 0 }, captures: {} };
  const p2 = buildPage('privacy', { ...fx, ledger: [...fx.ledger, dl] });
  assert.deepEqual(p2.columns[0][1].table.rows[0], ['14:01', "the claude program's download", 'registry.npmjs.org', 'none']);
  assert.equal(JSON.stringify(p2.columns[0][0]), JSON.stringify(pv.columns[0][0]), 'the totals are the same as without it');
}
const shown = JSON.stringify(buildPage('privacy', { ...fx, privateShown: ['Call the clinic'] }));
assert.match(shown, /Call the clinic/); assert.match(shown, /"act":"hide_private"/);
assert.ok(!JSON.stringify(buildPage('privacy', fx)).includes('Call the clinic'));
// Pi: the same Send and Don't send; the undo command to copy, never run
const pp = JSON.stringify(buildPage('pi', fx));
assert.match(pp, /"act":"pi_send","label":"Send"/); assert.match(pp, /"act":"pi_dont","label":"Don't send"/); assert.match(pp, /"copy":"git -C/); assert.match(pp, /"act":"pi_stop","label":"Stop pi now","tone":"amber","disabled":true/);
assert.match(JSON.stringify(buildPage('pi', { ...fx, approval: { ...fx.approval, mode: 'read', auto: 10 } })), /"Asking pi in 10 s".*"Send now"/);
assert.match(JSON.stringify(buildPage('pi', { ...fx, approval: null })), /No hand-off is waiting/);
// Memory: Forget asks first; Dealt with and Let go
const mm = JSON.stringify(buildPage('memory', fx));
assert.match(mm, /"act":"fact_forget","label":"Forget","id":"f1","ask":"Forget \\"Figures go out as PDF\\"\?"/); assert.match(mm, /"act":"item_dealt","label":"Dealt with","id":"oi-1"/); assert.match(mm, /"act":"item_go","label":"Let go","id":"oi-1"/);
// Safeguards: every guarantee, a state only where code checks one
const g = guarantees(fx);
assert.deepEqual(g.map((x) => x.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
assert.deepEqual(g.filter((x) => x.state).map((x) => x.n), [9]);
assert.match(JSON.stringify(g), /6 apps are never looked at/); assert.match(JSON.stringify(g), /Last one: today, 13:20/);
// Settings: read only, the missing settings, and the problem line when the file can't be used
const st = JSON.stringify(buildPage('settings', fx));
assert.match(st, /2 settings missing/); assert.match(st, /Based on Roamies by Ken Kai, AGPL-3\.0\./); assert.doesNotMatch(JSON.stringify(buildPage('settings', fx).columns), /"act":"(?!open")/, 'nothing but Open on Settings (Stand down is in the header)');
assert.match(JSON.stringify(buildPage('settings', { ...fx, settingsProblem: 'settings.json has a mistake on line 3, column 7.' })), /The file can't be used.*line 3, column 7/);
{ const { OWN_FILES } = await import('../safety.mjs'); assert.deepEqual([...OPENABLE].sort(), Object.keys(OWN_FILES).sort(), 'the page offers what safety.mjs allows, no more'); }
assert.deepEqual(maskGroups({ people: ['a'], organisations: [], other: ['b', 'c'], junk: ['x'] }), { people: 1, other: 2 }); assert.deepEqual(maskGroups(null), {});

// ---- 4. the sidecar's side
assert.match(side, /else if \(m\.type === 'mission_act'\) \{ if \(missionOn\) missionAct\(m\)/, 'controls only while it is open');
assert.match(side, /if \(!ACTS\.includes\(a\)\) return;/, 'only the known controls');
assert.match(side, /else if \(a === 'open' && OPENABLE\.includes\(id\)\) missionOpenFile\(id\);/, 'opens Roamies\' own files, by name');
assert.match(side, /else if \(a === 'fact_forget'\) \{ if \(m\.confirmed === true && id\) \{ const was = oldDue\(\); await forgetFact\(id\);/, 'Forget after the yes');
assert.match(side, /if \(a === 'stand_down'\) standDownNow\('mission'\);/, 'the same as the phrase');
assert.match(side, /else if \(a === 'pi_stop'\) \{ if \(pi\.busy\(\)\) pi\.stop\(\); \}/);
assert.match(side, /if \(text\?\.trim\(\) && missionPhrase\(text, 'typed'\)\) return; \/\/ [^\n]*\n  if \(text\?\.trim\(\) && companyPhrase\(text, 'typed'\)\) return; \/\/ [^\n]*\n  if \(text\?\.trim\(\) && settingsGate\(false\)\) return;/, 'typed: before the settings gate and before stand down ends');
assert.match(side, /if \(isStandDown\(text, \.\.\.standPhrase\(\)\)\) \{ ui\(\{ kind: 'heard' \}\); standDownNow\('phrase'\); return; \}\n  if \(missionPhrase\(text, 'voice'\)\) \{ ui\(\{ kind: 'heard' \}\); return; \}/, 'said: the same');
const ms = side.slice(side.indexOf('function missionSource('), side.indexOf('const tildeOf'));
for (const bad of ['oneShot', 'enqueue(', 'ledger.record', 'saveConfig', 'writeState', 'writeFile', 'agent.', 'localRoute', 'send(']) assert.ok(!ms.includes(bad), `building a page never calls ${bad}`);
assert.match(side, /groups: set && set\.masking !== false \? tryv\(\(\) => maskGroups\(Object\.groupBy\(cleanMask\(set\.mask, \{ maxEntries: set\.limits\.maskEntries \}\)\.entries, \(e\) => e\.group\)\), \{\}\) : \{\}/, 'masking: the usable entries, counted, never the words');
assert.match(side, /const titleOf = \(id\) => \(privIds\.has\(id\) \? PRIVATE_WORD :/, 'a private to-do\'s block is shown as [private]');
// The page: no network and no HTML from data
const page = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'mission.js'), 'utf8'), html = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'index.html'), 'utf8');
assert.doesNotMatch(page, /innerHTML|outerHTML|insertAdjacentHTML|fetch\(|XMLHttpRequest|WebSocket|eval\(/);
assert.match(html, /connect-src ipc: http:\/\/ipc\.localhost;? *font-src 'none'|connect-src ipc: http:\/\/ipc\.localhost; font-src 'none'/, 'the page may reach only the shell');
assert.doesNotMatch(html, /https?:\/\/(?!ipc\.localhost)/, 'no web address in the page');
// ---- 5. Roamies' own screenshots leave the Mission Control window out (the owner, 2026-11-28 12:06)
{
  const shell = path.join(sidecar, '..', 'src-tauri');
  const shot = fs.readFileSync(path.join(shell, 'shared', 'shot.swift'), 'utf8'), ink = fs.readFileSync(path.join(shell, 'voice', 'ink.swift'), 'utf8'), hands = fs.readFileSync(path.join(shell, 'hands', 'main.swift'), 'utf8');
  assert.match(shot, /NSRunningApplication\(processIdentifier: pid\)\?\.bundleIdentifier == "com\.kenkai\.roamies"/, 'the app\'s own windows count as Roamies\'');
  assert.match(shot, /excludingApplications: content\.applications\.filter \{ isOurs\(\$0\.processID\) \}/, 'and every one of them is left out');
  // The keep list (windows shown in spite of that): only the pen's own panel, in one place.
  const keeps = [shot, ink, hands].flatMap((t) => [...t.matchAll(/keep: \[([^\]]*)\]/g)].map((m) => m[1]));
  assert.deepEqual(keeps, ['CGWindowID', 'CGWindowID', 'pen'], 'two parameter types (empty by default), and one keep list filled: [pen]');
  assert.equal((shot.match(/keep: \[CGWindowID\] = \[\]/g) ?? []).length, 2, 'empty unless a caller fills it');
  assert.match(ink, /let pen = CGWindowID\(panel\.windowNumber\)/, 'pen is the ink panel itself'); assert.equal((ink.match(/\blet pen\b/g) ?? []).length, 1);
  assert.match(hands, /NSRunningApplication\(processIdentifier: pid\)\?\.bundleIdentifier == "com\.kenkai\.roamies"/, 'the hands helper\'s window list leaves Roamies\' windows out');
  assert.match(fs.readFileSync(path.join(shell, 'src', 'mission.rs'), 'utf8'), /pub\(crate\) const LABEL: &str = "mission";/);
}
// ---- 6. missionControl.hideFromSharing (the owner, 17:53): on by default, protecting, and claimed nowhere yet
{
  const { settingsDefaults, protects, SHOULD, MISSION_CONTROL } = await import('../pi.mjs');
  assert.deepEqual(settingsDefaults('/Users/x').missionControl, { hideFromSharing: true });
  assert.ok(protects('missionControl') && protects('missionControl.hideFromSharing'), 'a wrong value refuses requests, like the other protecting settings');
  assert.equal(SHOULD['missionControl.hideFromSharing'], 'should be true or false');
  for (const v of [true, false]) assert.ok(MISSION_CONTROL.hideFromSharing.ok(v)); for (const v of ['false', 0, null]) assert.ok(!MISSION_CONTROL.hideFromSharing.ok(v));
  assert.doesNotMatch(src, /screen shar|sharing|hideFromSharing|content.protect/i, 'not claimed on any page (Safeguards included) until the owner has checked it in a call');
  assert.doesNotMatch(JSON.stringify(guarantees({})), /shar(e|ing)|content.protect/i);
  const claude = fs.readFileSync(path.join(sidecar, '..', '..', '..', 'CLAUDE.md'), 'utf8');
  assert.doesNotMatch(claude.slice(claude.indexOf('## What this build must guarantee'), claude.indexOf('## Layout')), /screen shar|hideFromSharing/i, 'nor in a guarantee');
}
// ---- 7. the last request's timing (kept in memory by timing.mjs): seconds, the route, typed or spoken
{
  const at = new Date(2026, 10, 28, 14, 5).getTime();
  const box = (tm) => buildPage('models', { timing: tm }).columns.flat().find((b) => b.title === 'The last request, in seconds');
  assert.equal(box(null), undefined, 'nothing before a first request');
  const sp = box({ route: 'claude', hearing: 420, ready: 30, reading: 1830, voice: 610, toFirstSound: 2890, reply: 2400, tools: [], at });
  assert.deepEqual(sp.bars, [['hearing', 0.4], ['reading the prompt', 1.8], ['the reply', 2.4], ['voice', 0.6]]);
  assert.match(sp.note, /^Claude, at 14:05\. From the end of your words to the first spoken word: 2\.9 s\. Kept in memory only, never written\.$/);
  const ty = box({ route: 'local-private', hearing: null, ready: 20, reading: 900, voice: null, toFirstSound: null, reply: 1200, tools: [], at });
  assert.deepEqual(ty.bars.map(([k]) => k), ['reading the prompt', 'the reply']); assert.match(ty.note, /^the local model, private, at 14:05\. Typed, so there is no hearing time\./);
  assert.doesNotMatch(src, /measureRequests/, 'shown whether or not measuring is on');
  assert.match(fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8'), /^    timing: timing\.last\(\),$/m);
}
// ---- 8. the owner's screenshots of 2026-11-28 20:40
{
  // A: the pages can never disagree on a state they both show. Every state two pages show is worded once
  // (maskingState, sandboxState, localState, voiceName), and every combination is checked here on every page.
  const textOf = (page, title) => page.columns.flat().filter(Boolean).find((b) => b.title === title || b.title?.startsWith(`${title} ·`));
  const rowOf = (box, k) => box?.rows?.find((r) => r.k === k)?.v;
  const variants = [];
  for (const setting of [true, false, null]) for (const groups of [{}, { people: 2 }, { other: 1, projects: 3 }]) for (const sandbox of [true, false, null])
    for (const local of [{ address: '' }, { address: 'http://127.0.0.1:8080/v1', own: true, running: true, model: 'e4b' }, { address: 'http://127.0.0.1:8080/v1', own: true, running: false, model: 'e2b' }, { address: 'http://127.0.0.1:9000/v1', own: false, model: '' }])
      for (const voice of [{ engine: 'kokoro', kokoro: 'bm_george' }, { engine: 'mac', mac: 'Daniel' }, { engine: 'kokoro', kokoro: '' }]) variants.push({ ...fx, masking: { setting, groups }, sandbox, local, voice });
  for (const v of variants) {
    const P = Object.fromEntries(PAGES.map((id) => [id, buildPage(id, v)]));
    const m = maskingState(v), chip = textOf(P.privacy, 'Masking').chip.text.toLowerCase(), g9 = guarantees(v).find((x) => x.n === 9).state, checked = rowOf(textOf(P.safeguards, 'Checked now'), 'Masking');
    if (m.on === null) { assert.equal(g9, null); assert.equal(checked, ''); }
    else { assert.equal(g9, chip, `masking: Safeguards and Privacy agree (${JSON.stringify(v.masking)})`); assert.ok(checked.startsWith(chip), `masking: Checked now says ${chip} too`); }
    assert.equal(P.safeguards.columns[0][0].list.find((x) => x.n === '09').state ?? null, g9);
    if (m.on) assert.match(rowOf(textOf(P.privacy, 'Masking'), 'Words'), new RegExp(`^${m.words}: `)); else if (m.on === false) assert.ok(!/^\d/.test(rowOf(textOf(P.privacy, 'Masking'), 'Words')), 'off: no count of words in use');
    const sb = textOf(P.pi, 'The sandbox').chip.text, sbRow = rowOf(textOf(P.safeguards, 'Checked now'), "pi's sandbox");
    assert.equal(sb, sbRow, `sandbox: Pi and Safeguards agree (${v.sandbox})`); assert.equal(sb, sandboxState(v).word);
    const lm = localState(v), modelsBox = textOf(P.models, 'Local model');
    assert.equal(rowOf(textOf(P.overview, 'Systems'), 'Local model'), lm.word); assert.equal(modelsBox.title, `Local model · ${lm.word}`, 'local model: Overview and Models agree');
    assert.ok(rowOf(modelsBox, 'Model') && rowOf(modelsBox, 'Where'), 'Model and Where are never blank');
    assert.equal(rowOf(textOf(P.overview, 'Systems'), 'Voice'), rowOf(textOf(P.models, 'Voice'), 'Speaks with'), 'voice: Overview and Models agree');
  }
  assert.ok(variants.length >= 300, 'every combination');
  assert.doesNotMatch(src, /g\.masking|g\.sandbox|p\.sandbox|guards\.masking|s\.local\?\.state|row\('Speaks with', s\.voice|row\('Voice', s\.voice|masking\.on \?\? |s\.masking\?\.on/, 'no page words one of these states by itself');
  assert.equal(maskingState({ masking: { setting: true, groups: {} } }).line, 'off, no words listed', 'the screenshot\'s case: on in settings, nothing listed, so nothing is masked');
  assert.equal(maskingState({ masking: { setting: false, groups: { people: 2 } } }).line, 'off in settings.json');
  assert.equal(maskingState({ masking: { setting: true, groups: { people: 2, other: 1 } } }).line, 'on, 3 words');
  // B: the voice's name, never source text
  assert.equal(voiceName({ voice: { engine: 'kokoro', kokoro: 'bm_george' } }), 'Kokoro, bm_george');
  assert.equal(voiceName({ voice: { engine: 'mac', mac: 'Daniel' } }), "the Mac's voice, Daniel");
  assert.equal(voiceName({ voice: { engine: 'kokoro', kokoro: 'bm_george,bm_daniel' } }), 'Kokoro, bm_george and bm_daniel, blended', 'the owner, 2026-11-29: a blend');
  for (const id of ['overview', 'models']) assert.doesNotMatch(JSON.stringify(buildPage(id, fx)), /class extends|constructor\(|=>/, `${id}: no source text`);
  assert.match(side, /^    voice: \{ engine: set\?\.voiceEngine \?\? '', kokoro: set\?\.kokoro\?\.voice \?\? '', mac: set\?\.voice \?\? '' \},$/m, 'the voice from the settings, not from voiceFor (a class)');
  const msrc = side.slice(side.indexOf('function missionSource('), side.indexOf('const tildeOf'));
  assert.ok(!msrc.includes('kokoroVoiceFor'), 'voiceFor is never shown');
  // C: what the local model's word means, Model and Where filled, from the settings and the server alone
  assert.deepEqual(localState({ local: { address: '' } }), { word: 'off', model: 'none', where: 'not set', means: 'Off: local.address in settings.json is empty, so no local model is used.' });
  assert.equal(localState({ local: { address: 'http://127.0.0.1:8080/v1', own: true, running: true, model: 'e4b' } }).word, 'running');
  assert.equal(localState({ local: { address: 'http://127.0.0.1:8080/v1', own: true, running: false, model: 'e4b' } }).word, 'asleep');
  assert.match(localState({ local: { address: 'http://127.0.0.1:9000/v1', own: false, model: '' } }).means, /isn't checked from here/);
  assert.equal(localState({ local: { address: 'http://127.0.0.1:9000/v1', own: false, model: '' } }).model, "the server's first model");
  assert.doesNotMatch(JSON.stringify(variants.map((v) => localState(v))), /ready/, 'no "ready" that means nothing');
  assert.ok(!msrc.includes('modelServer.state') && !/probe\(|ensure\(/.test(msrc), 'never by asking the server');
  { const box = buildPage('models', { ...fx, now: new Date(2026, 10, 27, 14, 5).getTime(), local: { ...fx.local, last: new Date(2026, 10, 27, 13, 41).getTime() } }).columns.flat().find((b) => b.title?.startsWith('Local model'));
    assert.equal(box.rows.find((r) => r.k === 'Last used').v, '13:41'); assert.ok(box.note); }
  // D: clock times
  assert.equal(workingDay({ dayStart: 540, dayEnd: 1080, lunch: [750, 810] }), '09:00 to 18:00 · lunch 12:30 to 13:30');
  assert.equal(workingDay({ dayStart: 480, dayEnd: 1020, lunch: null }), '08:00 to 17:00');
  assert.equal(clock(5), '00:05'); assert.equal(clock('9:30'), '09:30');
  assert.match(side, /\['Working day', workingDay\(set\.calendar\), true\]/);
  { const dd = dial({ ...fx, calendar: { dayStart: 480, dayEnd: 1020, lunch: [720, 780] } }); assert.deepEqual([dd.start, dd.end, dd.lunch], [480, 1020, [720, 780]], 'the dial reads the minutes loadSettings keeps (it fell back to 09:00 to 18:00 and lost lunch)'); }
  assert.deepEqual(dial({ ...fx, calendar: { dayStart: '08:00', dayEnd: '17:00', lunch: ['12:00', '13:00'] } }).lunch, [720, 780], 'and "HH:MM" still');
  // E: every way the microphone opens
  const hr = (h) => Object.fromEntries(hearingRows({ hearing: h }).map((r) => [r.k, r.v]));
  assert.deepEqual(hr({ keys: '⌃⌥', seconds: 10, questions: true, snap: 'Control+Option+A', snapSeconds: 12 }), {
    'Talk keys': 'while you hold ⌃⌥', 'A question with buttons': 'for 10 s after it is said, when you asked by voice', "Jarvis's own question": 'for 10 s after it is said, when you asked by voice',
    'Ask About an Area': 'up to 12 s after Control+Option+A, for what goes with the picture', 'A clap': 'no: hands-free wake is not built' });
  // queue item 5: autoListenQuestions alone, and talkKeys, both in settings.json
  assert.equal(hr({ keys: '⌃⌥', seconds: 10, questions: false })["Jarvis's own question"], 'off: autoListenQuestions in settings.json');
  assert.deepEqual(hr({ keys: null }), { 'The microphone opens': 'never: talkKeys is off in settings.json' });
  assert.match(side, /snap: SNAP_OK \? keyWords\(keys\(\)\.snap\) : null, snapSeconds: SNAP_LISTEN_SECONDS/); assert.match(side, /Date\.now\(\) - t0 < SNAP_LISTEN_SECONDS \* 1000/, 'the seconds shown are the ones it waits');
  // F: the list shows times and sizes; captures counted as captures
  const ovf = textOf(buildPage('overview', fx), 'Left this Mac today');
  assert.equal(ovf.note, 'This list shows only the time and size of each request, never what was in it.');
  { const shot = { ...fx.ledger[3], captures: { marked: 1, screenshots: 2, photos: 0 } }; assert.match(textOf(buildPage('overview', { ...fx, ledger: [...fx.ledger, shot] }), 'Left this Mac today').bigNote, / · 3 screen captures$/); }
}
// H: the listening pill in the instrument colours (the orb's and Mission Control's), square and flat
{ const wave = fs.readFileSync(path.join(sidecar, '..', 'src-tauri', 'voice', 'wave.swift'), 'utf8');
  assert.match(wave, /private let ground = CGColor\(srgbRed: 0x06 \/ 255, green: 0x09 \/ 255, blue: 0x0F \/ 255, alpha: 0\.94\)/);
  assert.match(wave, /private let instrumentAccent = CGColor\(srgbRed: 0x62 \/ 255, green: 0xD5 \/ 255, blue: 0xF8 \/ 255, alpha: 1\)/);
  assert.match(wave, /pill\.fillColor = ground\n\s+pill\.strokeColor = instrumentAccent/); assert.match(wave, /b\.backgroundColor = instrumentAccent/);
  assert.doesNotMatch(wave, /0x78 \/ 255|0x4f \/ 255|shadowOpacity|pixelPill/, 'the old green, its glow and the pixel corners are gone');
  const css = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'mission.css'), 'utf8'); assert.match(css, /--ground: #06090F;.*--accent: #62D5F8;/s, 'the same colours as Mission Control'); }
// The page: a null is never written into it as the word "null" (C: the Overview showed "null" under its heading)
assert.doesNotMatch(page, /replaceChildren\((?!\.\.\.\[[^;]*\]\.filter\(Boolean\)\)|\.\.\.page\.nav)/, 'replaceChildren is given no null');
console.log('Mission Control tests: passed');
