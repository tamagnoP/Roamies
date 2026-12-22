// BROKEN M28 (the owner, 2026-12-22, his yes after replies step 2): M12's wordings, follow-up 5's, and his lines in place
// of a claim (M13, follow-up 4) on Claude's route too: the same table on all three routes. A remark: the claiming
// sentence dropped, "Okay." if nothing is left; a question: "I can't answer that here."; a change asked: "I didn't do
// that, so nothing was changed. Say it again?"; an instruction not to do something: "I can't keep a rule like that.
// Nothing was changed." Kept once a note or a to-do was saved. "Noted." alone is kept everywhere.
// Made-up sentences only. Written before the change.
import assert from 'node:assert/strict';
import { CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE } from '../checks.mjs';
import { claude, local, venice } from './claimslevel.test.mjs';

const REMARK = 'The kettle arrived this morning.';
const QUESTION = 'How long will the kettle review take?';
const CHANGE = 'Remember that the kettle needs descaling.';
const RULE = 'Do not put anything on my calendar tomorrow.';
const WORDINGS = ['I have noted that the kettle is new.', 'I\'ve made a note of the new kettle.', 'I\'ll remember that the kettle is new.', 'I\'ll keep that in mind.', 'I\'ve jotted that down.', 'I\'ve logged it.', 'Consider it done.', 'All set, it\'s on your list.', 'Duly noted, I\'ve recorded it.', 'I\'ve got that down for you.'];
const LINE = { [REMARK]: CLAIM_REMARK, [QUESTION]: CLAIM_QUESTION, [CHANGE]: CLAIM_CHANGE, [RULE]: CLAIM_RULE };

for (const w of WORDINGS) for (const asked of [REMARK, QUESTION, CHANGE, RULE]) {
  assert.equal(claude(asked, w), LINE[asked], `claude, to "${asked}": ${w}`);
  assert.equal(local(asked, w), LINE[asked], `local, to "${asked}": ${w}`);
  assert.equal(await venice(asked, w), LINE[asked], `venice, to "${asked}": ${w}`);
}
// a remark: only the claiming sentence goes, the rest stays
for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) {
  assert.equal(await f(REMARK, 'Nice! I\'ll remember that the kettle is new. Enjoy the tea.'), 'Nice! Enjoy the tea.', route);
  assert.equal(await f('The morning briefing was useful yesterday.', 'I\'m glad the briefing helped. I\'ll remember that it worked for you.'), 'I\'m glad the briefing helped.', route);
  for (const s of ['Noted.', 'Got it, noted.', 'Duly noted.', 'Shall I keep that in mind?', 'I haven\'t noted anything.']) assert.equal(await f(REMARK, s), s, `${route} keeps: ${s}`);
}
// backed: a note or a to-do saved in the request
for (const w of WORDINGS) {
  assert.equal(claude(CHANGE, w, [['write_note', true]]), w, `claude keeps after a note was saved: ${w}`);
  assert.equal(claude(CHANGE, w, [['write_note', false]]), CLAIM_CHANGE, `claude, after a failed note: ${w}`);
}
for (const w of ['Consider it done.', 'All set, it\'s on your list.']) assert.equal(claude(CHANGE, w, [['remember_commitment', true]]), w, `claude keeps after a to-do was saved: ${w}`);
// Claude's own line for a claimed change to the list stays, and isn't said twice
assert.equal(claude('Take Grant report draft off the calendar.', 'I\'ve taken it off the calendar. I\'ve logged it.'), 'Nothing was changed in that request. Ask me to mark it done or take it off the calendar if you want that.');
console.log(`M12 and M13 on all three routes: passed (${WORDINGS.length} wordings, 4 kinds of request)`);
