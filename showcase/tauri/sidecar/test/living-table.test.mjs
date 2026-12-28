// The living table's one test (step 2; the owner, 2026-12-25 and 2026-12-26; docs/reports/mini/living-table.md section 4). Every entry of
// living-table.json is run through what code reads, on the local, Venice and Claude routes, typed and spoken (livingwalk.mjs):
//   - each example is taken by its entry and leads to what it says; each trap is not, and goes where it says
//   - it fails when an entry has fewer than three traps, no source or no date; when a frame in the code has no entry; when two
//     entries take one sentence the same way; and when a model's prompt or a tool's description differs from the one kept here
// The model is a stand-in that only records that it was reached. Made-up sentences only. Run: npm test
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { ROWS } from '../catalogue.mjs';
import { LITE_TOOLS, liteSystem } from '../lite.mjs';
import { FIRST, ON_ROUTE, SPOKEN, TYPED } from '../order.mjs';
import { FRAMES, ROUTES, WORDS, walk } from './livingwalk.mjs';

const { entries } = JSON.parse(fs.readFileSync(new URL('../living-table.json', import.meta.url), 'utf8'));
const READERS = new Set([...FIRST, ...TYPED, ...SPOKEN, ...ON_ROUTE]);
const LEAD = { action: 'action', tool: 'tool', question: 'question', line: 'line', named: 'then' };

// ---- the list itself
assert.ok(entries.length <= 170, `${entries.length} entries: past 170 the owner is asked first`);
assert.equal(new Set(entries.map((e) => e.id)).size, entries.length, 'each id once');
for (const e of entries) {
  assert.match(e.id, /^[a-z]+\.[a-z-]+$/, e.id);
  assert.ok(READERS.has(e.reader), `${e.id}: the reader ${e.reader} is in order.mjs`);
  assert.ok(e.says && e.from && /^\d{4}-\d{2}-\d{2}$/.test(e.added ?? ''), `${e.id}: what it says, a source and a date`);
  assert.ok(Object.hasOwn(LEAD, e.leads.kind) && e.leads[LEAD[e.leads.kind]], `${e.id}: what it leads to`);
  assert.ok(['none', 'read', 'no', 'yes', 'part', 'tool'].includes(e.leads.shown), `${e.id}: when it is shown`);
  assert.ok(e.routes.length && e.routes.every((r) => ROUTES.includes(r)) && (e.routes.length === ROUTES.length || e.why), `${e.id}: its routes, and why one is left out`);
  assert.ok(e.examples.length >= 1, `${e.id}: an example`);
  assert.ok(e.traps.length >= 3 && new Set(e.traps.map((t) => t.said)).size === e.traps.length, `${e.id}: at least three traps`);
  assert.ok(e.traps.some((t) => t.kind === 'same words') && e.traps.every((t) => ['negation', 'question', 'remark', 'same words'].includes(t.kind)), `${e.id}: one trap with the same words, and what each is`);
  for (const t of e.traps) assert.ok(['model', 'cant'].includes(t.instead) || (entries.some((x) => x.id === t.instead) && t.instead !== e.id), `${e.id}: ${t.said}: where it goes`);
  for (const t of e.traps.filter((x) => x.open)) assert.match(fs.readFileSync(new URL('../../../../docs/BROKEN.md', import.meta.url), 'utf8'), new RegExp(`^\\| ${t.open.replace('BROKEN ', '')} \\|`, 'm'), `${t.said}: ${t.open} is in docs/BROKEN.md`);
}

// ---- every frame in the code is named, and every name is a frame
const named = new Set(entries.flatMap((e) => e.frames ?? []));
assert.deepEqual([...FRAMES.keys(), ...WORDS].filter((f) => !named.has(f)), [], 'a frame in the code with no entry: add one to living-table.json, with its traps');
assert.deepEqual([...named].filter((f) => !FRAMES.has(f) && !WORDS.includes(f)), [], 'an entry names a frame the code hasn\'t');

// ---- the sentences, on every route
const lead = (e) => [].concat(e.leads[LEAD[e.leads.kind]]);
/** The entries that take what the walk gave: the same reader, one of their frames (or the row that goes by words). */
const takers = (w) => entries.filter((e) => e.reader === w.reader && (e.frames ? e.frames.some((f) => (w.frames.includes(f) && (w.reader !== 'decided' || f.split('.')[0] === w.action)) || f === w.action) : !w.frames.some((f) => named.has(f) && f.startsWith(`${w.reader}.`))) && !!e.stated === !!w.stated && e.leads.kind === w.kind && lead(e).includes(w.what) && shownFits(e, w));
const shownFits = (e, w) => (e.leads.shown === 'yes' ? w.shown : e.leads.shown === 'part' ? w.shown === !!w.partial : !w.shown);
const say = (w) => (w.reader === 'model' ? 'the model' : `${w.reader}: ${w.what}${w.shown ? ', shown for a yes' : ''} (${[...w.frames, w.action].filter(Boolean).join(', ')})`);
const hit = new Set(), wrong = [];
let ran = 0, open = 0;
for (const e of entries) {
  for (const route of e.routes) for (const how of ['typed', 'spoken']) {
    for (const x of e.examples) {
      const w = await walk(x, { how, route, listed: e.listed ?? 0, asked: !!e.asked, corrects: !!e.corrects }), by = takers(w).map((t) => t.id);
      ran++;
      if (by.length !== 1 || by[0] !== e.id) wrong.push(`${e.id}, ${route}, ${how}: "${x}" → ${say(w)}${by.length ? `, taken by ${by.join(' and ')}` : ''}`);
      if (w.reader === 'decided' && w.shown && w.entry !== e.id) wrong.push(`${e.id}: his no to "${x}" would be counted for ${w.entry}`);
      for (const f of [...w.frames, w.action]) if (e.frames?.includes(f)) hit.add(f);
    }
  }
  for (const route of ROUTES) for (const how of ['typed', 'spoken']) {
    for (const t of e.traps) {
      const w = await walk(t.said, { how, route, listed: e.listed ?? 0, asked: !!e.asked, corrects: !!e.corrects }), by = takers(w).map((x) => x.id);
      ran++;
      const fine = t.instead === 'model' ? w.reader === 'model' : t.instead === 'cant' ? w.reader === (route === 'claude' ? 'model' : 'cant') : by.includes(t.instead);
      if (t.open ? fine : !fine) wrong.push(`${e.id}, ${route}, ${how}: the trap "${t.said}" → ${say(w)}, not ${t.instead}${t.open ? ` (${t.open} is fixed: take "open" out)` : ''}`);
      if (t.open && !fine) open++;
    }
  }
}
assert.deepEqual(wrong, [], 'every example is taken by its entry alone, and no trap is');
assert.deepEqual([...named].filter((f) => !hit.has(f)), [], 'an entry with no example for one of its frames');

// ---- nothing of this is in what a model is given: the prompts and the tool descriptions, byte for byte. When one is changed on purpose, the
// change is the owner's to see first, and its hash goes here with it
const hash = (x) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.ok(side.indexOf('const system = () => stablePrompt();') > side.indexOf('const TEXT_STYLE = `') && side.includes('const TEXT_STYLE = `'));
const KEPT = { 'the local and Venice prompt': 'b5627dc7efb803d8', 'their tools': '81881c70e0439b8a', 'every tool\'s description, long and short': '7a072b757c18d81b', 'Claude\'s prompt, as written in sidekick.mjs': 'fc7f6b0846179c73' }; // as they were at 3916ae2
const GIVEN = { 'the local and Venice prompt': hash(liteSystem('Office')), 'their tools': hash(LITE_TOOLS), 'every tool\'s description, long and short': hash(ROWS.map((r) => [r.name, r.full, r.short])), 'Claude\'s prompt, as written in sidekick.mjs': hash(side.slice(side.indexOf('const TEXT_STYLE = `'), side.indexOf('const system = () => stablePrompt();'))) };
assert.deepEqual(GIVEN, KEPT);

const traps = entries.reduce((n, e) => n + e.traps.length, 0), examples = entries.reduce((n, e) => n + e.examples.length, 0), known = [...new Set(entries.flatMap((e) => e.traps.filter((t) => t.open).map((t) => t.open)))];
console.log(`the living table: ${entries.length} entries, ${examples} examples and ${traps} traps, ${FRAMES.size} frames, on three routes, typed and spoken (${ran} runs): passed${known.length ? `; ${open / 6} traps still taken, ${known.join(', ')}` : ''}`);
