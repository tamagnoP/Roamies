// "Undo" (the owner, 2026-12-28; docs/reports/mini/undo.md): the last change code made from his words goes back as it was, one test for
// every action that gets it; never a change he said yes to, nor anything sent to pi. The real sidecar: undo-run.test.mjs. Run: npm test
import assert from 'node:assert/strict';
import { smallFill } from '../phrases.mjs';
import { NOTHING_TO_UNDO, UNDO_CANT, UNDO_PI, UNDO_YES, createUndo, isUndoAsk, undoneLines } from '../undo.mjs';

const fill = smallFill({ name: 'Jarvis', address: 'sir' });
for (const x of ['undo', 'Undo that.', 'Jarvis, undo that please.', 'Can you undo that?', 'undo it', 'Undo the last change.', 'ok undo']) assert.equal(isUndoAsk(x, fill), true, x);
for (const x of ['Don\'t undo that.', 'Can I undo that?', 'Undo the budget review.', 'Undo my last edit to the Lab meeting note.', 'Is there an undo?', 'I can\'t undo it.', 'Undone.', 'How do I undo that?', '', null]) assert.equal(isUndoAsk(x, fill), false, String(x));

const at = (d, h = 0, m = 0) => new Date(2026, 10, d, h, m).getTime();
/** A made-up list; act: what code's change does to it. */
const world = (over = {}) => {
  let t = at(25, 14); const list = new Map([['n2', { title: 'Newsletter', status: 'open', due: at(27, 18), remindedAt: 7, start: at(25, 16), minutes: 60, urgent: false, important: true, ...over }], ['v3', { title: 'Visa form', status: 'open', due: null, start: null, minutes: null, urgent: false, important: false }]]);
  const undo = createUndo({ read: (id) => (list.has(id) ? { ...list.get(id) } : null), minutes: () => 5, now: () => t });
  const act = (id, ch) => { const done = undo.before(id ? [].concat(id) : []); if (typeof ch === 'function') { const made = ch(list); return done(made); } for (const x of [].concat(id)) Object.assign(list.get(x), ch); return done(); };
  const back = (r) => { for (const x of r.list) Object.assign(list.get(x.id), x.back); };
  return { list, undo, act, back, later: (min) => { t += min * 60_000; } };
};
const was = { title: 'Newsletter', status: 'open', due: at(27, 18), remindedAt: 7, start: at(25, 16), minutes: 60, urgent: false, important: true };

// ---- each change goes back exactly, and is said
for (const [ch, line] of [
  [{ status: 'done', start: null }, '"Newsletter" is open again. Its block is back: Wednesday 25 November, 16:00 to 17:00.'],
  [{ status: 'done' }, '"Newsletter" is open again.'],
  [{ due: at(30, 18), remindedAt: null }, '"Newsletter" is due Friday 27 November, as before.'],
  [{ start: null }, 'The block for "Newsletter" is back: Wednesday 25 November, 16:00 to 17:00.'],
  [{ start: at(26, 9), minutes: 30 }, 'The block for "Newsletter" is back: Wednesday 25 November, 16:00 to 17:00.'],
]) {
  const w = world(); assert.equal(w.act('n2', ch), true); const r = w.undo.ask(); assert.equal(undoneLines(r.list), line); w.back(r); assert.deepEqual(w.list.get('n2'), was, line);
}
{ // a block booked where there was none, its length then too; a due time where there was none
  const w = world(); w.act('v3', { start: at(27, 10), minutes: 45 }); let r = w.undo.ask(); assert.equal(undoneLines(r.list), '"Visa form" is off the calendar again. It is still on the list.'); w.back(r); assert.deepEqual([w.list.get('v3').start, w.list.get('v3').minutes], [null, null]);
  const x = world(); x.act('v3', { due: at(30, 9) }); r = x.undo.ask(); assert.equal(undoneLines(r.list), '"Visa form" has no due time, as before.'); x.back(r); assert.equal(x.list.get('v3').due, null);
}
{ // a to-do or a reminder just made: off the list, never deleted
  const w = world(); w.act(null, (l) => { l.set('c9', { title: 'Call Anna', status: 'open', due: at(25, 17), start: null, minutes: null, urgent: false, important: false }); return ['c9']; });
  const r = w.undo.ask(); assert.deepEqual(r.list.map((x) => [x.id, x.made, x.back]), [['c9', true, { status: 'dropped' }]]); assert.equal(undoneLines(r.list), '"Call Anna" is off the list again.');
}
{ // two done at once go back together
  const w = world(); w.act(['n2', 'v3'], { status: 'done' }); const r = w.undo.ask(); assert.equal(r.list.length, 2); w.back(r); assert.deepEqual([w.list.get('n2').status, w.list.get('v3').status], ['open', 'open']);
}
{ const w = world({ private: true }); w.act('n2', { status: 'done' }); assert.equal(undoneLines(w.undo.ask().list), 'That to-do is open again.', 'a private title is never said'); }

// ---- the last one only, once, and not for ever
{
  const w = world(); assert.equal(w.undo.ask().line, NOTHING_TO_UNDO);
  w.act('n2', { status: 'done' }); w.act('v3', { status: 'done' }); assert.deepEqual(w.undo.ask().list.map((x) => x.id), ['v3']);
  w.later(6); assert.equal(w.undo.ask().line, NOTHING_TO_UNDO, 'limits.mentionedMinutes');
  w.act('n2', { due: at(30, 18) }); w.undo.clear(); assert.equal(w.undo.ask().line, NOTHING_TO_UNDO);
  assert.equal(w.act('n2', {}), false, 'nothing changed: nothing noted');
}
// ---- never a change he said yes to, nor what went to pi; and an older change is never put back in its stead
for (const [why, line] of [['yes', UNDO_YES], ['pi', UNDO_PI], ['other', UNDO_CANT]]) { const w = world(); w.act('n2', { status: 'done' }); w.undo.other(why); assert.deepEqual(w.undo.ask(), { line }); assert.match(line, /Nothing was changed\.$/); }
{ const w = world(); w.act('n2', { status: 'done' }); w.undo.other('note'); assert.deepEqual(w.undo.ask(), { pass: true }, 'a note has its own way back'); }
// ---- a to-do that has changed since is left as it is; so is one that is gone; tags are not put back
{ const w = world(); w.act('n2', { due: at(30, 18) }); w.list.get('n2').due = at(28, 9); assert.equal(w.undo.ask().line, '"Newsletter" has changed since, so I left it as it is. Nothing was changed.'); }
{ const w = world(); w.act('n2', { status: 'done' }); w.list.delete('n2'); assert.match(w.undo.ask().line, /has changed since/); }
{ const w = world(); w.act('n2', { due: at(30, 18) }); w.list.get('n2').important = false; assert.equal(w.undo.ask().list.length, 1, 'something else about it changed: what code changed still goes back'); }
{ // urgent and important (his yes to guarantee 1's words, 2026-12-30): as they were, with whether it had a place in the matrix
  const w = world({ sorted: false }); w.act('n2', { urgent: true, sorted: true }); let r = w.undo.ask(); assert.deepEqual(r.list[0].back, { urgent: false, sorted: false }); assert.equal(undoneLines(r.list), '"Newsletter" is marked not urgent again.'); w.back(r); assert.equal(w.list.get('n2').urgent, false);
  const x = world(); x.act('n2', { urgent: true, important: false }); assert.equal(undoneLines(x.undo.ask().list), '"Newsletter" is marked not urgent and important again.');
  const z = world({ sorted: true, urgent: true }); z.act('n2', { status: 'done', urgent: null, important: null, sorted: null }); assert.deepEqual(z.undo.ask().list[0].back, { status: 'open' }, 'its task is closed there and no longer tied: its tags were never changed');
  const y = world(); y.act('n2', { urgent: true }); y.list.get('n2').urgent = false; assert.match(y.undo.ask().line, /has changed since/);
}
{ // a tag and a project: kept by the calendar, which writes them back; the line says what the task has again
  const rec = (more) => ({ todo: 'n2', task: 'sp1', ...more }), put = (more, over = {}) => { const w = world(over); const done = w.undo.before(['n2']); if (more.tag?.id === 'EM_URGENT') w.list.get('n2').urgent = true; assert.equal(done(null, [rec(more)]), true); return w.undo.ask().list; };
  for (const [more, line] of [[{ tag: { id: 'F', title: 'Finance', off: false } }, 'The tag Finance is off "Newsletter" again.'], [{ tag: { id: 'F', title: 'Finance', off: true } }, '"Newsletter" has the tag Finance again.'], [{ project: { from: 'th', to: 're', title: 'Thesis' } }, '"Newsletter" is back in Thesis.'], [{ project: { from: 'INBOX_PROJECT', to: 're', title: '' } }, '"Newsletter" is back in the inbox.'],
    [{ tag: { id: 'EM_URGENT', title: 'Urgent', off: false } }, 'The tag Urgent is off "Newsletter" again.']]) { const l = put(more); assert.equal(l.length, 1); assert.deepEqual(l[0].back, {}); assert.deepEqual(l[0].task, rec(more)); assert.equal(undoneLines(l), line); }
  assert.equal(undoneLines(put({ tag: { id: 'F', title: 'Finance', off: false } }, { private: true })), 'The tag is off that to-do again.'); assert.equal(undoneLines(put({ project: { from: 'th', to: 're', title: 'Thesis' } }, { private: true })), 'That to-do is back in the project it was in.', 'nothing of a private one is named');
}
{ // only what the change itself was about: what a sync brought from the app beside it is his, and stays
  const w = world({ important: false }), done = w.undo.before(['n2'], ['urgent', 'important', 'sorted']); Object.assign(w.list.get('n2'), { urgent: true, important: true, due: at(29, 9) }); done(null, [{ todo: 'n2', matrix: { urgent: false } }]);
  assert.deepEqual(w.undo.ask().list[0].back, { urgent: false });
  const x = world(), d2 = x.undo.before(['n2'], ['start', 'minutes']); Object.assign(x.list.get('n2'), { start: at(26, 9), due: at(29, 9) }); d2(); assert.deepEqual(x.undo.ask().list[0].back, { start: at(25, 16), minutes: 60 });
}
{ // what one request changed goes back together, the newest value found and the oldest put back; another request's change takes its place
  let turn = 1; const list = new Map([['n2', { title: 'Newsletter', status: 'open', due: 5, urgent: false, important: false }]]), undo = createUndo({ read: (id) => (list.has(id) ? { ...list.get(id) } : null), now: () => at(25, 14), turn: () => turn });
  const act = (ch, recs) => { const done = undo.before(['n2']); Object.assign(list.get('n2'), ch); done(null, recs); };
  act({ due: 6 }); act({ due: 7, urgent: true }); act({}, [{ todo: 'n2', task: 'sp1', tag: { id: 'F', title: 'Finance', off: false } }]);
  const l = undo.ask().list; assert.equal(l.length, 2); assert.deepEqual(l[0].back, { due: 5, urgent: false, remindedAt: null }); assert.equal(l[1].task.tag.id, 'F');
  turn = 3; const d1 = undo.before(['n2'], ['due']); list.get('n2').due = 8; d1(); const d3 = undo.before(['n2'], ['urgent']); list.get('n2').urgent = false; d3(); assert.deepEqual(undo.ask().list[0].back, { due: 7, urgent: true, remindedAt: null });
  turn = 2; act({ important: true }); assert.deepEqual(undo.ask().list.map((x) => x.back), [{ important: false }]);
}
{ const w = world({ kept: true }); w.act('n2', { start: at(26, 9) }); assert.equal(w.undo.ask().line, UNDO_CANT, 'a block that was only waiting for Super Productivity'); }
console.log('undo: passed');
