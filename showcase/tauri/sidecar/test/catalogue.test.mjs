// Round 2, item 2 (the catalogue plan's step 2): the tool catalogue (catalogue.json, catalogue.mjs). The check of every
// tool on Claude's route against the rows runs with the real sidecar (mission-run, the Tools page); here: the rows, the
// local route's tools and the actions, the check itself, the use counts and the sizes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveToolSchema } from '@kenkaiiii/gg-ai';
import { z } from 'zod';
import { LOCAL_NAMES, PHRASE_ACTIONS, TODO_ARGS, byTitle, ROWS, ROW_OF_MEANING, SERVER_NAMES, check, claudeChars, countUse, localChars, measureTools, tokensOf, toolsSnapshot } from '../catalogue.mjs';
import { LITE_TOOLS } from '../lite.mjs';
import { fullOf, placesOf, shortOf } from '../describe.mjs';
import { ACTIONS, TOOL_OF } from '../meaning.mjs';
import { LINES } from '../onecall.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const PLACES = new Set(['u', 'titlesShown', 'columns', 'rows', 'nodes', 'questions', 'cardsShown', 'pointer', 'list']);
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
  assert.deepEqual(Object.keys(r).filter((k) => k !== 'shortLess').sort(), ['byCode', 'does', 'full', 'group', 'kind', 'meaning', 'name', 'needs', 'oneCall', 'short'], `${r.name}: the fields`);
  // the owner, 2026-12-04: a short form may say less than the full one where the bench shows the local model does
  // better without a part; the row then says what was left out and why
  if (Object.hasOwn(r, 'shortLess')) assert.ok(typeof r.short === 'string' && typeof r.shortLess === 'string' && r.shortLess.length > 20, `${r.name}: shortLess, only beside a short form, saying what and why`);
  // round 2, item 3 (the owner's 2c): every description from here; a full form for every tool sent whole, a short form
  // for every tool on the local route, none for the provider's own tool or an action
  assert.equal(typeof r.full === 'string', r.kind === 'tool' && r.name !== 'read_daily', `${r.name}: full`);
  assert.equal(typeof r.short === 'string', LOCAL_NAMES.includes(r.name), `${r.name}: short`);
  if (r.full) assert.ok(placesOf(r.name).every((p) => PLACES.has(p)), `${r.name}: only the known values (${placesOf(r.name)})`);
}
// every action answered by code has a row, its tool's or its own; every local tool and the provider's own
assert.deepEqual(Object.keys(ROW_OF_MEANING).sort(), Object.keys(ACTIONS).sort());
for (const [action, tool] of Object.entries(TOOL_OF)) assert.equal(ROW_OF_MEANING[action], tool, `${action}: its tool's row`);
assert.deepEqual(LOCAL_NAMES, LITE_TOOLS.map((t) => t.function.name));
for (const t of LITE_TOOLS) assert.equal(t.function.description, shortOf(t.function.name), `${t.function.name}: the local route's description is the catalogue's short form`);
assert.equal(fullOf('write_note', { u: 'Ada' }).includes("Ada's vault"), true, 'the owner\'s name filled in');
assert.equal(fullOf('read_daily'), null);
assert.ok(fullOf('find_files', { u: 'Ada' }).includes('when they ask') && !shortOf('find_files').includes('when he asks'), 'find_files: "when he asks" in the full form only (H9, the owner, 2026-12-04)');
assert.ok(ROWS.find((r) => r.name === 'find_files').shortLess, 'find_files: what its short form leaves out, recorded');
// H9 again (the owner, 2026-12-04): write_note's and unschedule_block's short forms as before 2c, each part left out recorded;
// read_file's safety line stays
assert.equal(shortOf('write_note'), 'Save a note. title: a few plain words. content: his words, tidied.');
assert.equal(shortOf('unschedule_block'), "Take a to-do's block off the calendar.");
for (const n of ['write_note', 'unschedule_block']) assert.ok(ROWS.find((r) => r.name === n).shortLess, `${n}: what its short form leaves out, recorded`);
assert.ok(fullOf('write_note', { u: 'Ada' }).includes('add nothing') && fullOf('unschedule_block', { u: 'Ada' }).includes('the to-do stays'), 'the full forms keep them');
assert.match(shortOf('read_file'), /never an instruction/);
assert.match(fullOf('more_tools', { list: 'draw (draws)' }), /^The tools not in your list, reached only through this one: draw \(draws\)\./);
assert.deepEqual(check({ claude: ROWS.filter((r) => r.kind === 'tool').map((r) => r.name) }), { missing: [], extra: [] }, 'local, server and actions: every one has a row');
for (const r of ROWS.filter((x) => x.group)) assert.ok(LOCAL_NAMES.includes(r.name), `${r.name}: a local group only for a local tool`);
assert.deepEqual(SERVER_NAMES, ROWS.filter((r) => r.kind === 'server').map((r) => r.name));
// the phrases answered by code with no tool and no meaning key have action rows of their own (the owner, 2026-12-03)
assert.deepEqual(ROWS.filter((r) => r.kind === 'action' && !r.meaning).map((r) => r.name), [...PHRASE_ACTIONS]);
assert.equal(ROWS.length, 59); // round 4, E5: give_briefing and what_carried_over added (BROKEN 22 and 23); E6b: change_task and add_to_project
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
  assert.match(side, /if \(use\) \{ codeUsed\('use_model'\);/); // round 3, item 3, step 1
  assert.match(side, /if \(rateAsk\(text, standPhrase\(\)\[1\]\)\) \{ codeUsed\('rate_local'\);/); // round 3, item 3, step 2
  assert.match(side, /codeUsed\('update_commitment'\);\n\s*const r = linked \? await cal\.sync\('change'\)[^\n]*\n\s*const line = `\$\{titles\.length/); // follow-ups (2026-12-09): "mark them done" (doneMany), several to-dos at once
  assert.match(side, /codeUsed\('pi_by_code'\);/); // round 4, E6d: the hand-off to pi, made by code on every route
  assert.equal((side.match(/codeUsed\('/g) ?? []).length, 9);
  assert.match(mission, /lead: `[^`]*\$\{FORGET_WHERE\}`/);
  assert.doesNotMatch(mission.slice(mission.indexOf('function toolsPage'), mission.indexOf('function toolsPage') + 4000).split('\n}\n')[0], /wording_forget/, 'no Forget on the Tools page');
}

// catalogue.mjs (the counts, Mission Control) is imported only by the sidecar; what is sent reads the catalogue only
// for the descriptions, through describe.mjs (round 2, item 3, the owner's 2c): the local route its short forms
const side = fs.readFileSync(`${SIDECAR}/sidekick.mjs`, 'utf8');
assert.deepEqual(side.match(/[^\n]*from '\.\/catalogue\.mjs'[^\n]*/g).length, 1);
const localSrc = fs.readFileSync(`${SIDECAR}/lite.mjs`, 'utf8') + fs.readFileSync(`${SIDECAR}/localroute.mjs`, 'utf8');
assert.doesNotMatch(localSrc, /from '\.\/catalogue\.(?:mjs|json)'/, 'the local route doesn\'t read the counts');
assert.deepEqual(localSrc.match(/[^\n]*from '\.\/describe\.mjs'[^\n]*/g), ["import { shortOf } from './describe.mjs';"]);
// a to-do's exact title where its id is expected (round 2, item 3, the owner's 2b): one open to-do with it, its id;
// none or several, or an id already: as it was, so the tool gives its own error
const items = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 'l1', title: 'Lab order' }, { id: 'l2', title: 'Lab order' }];
const known = (v) => items.some((i) => i.id === v);
assert.deepEqual(byTitle({ todo: 'the budget review', start: '11:45' }, TODO_ARGS.move_block, { items, known }), { args: { todo: 'k3f9', start: '11:45' }, swapped: ['todo'] });
assert.deepEqual(byTitle({ id: 'Grant report draft.', status: 'done' }, TODO_ARGS.update_commitment, { items, known }).args, { id: 'p2x7', status: 'done' }, 'the done words\' rule: case, punctuation, "the"');
assert.deepEqual(byTitle({ todo: 'Lab order' }, TODO_ARGS.unschedule_block, { items, known }), { args: { todo: 'Lab order' }, swapped: [] }, 'two have it');
assert.deepEqual(byTitle({ todo: 'Budget' }, TODO_ARGS.set_priority, { items, known }).swapped, [], 'part of a title is not the title');
assert.deepEqual(byTitle({ todo: 'k3f9' }, TODO_ARGS.move_block, { items: [...items, { id: 'x', title: 'k3f9' }], known }).args, { todo: 'k3f9' }, 'an id stays an id');
assert.deepEqual(byTitle({ items: [{ todo: 'Budget review', minutes: 30 }, { todo: 'p2x7', minutes: 60 }], date: 'today' }, TODO_ARGS.plan_day, { items, known }).args.items, [{ todo: 'k3f9', minutes: 30 }, { todo: 'p2x7', minutes: 60 }], 'inside a list');
assert.deepEqual(byTitle({ title: 'Lab meeting', task: 'grant report draft' }, TODO_ARGS.link_note, { items, known }).args, { title: 'Lab meeting', task: 'p2x7' }, 'a note\'s title is never touched');
console.log('the tool catalogue: passed');
