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
console.log(`the yes and no families, widened (item 3a): passed (${NEITHER.length} never a yes)`);
