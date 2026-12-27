// The owner, 2026-12-27, safety check 1: a click or key already on its way when a question comes up never answers it.
// The overlay page (host.js) with stand-ins for the browser and the shell (page.mjs), pi's Send card, Mission Control's
// own question, and words typed as a question came (answers.mjs). Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { started } from './page.mjs';
import { createAnswers } from '../answers.mjs';

const YESNO = { kind: 'ask', prompt: 'Put "Stock check" on the calendar tomorrow 09:00 to 10:00?', choices: ['Yes', 'No'] };
const p = await started();
const field = p.els.find((e) => e.on?.keydown?.length && e.on?.select?.length);
assert.ok(field, 'the page\'s hidden field');
const answers = () => p.sent.filter((m) => m.type === 'answer').map((m) => [m.id, m.text ?? null]);
const key = (k, o = {}) => { for (const f of field.on.keydown) f({ key: k, preventDefault() {}, timeStamp: p.now(), ...o }); };
const fire = (n, o) => { for (const f of p.listeners[n] ?? []) f({ target: p.canvas, pointerId: 1, timeStamp: p.now(), ...o }); };
const press = async (i, o = {}) => {
  const r = p.agent.bubble.input.choices.rects[i]; assert.ok(r, 'the button is drawn');
  const at = { clientX: r[0] + r[2] / 2, clientY: r[1] + r[3] / 2 };
  fire('pointerdown', { ...at, ...o }); fire('pointerup', at); for (const f of p.canvas.on.pointerup) f({ ...at, pointerId: 1 });
  await p.tick(0.1);
};
let id = 100;
const open = async (m = {}, sec = 0) => { p.sent.length = 0; p.host({ ...YESNO, id: ++id, ...m }); if (sec) await p.tick(sec); return id; };
const settle = async () => { await p.tick(1.2); };
const done = async () => { p.host({ kind: 'cancel_ask', id }); await p.tick(1); };

// ---- keys: each one that would answer, pressed as the question comes, in the first half second
for (const [k, o] of [['y', {}], ['n', {}], ['Escape', {}], ['y', { second: 'x' }]]) {
  await open(o, 0.05); key(k); await p.tick(0.1); key(k); await p.tick(0.05);
  assert.deepEqual(answers(), [], `${k}, just as it came`); await done();
}
await open({}, 0.05); key('Tab'); key('Enter'); assert.deepEqual(answers(), [], 'Tab and Enter, just as it came');
await settle(); key('Enter'); assert.deepEqual(answers(), [], 'the Tab pressed too early chose no button'); await done();
// he is typing somewhere else and the question takes the keys: nothing of the run of words answers, however long it is
await open({}, 0.05);
for (const c of 'why not only say yes and any time now is fine') { key(c); await p.tick(0.15); }
assert.deepEqual(answers(), [], 'typing goes on for seconds');
await settle(); key('y'); assert.deepEqual(answers(), [[id, 'yes']], 'after a pause in the typing, Y answers');
// a key held down since before
await p.tick(0.6); await open({}, 1.5); key('y', { repeat: true }); assert.deepEqual(answers(), [], 'a held key'); await p.tick(0.6); await done();
// pressed before the question, handled after it (the page was busy)
await open({}, 1.5); key('y', { timeStamp: p.now() - 1450 }); assert.deepEqual(answers(), [], 'by the time it was pressed, not the time it was read'); await done();
// a deliberate answer
await open({}, 1); key('n'); assert.deepEqual(answers(), [[id, null]]);
await p.tick(0.6); await open({}, 1); key('Tab'); key('Enter'); assert.deepEqual(answers(), [[id, 'yes']]); await p.tick(0.6);

// ---- the shell's Esc: on its way, it stops what it was meant for and leaves the question
await open({}, 0.05); p.host({ kind: 'esc' }); assert.deepEqual(answers(), [], 'Esc, just as it came'); assert.ok(p.agent.bubble?.input?.choices, 'the question stays');
await settle(); p.host({ kind: 'esc' }); assert.deepEqual(answers(), [[id, null]]); await p.tick(0.6);

// ---- clicks: early, a press begun before, a second click of a double click on the next question
await open({}, 0.35); if (p.agent.bubble.input.choices.rects[0]) { await press(0); assert.deepEqual(answers(), [], 'a click as it came'); } await settle();
await press(0); assert.deepEqual(answers(), [[id, 'yes']], 'the same button a moment later'); await p.tick(0.6);
await open({}, 1.5); await press(0, { timeStamp: p.now() - 1450 }); assert.deepEqual(answers(), [], 'pressed before it was there'); await settle(); await done();
const under = await open({}, 1.5); p.host({ ...YESNO, id: ++id, prompt: 'Another question?' }); await p.tick(1.5);
p.sent.length = 0; key('y'); await p.tick(0.05); key('y'); await p.tick(0.1); key('y');
assert.deepEqual(answers(), [[id, 'yes']], 'the question that comes back under it takes none of the same presses');
await settle(); key('y'); assert.deepEqual(answers(), [[id, 'yes'], [under, 'yes']]); await p.tick(0.6);

// ---- pi's Send card: the same rule, also with no pointer at all (VoiceOver presses the button)
let card = null; const was = p.R.sendCard;
p.R.sendCard = { open: (info, o) => { card = o; return { close() {}, focus() {}, select() {}, set() {}, placeholder() {}, waiting() {} }; }, close() {} };
const SEND = { prompt: 'Send this to pi?', choices: ['Send', "Don't send"], send: { prompt: 'x' } };
await open(SEND, 0.1); fire('pointerdown', { clientX: 5, clientY: 5 }); card.onChoose(0); assert.deepEqual(answers(), [], 'Send, as the card came'); fire('pointerup', {}); await settle();
fire('pointerdown', { clientX: 5, clientY: 5 }); await p.tick(0.05); fire('pointerup', {}); card.onChoose(0); assert.deepEqual(answers(), [[id, 'yes']]); await p.tick(0.6);
await open(SEND, 1.5); card.onChoose(1); assert.deepEqual(answers(), [[id, null]], 'pressed with no pointer'); await p.tick(0.6);
p.R.sendCard = was;

// ---- the field for typing (a key to paste): an Enter on its way doesn't send it empty; typing in it isn't held back
await open({ choices: null, prompt: 'Paste your API key…', mask: true }, 0.05); key('Enter'); key('Escape'); assert.deepEqual(answers(), []);
await p.tick(0.6); field.value = 'k'; key('k'); key('Enter'); assert.deepEqual(answers(), [[id, 'k']]); await p.tick(0.6);

// ---- words typed in the field and sent just as a question came: a new request, never its answer
{
  let t = 1000; const shown = []; const a = createAnswers({ now: () => t, ask: (o, signal) => new Promise((r) => { shown.push(o); signal?.addEventListener('abort', () => r(null)); }) });
  const q = a.ask({ placeholder: 'Delete it?', choices: ['Yes', 'No'] }); q.catch(() => {});
  t += 100; assert.equal(a.taken('yes'), false, 'typed before he could have read it'); assert.ok(a.open());
  t += 600; assert.equal(a.taken('yes'), true); assert.equal(await q, 'yes');
}

// ---- the bench and "rate the local model" answer in the same instant: their clock goes on, so their yes still counts
{
  const { run } = await import('../bench/answers.mjs'), { answerWith } = await import('../bench/localrun.mjs');
  assert.deepEqual((await run()).filter((r) => r.how === 'typed' && !r.ok).map((r) => r.text), [], 'typed answers in the bench');
  for (const [say, yes] of [['Yes.', true], ['No.', false]]) assert.equal((await answerWith({ say, how: 'typed' }, 'Shall I?')).yes, yes, `the rating: ${say}`);
}

// ---- Mission Control's own question: the second click of a double click
{
  const src = fs.readFileSync(new URL('../../../mission/mission.js', import.meta.url), 'utf8');
  assert.match(src, /const tooSoon = \(e\) => /); assert.match(src, /\$\('confirm-yes'\)\.addEventListener\('click', \(e\) => \{ if \(tooSoon\(e\)\) return;/);
}
console.log('a click or key on its way never answers a question: passed');
