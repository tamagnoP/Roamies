// Feature 43 (queue item 8d): welcome back (welcome.mjs), and its wiring in sidekick.mjs and quiet.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NEUTRAL } from '../company.mjs';
import { PROTECTING, WELCOME_BACK, codeReference, loadSettings, settingsDefaults } from '../pi.mjs';
import { createQuiet } from '../quiet.mjs';
import { RETURN_IDLE_SECONDS, SETTLE_SECONDS, SKIP_WHY, createWelcome, welcomeLine } from '../welcome.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const at = (h, m) => new Date(2026, 10, 30, h, m).getTime();

// ---- 1. The line, worded by code; nothing to say: null
assert.equal(welcomeLine({}), null, 'nothing happened: nothing said');
assert.equal(welcomeLine({ pi: [], reminders: [], queued: 0 }), null);
const W = (o) => welcomeLine(o).shown;
assert.equal(W({ pi: ['done'] }), 'Welcome back. While you were away, pi finished.');
assert.equal(W({ pi: ['error'] }), 'Welcome back. While you were away, pi stopped with a problem.');
assert.equal(W({ pi: ['stopped'] }), 'Welcome back. While you were away, pi stopped with a problem.');
assert.equal(W({ pi: ['done', 'done'] }), 'Welcome back. While you were away, pi finished 2 tasks.');
assert.equal(W({ pi: ['done', 'error', 'done'] }), 'Welcome back. While you were away, pi finished 3 tasks (1 with a problem).');
assert.equal(W({ reminders: [{ due: at(14, 5), text: 'Call the clinic.' }] }), 'Welcome back. While you were away, a reminder came due at 14:05 (Call the clinic).');
assert.equal(W({ reminders: [{ due: at(14, 5), text: 'Dr Lee', private: true }] }), 'Welcome back. While you were away, a private reminder came due at 14:05.', 'a private reminder: never named');
assert.equal(W({ reminders: [{ due: at(14, 5), text: 'a' }, { due: at(14, 9), text: 'b' }, { due: at(14, 20), text: 'c' }] }), 'Welcome back. While you were away, 3 reminders came due.');
assert.equal(W({ queued: 1 }), 'Welcome back. While you were away, 1 thing is waiting.');
assert.equal(W({ pi: ['done'], queued: 2 }), 'Welcome back. While you were away, pi finished and 2 things are waiting.');
assert.equal(W({ pi: ['done'], reminders: [{ due: at(14, 5), text: 'Call  the\nclinic' }], queued: 3 }), 'Welcome back. While you were away, pi finished, a reminder came due at 14:05 (Call the clinic), and 3 things are waiting.', 'the plan\'s example');
{ const l = welcomeLine({ queued: 2 }); assert.equal(l.said, l.shown); }
assert.ok(NEUTRAL.welcome, 'company: its neutral line is said instead (speaker.mjs, screen("welcome"))');

// ---- 2. An absence and a return, from the shell's idle readings
const conf = (o = {}) => () => ({ welcomeBack: { ...settingsDefaults(os.tmpdir()).welcomeBack, ...o } });
{
  let t = at(14, 59);
  const logs = [];
  const w = createWelcome({ settings: conf(), log: (k, d) => logs.push([k, d]), now: () => t });
  assert.equal(w.idle(0), null); assert.equal(w.away(), false);
  w.piDone('done'); // 14:59, before the last input (15:00): not counted
  t = at(15, 29); assert.equal(w.idle(29 * 60 + 59), null); assert.equal(w.away(), false, 'not yet 30 minutes');
  t = at(15, 30); assert.equal(w.idle(30 * 60), null); assert.equal(w.away(), true, '30 minutes without input');
  assert.deepEqual(logs, [['away_seen', {}]]);
  t = at(15, 35); w.reminded([{ due: at(15, 35), text: 'Call the clinic', private: false, kind: 'reminder' }]);
  t = at(15, 40); w.piDone('error');
  t = at(15, 50); assert.equal(w.idle(35 * 60), null, 'still away');
  t = at(16, 0);
  const back = w.idle(RETURN_IDLE_SECONDS - 3);
  assert.deepEqual(back, { since: at(15, 0), at: at(16, 0) - 2000 }, 'from the last input before it to the return');
  assert.equal(w.away(), false);
  assert.equal(w.idle(1), null, 'once per return');
  assert.deepEqual(w.gather(back), { pi: ['error'], reminders: [{ due: at(15, 35), text: 'Call the clinic', private: false }], stood: false });
  assert.deepEqual(w.gather({ since: at(14, 59), at: at(16, 0) }).pi, ['done', 'error'], 'the window decides');
  assert.ok(!JSON.stringify(logs).includes('clinic'), 'never a title in the log');
  // a stand down that ended in it
  t = at(16, 20); w.standEnded('day'); t = at(16, 40); w.idle(31 * 60); t = at(16, 45);
  const b2 = w.idle(0);
  assert.equal(w.gather(b2).stood, true);
  // the owner, 2026-11-30: ended by his own words (noted a moment after his last input, so inside the next absence):
  // not counted, and the greeting of that absence isn't dropped
  { const w2 = createWelcome({ settings: () => ({ welcomeBack: { on: true, afterMinutes: 30 } }), now: () => t }); const t0 = t;
    w2.idle(0); t = t0 + 800; w2.standEnded('voice'); w2.standEnded('typed'); t = t0 + 31 * 60_000; w2.idle(31 * 60); t += 60_000;
    assert.equal(w2.gather(w2.idle(0)).stood, false, 'his own end is not an end in his absence'); t = at(16, 45); }
  assert.deepEqual(w.gather(b2).pi, [], 'pi\'s results of the first absence are not counted again');
  // an idle reading longer than the time since the last return (it can't be, but): the absence starts at that return
  t = at(17, 30); w.idle(90 * 60); t = at(17, 35); assert.equal(w.idle(0).since, at(16, 45));
  // idle unknown: nothing changes
  assert.equal(w.idle(null), null); assert.equal(w.idle(NaN), null);
}
{
  // afterMinutes 5; off: nothing is tracked, no return
  let t = at(9, 0);
  const w = createWelcome({ settings: conf({ afterMinutes: 5 }), now: () => t });
  w.idle(5 * 60); t += 60_000; assert.ok(w.idle(0));
  const off = createWelcome({ settings: conf({ on: false }), now: () => t });
  off.idle(9999); assert.equal(off.away(), false); assert.equal(off.idle(0), null);
  // switched off during an absence: forgotten
  let on = true;
  const w2 = createWelcome({ settings: () => ({ welcomeBack: { on, afterMinutes: 30 } }), now: () => t });
  w2.idle(31 * 60); on = false; w2.idle(40 * 60); on = true; assert.equal(w2.idle(0), null);
  const broken = createWelcome({ settings: () => { throw new Error('broken'); } });
  assert.equal(broken.idle(9999), null); assert.equal(broken.idle(0), null);
}

// ---- 3. Never queued: spend() gives it now or says why, and holds nothing
{
  let t = at(10, 0);
  const sp = { ...settingsDefaults(os.tmpdir()).speaking, perHour: 2 };
  let stood = false, call = false;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-q-'));
  const q = createQuiet({ settings: () => ({ speaking: sp, dir }), dir: () => dir, now: () => t, stood: () => stood, call: () => call });
  stood = true; assert.equal(q.spend('welcomeBack'), 'stood'); stood = false;
  call = true; assert.equal(q.spend('welcomeBack'), 'call'); call = false;
  assert.equal(q.spend('welcomeBack'), null, 'given');
  assert.equal(q.spend('welcomeBack'), 'gap', 'within the minute');
  t += 61_000; assert.equal(q.spend('welcomeBack'), null);
  t += 61_000; assert.equal(q.spend('welcomeBack'), 'budget', 'counted against perHour');
  assert.equal(q.count(), 0, 'nothing queued');
  assert.equal(q.offer({ kind: 'notice', text: 'x' }), false, 'and the lines after it wait as usual');
  fs.rmSync(dir, { recursive: true, force: true });
  assert.ok(['stood', 'call', 'budget', 'gap', 'away'].every((w) => SKIP_WHY.includes(w)));
}

// ---- 4. The setting: not protecting; a wrong value gets its default and a notice
{
  assert.deepEqual(settingsDefaults(os.tmpdir()).welcomeBack, { on: true, afterMinutes: 30 });
  assert.ok(!PROTECTING.includes('welcomeBack'));
  assert.deepEqual([WELCOME_BACK.afterMinutes.min, WELCOME_BACK.afterMinutes.max], [5, 480]);
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'wb-set-')));
  const d = settingsDefaults(home); d.welcomeBack = { on: false, afterMinutes: 2 };
  writeSettings(home, d);
  const s = loadSettings(home);
  assert.deepEqual(s.welcomeBack, { on: false, afterMinutes: 30 });
  assert.ok(s.invalid.some((x) => x.name === 'welcomeBack.afterMinutes' && x.using === 30));
  fs.rmSync(home, { recursive: true, force: true });
  assert.deepEqual(codeReference().welcomeBack.dropped, [...SKIP_WHY]);
  assert.ok(SETTLE_SECONDS === 10 && RETURN_IDLE_SECONDS === 5);
}

// ---- 5. The wiring in sidekick.mjs
{
  const src = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(src, /const back = welcome\.idle\(presence\.idle\);[^\n]*\n\s*if \(back\) welcomeReturn\(back\);/, 'from the shell\'s idle reading');
  assert.match(src, /function unasked\(item\) \{ if \(welcomeWaiting\) \{ queue\.hold\(item, 'gap'\);/, 'while the greeting waits, the rest goes to the queue');
  assert.match(src, /welcome\.reminded\(due\);/); assert.match(src, /welcome\.standEnded\(by\);/); assert.match(src, /onDone: async \(r\) => \{\n\s*welcome\.piDone\(r\.status\);/);
  const give = src.slice(src.indexOf('function welcomeGive('), src.indexOf('/** Something unasked, ready now'));
  assert.match(give, /if \(!l\) return skip\('nothing'\);\n\s*if \(stood\?\.on\(\) \|\| got\.stood\) return skip\('stood'\);\n\s*if \(ownTurn !== turn \|\|[^\n]*\) return skip\('busy'\);\n\s*const why = queue\.spend\('welcomeBack'\);\n\s*if \(why\) return skip\(why\);/, 'the order of the skips; never queued');
  assert.match(give, /logLine\('welcome_back', \{ pi: got\.pi\.length, reminders: got\.reminders\.length, queued: waiting \}\)/, 'counts only');
  assert.match(give, /lineDone\(noticesOn\(\) \|\| flow\.spoken\(\) \? forVoice\(l\.said\) : null, 'welcome'\)/, 'company\'s neutral line, by its kind');
  assert.doesNotMatch(give, /enqueue\(|prompt\(|queue\.hold|queue\.offer/, 'no request; never queued');
  assert.match(src, /setTimeout\(\(\) => \{ welcomeWaiting = null; try \{ welcomeGive\(back, turn\); \}[^\n]*SETTLE_SECONDS \* 1000\)/);
}

console.log('welcome back tests: passed');
