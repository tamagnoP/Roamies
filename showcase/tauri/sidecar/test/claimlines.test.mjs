// BROKEN M12 (the owner, 2026-12-22, his answers to the replies plan): "I have noted", "I've made a note", "I'll
// remember" and "I'll keep that in mind" are claims when no tool saved anything; "Noted." alone stays an
// acknowledgment. Made-up sentences only. Written before the change.
import assert from 'node:assert/strict';
import { NOTHING_CHANGED, claimedNow, createRequestCheck } from '../checks.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // a Wednesday

// ---- M12: the four wordings are claims when nothing was saved
const none = new Set();
for (const s of ['I have noted that the kettle is new.', 'I\'ve noted the new kettle.', 'I\'ve made a note of the new kettle.', 'I have made a note of that.', 'I\'ll remember that the kettle is new.', 'I will remember the kettle.', 'I\'ll keep that in mind.', 'I will keep it in mind.', 'Great, I have noted the current state of your list.']) {
  assert.deepEqual(claimedNow(s, none, { said: 'The kettle arrived this morning.' }), [s], s);
  assert.deepEqual(claimedNow(s, new Set(['write_note']), { said: 'The kettle arrived this morning.', called: 1 }), [], `a note saved backs it: ${s}`);
}
for (const s of ['Noted.', 'Got it, noted.', 'Okay, noted!', 'Understood.', 'I haven\'t noted anything.', 'Shall I keep that in mind?', 'I can remember that if you want.']) assert.deepEqual(claimedNow(s, none, { said: 'The kettle arrived this morning.' }), [], s);
// a change asked: the four wordings are claims there too, even after a read
{
  const c = createRequestCheck({ said: 'Note down that the kettle is new.', now: NOW });
  c.result('search_notes', { ok: true, text: 'No note mentions the kettle.' });
  assert.equal(c.finish('I\'ll keep that in mind.').reply, NOTHING_CHANGED);
}
console.log('claimlines ok');
