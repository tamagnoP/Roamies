// Feature 45 (queue item 8c): laying things out (layingout.mjs), and its wiring in sidekick.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SHOW_CHOICES, SKIP_WHY, createLayingOut, layLine, namedIn } from '../layingout.mjs';
import { LAYING_OUT, PROTECTING, codeReference, loadSettings, settingsDefaults } from '../pi.mjs';
import { QUEUE_ORDER, createQuiet } from '../quiet.mjs';
import { SAFE, checkReveal } from '../safety.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const at = (h, m) => new Date(2026, 10, 30, h, m).getTime();

// ---- 1. The line, worded by code
assert.deepEqual(layLine({ title: 'Grant budget', start: at(14, 0) }), { shown: 'Grant budget starts at 14:00.', said: 'Grant budget starts at 14:00.' });
assert.equal(layLine({ title: 'Grant budget', start: at(14, 0), notes: 1 }).said, 'Grant budget starts at 14:00. 1 note is linked to it. Shall I show it?');
assert.equal(layLine({ title: '  Grant\nbudget ', start: at(9, 5), notes: 2 }).shown, 'Grant budget starts at 09:05. 2 notes are linked to it. Shall I show them?');
{ const l = layLine({ title: 'Dr Lee', start: at(14, 0), notes: 2, hidden: true });
  assert.equal(l.said, 'A private block starts at 14:00. 2 notes are linked to it. Shall I show them?', 'a private block: never its title aloud');
  assert.equal(l.shown, 'Dr Lee starts at 14:00. 2 notes are linked to it. Shall I show them?', 'shown with its title');
  assert.equal(layLine({ title: 'Dr Lee', start: at(14, 0), hidden: true, company: true }).shown, 'A private block starts at 14:00.', 'with company: not shown either'); }
assert.deepEqual([...SHOW_CHOICES], ['Show', 'Not now']);

// ---- 2. A to-do named in his words: the whole title, in order
assert.equal(namedIn("let's get on with the grant budget now", 'Grant budget'), true);
assert.equal(namedIn('Grant-budget, please', 'the grant budget'), true, '"the" before it aside; punctuation aside');
assert.equal(namedIn('the grant is due', 'Grant budget'), false, 'part of a title is not the title');
assert.equal(namedIn('budget grant', 'Grant budget'), false, 'in order');
assert.equal(namedIn('the thesis', 'Thesis'), true); assert.equal(namedIn('hypothesis', 'Thesis'), false, 'whole words');
assert.equal(namedIn('anything', ''), false);

// ---- 3. When, and once
const settingsFor = (o = {}) => () => ({ layingOut: { ...settingsDefaults(os.tmpdir()).layingOut, ...o } });
function make({ conf = {}, blocks, todos, state } = {}) {
  const logs = [];
  let saved = state;
  const box = { now: at(13, 50), logs, get saved() { return saved; } };
  box.lo = createLayingOut({ settings: settingsFor(conf), blocks: () => blocks, todos: () => todos, read: () => saved, write: (v) => { saved = v; }, log: (k, d) => logs.push([k, d]), now: () => box.now });
  return box;
}
const todo = (id, text, extra = {}) => ({ id, text, kind: 'commitment', status: 'open', ...extra });
{
  const blocks = { c1: { start: at(14, 0), minutes: 60, kept: false }, c2: { start: at(16, 0), minutes: 30, kept: true }, r1: { start: at(14, 0), minutes: 10 } };
  const todos = [todo('c1', 'Grant budget'), todo('c2', 'Read Stringer'), todo('r1', 'Stretch', { kind: 'reminder' })];
  const b = make({ blocks, todos });
  assert.deepEqual(b.lo.due(), [], '10 minutes before: not yet');
  assert.equal(b.lo.next(), 5 * 60_000, 'due in five minutes');
  b.now = at(13, 55) - 1; assert.deepEqual(b.lo.due(), []);
  b.now = at(13, 55);
  const due = b.lo.due();
  assert.deepEqual(due.map((x) => [x.id, x.title, x.start]), [['c1', 'Grant budget', at(14, 0)]], 'minutesBefore (5) before it; a reminder never');
  const item = b.lo.item(due[0]);
  assert.deepEqual(item, { kind: 'layingOut', until: at(14, 0), data: { id: 'c1', start: at(14, 0) } }, 'the queue item: no title in it');
  assert.deepEqual(b.lo.due(), [], 'once');
  assert.deepEqual(b.saved, { done: { [`c1@${at(14, 0)}`]: at(14, 0) } }, 'kept by id and start only');
  assert.equal(JSON.stringify(b.saved).includes('Grant'), false);
  // a restart: still once
  const again = make({ blocks, todos, state: b.saved }); again.now = at(13, 57);
  assert.deepEqual(again.lo.due(), [], 'after a restart, not again');
  // moved to 14:30: a new block, due again at 14:25; the old item is out of date
  blocks.c1 = { start: at(14, 30), minutes: 60 };
  assert.equal(b.lo.stale(item), true, 'moved');
  b.now = at(14, 25); assert.deepEqual(b.lo.due().map((x) => x.start), [at(14, 30)]);
  const item2 = b.lo.item({ id: 'c1', start: at(14, 30) });
  assert.equal(b.lo.stale(item2), false); assert.equal(b.lo.block(item2).title, 'Grant budget');
  b.now = at(14, 30); assert.equal(b.lo.stale(item2), true, 'started');
  b.now = at(14, 26); todos[0].status = 'done'; assert.equal(b.lo.stale(item2), true, 'done'); todos[0].status = 'open';
  // a slot kept for a to-do (not booked yet) counts as a block
  b.now = at(15, 56); assert.deepEqual(b.lo.due().map((x) => x.id), ['c2']);
  // a quiet queue: out of date once the block starts (its "until")
  const logs = [];
  let t = at(15, 56);
  const q = createQuiet({ settings: () => ({ speaking: { ...settingsDefaults(os.tmpdir()).speaking, perHour: 0 }, dir: os.tmpdir() }), dir: () => fs.mkdtempSync(path.join(os.tmpdir(), 'lo-q-')), log: (k, d) => logs.push([k, d]), now: () => t, stale: (i) => b.lo.stale(i) });
  assert.equal(q.offer(b.lo.item({ id: 'c2', start: at(16, 0) })), false, 'the budget: it waits');
  assert.ok(QUEUE_ORDER.indexOf('layingOut') === QUEUE_ORDER.indexOf('checkIn') + 1 && QUEUE_ORDER.indexOf('layingOut') + 1 === QUEUE_ORDER.indexOf('selfCheck'), 'after check-ins, before the self-check');
  t = at(16, 0); b.now = t; q.exchanged();
  const g = q.take(3);
  assert.deepEqual([g.items.length, g.summary], [0, 'Dropped as out of date: 1 laying-out line.']);
}

// ---- 4. Skipped: under way, or spoken about lately
{
  const blocks = { c1: { start: at(14, 0), minutes: 60 }, c2: { start: at(14, 3), minutes: 30 }, c3: { start: at(14, 4), minutes: 30 }, c4: { start: at(14, 2), minutes: 30 }, c5: { start: at(10, 0), minutes: 30 } };
  const todos = [todo('c1', 'Grant budget'), todo('c2', 'Read Stringer'), todo('c3', 'Call the lab'), todo('c4', 'Thesis chapter 2'), todo('c5', 'Old one')];
  const b = make({ blocks, todos });
  b.now = at(13, 40); b.lo.heard('can you move Call the lab to Friday'); // 21 minutes before: too long ago
  b.now = at(13, 50); b.lo.heard("I'll start the grant budget now");
  b.now = at(13, 52); b.lo.named('c2'); // a check-in about it
  b.now = at(13, 53); b.lo.namedText('Thesis chapter 2 is due tomorrow at 10:00.'); // a reminder or a briefing
  b.now = at(14, 1);
  assert.deepEqual(b.lo.due().map((x) => x.id), ['c3'], 'only the one not spoken about lately');
  assert.deepEqual(b.logs, [['laying_out_skipped', { why: 'started' }], ['laying_out_skipped', { why: 'spoke' }], ['laying_out_skipped', { why: 'spoke' }]], 'under way; a check-in; a reminder\'s words. Logged once each, one word');
  assert.ok(b.logs.every(([, d]) => SKIP_WHY.includes(d.why)));
  b.lo.due(); assert.equal(b.logs.length, 3, 'logged once');
  assert.ok(!b.logs.some(([, d]) => /old/i.test(JSON.stringify(d))), 'a block that ended long ago is passed over silently');
  // his words name it, the moment before: skipped as spoken about
  const c = make({ blocks: { c1: { start: at(14, 0), minutes: 60 } }, todos: [todo('c1', 'Grant budget')] });
  c.now = at(13, 54); c.lo.heard('the grant budget, let me think'); c.now = at(13, 55);
  assert.deepEqual(c.lo.due(), []); assert.deepEqual(c.logs, [['laying_out_skipped', { why: 'spoke' }]]);
  // spokeMinutes 0: never skipped for that
  const z = make({ conf: { spokeMinutes: 0 }, blocks: { c1: { start: at(14, 0), minutes: 60 } }, todos: [todo('c1', 'Grant budget')] });
  z.now = at(13, 54); z.lo.heard('grant budget'); z.now = at(13, 55);
  assert.equal(z.lo.due().length, 1);
  // minutesBefore 15
  const m = make({ conf: { minutesBefore: 15 }, blocks: { c1: { start: at(14, 0), minutes: 60 } }, todos: [todo('c1', 'Grant budget')] });
  m.now = at(13, 45); assert.equal(m.lo.due().length, 1);
  // off: nothing, and nothing logged
  const off = make({ conf: { on: false }, blocks, todos });
  off.now = at(14, 1); assert.deepEqual(off.lo.due(), []); assert.equal(off.lo.next(), null); assert.deepEqual(off.logs, []);
  // a private to-do: marked, for the line
  const p = make({ blocks: { c1: { start: at(14, 0), minutes: 60 } }, todos: [todo('c1', 'Dr Lee', { private: true })] });
  p.now = at(13, 56); assert.equal(p.lo.due()[0].private, true);
  // broken settings: nothing
  const broken = createLayingOut({ settings: () => { throw new Error('broken'); }, blocks: () => blocks, todos: () => todos });
  assert.deepEqual(broken.due(), []); assert.equal(broken.next(), null);
}

// ---- 5. The setting: not protecting, a wrong value gets its default and a notice
{
  assert.deepEqual(settingsDefaults(os.tmpdir()).layingOut, { on: true, minutesBefore: 5, spokeMinutes: 15 });
  assert.ok(!PROTECTING.includes('layingOut'));
  assert.deepEqual([LAYING_OUT.minutesBefore.min, LAYING_OUT.minutesBefore.max, LAYING_OUT.spokeMinutes.min, LAYING_OUT.spokeMinutes.max], [1, 60, 0, 120]);
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lo-set-')));
  const d = settingsDefaults(home); d.layingOut = { on: true, minutesBefore: 0, spokeMinutes: 30 };
  writeSettings(home, d);
  const s = loadSettings(home);
  assert.deepEqual(s.layingOut, { on: true, minutesBefore: 5, spokeMinutes: 30 });
  assert.ok(s.invalid.some((x) => x.name === 'layingOut.minutesBefore' && x.using === 5), 'named in the notice');
  const ref = codeReference().layingOut;
  assert.deepEqual(ref.skipped, [...SKIP_WHY]); assert.deepEqual(ref.choices, [...SHOW_CHOICES]);
  // a note in the vault can be shown in Finder by the card's pick (safety.mjs, a second time)
  fs.mkdirSync(path.join(home, 'Roamies', 'vault', 'Papers'), { recursive: true });
  assert.equal(checkReveal(path.join(home, 'Roamies', 'vault', 'Papers', 'Stringer 2021.md'), home).level, SAFE);
  fs.rmSync(home, { recursive: true, force: true });
}

// ---- 6. The wiring in sidekick.mjs
{
  const src = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  const giveAt = src.indexOf("if (item.kind === 'layingOut') {");
  assert.ok(giveAt > 0, 'given from the quiet gate');
  const give = src.slice(giveAt, src.indexOf("if (item.kind === 'selfCheck')", giveAt));
  assert.match(give, /layout\.block\(item\)/, 'worded from the block as it is now');
  assert.match(give, /notes\.linkedNotes\(b\.id, \{ seePrivate: !comp \}\)/, 'private notes off the card while there is company');
  assert.match(give, /answers\.ask\(\{ placeholder: l\.shown, spoken: l\.said, choices: \[\.\.\.SHOW_CHOICES\]/, 'Show / Not now; the said line has no private title');
  assert.match(give, /logLine\('laying_out', \{ notes: linked\.length \}\)/, 'a count only');
  assert.doesNotMatch(give, /enqueue\(|prompt\(/, 'no request');
  const card = src.slice(src.indexOf('function notesCard('), src.indexOf('async function foundPick('));
  assert.match(card, /found = \{ rows: shown\.map\(\(n\) => \(\{ name: n\.title, path: n\.file \}\)\)/, 'feature 40\'s card: a pick goes through foundPick (checkReveal, then reveal)');
  assert.doesNotMatch(card, /\/usr\/bin\/open|execFile/, 'nothing opened');
  assert.match(src, /stale: \(item, line\) => \(item\.kind === 'layingOut' \? layout\.stale\(item\)/);
  assert.equal(src.match(/layout\.heard\(text\)/g)?.length, 2, 'his words: typed and said');
  assert.match(src, /layout\.named\(item\.data\?\.id\)/, 'a check-in');
  assert.match(src, /for \(const c of due\) layout\.namedText\(c\.text\)/, 'a reminder');
  assert.match(src, /if \(briefing\) layout\.namedText\(lastReply\)/, 'a briefing');
  assert.match(src, /setInterval\(\(\) => \{ try \{ layingTick\(\); \}/);
  assert.match(src, /function layingTick\(\) \{\n  if \(trouble\(\) \|\|/, 'not while the settings can\'t be used');
}

console.log('laying out tests: passed');
