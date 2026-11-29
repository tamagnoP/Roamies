// The owner, 2026-11-28 20:17: times are said as words by both voices (localvoice.mjs spoken(), which kokorovoice.mjs
// uses too); what is shown is unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spoken, timeWords } from '../localvoice.mjs';

const cases = [
  ['at 9:00 pm today', 'at nine pm today'],
  ['at 9:30 pm.', 'at nine thirty pm.'],
  ['9:05 am', 'nine oh five am'],
  ['12:30 PM', 'twelve thirty pm'],
  ['9pm', 'nine pm'],
  ['9 p.m. Then we stop.', 'nine pm. Then we stop.'],
  ['meet at 9 p.m. tomorrow', 'meet at nine pm tomorrow'],
  ['at 21:00', 'at nine pm'],
  ['From 20:30 to 21:00.', 'From eight thirty pm to nine pm.'],
  ['20:30–21:00', 'eight thirty pm to nine pm'],
  ['at 09:15', 'at nine fifteen am'],
  ['14:05', 'two oh five pm'],
  ['12:00', 'noon'],
  ['00:00', 'midnight'],
  ['00:30', 'twelve thirty am'],
  ['The block runs 8:30 to 9:00 PM, sir.', 'The block runs eight thirty pm to nine pm, sir.'],
  ['from 11:30 to 12:15 pm', 'from eleven thirty am to twelve fifteen pm'],
  ['8:30-9:00 am', 'eight thirty am to nine am'],
  ['Saturday 28 November, 20:30 to 21:00.', 'Saturday 28 November, eight thirty pm to nine pm.'],
  // not times, or not clock times: left as they are
  ['at 10:30:15', 'at 10:30:15'],
  ['ratio 3:2', 'ratio 3:2'],
  ['25:00', '25:00'],
  ['version 1.2:30', 'version 1.2:30'],
  ['I have 3 apples', 'I have 3 apples'],
  ['13 pm', '13 pm'],
  ['13:00 pm', '13:00 pm'],
];
for (const [said, want] of cases) assert.equal(spoken(said), want, said);
assert.equal(spoken('[warm] At 9:00 pm. [chuckling] Ha!'), 'At nine pm. Ha!');
assert.equal(timeWords(''), '');

// Both voices take every sentence through spoken(); the screen never does.
const kokoro = fs.readFileSync(new URL('../kokorovoice.mjs', import.meta.url), 'utf8');
assert.match(kokoro, /import \{ LocalVoice, spoken \} from '\.\/localvoice\.mjs'/);
assert.match(kokoro, /const s = spoken\(text\);/);
const local = fs.readFileSync(new URL('../localvoice.mjs', import.meta.url), 'utf8');
assert.match(local, /say\(text\) \{\n {4}if \(this\.state !== 'open'\) return;\n {4}const s = spoken\(text\);/);
for (const f of ['../speech.mjs', '../sidekick.mjs']) assert.doesNotMatch(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), /timeWords/, `${f} doesn't change shown text`);

console.log(`times said as words: ${cases.length} cases, both voices, screen unchanged: passed`);
