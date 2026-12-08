// The owner's second queue, item 4 (his yes to Q23, 2026-11-30): the briefings worded by code (briefing.mjs), the
// "briefingWords" setting. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BRIEFING_WORDS, EVENING, MORNING, daySeed, eveningText, morningText } from '../briefing.mjs';
import { PROTECTING, SHOULD, loadSettings, settingsDefaults } from '../pi.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const at = (h, m = 0) => new Date(2026, 11, 1, h, m).getTime();
const full = { todos: { open: 7, today: 2, overdue: 1 }, plan: [{ title: 'Grant slides', start: at(10), minutes: 60 }, { title: 'Dentist', start: at(14), minutes: 30, private: true }, { title: 'Review', start: at(16), minutes: 30, kept: true }], taken: 1, pi: [{ status: 'done' }, { status: 'done' }, { status: 'error' }], newTime: 2, waiting: 1, kept: 1 };
const seed = daySeed(at(9));
const m = morningText(full, seed);
assert.match(m, /^Good morning\b/);
assert.match(m, /7 to-dos|Your list has 7 open/); assert.match(m, /2 due today and 1 overdue/);
assert.match(m, /"Grant slides" at 10:00, a private block at 14:00 and "Review" at 16:00, not booked yet/);
assert.doesNotMatch(m, /Dentist/, 'a private block\'s title is never in it');
assert.match(m, /Super Productivity has 1 other stretch taken by tasks of your own\./);
assert.match(m, /Yesterday pi had 3 tasks: 2 finished and 1 hit a problem\./);
assert.match(m, /2 to-dos need a new time; I'll ask about each in a moment\./);
assert.match(m, /1 question is still waiting for your answer\./); assert.match(m, /1 block waits for Super Productivity to open\./);
assert.doesNotMatch(m, /!/, 'the persona\'s manner: no exclamation marks');
const empty = morningText({ todos: { open: 0 }, plan: [], pi: [] }, seed);
assert.ok(MORNING.hello.some((h) => MORNING.clear.some((c) => MORNING.free.some((f) => empty === `${h} ${c} ${f}`))), `a quiet day: the greeting, the list, the calendar (${empty})`);
assert.match(morningText({ todos: { open: 3, today: 0, overdue: 0 }, plan: [] }, seed), /open, none due today\./);
const many = morningText({ todos: { open: 9 }, plan: Array.from({ length: 8 }, (_, i) => ({ title: `T${i}`, start: at(8 + i) })) }, seed);
assert.match(many, /"T5" at 13:00 and 2 more\./, 'six blocks named, the rest counted');
// a few wordings, turning over by the day; the same all day
assert.equal(morningText(full, daySeed(at(7))), morningText(full, daySeed(at(22))), 'the same within a day');
const days = new Set(Array.from({ length: 3 }, (_, i) => morningText(full, daySeed(at(9)) + i)));
assert.equal(days.size, 3, 'three days, three wordings');
for (const k of ['hello', 'clear', 'open', 'free', 'plan']) assert.ok(MORNING[k].length >= 3, `morning ${k}: a few wordings`);
for (const k of ['hello', 'none']) assert.ok(EVENING[k].length >= 3, `evening ${k}: a few wordings`);
// the evening: what pi was asked today; the day's review is said by the app on its own, as before
assert.match(eveningText({ pi: [{ status: 'done' }, { status: 'stopped' }, { status: 'unfinished' }] }, seed), /Pi was asked for 3 things today: 1 finished, 1 stopped and 1 not finished\./);
assert.ok(EVENING.none.includes(eveningText({ pi: [] }, seed).replace(/^[^.]*\. /, '')), 'nothing for pi');
assert.notEqual(eveningText({ pi: [] }, seed), eveningText({ pi: [] }, seed + 1));

// ---- the setting: "plain" by default, "worded" for the model's wording; it protects what leaves the Mac
assert.deepEqual(BRIEFING_WORDS, ['plain', 'worded']);
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'briefing-test-'));
try {
  const d = settingsDefaults(home);
  assert.equal(d.briefingWords, 'plain');
  writeSettings(home, { ...d, briefingWords: 'worded' });
  assert.equal(loadSettings(home).briefingWords, 'worded');
  writeSettings(home, { ...d, briefingWords: 'loud' });
  assert.throws(() => loadSettings(home), (e) => e.problem?.wrong?.[0]?.name === 'briefingWords' && /should be "plain" or "worded"/.test(e.message), 'a wrong value refuses requests until fixed (protecting)');
  assert.ok(PROTECTING.includes('briefingWords')); assert.equal(SHOULD.briefingWords, 'should be "plain" or "worded"');
} finally { fs.rmSync(home, { recursive: true, force: true }); }

// ---- the wiring: no request when plain; the model's request when worded, as before
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /const plain = \(\(\) => \{ try \{ return loadSettings\(HOME\)\.briefingWords !== 'worded'; \} catch \{ return true; \} \}\)\(\);/);
const fn = side.slice(side.indexOf('function plainBriefing('), side.indexOf('// Local-only build: the briefings set up in'));
assert.ok(!/enqueue\(|agent\.prompt|localRoute|oneShot/.test(fn), 'no request of any kind');
assert.match(fn, /morningText\(\{ \.\.\.cal\.briefingFacts\(\), pi: pi\.tasksOn\(y\), newTime: daily\.morningCount\(\), \.\.\.flow\.counts\(\) \}, seed\)/);
assert.match(fn, /say\(text, 'happy'\);\n\s*await lineDone\(forVoice\(text\)\);/, 'shown, and said as the review\'s line is');
console.log('the briefings worded by code: passed');
