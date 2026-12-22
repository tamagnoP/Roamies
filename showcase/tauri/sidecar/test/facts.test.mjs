// The owner's second queue, item 3 (2026-11-30): memory, the plan of queue item 6 with his answers. The rules of
// facts.mjs, as must-match and must-not tables; the store's set-aside facts; the handover's open items under the same
// rules; and the wiring in sidekick.mjs, pi.mjs and mission.mjs. No model, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FORGET_WORDS, KEEP_DAYS, OWNER, STALE_DAYS, aboutTesting, backstop, contentWords, corrects, createForget, dateTie, datesIn, lookAlike, oldFacts, reason, saidFrom, saysForget, shown, todoTie, withSaidDate } from '../facts.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const TMP = fs.realpathSync(os.tmpdir());
const at = (s) => new Date(s).getTime();
const DAY = 864e5;

// ---- names (J): on disk "the owner" and the persona's name
const N = { names: ['Office', 'Tiago', 'office'], self: 'Jarvis' };
for (const [given, want] of [
  ['Office prefers short replies.', 'The owner prefers short replies.'],
  ["Office's sister lives in Rome.", "The owner's sister lives in Rome."],
  ['Tiago edits videos in Final Cut Pro.', 'The owner edits videos in Final Cut Pro.'],
  ['Ana works with Tiago on the grant. Tiago is the lead.', 'Ana works with the owner on the grant. The owner is the lead.'],
  ['He wants the companion to answer briefly.', 'He wants Jarvis to answer briefly.'],
  ['Their desktop companion keeps his to-dos.', 'Jarvis keeps his to-dos.'],
  ['The assistant should never open Mail.', 'Jarvis should never open Mail.'],
  // must not
  ['The owner uses Microsoft Office daily.', 'The owner uses Microsoft Office daily.'],
  ['Office 365 holds his mail.', 'Office 365 holds his mail.'],
  ['He works in an office in Lisbon.', 'He works in an office in Lisbon.'],
  ['His assistant Maria books his travel.', 'His assistant Maria books his travel.'],
  ['The owner hired an assistant for the lab.', 'The owner hired an assistant for the lab.'],
  ['Officers came by.', 'Officers came by.'],
]) assert.equal(backstop(given, N), want, given);
assert.equal(backstop('Office likes tea.', { names: [], self: 'Friday' }), 'Office likes tea.', 'no names: as it is');
assert.equal(backstop('Ask the companion.', { self: 'Friday' }), 'Ask Friday.');

// shown: his form of address
for (const [given, want] of [
  ['The owner prefers short replies.', 'Sir prefers short replies.'],
  ["Dr Lee is the owner's GP.", "Dr Lee is sir's GP."],
  ['Ana works with the owner. The owner is the lead.', 'Ana works with sir. Sir is the lead.'],
  ["The owner's sister lives in Rome.", "Sir's sister lives in Rome."],
]) assert.equal(shown(given, 'sir'), want, given);
assert.equal(shown('The owner prefers tea.', ''), 'The owner prefers tea.', 'no form of address: as it is');
assert.equal(shown('The owner prefers tea.', 'Dr Smith'), 'Dr Smith prefers tea.');

// ---- dates (K1): saved Friday 20 November 2026, 10:00
const saved = at('2026-11-20T10:00');
const end = (ymd) => at(`${ymd}T00:00`) + 2 * DAY; // the end of the day after
for (const [text, date] of [
  ['The grant is due Nov 23.', '2026-11-23'],
  ['The grant is due 23 November.', '2026-11-23'],
  ['The grant is due November 23rd, 2026.', '2026-11-23'],
  ['The grant is due on 23rd of November.', '2026-11-23'],
  ['The grant is due 2026-11-23.', '2026-11-23'],
  ['The owner meets Ana on Tuesday.', '2026-11-24'],
  ['The owner meets Ana next Tuesday.', '2026-12-01'],
  ['The talk is today.', '2026-11-20'],
  ['The talk is tonight.', '2026-11-20'],
  ['The talk is tomorrow.', '2026-11-21'],
  ['The report is due this week.', '2026-11-22'],
  ['The report is due next week.', '2026-11-29'],
  ['The deadline is Jan 5.', '2027-01-05'],
  ['Moved from 18 November to 30 November.', '2026-11-30'],
  ['They met on 3 March.', '2027-03-03'], // a date without a year over a month gone is next year's (said in the report)
]) { const t = dateTie(text, saved); assert.ok(t, `${text}: tied`); assert.equal(t.until, end(date), `${text}: ends the day after ${date}`); }
assert.equal(dateTie('The grant is due Nov 23.', saved).date, 'Monday 23 November', 'the date in words, for the list (one wording for dates, the owner, 2026-12-02)');
for (const text of [
  'The owner moved to Lisbon in March 2024.', 'The owner submitted it on 2026-11-18.', 'The owner submitted it Nov 18.',
  "The owner's birthday is 3 May.", 'The owner was born on 2 December.', 'Their anniversary is 12 December.',
  'The owner has worked there since 1 December.', 'The lab was founded 4 December 2026.',
  'The owner swims every Tuesday.', 'The owner swims on Mondays.', 'Each Friday the owner calls his mother.', 'The weekly meeting is on Thursday.',
  'The owner likes December.', 'The owner plans a trip in 2027.', 'The owner may be late.', 'The owner prefers short replies.',
]) assert.equal(dateTie(text, saved), null, `${text}: not tied`);
assert.deepEqual(datesIn('nothing here', saved), []);

// ---- to-dos (K2)
const todos = [{ id: 'c1', text: 'Grant budget slides' }, { id: 'c2', text: 'Budget' }, { id: 'c3', text: 'Call the clinic about the results' }];
assert.equal(todoTie('The owner must finish the grant budget slides first.', todos), 'c1');
assert.equal(todoTie('The owner wants the clinic to call about the results.', todos), 'c3');
assert.equal(todoTie('The owner keeps a tight budget.', todos), null, 'one word is not enough');
assert.equal(todoTie('The owner likes slides with few words.', todos), null);

// ---- corrections and look-alikes (K3): his examples
assert.ok(lookAlike('the grant is due Nov 23', 'the grant was submitted Nov 23'), 'share 2 of 4');
assert.ok(corrects({ text: 'The grant was submitted Nov 23.' }, { text: 'The grant is due Nov 23.' }), 'both hold a state word');
assert.ok(corrects({ text: 'The talk with Ana is on Tuesday.', until: 1 }, { text: 'The talk with Ana is on Monday.', until: 1 }), 'both tied to a date');
assert.ok(lookAlike('his sister lives in Rome', 'his sister works in Rome'));
assert.ok(!corrects({ text: 'His sister works in Rome.' }, { text: 'His sister lives in Rome.' }), 'no date, no state word: both kept');
assert.ok(!lookAlike('The owner prefers short replies.', 'The owner edits videos in Final Cut Pro.'));
assert.deepEqual([...contentWords("The owner's grant was submitted on 23 November")].sort(), ['grant', 'submitted']);

// ---- testing (K4)
const T = { self: 'Jarvis', tools: ['ask_pi', 'open_mission_control', 'open', 'draw', 'item_dealt_with'] };
for (const t of [
  'The owner asked ask_pi to list the files.', 'The owner is testing Jarvis.', 'The owner tested the voice of Jarvis today.',
  'The owner tried out Mission Control.', 'The owner is debugging Ladoa.', 'The owner found a bug in the app.',
  'The owner is trying out pi on a small project.', 'The owner ran a trial of the assistant.', 'The owner checked item_dealt_with.',
]) assert.ok(aboutTesting(t, T), `${t}: about testing`);
for (const t of [
  'The owner is testing a new grant workflow.', 'The owner wants Jarvis to check his calendar each morning.',
  'The owner prefers Jarvis to answer in two sentences.', 'The owner likes to draw.', 'The owner wants to open a café.',
  'The owner tests code on a Raspberry Pi.', 'The owner runs clinical trials.',
]) assert.ok(!aboutTesting(t, T), `${t}: kept`);

// ---- forgetting (K7)
for (const t of ['Forget that.', 'No, forget it', "That's wrong", 'please remove that one', 'forget what I said about Rome', "that's not true anymore", 'Delete that.'])
  assert.ok(saysForget(t), `${t}: says forget`);
for (const t of ["Don't forget that I have a meeting.", 'Never forget it.', 'Did you forget that?', 'I always forget my keys.', 'remember that', 'forgetful today', ''])
  assert.ok(!saysForget(t), `${t}: doesn't`);
assert.ok(FORGET_WORDS.every((w) => w === w.toLowerCase() && !/['’]/.test(w)));
{
  const facts = [{ id: 'f1', text: 'The owner lives in Rome.' }], retired = [], asked = [], logs = [];
  let words = 'forget that I live in Rome', answer = true;
  const run = createForget({ find: (id) => facts.find((f) => f.id === id), retire: async (id, how) => retired.push([id, how]), heard: () => words, ask: async (o) => { asked.push(o); if (answer === 'none') throw Object.assign(new Error('x'), { name: 'Unanswered' }); return answer; }, show: (t) => shown(t, 'sir'), log: (k, d) => logs.push([k, d]), userName: 'Tiago' });
  assert.match(await run({ id: 'f1' }), /^Forgot: The owner lives in Rome\. \(it is no longer given to you; Tiago can delete it for good in Mission Control\)\.$/);
  assert.deepEqual(retired, [['f1', 'words']]); assert.equal(asked.length, 0, 'his words say forget: no question');
  words = 'where do I live?';
  await run({ id: 'f1' }); assert.deepEqual(retired.at(-1), ['f1', 'yes']); assert.equal(asked[0].placeholder, 'Forget "Sir lives in Rome."?'); assert.deepEqual(asked[0].choices, ['Forget it', 'Keep it']);
  answer = false; assert.match(await run({ id: 'f1' }), /Tiago said to keep it/); assert.equal(retired.length, 2, 'no: nothing set aside');
  answer = 'none'; assert.match(await run({ id: 'f1' }), /no answer/); assert.equal(retired.length, 2);
  await assert.rejects(run({ id: 'f9' }), /No fact with id f9/);
  assert.ok(!JSON.stringify(logs).includes('Rome'), 'never a fact in the log');
}

// ---- the list of old facts (K6)
{
  const now = at('2026-12-01T09:00');
  const facts = [
    { id: 'a', text: 'The owner prefers short replies.', createdAt: now - 10 * DAY },
    { id: 'b', text: 'The grant is due Nov 23.', createdAt: now - 20 * DAY, retired: { why: 'ended', at: now - DAY, date: '23 November' } },
    { id: 'c', text: 'The grant was submitted Nov 23.', createdAt: now - 8 * DAY },
    { id: 'd', text: 'The grant is due 30 November.', createdAt: now - 20 * DAY, retired: { why: 'replaced', at: now - DAY, by: 'c' } },
    { id: 'e', text: 'The owner is testing Jarvis.', createdAt: now - 5 * DAY, retired: { why: 'testing', at: now } },
    { id: 'f', text: 'The owner likes green tea.', createdAt: now - 70 * DAY, usedAt: now - 65 * DAY },
    { id: 'g', text: 'The owner likes black coffee.', createdAt: now - 70 * DAY, usedAt: now - DAY },
    { id: 'h', text: 'His sister lives in Rome.', createdAt: now - 3 * DAY },
    { id: 'i', text: 'His sister works in Rome.', createdAt: now - 2 * DAY },
    { id: 'j', text: 'The owner reads on the train.', createdAt: now - 100 * DAY, usedAt: now - 100 * DAY, keptAt: now - 10 * DAY },
    { id: 'k', text: 'Old one.', createdAt: now - 9 * DAY, retired: { why: 'old', at: now } },
    { id: 'l', text: 'The owner lives in Rome.', createdAt: now - 9 * DAY, retired: { why: 'forget', at: now, how: 'yes' } },
    { id: 'm', text: 'The owner must finish the slides.', createdAt: now - 9 * DAY, retired: { why: 'ended', at: now, todo: true } },
  ];
  const o = oldFacts(facts, { now, address: 'sir', doneAt: null });
  const by = Object.fromEntries(o.items.map((x) => [x.id, x]));
  assert.equal(o.due, true, 'never gone through: shown at once');
  assert.deepEqual(Object.keys(by).sort(), ['b', 'd', 'e', 'f', 'h', 'i', 'k', 'l', 'm']);
  assert.equal(by.b.why, 'its date, 23 November, has passed');
  assert.equal(by.d.why, 'replaced by: The grant was submitted Nov 23.');
  assert.equal(by.e.why, 'about testing Jarvis or the app'); assert.equal(by.e.text, 'Sir is testing Jarvis.');
  assert.match(by.f.why, /^saved 70 days ago and not used for 65 days$/);
  assert.equal(by.h.why, 'looks like: His sister works in Rome.'); assert.equal(by.i.why, 'looks like: His sister lives in Rome.');
  assert.equal(by.k.why, 'the oldest unused one when there were too many'); assert.equal(by.l.why, 'set aside when you asked to forget it'); assert.equal(by.m.why, 'its to-do is done or dropped');
  assert.ok(!by.g && !by.j, 'used lately, or kept: not listed');
  assert.equal(oldFacts(facts, { now, doneAt: at('2026-11-30T12:00') }).due, true, 'a month has begun since');
  assert.equal(oldFacts(facts, { now, doneAt: at('2026-12-01T08:00') }).due, false, 'gone through this month');
  assert.equal(oldFacts(facts, { now: at('2026-12-31T09:00'), doneAt: at('2026-12-01T08:00') }).due, true, '30 days after');
  assert.equal(oldFacts([facts[0]], { now }).due, false, 'nothing on it: not shown');
  assert.equal(reason({ retired: { why: 'replaced', by: 'gone' } }, []), 'replaced by a newer fact');
  assert.ok(STALE_DAYS === 60 && KEEP_DAYS === 90);
}

// ---- the store: set aside, never deleted by code
{
  const data = fs.mkdtempSync(path.join(TMP, 'facts-store-'));
  process.env.LADOA_ROOT = data;
  const S = await import(`../store.mjs?facts-${Date.now()}`);
  delete process.env.LADOA_ROOT;
  const a = await S.addFact('The grant is due Nov 23.', { until: Date.now() - 1, dateText: '23 November' });
  const b = await S.addFact('The owner must finish the slides.', { todo: 'c1' });
  const c = await S.addFact('The owner prefers short replies.');
  assert.equal(a.until < Date.now(), true); assert.equal(b.todo, 'c1');
  assert.equal(await S.endFacts(Date.now(), (id) => id !== 'c1'), 2, 'the date passed, the to-do is no longer open');
  assert.deepEqual(S.listFacts().map((f) => f.id), [c.id], 'set aside: not listed, not picked');
  assert.deepEqual(S.pickFacts('grant slides', 15).map((f) => f.id), [c.id]);
  assert.equal(S.listFacts({ all: true }).length, 3, 'nothing deleted');
  assert.deepEqual(S.listFacts({ all: true }).find((f) => f.id === a.id).retired.date, '23 November');
  assert.ok(S.listFacts({ all: true }).find((f) => f.id === b.id).retired.todo);
  // Keep: back, without its tie
  await S.keepFact(a.id);
  const back = S.listFacts().find((f) => f.id === a.id);
  assert.ok(back && !back.until && !back.dateText && Number.isFinite(back.keptAt));
  assert.equal(await S.endFacts(Date.now() + 365 * DAY, () => false), 0, 'kept: no tie left to end it');
  // retire, and the same text again stays set aside
  await S.retireFact(c.id, 'replaced', { by: a.id });
  assert.equal(await S.retireFact(c.id, 'old'), null, 'once');
  const again = await S.addFact('The owner prefers short replies.');
  assert.equal(again.id, c.id); assert.equal(again.retired.why, 'replaced');
  // the cap: the oldest unused is set aside, not deleted
  await S.clearFacts();
  for (let i = 0; i < 152; i++) await S.addFact(`filler fact number ${i} about nothing`);
  assert.equal(S.listFacts().length, 150); assert.equal(S.listFacts({ all: true }).length, 152);
  assert.deepEqual(S.listFacts({ all: true }).filter((f) => f.retired).map((f) => [f.text, f.retired.why]), [['filler fact number 0 about nothing', 'old'], ['filler fact number 1 about nothing', 'old']]);
  // limits.factsPerRequest: the 5 newest, then by words; 0: none
  const picked = S.pickFacts('filler fact number 7', 15);
  assert.equal(picked.length, 15); assert.ok(picked.some((f) => f.text === 'filler fact number 151 about nothing'), 'the newest');
  assert.equal(S.pickFacts('', 0).length, 0);
  // round 2, item 4: only those that share a word with his words and weren't given, at most the limit; none when none fits
  const list = [{ id: 'a', text: 'The owner prefers short replies.', createdAt: 1 }, { id: 'b', text: 'The owner lives in Porto.', createdAt: 2 },
    { id: 'c', text: 'The owner gives short talks in Porto.', createdAt: 3 }, { id: 'd', text: 'Porto again.', createdAt: 4, retired: { why: 'old' } }];
  assert.deepEqual(S.matchFacts(list, 'Short replies from Porto, please').map((f) => f.id), ['a', 'b', 'c'], 'in the order kept');
  assert.deepEqual(S.matchFacts(list, 'Short replies from Porto', { limit: 2 }).map((f) => f.id), ['a', 'c'], 'the most words shared first');
  assert.deepEqual(S.matchFacts(list, 'Porto', { limit: 1 }).map((f) => f.id), ['c'], 'then the most recently used');
  assert.deepEqual(S.matchFacts(list, 'Porto', { given: ['b', 'c'] }), [], 'given, or set aside: not again');
  assert.deepEqual(S.matchFacts(list, 'What time is it?'), [], 'none fits: none');
  assert.deepEqual(S.matchFacts(list, 'Porto', { limit: 0 }), []);
  // the owner, 2026-12-04: the app's own everyday words and numbers don't count (E1 got a fact about calendar blocks)
  const cal = [{ id: 'g', text: "The owner's grant is funded by the science foundation.", createdAt: 1 }, { id: 'm', text: 'The owner likes his calendar blocks to be at least 30 minutes long.', createdAt: 2 },
    { id: 't', text: 'The owner plans his week on Friday mornings.', createdAt: 3 }];
  assert.deepEqual(S.matchFacts(cal, 'Schedule 45 minutes for the grant report draft tomorrow at 11.').map((f) => f.id), ['g'], 'E1: the grant, not the calendar blocks');
  assert.deepEqual(S.matchFacts(cal, 'Put a block of 30 minutes on my calendar on Friday, for the week.'), [], 'only app words and numbers: none');
  for (const w of ['calendar', 'minutes', 'block', 'task', 'todo', 'note', 'remind', 'today', 'tomorrow', 'friday']) assert.ok(S.APP_WORDS.has(w), `${w} is one of the app's words`);
  assert.deepEqual(S.matchFacts(cal, 'Is the foundation paying?').map((f) => f.id), ['g'], 'a word of his own still counts');
  assert.deepEqual(S.factsFor('filler number 7', { limit: 3 }).length, 3);
  assert.deepEqual(S.factsFor('quite different words', { limit: 3 }), []);
  // the list's "gone through", and the copy before the rewrite
  assert.equal(S.oldListDoneAt(), null); await S.setOldListDone(1234); assert.equal(S.oldListDoneAt(), 1234);
  await S.flushWrites();
  assert.equal(await S.copyMemory('before-names'), true);
  const copy = path.join(S.DIR, 'memory.json.before-names');
  assert.deepEqual(JSON.parse(fs.readFileSync(copy, 'utf8')), JSON.parse(fs.readFileSync(path.join(S.DIR, 'memory.json'), 'utf8')));
  fs.writeFileSync(copy, '{"kept": "first"}'); await S.copyMemory('before-names');
  assert.equal(fs.readFileSync(copy, 'utf8'), '{"kept": "first"}', 'made once, never overwritten');
  assert.equal((fs.statSync(copy).mode & 0o777).toString(8), '600');
  assert.equal(await S.editFacts((f) => { if (f.text.endsWith('0 about nothing')) { f.text += '!'; return true; } return false; }), 16, 'all of them, set aside or not');
  assert.equal(S.memoryWritable(), true);
  fs.rmSync(data, { recursive: true, force: true });
}

// ---- the handover's open items under the same rules (K8)
{
  const home = fs.realpathSync(fs.mkdtempSync(path.join(TMP, 'facts-handover-')));
  const { createHandover } = await import('../handover.mjs');
  const { settingsDefaults, readState, writeState } = await import('../pi.mjs');
  const dir = placesIn(home).state; fs.mkdirSync(dir, { recursive: true });
  const d = settingsDefaults(home); d.vault = path.join(home, 'vault'); fs.mkdirSync(d.vault);
  writeSettings(home, d);
  let t = at('2026-11-20T15:00'); const logs = [], said = [];
  const tidy = { line: (x) => backstop(x, N), testing: (x) => aboutTesting(x, T), until: (x, day) => dateTie(x, day)?.until ?? null };
  writeState(dir, { handover: { items: [
    { id: 'oi-1', text: 'Office still has to answer Ana about the venue', day: '2026-11-19', todo: null, askedAt: null },
    { id: 'oi-2', text: 'Check whether ask_pi works after the fix', day: '2026-11-19', todo: null, askedAt: null },
    { id: 'oi-3', text: 'Send the slides to Ana by Nov 21', day: '2026-11-19', todo: null, askedAt: null },
  ], partOne: {}, last: { day: '2026-11-19', decided: ['Office decided to drop the poster.'], remember: ['The companion keeps the list.'] }, given: null } });
  const before = readState(dir).handover;
  let n = 0;
  const h = createHandover({ home, now: () => t, log: (k, x) => logs.push([k, x]), newId: () => `oi-n${++n}`, say: async (x) => said.push(x), tidy });
  // the one-time rewrite: a copy first, then the names; the testing item marked, nothing closed
  assert.deepEqual(h.rewrite(), { items: 1, marked: 1 });
  const st = readState(dir);
  assert.deepEqual(st.handoverBeforeNames, before, 'the handover as it was, kept in state.json');
  assert.equal(st.handover.items[0].text, 'The owner still has to answer Ana about the venue');
  assert.equal(st.handover.items[1].testing, true); assert.equal(st.handover.items.length, 3, 'nothing closed');
  assert.deepEqual(st.handover.last.decided, ['The owner decided to drop the poster.']); assert.deepEqual(st.handover.last.remember, ['Jarvis keeps the list.']);
  h.rewrite(); assert.deepEqual(readState(dir).handoverBeforeNames, before, 'the copy is made once');
  assert.doesNotMatch(h.message(), /ask_pi/, 'an item about testing is not handed over'); assert.match(h.message(), /answer Ana about the venue/);
  // stale: the testing item and the one whose date has passed, without waiting 7 days
  t = at('2026-11-21T18:00'); assert.deepEqual(h.stale().map((i) => i.id), ['oi-2'], 'Nov 21 has not ended the day after yet');
  t = at('2026-11-23T18:00'); assert.deepEqual(h.stale().map((i) => i.id), ['oi-2', 'oi-3']);
  const answers = [{ kind: 'keep' }, { kind: 'keep' }];
  await h.askStale({ ask: async () => answers.shift(), say: async () => {} });
  assert.deepEqual(h.stale().map((i) => i.id), [], 'kept: not asked again at once');
  const kept = readState(dir).handover.items.find((i) => i.id === 'oi-2');
  assert.ok(!kept.testing && Number.isFinite(kept.keptAt), 'kept: no longer marked');
  assert.match(h.message(), /ask_pi/, 'kept: handed over again');
  // finish: the names on disk, and no new "Left open" line about testing
  const two = { decided: ['Office chose the blue cover.'], open: [{ text: 'Office must call the printer', todo: null }, { text: 'Try out Jarvis voice settings again for testing', todo: null }], remember: ['The assistant should be brief.'] };
  h.finish('2026-11-23', two);
  assert.deepEqual(two.decided, ['The owner chose the blue cover.'], 'in place, so the daily note gets them too');
  assert.deepEqual(two.open.map((o) => o.text), ['The owner must call the printer']);
  assert.deepEqual(logs.find(([k]) => k === 'handover_items')[1], { new: 1, matched: 0, open: 4, testing: 1 });
  assert.ok(!readState(dir).handover.items.some((i) => /voice settings/.test(i.text)));
  fs.rmSync(home, { recursive: true, force: true });
}

// ---- the wiring
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
const pi = fs.readFileSync(new URL('../pi.mjs', import.meta.url), 'utf8');
const mission = fs.readFileSync(new URL('../mission.mjs', import.meta.url), 'utf8');
assert.match(side, /const userName = \(\(\) => \{ try \{ return loadSettings\(HOME\)\.ownerName \|\| OWNER; \} catch \{ return OWNER; \} \}\)\(\);/, 'Q15: ownerName, or "the owner"; never the account');
assert.doesNotMatch(side, /return full\.split\(\/\\s\+\/\)\[0\];/, 'the account name is no longer the prompts\' name');
assert.match(side, /system: memoryPrompt\(OWNER, selfName\(\)\)/); assert.match(side, /system: foldPrompt\(OWNER, selfName\(\)\)/);
assert.equal((side.match(/system: handoverPrompt\(OWNER, selfName\(\)\)/g) ?? []).length, 2, 'both routes');
assert.doesNotMatch(side, /handoverPrompt\(userName\)|memoryPrompt\(userName\)|foldPrompt\(userName\)/);
assert.match(side, /limitsFor\(HOME\)\.factsPerRequest/, 'Q19: the limit from settings/limits.json');
assert.match(side, /factsFor\(hisWords\(agentMasker\?\.active \? agentMasker\.back\(context\) : context\), \{ limit: limitsFor\(HOME\)\.factsPerRequest \?\? 15, given: \[\.\.\.\(given\.get\('facts'\) \?\? \[\]\)\] \}\)/, 'round 2, item 4: by his words, not given yet');
assert.doesNotMatch(side.slice(side.indexOf('const localRoute = createLocalRoute(')).split('\n});')[0], /facts|Facts/, 'the local route gets no facts (the owner, 2026-12-04; tried again with the larger model in round 5)');
assert.doesNotMatch(side, /pickFacts\(/, 'the newest five no longer always go');
{ const m = /const hisWords = (\(text\) => [^\n]*?); \/\//.exec(side); assert.ok(m); const hisWords = eval(m[1]);
  assert.equal(hisWords("[Thursday 4 December 2026, 12:34:56 Europe/Lisbon] my cello lesson\n(The app's note on your last request: due 5 December.)"), 'my cello lesson', 'his words only: not the stamp or the app\'s notes'); }
assert.match(side, /if \(f\.replaces && f\.replaces !== fact\.id && await retireFact\(f\.replaces, 'replaced'/, 'Q18: replaces sets aside');
assert.doesNotMatch(side.slice(side.indexOf('async function learnFacts'), side.indexOf('async function memoryPass')), /forgetFact/, 'learning deletes nothing');
assert.match(side, /gateTools\([^\n]*\{ forgetFact: forgetTool[,} ]/, 'K7: forget_fact narrowed in gateTools');
assert.match(pi, /if \(t\.name === 'forget_fact' && forgetFact\) return \{ \.\.\.t, execute: forgetFact \};/);
assert.match(side, /retire: \(id, how\) => retireFact\(id, 'forget', \{ how \}\)/, 'the model\'s forget sets aside');
assert.match(side, /else if \(a === 'fact_keep'\) \{ if \(id\) \{ const was = oldDue\(\); await keepFact\(id\); await oldGoneThrough\(was\); \} \}/, 'Keep: memory.json only');
assert.match(side, /else if \(id\.startsWith\('forget:'\)\) \{ await forgetFact\(id\.slice\(7\)\); menu\(\); \}/, 'his own Forget in the menu still deletes');
assert.match(side, /if \(readState\(dir\)\.memoryNames \|\| !memoryWritable\(\)\) return;\n\s*if \(listFacts\(\{ all: true \}\)\.length && !await copyMemory\('before-names'\)\) return;/, 'Q17: the copy first, once');
assert.match(mission, /'fact_forget', 'fact_keep'/);
assert.match(mission, /Old facts: keep or forget\?/);
assert.doesNotMatch(side, /oldFacts[^\n]*(?:unasked|voiceLine|say\()/, 'Q20: the list is shown only');
const claude = fs.readFileSync(new URL('../../../../CLAUDE.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
assert.ok(claude.includes("Four controls are their own. Keep, on the monthly list of old facts, marks a fact kept so it isn't listed again for 90 days; it sends nothing, makes no request and writes only Ladoa's memory file (the owner, 2026-11-30). Forget, on a wording Jarvis learned (Settings → Keys and wordings), takes that wording out of `state.json` after the page's confirmation; it sends nothing, makes no request and writes only `state.json` (the owner, 2026-11-30)."), 'Q3 and item 5\'s Q5: guarantee 11\'s two controls, word for word (the owner, 2026-12-01; the page\'s name from round 3, item 6\'s answer 8)');
assert.doesNotMatch(claude, /One control is its own/, 'the two sentences are merged, not both kept');
// round 3, item 3, step 1 (the owner's yes of 2026-12-06 to the plan's section E): the chooser, the third, word for word
assert.ok(claude.includes("The chooser, under Systems → Models (feature 48): it sets which of the models listed in `settings/models.json` (`models.choices`) answers, and its thinking level (off, low, medium or high, up to `models.thinkingCeiling`), as the menu does; it writes only `state.json`, sends nothing and makes no request, and a model not listed there can't be chosen"), 'guarantee 11, the chooser');
assert.doesNotMatch(claude, /(?:Two|Three) controls are their own/);
// round 3, item 6 (the owner's yes of 2026-12-07, answer 8, the plan's E.2): Forget on a shape, the fourth, word for word
// Round 3, item 3, step 4: guarantees 1 and 12 with Venice, word for word as the owner approved them (2026-12-06, section E
// of the plan; put in with step 4, 2026-12-08)
// Round 3, item 4 (the owner, 2026-12-07, answer 9): guarantees 2, 7 and 11 with the one root, word for word.
assert.ok(claude.includes("Ladoa keeps the previous version of each note it changes in its own folder, `~/Ladoa/note-versions`, outside the vault, and never deletes it. It writes its own files only in its one folder, `~/Ladoa` (`state`, `memory`, `conversations`, `records`, `reports` with the diagnostics files he saves, `pi` with the hand-off records and `pending.txt`, `reference`, `sign-in` with the sign-in and the claude program, `voice-models` with the speech model on Linux after his yes, and those versions), and, for a hand-off that can edit, a folder in the temporary folder made for it and removed after it (pi's extension and its record). Questions nobody answered are kept in `state/state.json` under `pending`, never in the vault. It never writes a file in `~/Ladoa/settings`, and never reads `reference`. The setup script (`setup.mjs`), which he runs himself from Terminal, writes only where nothing is there yet: the root's folders, each settings file with its defaults (and, when the Python environment is made, its path in `kokoro.python` and `local.start.python`), an empty memory, the vault's four folders and its two Bases (`Tasks.base`, `Notes.base`), and, after his yes, the Python environment in `~/Ladoa/python`."), 'guarantee 2, the files it writes (round 5, T4: sign-in and the setup, his yes of 2026-12-21)');
// Round 5, T4 (the owner's yes of 2026-12-21, 2.1, 2.2 and 1.4): the vault's four folders, the voice's Python, where the claude program goes
assert.ok(claude.includes("where it can create and append only inside its four folders, the daily notes' folder, `Tasks`, `Projects` and `Notes`, never to a note of his elsewhere, and change a note the owner names anywhere in the vault, once he has seen the change and said save; it never deletes one."), 'guarantee 2, the vault');
assert.ok(claude.includes("That Python is used only if `kokoro.python` is an absolute path to an existing executable with the versions of `mlx_audio` and `mlx` the voice was tested with;"), 'guarantee 2, the voice\'s Python');
assert.ok(claude.includes("the claude program's one-time download from `registry.npmjs.org` at a Claude sign-in, when it isn't in `~/Ladoa/sign-in` yet, allowed only while that download runs"), 'guarantee 12, the download');
assert.ok(claude.includes("the Python named in `settings/voice-and-persona.json` (`kokoro.python`)"), 'guarantee 2, the Python');
// Round 5, T4, part 2 (the owner's yes of 2026-12-22): guarantee 1's setup sentence, naming GitHub, and guarantee 2's
// list of folders with reports and voice-models, word for word
assert.ok(claude.includes("waits for the owner's yes (guarantee 12). The setup script, which he runs himself, downloads only what it lists, after his yes: the Python packages at the versions tested, each file pinned with its hash, from PyPI's file host (`files.pythonhosted.org`), and the natural voice's English language model (`en_core_web_sm` 3.8.0, pinned the same way) from GitHub (`github.com`, which hands the file over from `release-assets.githubusercontent.com`)."), 'guarantee 1, the setup\'s downloads');
assert.ok(claude.includes("7. **pi is never started in `~/Ladoa` or in any folder inside it but `~/Ladoa/pi/workspace`**, or in any folder containing `~/Ladoa`."), 'guarantee 7');
assert.ok(claude.includes("1. **Nothing leaves the Mac except the conversation with the AI provider on that list that is answering (guarantee 12), and, while `venice.use` is true, Venice's list of models, read with the key to check that the chosen model is private.**"), 'guarantee 1, with Venice');
assert.ok(claude.includes("12. **Ladoa talks only to the AI providers on the fixed list in `providers.mjs` (`ALLOWED`: Anthropic, and Venice.ai while `venice.use` is true) and to the local model.**"), 'guarantee 12, its first sentence');
assert.ok(claude.includes("Venice (feature 46) is reached by an API key only, at `https://api.venice.ai`, and only at `/api/v1/models` and `/api/v1/chat/completions`. The key is typed into a box the model never sees and kept in the macOS Keychain; it is never in a settings file, a log, the ledger, or a request other than Venice's. Only a model that Venice's own list marks private (`model_spec.privacy`) is used, checked before every request against a list read within the day; when that can't be checked, nothing is sent. Venice answers only when one of its models is the one chosen, never in place of another provider that failed, and never a request marked private, which goes to the local model alone."), 'guarantee 12, Venice');
assert.ok(claude.includes("Anthropic's API address, Venice's API address only while `venice.use` is true, and 127.0.0.1"), 'guarantee 12, the network guard\'s list');
assert.ok(claude.includes("what Venice does with a request on its own servers: \"private\" is Venice's statement, which Ladoa reads but can't check."), 'guarantee 12, not covered');
assert.ok(claude.includes("(the owner, 2026-11-30). Forget, on a shape Jarvis learned (the same tab), takes that shape out of `shapes.json` after the page's confirmation; it sends nothing, makes no request and writes only `shapes.json`. The chooser,"), 'guarantee 11, Forget on a shape');
// ---- the owner, 2026-12-02 (the end-to-end pass, memory check 5): the memory pass kept "The owner is working on a grant
// and gives talks at an institute." from "my talk at the institute is next Tuesday, and the grant is due on Friday",
// without the date; code puts back the date from his own sentence, where it can
{
  const msg = (stamp, text) => ({ role: 'user', content: `[${stamp}] ${text}` });
  const WED = 'Wednesday 2 December 2026, 19:20:00 Europe/Lisbon';
  const said = saidFrom([
    msg(WED, 'my talk at the institute is next Tuesday, and the grant is due on Friday'),
    { role: 'assistant', content: 'Noted: the talk is on Tuesday.' },
    msg(WED, '(System, not the owner: it is time for the morning briefing on 9 December.)'),
    { role: 'user', content: [{ type: 'text', text: `<live-state>\n[memory] the talk 10 December\n</live-state>\n[${WED}] the poster is on Thursday\n(The app's note on your last request: due 11 December.)` }] },
  ]);
  assert.deepEqual(said.map((x) => x.text), ['my talk at the institute is next Tuesday, and the grant is due on Friday', 'the poster is on Thursday'], 'his words only: no reply, no app request, no live state, no note');
  assert.equal(new Date(said[0].at).toDateString(), new Date(2026, 11, 2).toDateString(), 'the day he said it, from the stamp');
  assert.equal(new Date(saidFrom([msg('Wed, Dec 2, 2026, 7:20:00 PM Europe/Lisbon', 'x')])[0].at).toDateString(), new Date(2026, 11, 2).toDateString(), 'the older stamp too');
  // "next Tuesday", said on Wednesday 2 December, is the 8th or the 15th (the calendar asks which; a fact can't): both,
  // tied until after the later one
  const merged = withSaidDate('The owner is working on a grant and gives talks at an institute.', said);
  assert.equal(merged, 'The owner is working on a grant and gives talks at an institute, on Tuesday 8 December or Tuesday 15 December.');
  assert.equal(dateTie(merged, said[0].at).date, 'Tuesday 15 December');
  const one = saidFrom([msg(WED, 'My talk at the institute is on Tuesday.')]);
  assert.equal(withSaidDate('The owner has a talk at the institute.', one), 'The owner has a talk at the institute, on Tuesday 8 December.');
  assert.equal(withSaidDate('The grant is due soon.', said), 'The grant is due soon, on Friday 4 December.');
  assert.equal(withSaidDate('The owner gives talks at the institute.', saidFrom([msg(WED, 'my talk at the institute is tomorrow')])), 'The owner gives talks at the institute, on Thursday 3 December.');
  // left as it is
  for (const [fact, words, why] of [
    ['The owner has a talk at the institute on 9 December.', said, 'a date already'],
    ['The owner works on grants.', saidFrom([msg(WED, 'the grant report is due 9 December')]), 'one word in common'],
    ["The owner's sister has a birthday party.", saidFrom([msg(WED, "my sister's birthday party is on Saturday")]), 'a birthday'],
    ['The owner gave a talk at the institute.', saidFrom([msg(WED, 'my talk at the institute was on Monday')]), 'a day already past'],
    ['The owner has a talk at the institute.', saidFrom([msg(WED, 'my talk at the institute is on Friday'), msg(WED, 'my talk at the institute moved to Monday')]), 'two days for it'],
    ['The owner has a talk at the institute.', [{ text: 'my talk at the institute is on Friday', at: null }], 'no stamp'],
  ]) assert.equal(withSaidDate(fact, words), fact, why);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /const text = withSaidDate\(backstop\(f\.text, ctx\), said\);/);
  assert.match(side, /await learnFacts\(out\.facts, saidFrom\(s\.messages\.filter\(\(m\) => !isSummary\(m\) && !isHandover\(m\)\)\)\);/);
  assert.match(side, /await learnFacts\(out\.facts, saidFrom\(plan\.folded\)\);/);
}
assert.equal(OWNER, 'the owner');
console.log('facts tests: passed');
