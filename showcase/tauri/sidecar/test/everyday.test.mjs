// The everyday set (the owner, 2026-12-25): 300 sentences nobody meant for code, or that ask for one thing only (may: the
// one reader or action allowed). Every reader of the living table runs on each (test/readers.mjs), and none may take
// one: the limit is zero. An entry that takes one is not added; a sentence is never taken out to make room for an entry.
// Ten ask for something: nine from the start, and "Shorten the budget review by 15 minutes." since its entry was built (BROKEN M38,
// 2026-12-26). The sentences are as they were frozen.
// Written and frozen on 2026-12-25 before M39 to M42 were fixed (docs/reports/mini/living-table-1.md). Run: npm test
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { taken } from './readers.mjs';

const set = JSON.parse(fs.readFileSync(new URL('./everyday.json', import.meta.url), 'utf8'));
assert.equal(set.length, 300);
assert.equal(new Set(set.map((x) => x.said)).size, 300, 'each sentence once');
assert.ok(set.every((x) => x.said && x.from), 'each says where it came from');
assert.equal(createHash('sha256').update(JSON.stringify(set.map((x) => x.said))).digest('hex'), '0fdc7852990b76500e2b48493b773bcd36ae47fa92a336a85899a9e41ec3a523', 'no sentence changed');
assert.equal(set.filter((x) => x.may).length, 10);

/** Whether what a reader makes of a sentence is what it asks for: its may, a reader's name or an action's; a question for a
 *  missing piece (piece) comes from the booking row, and a question about a to-do's fields (field) is answered as itself. */
const allowed = (t, may) => !!may && (t.reader === may || t.what === may || (may === 'piece' && t.what === 'book') || (may === 'field' && t.reader === 'mentioned'));
const wrong = [];
for (const { said, may = '' } of set) for (const t of taken(said)) if (!allowed(t, may)) wrong.push(`${said}  →  ${t.reader}: ${t.what}`);
if (process.argv.includes('--list')) { const n = new Set(wrong.map((w) => w.split('  →  ')[0])).size; console.log(`${n} of ${set.length} taken wrongly`); for (const w of wrong) console.log(`- ${w}`); process.exit(0); }
assert.deepEqual(wrong, [], 'no reader takes an everyday sentence');
console.log('the everyday set: 300 sentences, none taken by code: passed');
