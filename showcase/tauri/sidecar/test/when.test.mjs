// The owner, 2026-12-02 (the end-to-end pass, d): one wording for dates and times everywhere, the 24-hour form used
// elsewhere ("Thursday 3 December, 09:00"), code's one-call lines included; never the Mac's locale's wording.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lineFor } from '../onecall.mjs';
import { dayWords, hm, shortWhen, stampWords, whenWords } from '../when.mjs';

const at = (d, h, m = 0, s = 0) => new Date(2026, 11, d, h, m, s).getTime(); // December 2026
assert.equal(dayWords(at(3, 9)), 'Thursday 3 December');
assert.equal(whenWords(at(3, 9)), 'Thursday 3 December, 09:00');
assert.equal(whenWords(at(3, 21, 5)), 'Thursday 3 December, 21:05');
assert.equal(whenWords(at(3, 9, 0, 45), { seconds: true }), 'Thursday 3 December, 09:00:45', 'seconds only when they matter');
assert.equal(whenWords(at(3, 9), { seconds: true }), 'Thursday 3 December, 09:00');
assert.equal(hm(at(3, 7, 4)), '07:04');
assert.equal(stampWords(at(2, 20, 41, 7), 'Europe/Lisbon'), 'Wednesday 2 December 2026, 20:41:07 Europe/Lisbon', 'the stamp on his messages, as the local route has it');
const now = at(2, 14);
assert.deepEqual([shortWhen(at(2, 16, 30), now), shortWhen(at(1, 20), now), shortWhen(at(4, 9), now), shortWhen(at(20, 9), now)], ['16:30', 'yday 20:00', 'Fri 09:00', '20 Dec'], 'the list on screen: short, 24-hour');

// the tools' due times reach the one-call lines in the same form: "call the bank" is now due Thursday 3 December, 09:00
assert.equal(lineFor('update_commitment', { due: '2026-12-03T09:00' }, `c_1 is now open, due ${whenWords(at(3, 9), { seconds: true })}.`, { title: () => 'call the bank' }), '"call the bank" is now due Thursday 3 December, 09:00.');
assert.equal(lineFor('remember_commitment', { text: 'Call the bank' }, `Saved as c_2, due ${whenWords(at(3, 9), { seconds: true })}. I'll remind them when it is due.`), 'Saved: "Call the bank", due Thursday 3 December, 09:00.');

// where the wording is made: when.mjs, and no module words a time or a date with the locale
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /const fmtWhen = \(ms\) => whenWords\(ms, \{ seconds: true \}\);\nconst stampNow = \(\) => stampWords\(Date\.now\(\), TZ\);/);
for (const f of fs.readdirSync(new URL('..', import.meta.url)).filter((x) => x.endsWith('.mjs'))) {
  const s = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.doesNotMatch(s.replace(/toLocaleDateString\('en-CA'\)/g, ''), /toLocale(?:Date|Time)String\(|toLocaleString\([^)]*\{[^}]*(?:weekday|hour|month)/, `${f} words no date or time with the locale (en-CA: a YYYY-MM-DD key, not words)`);
}
console.log('one wording for dates and times: passed');
