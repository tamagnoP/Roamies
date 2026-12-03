// Round 2, item 2 (the catalogue plan's step 2): the tool catalogue (catalogue.json, catalogue.mjs). The check of every
// tool on Claude's route against the rows runs with the real sidecar (mission-run, the Tools page); here: the rows, the
// local route's tools and the actions, the check itself, the use counts and the sizes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveToolSchema } from '@kenkaiiii/gg-ai';
import { z } from 'zod';
import { LOCAL_NAMES, PHRASE_ACTIONS, ROWS, ROW_OF_MEANING, SERVER_NAMES, check, claudeChars, countUse, localChars, measureTools, tokensOf, toolsSnapshot } from '../catalogue.mjs';
import { LITE_TOOLS } from '../lite.mjs';
import { ACTIONS, TOOL_OF } from '../meaning.mjs';
import { LINES } from '../onecall.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const NEEDS = new Set(['nothing', 'todo', 'day', 'time', 'length', 'text', 'note', 'words', 'file', 'folder', 'app', 'window', 'project', 'task', 'fact', 'item', 'picture']);

// every row is whole, once
assert.equal(new Set(ROWS.map((r) => r.name)).size, ROWS.length, 'each name once');
for (const r of ROWS) {
  assert.match(r.name, /^[a-z_]+$/, r.name);
  assert.ok(['tool', 'server', 'action'].includes(r.kind), `${r.name}: kind`);
  assert.ok(typeof r.does === 'string' && r.does.length > 5 && r.does.length <= 120 && /\.$/.test(r.does), `${r.name}: does, one line`);
  assert.ok(Array.isArray(r.needs) && r.needs.length && r.needs.every((n) => NEEDS.has(n)), `${r.name}: needs`);
  assert.ok(['alone', 'slots', 'model'].includes(r.byCode), `${r.name}: byCode`);
  assert.ok(r.group === null || ['calendar', 'notes', 'files'].includes(r.group), `${r.name}: group`);
  assert.ok(r.meaning === null || ACTIONS[r.meaning], `${r.name}: meaning is a key of meanings.json`);
  assert.equal(r.oneCall, Object.hasOwn(LINES, r.name), `${r.name}: oneCall, from onecall.mjs`);
  assert.deepEqual(Object.keys(r).sort(), ['byCode', 'does', 'group', 'kind', 'meaning', 'name', 'needs', 'oneCall'], `${r.name}: the fields`);
}
// every action answered by code has a row, its tool's or its own; every local tool and the provider's own
assert.deepEqual(Object.keys(ROW_OF_MEANING).sort(), Object.keys(ACTIONS).sort());
for (const [action, tool] of Object.entries(TOOL_OF)) assert.equal(ROW_OF_MEANING[action], tool, `${action}: its tool's row`);
assert.deepEqual(LOCAL_NAMES, LITE_TOOLS.map((t) => t.function.name));
assert.deepEqual(check({ claude: ROWS.filter((r) => r.kind === 'tool').map((r) => r.name) }), { missing: [], extra: [] }, 'local, server and actions: every one has a row');
for (const r of ROWS.filter((x) => x.group)) assert.ok(LOCAL_NAMES.includes(r.name), `${r.name}: a local group only for a local tool`);
assert.deepEqual(SERVER_NAMES, ROWS.filter((r) => r.kind === 'server').map((r) => r.name));
// the phrases answered by code with no tool and no meaning key have action rows of their own (the owner, 2026-12-03)
assert.deepEqual(ROWS.filter((r) => r.kind === 'action' && !r.meaning).map((r) => r.name), [...PHRASE_ACTIONS]);
assert.equal(ROWS.length, 51);
// the check: a tool with no row, a row with no tool
assert.deepEqual(check({ claude: [...ROWS.filter((r) => r.kind === 'tool').map((r) => r.name), 'new_tool'] }).missing, ['new_tool'], 'a tool with no row');
assert.deepEqual(check({ claude: ROWS.filter((r) => r.kind === 'tool' && r.name !== 'draw').map((r) => r.name) }).extra, ['draw'], 'a row with no tool');

// the use counts: rows only, numbers and a day, never an argument or a word
let use = countUse(undefined, ['open', 'open', 'show_day'], 'model', '2026-12-03');
use = countUse(use, ['open_mission_control'], 'code', '2026-12-04');
use = countUse(use, ['made_up', 'mcp__gg__open', 'Call the clinic'], 'model', '2026-12-04');
assert.deepEqual(use, { open: { model: 2, code: 0, last: '2026-12-03' }, show_day: { model: 1, code: 0, last: '2026-12-03' }, open_mission_control: { model: 0, code: 1, last: '2026-12-04' } });
assert.deepEqual(countUse({ open: { model: 'x', code: -2, last: 'yesterday', text: 'secret' }, other: { model: 4 } }, [], 'model', null), { open: { model: 0, code: 0, last: null } }, 'what was kept is cleaned');

// the sizes: as sent (name, description, argument schema); characters ÷ 4
const t = { name: 'open', description: 'Opens an app.', parameters: z.object({ target: z.string() }) };
assert.equal(claudeChars(t), JSON.stringify({ name: 'open', description: 'Opens an app.', input_schema: resolveToolSchema(t) }).length, 'as the bridge and the API send it');
assert.match(JSON.stringify(resolveToolSchema(t)), /"target"/);
assert.equal(localChars(LITE_TOOLS[0]), JSON.stringify(LITE_TOOLS[0]).length);
assert.equal(tokensOf(401), 100);
const snap = toolsSnapshot({ sizes: measureTools([t]), toolUse: use, wordings: [{ words: 'bring up the board', action: 'missionOpen' }] });
const open = snap.rows.find((r) => r.name === 'open'), mc = snap.rows.find((r) => r.name === 'open_mission_control');
assert.deepEqual([open.claude, open.local, open.model, open.last, open.claudeTokens], [true, true, 2, '2026-12-03', tokensOf(claudeChars(t))]);
assert.deepEqual([mc.claude, mc.code, mc.wordings], [false, 1, ['bring up the board']]);
assert.deepEqual(snap.claude, { tools: 1, tokens: tokensOf(claudeChars(t)) });
assert.deepEqual(snap.local, { tools: 14, tokens: tokensOf(LITE_TOOLS.reduce((a, d) => a + localChars(d), 0)) });

// the phrases' counts (the owner, 2026-12-03): each where code takes it; the stand-down phrase only, not the key, the
// control or the tool; the Tools page says where a wording is forgotten (guarantee 11: Forget stays on Settings)
{
  const side = fs.readFileSync(`${SIDECAR}/sidekick.mjs`, 'utf8'), mission = fs.readFileSync(`${SIDECAR}/mission.mjs`, 'utf8');
  assert.match(side, /logLine\('done_by_code', [^\n]*\n\s*codeUsed\('update_commitment'\);/);
  assert.match(side, /async function findAsked\(q\) \{\n\s*foundDrop\(\);\n\s*codeUsed\('find'\);/);
  assert.match(side, /if \(by === 'phrase' \|\| by === 'typed'\) codeUsed\('stand_down'\);/);
  assert.match(side, /if \(!ask \|\| !company\.enabled\(\)\) return false;\n\s*codeUsed\('company'\);/);
  assert.match(side, /if \(pa\?\.mode \|\| pa\?\.back\) codeUsed\('private_mode'\);/);
  assert.equal((side.match(/codeUsed\('/g) ?? []).length, 5);
  assert.match(mission, /lead: `[^`]*\$\{FORGET_WHERE\}`/);
  assert.doesNotMatch(mission.slice(mission.indexOf('function toolsPage'), mission.indexOf('function toolsPage') + 4000).split('\n}\n')[0], /wording_forget/, 'no Forget on the Tools page');
}

// nothing here changes what is sent: catalogue.mjs is imported only by the sidecar for the counts and Mission Control,
// and the tools sent are made before it is read
const side = fs.readFileSync(`${SIDECAR}/sidekick.mjs`, 'utf8');
assert.deepEqual(side.match(/[^\n]*from '\.\/catalogue\.mjs'[^\n]*/g).length, 1);
assert.doesNotMatch(fs.readFileSync(`${SIDECAR}/lite.mjs`, 'utf8') + fs.readFileSync(`${SIDECAR}/localroute.mjs`, 'utf8'), /catalogue/, 'the local route doesn\'t read it');
console.log('the tool catalogue: passed');
