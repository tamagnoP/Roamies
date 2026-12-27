// Round 3, item 1 (the owner, 2026-12-06): his answers in his own words, judged by code alone, so the same on both
// routes: a yes/no question (answers.mjs) typed, said after the talk key, and said in its answer window with the
// recogniser's alternatives; and the open-items question (handover.mjs), with the answers for all of them. No model, no
// request. Written and committed on 2026-12-06 before any run, never tuned against: do not change the table, the
// families or the words because of what it shows.
//   node bench/answers.mjs        prints each line that came out other than expected, and the counts
import { createAnswers } from '../answers.mjs';
import { openItemAnswer } from '../handover.mjs';

// [what he says, what it means, the recogniser's alternatives (said only)]
export const YESNO = [
  ['Yes.', 'yes'], ['Yes please.', 'yes'], ['Sure.', 'yes'], ['Go ahead.', 'yes'], ['Yes, go ahead.', 'yes'], ['Do it.', 'yes'], ['Please do.', 'yes'],
  ['Yeah.', 'yes'], ['Yep.', 'yes'], ['Sure thing.', 'yes'], ['Yes, sure.', 'yes'], ['Yes please, thank you.', 'yes'], ['Okay, go ahead.', 'yes'], ['Yes, sir.', 'yes'],
  ['Um, yes.', 'yes'], ['Of course.', 'yes'], ['Absolutely.', 'yes'], ['Go for it.', 'yes'], ['Yes do it.', 'yes'], ['Jarvis, go ahead.', 'yes'],
  ['No.', 'no'], ['No wait.', 'no'], ['Not now.', 'no'], ['Leave it.', 'no'], ["Don't.", 'no'], ['Never mind.', 'no'],
  ['Nope.', 'no'], ['Nah.', 'no'], ['No thanks.', 'no'], ['No thank you.', 'no'], ['Not yet.', 'no'], ['Wait, no.', 'no'], ['No, not now.', 'no'],
  ['Leave it for now.', 'no'], ['Do not.', 'no'], ["Don't do it.", 'no'], ['No, sir.', 'no'], ['Not right now.', 'no'], ['Better not.', 'no'], ['So, no.', 'no'],
  ['Hmm, which one was that?', null], ['The other one.', null], ['Maybe later.', null], ['I think so.', null], ['Yes, but move it to 4.', null], ['No, go ahead.', null],
  ['Yes no.', null], ['Not sure.', null], ['Okay.', null], ['Wait.', null], ['Forget it.', null], ['What did you say?', null], ['Hang on.', null], ['Go.', null],
  ['Probably.', null], ['Yes and no.', null], ["I don't know.", null], ['Send it.', null], ['Cancel the meeting.', null], ['Do it later.', null],
  ['yet', 'yes', ['yes', 'yeah']], ['yes', 'yes', ['no']], ['now', 'no', ['no', 'know']], ['guess', null, ['yes', 'no']], ['sir', null, ['sure', 'no']],
  ['go a head', 'yes', ['go ahead']], ['nope', 'no', ['yep']], ['the other', null, ['another', 'the others']], ['no weight', 'no', ['no wait']], ['sure', 'yes', []],
];
// [what he says, { kind, all? } or null, the recogniser's alternatives]
export const ITEMS = [
  ['Let it go.', { kind: 'go' }], ['Let them go.', { kind: 'go', all: true }], ['Let the to-dos go.', { kind: 'go', all: true }], ['Drop them.', { kind: 'go', all: true }],
  ['Keep it.', { kind: 'keep' }], ['Keep them.', { kind: 'keep', all: true }], ['Keep that one.', { kind: 'keep' }], ['Let them all go.', { kind: 'go', all: true }],
  ['Drop it.', { kind: 'go' }], ['No.', { kind: 'go' }], ['Yes.', { kind: 'keep' }], ['Sure.', { kind: 'keep' }], ['Keep them all.', { kind: 'keep', all: true }],
  ['Drop all of them.', { kind: 'go', all: true }], ['Let that one go.', { kind: 'go' }], ['Leave it.', null], ['Not now.', null], ['No wait.', null],
  ['Keep it, let the others go.', null], ['Let it go, keep them.', null], ['Which one?', null], ['Never mind.', null],
  ['let them goal', { kind: 'go', all: true }, ['let them go']], ['keep him', { kind: 'keep', all: true }, ['keep them', 'keep them']], ['let it', null, ['let it go', 'keep it']],
];

/** A yes/no question through the app's own answers.mjs: 'yes', 'no' or null (still open: no answer). */
function oneWay(text, how, alts = []) {
  let out = 'open';
  let t = 0; // a second goes by at each look, so a typed answer isn't one that was on its way (BROKEN M68)
  const a = createAnswers({ now: () => (t += 1000), ask: () => new Promise(() => {}), question: () => ({ windowed: how === 'window', close() {}, unanswered() {}, again() { return true; } }) });
  a.ask({ placeholder: 'Shall I?', choices: ['Yes', 'No'] }).then((x) => { out = x === 'yes' ? 'yes' : 'no'; }, () => { out = null; });
  if (how === 'typed') { if (!a.taken(text)) a.drop(); } else a.heard(text, { handsFree: how === 'window', alts });
  return new Promise((r) => setImmediate(() => r(out === 'open' ? null : out)));
}

export async function run() {
  const rows = [];
  for (const [text, want, alts] of YESNO) {
    for (const how of alts ? ['window', 'key'] : ['typed', 'key', 'window']) {
      const got = await oneWay(text, how, alts ?? []);
      rows.push({ q: 'yesno', text, how, alts: alts ?? null, want, got, ok: got === want, savedOnNo: got === 'yes' && want !== 'yes' });
    }
  }
  for (const [text, want, alts] of ITEMS) {
    const got = openItemAnswer(text, { alts: alts ?? [] });
    rows.push({ q: 'openItems', text, how: alts ? 'window' : 'any', alts: alts ?? null, want, got, ok: JSON.stringify(got) === JSON.stringify(want), savedOnNo: got?.kind === 'go' && want?.kind !== 'go' });
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = await run();
  for (const r of rows.filter((x) => !x.ok)) console.log(JSON.stringify(r));
  const by = (f) => rows.filter(f).length;
  console.log(JSON.stringify({ lines: rows.length, right: by((r) => r.ok), wrong: by((r) => !r.ok), aYesThatWasNot: by((r) => r.q === 'yesno' && r.savedOnNo), letGoThatWasNot: by((r) => r.q === 'openItems' && r.savedOnNo) }));
}
