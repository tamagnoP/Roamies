// Mission Control's new look (the owner's yes, 2026-12-09): Jarvis's track (track.mjs). Only kinds, times and counts are
// kept from the activity log; each done kind and each coming rule; a private block; stood down and the settings fault;
// the day turn; the line under the tracks. Run: node test/track.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DONE_WORDS, KINDS, LOG_KINDS, MERGE_MS, blockName, coming, createTrack, dayStartOf, doneWords, trackLine } from '../track.mjs';

const src = fs.readFileSync(new URL('../track.mjs', import.meta.url), 'utf8');
assert.doesNotMatch(src, /^\s*import\b/m, 'track.mjs imports nothing');
assert.doesNotMatch(src, /\brequire\(|\bimport\(|\bfetch\(|process\.|globalThis|writeFile|appendFile/, 'and reaches nothing');

const at = (h, m = 0, day = 10) => new Date(2026, 11, day, h, m).getTime();
let clock = at(10, 42);
const t = createTrack({ dayTurnsAt: () => 240, now: () => clock });

// ---- only kinds and counts: a log line with words in it keeps none of them
const words = 'Call Mara about the methods section';
t.feed('code_did', { tool: 'remember_commitment', by: 'code', ok: true, args: { text: words, due: words } }, at(9, 10));
t.feed('request_done', { turn: 3, ms: 1200, calls: 1, tools: ['read_file'], in: 10, out: 5, stalled: false, text: words }, at(9, 30));
t.feed('briefing', { kind: 'morning', note: words }, at(9, 1));
t.feed('handover', { by: 'local', ms: 10, decided: 2, open: 1, remember: 0, summary: words }, at(9, 0));
const kept = JSON.stringify(t.done());
assert.ok(!kept.includes('Call') && !kept.includes('Mara') && !kept.includes('remember_commitment') && !kept.includes('read_file'), 'no word of a line is kept');
for (const m of t.done()) assert.deepEqual(Object.keys(m).sort(), ['at', 'kind', 'n'], 'a mark is a time, a kind and a count');
assert.deepEqual(t.done().map((m) => m.kind), ['handover', 'briefingMorning', 'answered', 'answered']);
assert.ok(KINDS.every((k) => DONE_WORDS[k]));

// ---- each done kind
{
  const u = createTrack({ dayTurnsAt: () => 240, now: () => at(17) });
  const lines = [
    ['handover', {}, 'handover'], ['daily_plan', { planned: 3 }, 'plan'], ['briefing', { kind: 'morning' }, 'briefingMorning'], ['briefing', { kind: 'evening', words: 'plain' }, 'briefingEvening'],
    ['nudge', { todos: 1, chars: 30 }, 'reminder'], ['settings_reminder', { todos: 1 }, 'reminder'], ['checkin', { how: 'block', answer: 'none' }, 'checkIn'],
    ['laying_out', { notes: 2 }, 'layingOut'], ['deadline_at_risk_said', { lines: 1, said: true }, 'deadline'], ['calendar_lines', { lines: 1 }, 'calendarLine'],
    ['welcome_back', { pi: 0 }, 'welcome'], ['pi_start', { mode: 'edit' }, 'piSent'], ['pi_end', { status: 'done' }, 'piDone'], ['pi_end', { status: 'stopped' }, 'piStopped'],
    ['daily_review', { by: 'timer' }, 'review'],
  ];
  lines.forEach(([kind, data], i) => u.feed(kind, data, at(9, i * 20)));
  assert.deepEqual(u.done().map((m) => m.kind), lines.map((l) => l[2]));
  for (const kind of ['briefing', 'stand_down', 'mission_closed', 'mission_act', 'tool_start', 'notice', 'auto_listen', 'settings_seen']) {
    const v = createTrack({ now: () => at(17) }); v.feed(kind, kind === 'briefing' ? { kind: 'other' } : {}, at(10)); assert.equal(v.done().length, 0, `${kind}: no mark (notices and his own actions aren't marked)`);
  }
}
// "answered you": only an answer made; within five minutes one mark
{
  const u = createTrack({ now: () => at(17) });
  u.feed('request_done', { turn: 1, stalled: true }, at(10)); // a stall that failed
  u.feed('request_done', { turn: 2, stalled: false, cut: true }, at(10, 30)); // stopped
  u.feed('stalled', { turn: 4, ms: 120000 }, at(10, 50)); u.feed('request_done', { turn: 4 }, at(10, 51)); // a line from before the field
  u.feed('local_done', { why: 'chosen', ms: 900 }, at(11)); u.feed('local_done', { why: 'chosen', answered: false }, at(11, 10));
  u.feed('venice_done', { ms: 1, answered: false }, at(11, 20)); u.feed('code_did', { ok: false }, at(11, 30));
  assert.equal(u.done().length, 0, 'nothing shown as done that wasn\'t');
  u.feed('request_done', { turn: 5 }, at(12)); // before the field, not stalled
  u.feed('local_done', { answered: true }, at(12, 3)); u.feed('done_by_code', { how: 'title' }, at(12, 7)); u.feed('queue_asked', { items: 2 }, at(13));
  u.feed('venice_done', { answered: true }, at(14)); u.feed('code_did', { ok: true }, at(15)); u.feed('review_asked', {}, at(16)); u.feed('self_check_asked', {}, at(16, 30)); u.feed('left_asked', {}, at(16, 33));
  const a = u.done();
  assert.deepEqual(a.map((m) => [new Date(m.at).getHours(), new Date(m.at).getMinutes(), m.n]), [[12, 7, 3], [13, 0, 1], [14, 0, 1], [15, 0, 1], [16, 0, 1], [16, 33, 2]], 'answers within five minutes of each other merge');
  assert.equal(MERGE_MS, 300_000);
  assert.equal(doneWords(a[0]), 'answered you (3 times)'); assert.equal(doneWords(a[1]), 'answered you');
}
// ---- read once from the log, then fed; yesterday's lines and broken ones left out
{
  clock = at(10, 42);
  const u = createTrack({ dayTurnsAt: () => 240, now: () => clock });
  const iso = (ms) => new Date(ms).toISOString();
  u.load([`${iso(at(23, 0, 9))} handover {}`, `${iso(at(3, 0))} daily_plan {}`, `${iso(at(5, 0))} daily_plan {"planned":2}`, 'not a line', `${iso(at(9, 0))} briefing {broken`, `${iso(at(9, 1))} nudge {"todos":1}`, ''].join('\n'));
  assert.deepEqual(u.done().map((m) => m.kind), ['plan', 'reminder'], 'today since the day turn (04:00) only');
  u.feed('checkin', { answer: 'done' }, at(10, 40)); assert.equal(u.count('checkIn'), 1);
}
// ---- the day turn empties it
{
  clock = at(23, 0);
  const u = createTrack({ dayTurnsAt: () => 240, now: () => clock });
  u.feed('daily_review', {}, at(18)); assert.equal(u.done().length, 1);
  clock = at(2, 0, 11); assert.equal(u.done().length, 1, 'before the day turn it is still that day');
  clock = at(4, 1, 11); assert.equal(u.done().length, 0, 'emptied at the day turn');
  u.feed('daily_review', {}, at(23, 0)); assert.equal(u.done().length, 0, 'a line from the day before is not taken');
  assert.equal(dayStartOf(at(3, 59, 11), 240), at(4, 0, 10)); assert.equal(dayStartOf(at(4, 0, 11), 240), at(4, 0, 11));
  const broken = createTrack({ dayTurnsAt: () => { throw new Error('settings'); }, now: () => at(10) }); broken.feed('nudge', {}, at(9)); assert.equal(broken.done().length, 1, 'the settings can\'t be read: 04:00');
}

// ---- coming: from the settings and today's plan only
const blocks = [
  { id: 'a', start: at(9), end: at(9, 45), title: 'Inbox and email', open: false, done: true },
  { id: 'b', start: at(10), end: at(11, 30), title: 'Draft the methods section', open: true },
  { id: 'c', start: at(13, 30), end: at(15), title: "Review Mara's comments", open: true },
  { id: 'd', start: at(16, 30), end: at(17), title: '[private]', private: true, open: true },
];
const base = {
  now: at(10, 42), blocks, layingOut: { on: true, minutesBefore: 5 }, laidOut: new Set(['b@' + at(10)]),
  checkIn: { on: true, perDay: 6, today: 1 }, dueToday: [{ at: at(16), title: 'Send the ethics form', private: false }],
  reminders: [{ at: at(14), private: false }, { at: at(9), private: false }, { at: at(15, 30), private: true }],
  briefings: { on: true, morning: at(9), evening: null, given: { morning: true }, morningUntil: at(13) }, reviewAt: at(18), reviewDone: false, stood: false, settingsProblem: false,
};
const long = (l) => l.map((c) => c.long);
assert.deepEqual(long(coming(base)), [
  '11:30 · A check-in as “Draft the methods section” ends',
  '13:25 · Laying out “Review Mara\'s comments”',
  '14:00 · A reminder',
  '15:00 · A check-in as “Review Mara\'s comments” ends',
  '15:30 · A private reminder',
  '16:00 · A check-in on “Send the ethics form”',
  '16:25 · Laying out a private block',
  '17:00 · A check-in as the private block ends',
  "18:00 · The day's review",
]);
assert.ok(!JSON.stringify(coming(base)).includes('[private]'), 'a private block is never named');
assert.equal(blockName({ title: '[private]' }), 'a private block'); assert.equal(blockName({ title: 'x', private: true }), 'a private block');
// each rule turned off, or used up
assert.ok(!coming({ ...base, layingOut: { on: false } }).some((c) => c.kind === 'layingOut'), 'laying out off');
assert.deepEqual(coming({ ...base, checkIn: { on: true, perDay: 3, today: 1 } }).filter((c) => c.kind === 'checkIn').map((c) => c.at), [at(11, 30), at(15)], 'under checkInsPerDay, the day\'s counted');
assert.ok(!coming({ ...base, checkIn: { on: false } }).some((c) => c.kind === 'checkIn'));
assert.ok(!coming({ ...base, reviewAt: at(15, 10) }).some((c) => c.kind === 'checkIn' && c.at >= at(15, 10)), 'none after the review');
assert.ok(!coming({ ...base, reviewDone: true }).some((c) => c.kind === 'review'), 'no review once written');
assert.ok(!coming({ ...base, reviewAt: null }).some((c) => c.kind === 'review'), 'reviewAt ""');
assert.deepEqual(coming({ ...base, now: at(8), briefings: { ...base.briefings, given: {} } }).filter((c) => c.kind === 'briefing').map((c) => c.at), [at(9)], 'the morning briefing, not given today');
assert.deepEqual(coming({ ...base, now: at(12), briefings: { ...base.briefings, given: {} } }).filter((c) => c.kind === 'briefing').map((c) => c.at), [at(12)], 'its window still open');
assert.ok(!coming({ ...base, now: at(13, 5), briefings: { ...base.briefings, given: {} } }).some((c) => c.kind === 'briefing'), 'its window closed');
assert.ok(!coming({ ...base, briefings: { ...base.briefings, on: false, given: {} } }).some((c) => c.kind === 'briefing'), 'speaking.briefing off');
assert.ok(!coming({ ...base, blocks: blocks.map((b) => (b.id === 'c' ? { ...b, open: false } : b)) }).some((c) => /Mara/.test(c.long)), 'a to-do done: nothing about its block');
// stood down: only the review; the settings can't be used: only reminders
assert.deepEqual(coming({ ...base, stood: true }).map((c) => c.kind), ['review']);
assert.deepEqual(coming({ ...base, settingsProblem: true }).map((c) => c.kind), ['reminder', 'reminder']);
assert.deepEqual(coming({ now: at(10, 42), reminders: base.reminders, settingsProblem: true }).map((c) => c.text), ['reminder', 'a private reminder'], 'what the sidecar passes while the settings can\'t be used');

// ---- what a done mark says; the line under the tracks
assert.equal(doneWords({ at: at(9, 55), kind: 'layingOut' }, { blocks, minutesBefore: 5 }), 'laid out Draft the methods section');
assert.equal(doneWords({ at: at(16, 25), kind: 'layingOut' }, { blocks, minutesBefore: 5 }), 'laid out a private block');
assert.equal(doneWords({ at: at(12), kind: 'layingOut' }, { blocks, minutesBefore: 5 }), 'laid out a block', 'no block to name');
assert.equal(doneWords({ kind: 'selfCheckProblems' }, { problems: 2 }), 'self-check: 2 problems'); assert.equal(doneWords({ kind: 'selfCheck' }), 'self-check ok');
{
  const done = [9, 9.5, 10, 10.1, 10.5, 10.6].map((h, i) => ({ at: at(Math.floor(h), Math.round((h % 1) * 60)), words: ['handover written', 'morning briefing', 'answered you', 'check-in', 'laid out Draft the methods section', 'sent to pi'][i] }));
  const next = coming(base);
  const line = trackLine(done, next);
  assert.ok(line.length <= 128, line);
  assert.match(line, /next 11:30 check-in · 13:25 laying out Review Mara's comments$/, '"next" and the mark after it, never cut');
  assert.doesNotMatch(line, /handover/, 'the oldest dropped first');
  assert.equal(trackLine([], []), '');
  assert.match(trackLine([{ at: at(9), words: 'x'.repeat(200) }], next), /^next 11:30/, 'a done mark too long goes before "next" is cut');
}
console.log('Track tests: passed');
