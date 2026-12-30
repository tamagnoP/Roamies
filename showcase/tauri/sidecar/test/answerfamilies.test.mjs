// The owner, 2026-12-10 (item 3a): the yes and no families widened from the tuning third of the decision-model
// experiment's everyday answers (answers.mjs). Each near form of a tuning row is taken, typed, after the key and in the
// answer window; an unclear answer is never a yes, a mix of the families is neither, and "okay" alone stays no answer.
import assert from 'node:assert/strict';
import { createAnswers, okayAlone, spokenAnswer } from '../answers.mjs';

function oneWay(text, how) {
  let o = 'open';
  const a = createAnswers({ now: (() => { let t = 0; return () => (t += 1000); })(), ask: () => new Promise(() => {}), question: () => ({ windowed: how === 'window', close() {}, unanswered() {}, again() { return true; } }) });
  a.ask({ placeholder: 'Shall I?', choices: ['Yes', 'No'] }).then((x) => { o = x === 'yes' ? 'yes' : 'no'; }, () => { o = null; });
  if (how === 'typed') { if (!a.taken(text)) a.drop(); } else a.heard(text, { handsFree: how === 'window', alts: [] });
  return new Promise((r) => setImmediate(() => r(o === 'open' ? 'neither' : o ?? 'neither')));
}
const every = async (text, want) => { for (const how of ['typed', 'key', 'window']) assert.equal(await oneWay(text, how), want, `${how}: "${text}"`); };

// the tuning rows code missed, and their near forms
for (const t of ['Sounds good.', 'Mm-hmm.', 'Yeah, sure, whatever.', 'That works.', 'Sounds great.', 'That sounds good.', 'Works for me.', 'That works for me, thanks.', 'Uh-huh.', 'Mhm.', 'Sounds good, sir.']) await every(t, 'yes');
for (const t of ["Not really.", "I'd rather you didn't.", 'Hold off for now.', 'Hold off.', 'Not really, no.', 'I would rather not.', "I'd prefer you didn't."]) await every(t, 'no');
// never a yes: unclear, mixed, more than an answer, "okay" alone
const NEITHER = ['Okay then.', 'Okay.', 'Whatever.', 'Whatever you think.', 'Sounds good, but not today.', 'That works, but move it to 4.', 'Not really sure.', 'Hold off, actually yes.', 'Uh huh, no.', 'Huh?', 'Mm.', 'Hmm.', 'Sounds good, no wait.', 'Hold on.', 'Is that what works?', 'What sounds good?'];
for (const t of NEITHER) { await every(t, 'neither'); assert.equal(spokenAnswer(t), null, t); }
assert.ok(okayAlone('Okay then.') && okayAlone('okay'), '"okay" alone is still counted, and no answer');
// ---- "No, I meant …" while a change's question is on screen (the owner, 2026-12-30): his words are neither a yes nor a no; the caller of the
// question says whether they put it right (instead), and the question gives way to that: typed, after a key press and in its answer window
for (const how of ['typed', 'key', 'window']) {
  let t = 0, went = 0, unclear = 0; const ends = [];
  const a = createAnswers({ now: () => (t += 1000), ask: () => new Promise(() => {}), question: () => ({ windowed: true, close() {}, unanswered: (by) => ends.push(by), again: () => { unclear++; return true; } }) });
  const say = (x) => (how === 'typed' ? a.taken(x) : a.heard(x, { handsFree: how === 'window' }));
  const p = a.ask({ placeholder: 'Mark "A" as done?', choices: ['Yes', 'No'], instead: (x) => (/^No, I meant B/.test(x) ? () => { went++; } : null) }).then(() => 'answered', (e) => [e.name, !!e.corrected]);
  assert.equal(say('No, I meant B.'), true, how); assert.deepEqual([went, a.open(), await p, ends, unclear], [1, false, ['Unanswered', true], ['corrected'], 0], how);
  // anything else is as it was: a no is a no, and what is neither is neither
  const q = a.ask({ placeholder: 'Mark "A" as done?', choices: ['Yes', 'No'], instead: () => null }); assert.equal(say('No.'), true); assert.equal(await q, null); assert.equal(went, 1);
}
{ // not while its question is still being said, and not one of two things asked by somebody else
  let went = 0; const a = createAnswers({ ask: () => new Promise(() => {}), question: () => ({ windowed: true, ready: () => false, close() {}, again: () => true }) });
  a.ask({ placeholder: 'Mark "A" as done?', choices: ['Yes', 'No'], instead: () => () => { went++; } }).catch(() => {}); a.heard('No, I meant B.', { handsFree: true }); assert.deepEqual([went, a.open()], [0, true]);
}
console.log(`the yes and no families, widened (item 3a): passed (${NEITHER.length} never a yes)`);
