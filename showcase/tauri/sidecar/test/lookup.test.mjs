// Round 2, item 3 (the catalogue plan's step 4): Claude's core set and the look-up (lookup.mjs), the tools.core
// setting (pi.mjs), the core set's review (catalogue.mjs). The real sidecar's run is in lookup-run.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { ROWS, countDays, doesOf, reviewCore } from '../catalogue.mjs';
import { leanTools } from '../lean.mjs';
import { MORE, USE, directTool, innerCall, splitTools } from '../lookup.mjs';
import { LOOKUP_TOOLS, TOOLS, loadSettings } from '../pi.mjs';

const ran = [];
const mk = (name, shape, extra = {}) => ({ name, description: `${name}, the tool.`, parameters: z.object(shape), execute: async (a, ctx) => { ran.push([name, a, ctx?.toolCallId]); return `${name} done`; }, ...extra });
const tools = leanTools([
  mk('open', { target: z.string() }),
  mk('show_matrix', {}),
  mk('set_priority', { id: z.string(), urgent: z.boolean() }, { timeoutMs: 5000 }),
  mk('draw', { beats: z.array(z.object({ say: z.string() })).min(1) }, { timeoutMs: 1_800_000 }),
]);

// the split: the core in the tools' own order, then the look-up; the list is made once and is the same for the same core
const { sent, rare, webSearch } = splitTools(tools, ['draw', 'open'], doesOf);
assert.deepEqual(sent.map((t) => t.name), ['open', 'draw', MORE, USE]);
assert.deepEqual([...rare.keys()], ['show_matrix', 'set_priority']);
assert.equal(webSearch, false);
assert.equal(splitTools(tools, ['open', 'web_search']).webSearch, true);
assert.deepEqual(splitTools(tools, tools.map((t) => t.name)).sent.map((t) => t.name), tools.map((t) => t.name), 'nothing rare: no look-up');
assert.equal(JSON.stringify(splitTools(tools, ['draw', 'open'], doesOf).sent.map((t) => [t.name, t.description, t.rawInputSchema])), JSON.stringify(sent.map((t) => [t.name, t.description, t.rawInputSchema])), 'the same tool list each time');
const more = sent.find((t) => t.name === MORE), use = sent.find((t) => t.name === USE);
assert.match(more.description, /show_matrix \(shows the to-dos by urgent and important\); set_priority \(marks a to-do urgent or important\)/, 'the rare tools, with the catalogue\'s line');
assert.equal(use.timeoutMs, 5000, 'the longest of the rare tools\' own');
assert.equal(use.executionMode, 'sequential');

// more_tools: the description and arguments, as sent; anything else, the list
const got = await more.execute({ name: 'set_priority' });
assert.match(got, /^set_priority: set_priority, the tool\.\nArguments \(JSON schema\): \{"type":"object","properties":\{"id":\{"type":"string"\},"urgent":\{"type":"boolean"\}\},"required":\["id","urgent"\]\}\nCall it with use_tool/);
assert.match(await more.execute({ name: 'open' }), /isn't one of them\. They are: show_matrix, set_priority\. A tool in your own list is called directly\./);

// use_tool: the same tool object, after its own argument check; the context passed on
assert.equal(await use.execute(use.parameters.parse({ name: 'set_priority', args: { id: 'k3f9', urgent: true } }), { toolCallId: 'c1' }), 'set_priority done');
assert.deepEqual(ran.at(-1), ['set_priority', { id: 'k3f9', urgent: true }, 'c1']);
await assert.rejects(use.execute({ name: 'set_priority', args: { id: 'k3f9' } }, {}), /Invalid arguments for tool `set_priority`:[\s\S]*urgent/);
await assert.rejects(use.execute({ name: 'open', args: { target: 'Safari' } }, {}), /isn't a tool more_tools gives/, 'a core tool is never run through it');
await assert.rejects(use.execute({ name: 'use_tool', args: {} }, {}), /isn't a tool/, 'nor itself');
assert.equal(await use.execute(use.parameters.parse({ name: 'show_matrix', args: null }), {}), 'show_matrix done', 'no arguments');
assert.equal(ran.length, 2, 'nothing run when refused');
// a rare tool called directly (the owner, 2026-12-04): run after its own check, as use_tool would; otherwise
// what more_tools gives, masked, as an error, and nothing run; a core tool or an unknown name: not resolved
const direct = directTool(rare, 'set_priority', (x) => x.replace(/set_priority/g, 'SP'));
assert.equal(direct.name, 'set_priority'); assert.equal(direct.timeoutMs, 5000, 'its own timeout');
assert.equal(await direct.execute(direct.parameters.parse({ id: 'k3f9', urgent: false }), { toolCallId: 'c2' }), 'set_priority done');
assert.deepEqual(ran.at(-1), ['set_priority', { id: 'k3f9', urgent: false }, 'c2']);
const before = ran.length;
await assert.rejects(direct.execute(direct.parameters.parse({ id: 'k3f9' }), {}), (e) => /^Not run: SP isn't in your list, and its arguments didn't pass its check:[\s\S]*urgent[\s\S]*\nSP: SP, the tool\.\nArguments \(JSON schema\): \{"type":"object"[\s\S]*Call it with use_tool: name "SP"/.test(e.message));
assert.equal(ran.length, before, 'nothing run');
assert.equal(await directTool(rare, 'show_matrix').execute(undefined, {}), 'show_matrix done', 'no arguments');
assert.equal(directTool(rare, 'open'), undefined, 'a core tool: sent already');
assert.equal(directTool(rare, 'made_up'), undefined);
assert.ok(!sent.some((t) => t.name === 'set_priority'), 'never added to the tools sent');
// shown, logged and counted as the inner tool
assert.deepEqual(innerCall(USE, { name: 'set_priority', args: { id: 'k3f9', urgent: true } }, rare), { name: 'set_priority', args: { id: 'k3f9', urgent: true }, via: USE });
assert.deepEqual(innerCall(USE, { name: 'open', args: {} }, rare), { name: USE, args: { name: 'open', args: {} } }, 'not a rare tool: as called');
assert.deepEqual(innerCall('open', { target: 'Safari' }, rare), { name: 'open', args: { target: 'Safari' } });

// the setting: its default, the plan's 26; a name that isn't a tool's: the notice and the default
const core = TOOLS.core.default;
assert.equal(core.length, 26);
assert.ok(!core.includes('draw') && !core.includes('act_in_app'), 'draw is rare (the owner, 2026-12-01)');
const tools2 = new Set(ROWS.filter((r) => r.kind === 'tool' || r.kind === 'server').map((r) => r.name));
assert.ok(core.every((n) => tools2.has(n) && !LOOKUP_TOOLS.includes(n)));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'lookup-'));
const write = (tools) => { fs.mkdirSync(path.join(home, 'Documents', 'roamies-pi'), { recursive: true }); fs.writeFileSync(path.join(home, 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify({ tools })); };
try {
  write({ core: ['open', 'draw'] });
  assert.deepEqual(loadSettings(home).tools.core, ['open', 'draw']);
  write({ core: ['open', 'drawing'] });
  let s = loadSettings(home);
  assert.deepEqual(s.tools.core, core);
  assert.match(s.invalid.find((i) => i.name === 'tools.core').why, /"drawing" is not a tool/);
  write({ core: ['open', 'open'] });
  assert.match(loadSettings(home).invalid.find((i) => i.name === 'tools.core').why, /twice/);
  write({ core: 'open' });
  s = loadSettings(home);
  assert.deepEqual(s.tools.core, core); assert.ok(!s.problem, 'not protecting: no refusal');
  write({ core: ['use_tool'] });
  assert.ok(loadSettings(home).invalid.some((i) => i.name === 'tools.core'), 'the look-up is always sent, never listed');
} finally { fs.rmSync(home, { recursive: true, force: true }); }

// the days counted: names, numbers and dates only, the last 30 days kept
let days = countDays(undefined, ['open', 'draw', 'made_up'], 3, '2026-12-03');
days = countDays(days, ['draw'], 2, '2026-12-03');
days = countDays({ ...days, '2026-11-01': { calls: 9, tools: { open: 9 } }, nonsense: 1 }, [], 1, '2026-12-04');
assert.deepEqual(days, { '2026-12-03': { calls: 5, tools: { open: 1, draw: 2 } }, '2026-12-04': { calls: 1, tools: {} } });
// the review: none before 30 days; then a rare tool in more than 1 call in 20 in, a core tool unused out
const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, '0')}`, { calls: 10, tools: i < 20 ? { show_matrix: 1, open: 1 } : {} }]));
assert.deepEqual(reviewCore({ toolDays: many, since: '2026-11-20', core: ['open', 'sync_todos'], claude: ['open', 'sync_todos', 'show_matrix', 'draw'], today: '2026-12-01' }).ready, false);
const v = reviewCore({ toolDays: many, since: '2026-11-01', core: ['open', 'sync_todos'], claude: ['open', 'sync_todos', 'show_matrix', 'draw'], today: '2026-12-01' });
assert.deepEqual([v.into, v.out, v.core], [[{ name: 'show_matrix', uses: 20 }], ['sync_todos'], ['open', 'show_matrix']], '20 uses in 300 calls: more than 1 in 20');
assert.deepEqual(reviewCore({ toolDays: { '2026-11-30': { calls: 300, tools: { show_matrix: 15, open: 1 } } }, since: '2026-11-01', core: ['open'], claude: ['open', 'show_matrix'], today: '2026-12-01' }).into, [], '15 in 300: not more than 1 in 20');
console.log('the core set and the look-up: passed');
