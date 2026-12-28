// Learned routines, the counting only (docs/reports/mini/memory-plan.md, step 3.2). Run: npm test
import assert from 'node:assert/strict';
import { createRoutineCount, seenFrom } from '../routines.mjs';

const world = () => {
  let t = new Date(2026, 10, 2, 8).getTime(), file = {}; const logged = [];
  const c = createRoutineCount({ load: () => JSON.parse(JSON.stringify(file)), save: (d) => { file = JSON.parse(JSON.stringify(d)); }, newSalt: () => 'a1b2c3d4e5f60718', log: (k, d) => logged.push([k, d]), now: () => t });
  const say = (step, gap = 30) => { t += gap * 1000; c.request(); if (step) c.step(step); };
  return { c, logged, file: () => file, say, wait: (min) => { t += min * 60_000; }, day: (n) => { t = new Date(2026, 10, n, 8).getTime(); } };
};
const A = 'show_day today', B = 'read_app matrix', C = 'read_app inbox';
{ // the same three on three days count once, the longest of them, and never again
  const w = world(); for (const d of [2, 3, 5]) { w.day(d); for (const s of [A, B, C]) w.say(s); w.wait(5); w.c.request(); }
  assert.deepEqual(w.logged, [['routine_seen', { steps: 3, days: 3 }]]);
  for (const d of [6, 9]) { w.day(d); for (const s of [A, B, C]) w.say(s); w.c.end(); } assert.equal(w.logged.length, 1);
  // the file: keys and days, never a word
  assert.deepEqual(Object.keys(w.file()).sort(), ['salt', 'seen']); assert.ok(!/show|day |today|matrix|inbox|read_app/.test(JSON.stringify(w.file())));
  for (const [k, v] of Object.entries(w.file().seen)) { assert.match(k, /^[0-9a-f]{24}$/); assert.ok(v.days.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))); assert.deepEqual(Object.keys(v).filter((x) => !['steps', 'days', 'counted'].includes(x)), []); }
}
const none = (f) => { const w = world(); f(w); w.c.end(); assert.deepEqual(w.logged, []); return w; };
none((w) => { for (const d of [2, 3]) { w.day(d); for (const s of [A, B, C]) w.say(s); w.c.end(); } }); // two days only
none((w) => { for (let i = 0; i < 4; i++) { for (const s of [A, B, C]) w.say(s); w.c.end(); w.wait(10); } }); // one day, four times
none((w) => { [[A, B, C], [C, B, A], [B, A, C]].forEach((o, i) => { w.day(i + 2); for (const s of o) w.say(s); w.c.end(); }); }); // another order
none((w) => { for (const d of [2, 3, 4]) { w.day(d); for (const s of [A, B, C]) w.say(s, 121); w.c.end(); } }); // more than two minutes between
none((w) => { for (const d of [2, 3, 4]) { w.day(d); for (const s of [A, null, B, null, C]) w.say(s); w.c.end(); } }); // another request between
none((w) => { for (const d of [2, 3, 4]) { w.day(d); w.say(A); w.c.skip(); w.say(B); w.c.end(); } }); // private mode between
none((w) => { for (const d of [2, 3, 4]) { w.day(d); w.say(A); w.c.end(); } }); // one alone
none((w) => { for (const d of [2, 20]) { w.day(d); for (const s of [A, B]) w.say(s); w.c.end(); } w.day(40); for (const s of [A, B]) w.say(s); w.c.end(); }); // the first is past thirty days
{ // part of a longer morning counts too
  const w = world(); [[A, B, C], [A, B], [A, B, C, A]].forEach((o, i) => { w.day(i + 2); for (const s of o) w.say(s); w.c.end(); }); assert.deepEqual(w.logged, [['routine_seen', { steps: 2, days: 3 }]]);
}
// ---- the file as read: old days and anything that isn't a key are dropped
const k = 'ab'.repeat(12), now = new Date(2026, 11, 28).getTime();
assert.deepEqual(seenFrom({ salt: 'a1b2c3d4e5f60718', seen: { [k]: { steps: 3, days: ['2026-10-01', '2026-12-20'] }, ['cd'.repeat(12)]: { steps: 2, days: ['2026-10-01'] }, 'what is on today': { days: ['2026-12-20'] } } }, now), { salt: 'a1b2c3d4e5f60718', seen: { [k]: { steps: 3, days: ['2026-12-20'] } } });
for (const x of [null, {}, { seen: [] }, { seen: 'x', salt: 4 }]) assert.deepEqual(seenFrom(x, now), { salt: null, seen: {} });
console.log('what he asks for in the same order, counted by key only: passed');
