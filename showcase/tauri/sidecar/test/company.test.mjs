import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { COMPANY_OFF_LINE, COMPANY_ON_LINE, COMPANY_STILL_LINE, NEUTRAL, PRIVATE_REFUSED, REPEAT_SECONDS, companyAsk, createCompany, dayKey } from '../company.mjs';
import { createSpeaker } from '../speaker.mjs';
import { COMPANY, PROTECTING, SHOULD, STAND_DOWN, loadSettings, protects, settingsDefaults } from '../pi.mjs';
import { buildPage as pageFor } from '../mission.mjs';
import { smallFill } from '../phrases.mjs';

const fill = smallFill({ name: 'Jarvis', address: 'sir' });

// ---- 1. The phrases, said or typed alone; the owner's must-nots (2026-11-28 queue answer 5) and the plan's
for (const t of ['we have company', 'Jarvis, we have company', "we've got company.", 'So, Jarvis, we have company, sir', 'please, we have company']) assert.equal(companyAsk(t, fill), 'on', t);
for (const t of ["we're alone again", 'we are alone again', 'alone again', 'Jarvis, alone again.', "Okay Jarvis, we're alone again"]) assert.equal(companyAsk(t, fill), 'off', t);
for (const t of ['we have company coming tomorrow', 'we have company coming on Friday', 'do we have company?', 'do we have company', 'remind me we have company at six',
  'which company is it', 'are we alone again?', 'are we alone again tomorrow?', 'are we alone again', 'alone again?', 'we have company?', 'we have a company',
  'our company is growing', 'leave me alone again', '', 'company']) assert.equal(companyAsk(t, fill), null, t);

// ---- 2. The day key turns at calendar.dayTurnsAt (minutes since midnight from loadSettings, or "HH:MM")
const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
assert.equal(dayKey(at(29, 3, 59), '04:00'), '2026-11-28', 'before the turn it is still the day before');
assert.equal(dayKey(at(29, 4), '04:00'), '2026-11-29');
assert.equal(dayKey(at(29, 0, 30), '00:00'), '2026-11-29');
// loadSettings gives the time in minutes since midnight (the owner's settings: 240 for "04:00")
assert.equal(dayKey(at(29, 3, 59), 240), '2026-11-28', 'minutes, as loadSettings gives them');
assert.equal(dayKey(at(29, 4), 240), '2026-11-29');
{ const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'company-turn-'))); const t = loadSettings(home).calendar.dayTurnsAt; assert.equal(t, 240); assert.equal(dayKey(at(29, 2), t), '2026-11-28', 'the default day turn, as it reaches company'); fs.rmSync(home, { recursive: true, force: true }); }

// ---- 3. On and off, kept across a restart, the switch, the neutral lines, the 30 s rule, the still-on line
{
  let state, now = at(29, 10), enabled = true;
  const logs = [];
  const make = () => createCompany({ read: () => state, write: (c) => { state = c; }, enabled: () => enabled, dayTurnsAt: () => 240, log: (k, d) => logs.push([k, d]), now: () => now }); // minutes, as loadSettings gives it
  let c = make();
  assert.equal(c.on(), false);
  assert.equal(c.neutral('reply'), undefined, 'off: everything is said as it is');
  assert.equal(c.set(true, 'voice'), true);
  assert.deepEqual(state, { on: true, since: new Date(now).toISOString(), day: '2026-11-29' });
  assert.deepEqual(logs.at(-1), ['company', { on: true, by: 'voice' }], 'kinds and true/false only');
  assert.equal(c.set(true, 'typed'), false, 'already on: nothing changes, nothing logged');
  assert.equal(logs.length, 1);
  for (const [kind, line] of Object.entries(NEUTRAL)) assert.equal(c.neutral(kind), line, kind);
  assert.equal(NEUTRAL.reply, 'Something for you on screen.');
  assert.equal(NEUTRAL.reminder, 'A reminder for you on screen.');
  assert.equal(NEUTRAL.pi, 'pi has finished; the details are on screen.');
  assert.equal(NEUTRAL.question, 'A question for you on screen.');
  assert.equal(c.neutral('neutral'), undefined, 'its own lines are said as they are');
  assert.equal(c.neutral('beat'), undefined);
  now += (REPEAT_SECONDS - 1) * 1000;
  assert.equal(c.neutral('reply'), '', 'the same line within 30 s: shown only');
  now += 2000;
  assert.equal(c.neutral('reply'), NEUTRAL.reply, 'after 30 s it is spoken again');
  // a restart keeps it
  c = make();
  assert.equal(c.on(), true, 'kept in state.json across a restart');
  assert.equal(c.newDay(), false, 'the same day: no still-on line');
  // the day turn keeps it, and the first request of the new day says so, once
  now = at(30, 3, 30);
  assert.equal(c.newDay(), false, 'before calendar.dayTurnsAt it is still the same day');
  now = at(30, 9);
  assert.equal(c.on(), true, 'it does not end at the day turn');
  assert.equal(c.newDay(), true);
  assert.deepEqual(logs.at(-1), ['company_still', {}]);
  assert.equal(c.newDay(), false, 'once a day');
  assert.equal(c.neutral('reply'), `${COMPANY_STILL_LINE} ${NEUTRAL.reply}`, 'spoken before the next neutral line');
  assert.equal(COMPANY_STILL_LINE, 'Still on screen only.'); assert.doesNotMatch(COMPANY_STILL_LINE, /company/i, 'the owner, 2026-11-30 (Q7): never "company" aloud');
  now += 60_000;
  assert.equal(c.neutral('reply'), NEUTRAL.reply, 'and only once');
  // the switch in settings.json
  enabled = false;
  assert.equal(c.enabled(), false);
  assert.equal(c.on(), false, 'company.on false: what was kept is ignored');
  assert.equal(c.neutral('reply'), undefined);
  enabled = true;
  assert.equal(c.set(false, 'typed'), true);
  assert.equal(state, undefined, 'removed from state.json when it ends');
  assert.equal(make().on(), false);
  assert.equal(c.newDay(), false);
  // a settings file that can't be used: the feature stays on (stricter), and the day turns at midnight
  const broken = createCompany({ read: () => ({ on: true, since: '', day: '2026-11-29' }), enabled: () => { throw new Error('broken'); }, dayTurnsAt: () => { throw new Error('broken'); }, now: () => at(30, 1) });
  assert.equal(broken.on(), true);
  assert.equal(broken.newDay(), true);
  // what state.json holds that isn't usable is ignored
  for (const bad of [null, 'on', { on: 'true', day: 'x' }, { on: true }]) assert.equal(createCompany({ read: () => bad }).on(), false, JSON.stringify(bad));
}

// ---- 4. The speaker: each spoken path gets its neutral line, once per reply; the beats are said as they are
{
  const made = [];
  class FakeVoice { constructor(o) { Object.assign(this, o); this.said = []; made.push(this); } open() { return this; } say(s) { this.said.push(s); } end() {} abort() {} }
  let on = true, now = 0;
  const c = createCompany({ read: () => ({ on: true, since: '', day: dayKey(Date.now()) }), now: () => now });
  const sp = createSpeaker({ emit: () => {}, MacVoice: FakeVoice, beatPhrases: ['One moment, sir.'], screen: (kind) => (on ? c.neutral(kind) : undefined) });
  sp.enable();
  const say = (kind, ...lines) => { const v = kind ? sp.start(kind) : sp.start(); for (const l of lines) v.say(l); v.end(); return made.at(-1).said; };
  assert.deepEqual(say(null, 'Your meeting with Dr Lee is at three.', 'The report is in Finder.'), [NEUTRAL.reply], 'a reply: one neutral line, nothing of its text');
  now += 5000;
  assert.deepEqual(say(null, 'Another reply.'), [], 'the same neutral line within 30 s: nothing spoken, the bubble has it');
  now += 31_000;
  assert.deepEqual(say('reminder', 'Call the clinic is due at 14:05.'), [NEUTRAL.reminder]);
  assert.deepEqual(say('pi', 'pi says the tests pass.'), [NEUTRAL.pi]);
  assert.deepEqual(say('question', 'Send this to pi?'), [NEUTRAL.question]);
  assert.deepEqual(say('neutral', COMPANY_ON_LINE), [COMPANY_ON_LINE], 'the confirmation is said as it is');
  now += 31_000;
  { // a reply that asks a question during its turn: the reply's line, then the question's, each once
    const v = sp.start();
    v.say('First.'); v.say('Second.'); v.say('Shall I send it?', 'question'); v.say('Shall I?', 'question'); v.end();
    assert.deepEqual(made.at(-1).said, [NEUTRAL.reply, NEUTRAL.question]);
  }
  { // a beat is the persona's own and is said as it is
    now += 31_000;
    const v = sp.start();
    assert.equal(v.beat(), true);
    assert.deepEqual(made.at(-1).said, ['One moment, sir.']);
    v.say('The answer.'); v.end();
    assert.deepEqual(made.at(-1).said, ['One moment, sir.', NEUTRAL.reply]);
  }
  on = false;
  assert.deepEqual(say(null, 'Plain again.'), ['Plain again.'], 'no company: said as it is');
}

// ---- 5. The setting: protecting, on by default; a phrase Roamies acts on can't be the stand-down phrase
assert.deepEqual(settingsDefaults('/Users/x').company, { on: true });
assert.ok(PROTECTING.includes('company') && protects('company.on'), 'a wrong value refuses requests');
assert.equal(SHOULD.company, 'should be an object, in { }');
assert.equal(SHOULD['company.on'], 'should be true or false');
for (const v of [true, false]) assert.ok(COMPANY.on.ok(v));
for (const v of ['true', 1, null]) assert.ok(!COMPANY.on.ok(v));
for (const p of ['we have company', "we're alone again", 'we are alone again', 'alone again']) assert.equal(STAND_DOWN.phrase.ok(p), false, p);

// ---- 6. Mission Control: a Company box; private titles refused while it is on
{
  const base = { now: Date.now(), ledger: [], privateItems: { todos: 2, notes: 1 } };
  const box = (s) => pageFor('privacy', s, 'modes').columns[0].find((b) => b.title === 'Private mode'); // round 3, item 5: Privacy → Private, company, masking
  const comp = (s) => pageFor('privacy', s, 'modes').columns[0].find((b) => b.title === 'Company');
  assert.deepEqual(box(base).actions.map((a) => a.act), ['show_private']);
  const on = { ...base, company: true, companyEnabled: true };
  assert.equal(box(on).actions, undefined, 'no "Show them here" while there is company');
  assert.deepEqual(box(on).items, [{ text: PRIVATE_REFUSED }]);
  assert.equal(PRIVATE_REFUSED, 'Not while you have company.');
  assert.equal(comp(on).chip.text, 'On');
  assert.equal(comp(base).chip.text, 'Off');
  assert.equal(comp({ ...base, companyEnabled: false }).chip.text, 'Switched off');
  assert.equal(box({ ...on, privateShown: ['x'] }).actions[0].act, 'hide_private', 'what is shown can always be hidden');
}

// ---- 7. Wiring in sidekick.mjs and the page
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /if \(text\?\.trim\(\) && missionPhrase\(text, 'typed'\)\) return;[^\n]*\n  if \(text\?\.trim\(\) && companyPhrase\(text, 'typed'\)\) return;[^\n]*\n  if \(text\?\.trim\(\) && settingsGate\(false\)\) return;/, 'typed: before the settings gate, never sent');
  assert.match(side, /if \(missionPhrase\(text, 'voice'\)\) \{[^\n]*\n  if \(companyPhrase\(text, 'voice'\)\) \{ ui\(\{ kind: 'heard' \}\); return; \}[^\n]*\n  if \(settingsGate\(true\)\) return;/, 'said: the same');
  const fn = side.slice(side.indexOf('function companyPhrase('), side.indexOf('function companyDay('));
  for (const bad of ['enqueue(', 'agent.', 'oneShot', 'ledger.record', 'unasked(']) assert.ok(!fn.includes(bad), `the phrase never calls ${bad}`);
  assert.match(fn, /if \(company\.set\(ask === 'on', by\)\) agentStale = true;/, 'replies are written for the screen from the next request');
  assert.match(fn, /if \(company\.on\(\) && missionPrivate\) \{ missionPrivate = null;/, 'private titles shown in Mission Control hide');
  assert.match(fn, /if \(stood\?\.on\(\)\) return true;/, 'stood down: only the mark changes');
  assert.match(fn, /voiceLine\(forVoice\(line\), false, false, 'neutral'\)/);
  assert.match(side, /else if \(a === 'show_private' && company\.on\(\)\) logLine\('mission_private_refused', \{ why: 'company' \}\);/);
  assert.match(side, /screen: \(kind\) => \{ const n = company\.neutral\(kind\); return n \? sir\(n, \{ said: true \}\) : n; \}/);
  assert.match(side, /voiceLine\(forVoice\(line\), false, false, 'reminder'\);/, 'a reminder');
  assert.match(side, /lineDone\(out\.text, 'pi'\)/, "pi's result");
  assert.match(side, /if \(company\.on\(\)\) ui\(\{ kind: 'company', on: true \}\);/, 'a new page keeps the mark');
  assert.match(side, /const PAGE_SETTINGS = new Set\(\[[^\]]*'company'\]\);/, 'the mark passes while stood down');
  const flow = fs.readFileSync(new URL('../flow.mjs', import.meta.url), 'utf8');
  assert.match(flow, /speak\(brief \|\| null, 'question'\)/, 'a question');
  const host = fs.readFileSync(new URL('../../../roamies/host.js', import.meta.url), 'utf8');
  assert.match(host, /const mark = \[marks\.private && 'private', marks\.company && 'company'\]\.filter\(Boolean\)\.join\(' · '\);/, 'COMPANY, or PRIVATE · COMPANY');
  assert.ok('private · company'.length <= 20, 'fits the orb\'s mark');
}

console.log('company tests: passed');
