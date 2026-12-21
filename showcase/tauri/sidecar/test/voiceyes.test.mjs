// Local-only build, round 3, item 2 (the owner, 2026-12-06): a yes by voice for a hand-off to pi. The real flow.mjs,
// answers.mjs and pi.mjs, wired as sidekick.mjs wires them; the overlay (drawn bubbles, the end of speech, whether a
// question was said in full), the microphone, company and the other apps on the microphone are stand-ins, and pi is a
// script. No model is called.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { UNCLEAR_LINE, createAnswers } from '../answers.mjs';
import { createFlow } from '../flow.mjs';
import { HANDOFF_ASK, SHOWN_WAIT_MS, YES_SEND_LINE, YES_WHY, createPi, loadSettings } from '../pi.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings as writeFiles, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'voiceyes-home-')));
const dir = path.join(home, 'Roamies', 'state');
const bin = path.join(home, 'bin'); fs.mkdirSync(bin);
const fakePi = path.join(bin, 'pi');
fs.writeFileSync(fakePi, `#!/usr/bin/env node
const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(path.join(home, 'calls.log'))}, JSON.stringify({ args: process.argv.slice(2) }) + '\\n');
const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
out({ type: 'session', version: 3, id: 'sess-1', cwd: process.cwd() });
out({ type: 'message_end', message: { role: 'assistant', content: [{ type: 'text', text: 'Done.' }], stopReason: 'stop' } });
out({ type: 'agent_settled', aborted: false });
`, { mode: 0o755 });
process.env.PATH = `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`;
loadSettings(home);
const settingsFile = settingsFileOf(home, 'models');
const writeSettings = (more = {}) => writeFiles(home, ({ pi: fakePi, sandbox: false, autoSendReadOnly: 0, progressSeconds: 0, editYesByVoice: true, ...more, limits: { ownQuestionGapSeconds: 0 } }));
const calls = () => (fs.existsSync(path.join(home, 'calls.log')) ? fs.readFileSync(path.join(home, 'calls.log'), 'utf8').trim().split('\n').filter(Boolean).length : 0);
const records = () => { const d = placesIn(home).piRecords; return fs.existsSync(d) ? fs.readdirSync(d).sort().map((f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8').split('\n')[0])) : []; };

let t = Date.now(), due = [];
const timers = { set: (fn, ms) => { const x = { fn, at: t + ms }; due.push(x); return x; }, clear: (x) => { const i = due.indexOf(x); if (i >= 0) due.splice(i, 1); } };
const tick = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const until = async (ok, what) => { for (let i = 0; i < 800 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ok(), what); };

// the stand-ins: the overlay draws a bubble (and reports it, when asked to) unless `drawn` is off; a question is said
// in full unless `whole` is off; company and another app on the microphone are switches
const env = { drawn: true, whole: true, company: false, others: false };
const overlay = { bubbles: [], speaking: [], said: [], retexts: [] };
const ask = (opts, signal) => new Promise((resolve) => {
  const b = { opts, open: true, resolve: (a) => { b.open = false; resolve(a); } };
  overlay.bubbles.push(b);
  if (opts.onShown && env.drawn) setTimeout(() => opts.onShown(), 5);
  signal?.addEventListener('abort', () => { if (b.open) b.resolve(null); }, { once: true });
});
const speak = (text, kind) => new Promise((resolve) => { if (text) overlay.said.push(text); overlay.speaking.push(() => resolve(kind === 'question' ? { whole: env.whole } : undefined)); });
const played = async () => { for (const done of overlay.speaking.splice(0)) done(); await tick(); };
const mic = { listens: [] };
const logs = [];
const flow = createFlow({ home, speak, timers, now: () => t, announce: (x) => speak(x), listen: (o) => mic.listens.push(o), cancel: () => {}, bubbles: () => [pi, answers], idle: () => true, log: (k, d) => logs.push([k, d]) });
const answers = createAnswers({ ask, log: (k, d) => logs.push([k, d]), question: (q) => flow.question(q) });
let askedSince = null;
const pi = createPi({ home, userName: 'Tiago', shell: '/bin/sh', ask, turn: (signal, kept) => answers.turn(signal, kept), hidden: () => answers.covered(), question: (q) => flow.question(q), retext: (x) => overlay.retexts.push(x), log: (k, d) => logs.push([k, d]), company: () => env.company, micFree: (since) => { askedSince = since; return !env.others; } });
const tool = (n) => pi.tools.find((x) => x.name === n);
const settled = (p) => p.then((value) => ({ value }), (error) => ({ error }));
const outcome = async (p) => { const r = await p; return String(r.value ?? r.error?.message ?? ''); };
const piDone = () => until(() => !pi.busy(), 'pi finished');
const inWindow = async (text, alts = []) => { const id = flow.window().id; flow.voice('processing', id); flow.windowPhrase(text, id, alts); flow.voice('idle', id); await tick(); };
const exchange = async () => { flow.voice('listening', null); flow.start(); flow.activity(); await played(); };
/** A hand-off asked in an exchange started by voice: the bubble is up, the question said and played, the window open. */
async function handoff(prompt, mode = 'edit') {
  await exchange();
  const p = settled(tool('ask_pi').execute({ prompt, mode }, {}));
  await until(() => pi.bubble() && overlay.speaking.length > 0, 'the bubble, then its question');
  await played();
  await until(() => !!flow.window(), 'the answer window');
  return { p };
}
const reset = async () => { await played(); due = []; t += 3_600_000; for (const b of overlay.bubbles) if (b.open) b.resolve(null); await tick(); Object.assign(env, { drawn: true, whole: true, company: false, others: false }); logs.length = 0; overlay.said.length = 0; overlay.retexts.length = 0; fs.writeFileSync(path.join(dir, 'state.json'), '{}'); };
const yesLog = () => logs.filter(([k]) => k === 'handoff_yes').map(([, d]) => d);

writeSettings();
// ---- all five hold: "sure" sends it, approved by "voice-yes"; the question names the folder and asks HANDOFF_ASK
{
  const before = calls();
  const { p } = await handoff('Rename the helper in util.py.');
  const q = overlay.said.find((x) => x.startsWith('For pi'));
  assert.equal(q, `For pi, with editing allowed, in workspace. Rename the helper in util.py. ${HANDOFF_ASK}`);
  assert.equal(overlay.bubbles.at(-1).opts.ack, undefined, 'the overlay is asked to report the bubble drawn (onShown, sidekick.mjs turns it into ack)');
  assert.equal(typeof overlay.bubbles.at(-1).opts.onShown, 'function');
  await inWindow('Sure.');
  assert.match(await outcome(p), /^Sent to pi \(editing allowed/);
  await piDone();
  assert.equal(calls(), before + 1);
  assert.deepEqual(yesLog(), [{ taken: true, why: null }]);
  assert.equal(records().at(-1).approved_by, 'voice-yes');
  assert.ok(Number.isFinite(askedSince), 'the microphone is checked from the moment the question was asked');
  assert.ok(!JSON.stringify(logs).includes('Sure'), 'never the words');
  await reset();
}
// ---- each condition that fails: the yes family doesn't send, "Say send, or click." once, the bubble says why; "send" still sends
for (const [why, set] of [['cut', () => { env.whole = false; }], ['company', () => { env.company = true; }], ['mic', () => { env.others = true; }]]) {
  const before = calls();
  set();
  const { p } = await handoff(`Add a docstring to main() (${why}).`);
  await inWindow('Yes, go ahead.');
  assert.equal(pi.bubble(), 'idle', `${why}: still open`); assert.equal(calls(), before);
  assert.deepEqual(yesLog(), [{ taken: false, why }]);
  assert.equal(overlay.said.at(-1), YES_SEND_LINE, `${why}: said once`);
  assert.equal(overlay.retexts.at(-1).split('\n').at(-1), `Heard "Yes, go ahead.". ${YES_WHY[why]}: say send, or click.`);
  await played();
  await inWindow('sure'); assert.equal(overlay.said.filter((x) => x === YES_SEND_LINE).length, 1, `${why}: not said again`);
  await inWindow('Send it.'); // the owner, 2026-12-06 (answer 4): with company, "send" still sends hands-free
  assert.match(await outcome(p), /^Sent to pi/); await piDone(); assert.equal(calls(), before + 1);
  assert.equal(records().at(-1).approved_by, 'voice');
  await reset();
}
// ---- the bubble not reported drawn within SHOWN_WAIT_MS: the question is still said, but a yes doesn't send
{
  env.drawn = false;
  const t0 = Date.now();
  const { p } = await handoff('Fix the typo in README.md.');
  assert.ok(Date.now() - t0 >= SHOWN_WAIT_MS - 50, 'it waited for the report first');
  await inWindow('sure');
  assert.deepEqual(yesLog(), [{ taken: false, why: 'unshown' }]);
  await played(); await inWindow('No.');
  assert.doesNotMatch(await outcome(p), /^Sent/);
  await reset();
}
// ---- only the words heard count: a yes among the recogniser's alternatives sends nothing
{
  const before = calls();
  const { p } = await handoff('Delete the old logs folder.');
  await inWindow('yet', ['yes', 'yeah']);
  assert.equal(calls(), before); assert.deepEqual(yesLog(), [{ taken: false, why: 'alts' }]);
  assert.equal(overlay.said.at(-1), YES_SEND_LINE);
  await played(); await inWindow('Not now.');
  assert.doesNotMatch(await outcome(p), /^Sent/); assert.equal(calls(), before, 'the no family declines');
  await reset();
}
// ---- words that are neither: item 1's line, once
{
  const { p } = await handoff('Tidy the imports in app.py.');
  await inWindow('Hmm, which file was that?');
  assert.equal(overlay.said.at(-1), UNCLEAR_LINE); assert.deepEqual(yesLog(), []);
  await played(); await inWindow('what?'); assert.equal(overlay.said.filter((x) => x === UNCLEAR_LINE).length, 1);
  await inWindow('No.'); await p;
  await reset();
}
// ---- the switch off (the default): the question as before, and only "send" or "send it" send an edit
{
  writeSettings({ editYesByVoice: false });
  const before = calls();
  const { p } = await handoff('Rename main.py to app.py.');
  assert.equal(overlay.said.find((x) => x.startsWith('For pi')), 'For pi, with editing allowed. Rename main.py to app.py. Say send to send it.');
  assert.equal(overlay.bubbles.at(-1).opts.onShown, undefined, 'no report asked for');
  await inWindow('sure');
  assert.equal(calls(), before); assert.deepEqual(yesLog(), [{ taken: false, why: 'off' }]); assert.equal(overlay.said.at(-1), YES_SEND_LINE);
  await played(); await inWindow('send');
  assert.match(await outcome(p), /^Sent to pi/); await piDone(); assert.equal(records().at(-1).approved_by, 'voice');
  writeSettings(); await reset();
}
// ---- a read-only hand-off takes the yes family in its window (the owner, 2026-12-06, answer 6), with no extra conditions
{
  writeSettings({ autoSendReadOnly: 0 });
  const before = calls();
  env.company = true;
  const { p } = await handoff('Summarise segment.py.', 'read');
  assert.equal(overlay.said.find((x) => x.startsWith('For pi')), 'For pi, read only. Summarise segment.py. Say send to send it.');
  await inWindow('Yes please.');
  assert.match(await outcome(p), /^Sent to pi \(read only/); await piDone(); assert.equal(calls(), before + 1);
  assert.deepEqual(yesLog(), [], 'no conditions for a read-only one');
  writeSettings(); await reset();
}
// ---- the masking list: the question says how many of its words the prompt holds, never which
{
  writeSettings({ mask: { people: ['Anna Keller'], organisations: [], projects: [], other: [] } });
  const { p } = await handoff('Send the draft to Anna Keller and tidy the intro.');
  const q = overlay.said.find((x) => x.startsWith('For pi'));
  assert.match(q, / It holds 1 word from your masking list, and pi gets it as it is\. Shall I go ahead and send it to pi\?$/);
  await inWindow('No.'); await p;
  writeSettings(); await reset();
}
// ---- the sidecar's wiring: the bubble before its question, and a question said in full only when every part was
{
  const src = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const side = src('sidekick.mjs');
  assert.match(side, /if \(typeof opts\.onShown === 'function'\) \{ const \{ onShown, \.\.\.rest \} = opts; shownAsks\.set\(id, onShown\);[^\n]*opts = \{ \.\.\.rest, ack: true \}; \}/, 'the overlay is asked to report it; the callback never goes to the page');
  assert.match(side, /else if \(m\.type === 'ask_shown'\) \{ const f = shownAsks\.get\(m\.id\); shownAsks\.delete\(m\.id\); f\?\.\(\); \}/);
  assert.match(side, /const micFreeSince = \(since\) => Date\.now\(\) - presence\.at < OTHERS_FRESH_MS && presence\.others === false && othersAt < since;/, 'no fresh reading, or one that can\'t tell, counts as another app');
  assert.match(side, /company: \(\) => tryv\(\(\) => company\.on\(\), true\), micFree: \(since\) => micFreeSince\(since\),/);
  const host = fs.readFileSync(new URL('../../../roamies/host.js', import.meta.url), 'utf8');
  assert.match(host, /if \(m\.ack\) requestAnimationFrame\(\(\) => send\(\{ type: 'ask_shown', id: m\.id \}\)\);/, 'reported once the bubble has been drawn');
  const pis = src('pi.mjs');
  assert.match(pis, /if \(editYes && question\) \{ let t = null; await Promise\.race\(\[drawn, new Promise\(\(r\) => \{ t = setTimeout\(r, SHOWN_WAIT_MS\); \}\)\]\); clearTimeout\(t\); \}\n\s*askedAt = now\(\); companyAsked = editYes && !!company\(\);\n\s*window = question \?/, 'the question is said only after the bubble');
  assert.match(pis, /const yesBlocked = \(\) => \(!editYes \? 'off' : !shownFirst \? 'unshown' : companyAsked \|\| company\(\) \? 'company' : !window\?\.whole\?\.\(\) \? 'cut' : !micFree\(askedAt\) \? 'mic' : null\);/);
  assert.match(pis, /const family = handsFree \? spokenAnswer\(text\) : null;/, 'the words heard, never the alternatives');
}
// ---- MINI-1, M2: a Send bubble asked while a question is on screen waits its turn; until then nothing said reaches it
{
  const before = calls();
  await exchange();
  let got;
  answers.ask({ placeholder: 'Save "Order new pipettes"?', choices: ['Save', "Don't save"] }).then((a) => { got = a; });
  await tick();
  const q = overlay.bubbles.at(-1);
  const p = settled(tool('ask_pi').execute({ prompt: 'Rename the helper in util.py.', mode: 'edit' }, {}));
  await tick(20);
  assert.equal(overlay.bubbles.at(-1), q, 'the Send bubble is not shown while the question is');
  assert.equal(pi.bubble(), null);
  assert.equal(pi.heard('send'), false, 'send, said now, does not reach it');
  assert.ok(!overlay.said.some((x) => x.startsWith('For pi')), 'nor is its question said');
  q.resolve('yes');
  await until(() => pi.bubble() && overlay.speaking.length > 0, 'then the Send bubble, then its question');
  assert.equal(got, 'yes', 'the question got its own answer');
  assert.equal(calls(), before);
  // something of his own on the page (the typing bar) takes the Send bubble off the screen: send, said then, doesn't
  // reach it; once it is back, it does
  answers.cover(true);
  assert.equal(pi.heard('send'), false, 'send does not reach a Send bubble off the screen');
  assert.equal(pi.listening(), false);
  await tick();
  assert.equal(calls(), before);
  answers.cover(false);
  overlay.bubbles.at(-1).resolve(null);
  assert.match(await outcome(p), /nothing went to pi/);
  await reset();
}
fs.rmSync(home, { recursive: true, force: true });
console.log('a yes by voice for pi (round 3, item 2): passed');
process.exit(0);
