// Round 2, item 3 (the owner, 2026-12-03, 2a): every tool that takes a to-do says in its own description what it takes,
// without leaning on another tool's wording. Fails when a tool's description (the catalogue's full form, what Claude's
// route sends) names a to-do argument without saying it is the to-do's id, and when a tool has a to-do argument that
// TODO_ARGS doesn't list. The tools are made here with stand-ins (tools.mjs, calendar.mjs, notes.mjs), nothing started.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { TODO_ARGS, todoArgProblems } from '../catalogue.mjs';
import { fullOf } from '../describe.mjs';
import { createTools } from '../tools.mjs';
import { createCalendar } from '../calendar.mjs';
import { createNotes } from '../notes.mjs';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'todoargs-'));
const noop = async () => {};
const todos = { all: async () => [], get: async () => null, add: noop, update: noop };
const tools = [
  ...createTools({ allowActions: false, ui: () => {}, ask: async () => false, openUrl: noop, onCommitments: noop, showList: noop, fmtWhen: String, commitmentsText: () => '', userName: 'Test' }).tools,
  ...createCalendar({ home, todos, port: 1, tokenFile: path.join(home, 'none') }).tools,
  ...createNotes({ home, userName: 'Test' }).tools,
];
// Named task but not a to-do: a drawing's hand-off mark carries a task for pi, in words.
const NOT_TODO = { draw: ['beats[].marks[].task'] };
const VALUES = { u: 'Test', titlesShown: 10, columns: 6, rows: 12, nodes: 16, questions: 6, cardsShown: 4, pointer: '' };

/** The paths of the arguments named todo or task in a JSON schema ("items[].todo" inside an array of objects). */
function todoPaths(schema, at = '') {
  const out = [];
  for (const [k, v] of Object.entries(schema?.properties ?? {})) {
    const p = at ? `${at}.${k}` : k;
    if (k === 'todo' || k === 'task') out.push(p);
    if (v?.type === 'object') out.push(...todoPaths(v, p));
    if (v?.type === 'array' && v.items?.type === 'object') out.push(...todoPaths(v.items, `${p}[]`));
  }
  return out;
}

// every to-do argument of every tool sent is listed (update_commitment's id is the one named otherwise)
let seen = 0;
for (const t of tools) {
  if (!fullOf(t.name)) continue;
  const schema = z.toJSONSchema(t.parameters, { io: 'input', unrepresentable: 'any' });
  const want = (TODO_ARGS[t.name] ?? []).filter((a) => a !== 'id');
  assert.deepEqual(todoPaths(schema).filter((p) => !(NOT_TODO[t.name] ?? []).includes(p)).sort(), [...want].sort(), `${t.name}: its to-do arguments are in TODO_ARGS`);
  if (TODO_ARGS[t.name]?.includes('id')) assert.ok(schema.properties?.id, `${t.name}: has id`);
  seen++;
}
assert.ok(seen >= 25, `the tools checked (${seen})`);
for (const name of Object.keys(TODO_ARGS)) assert.ok(tools.some((t) => t.name === name), `${name}: made here`);

// each says, itself, that the argument is the to-do's id, and leans on no other tool's wording
for (const [name, args] of Object.entries(TODO_ARGS)) assert.deepEqual(todoArgProblems(fullOf(name, VALUES), args), [], name);
// the rule fails as it should: the descriptions before (move_block's leaned on schedule_block's, and none said what todo was)
assert.deepEqual(todoArgProblems('Move a to-do\'s block to another day or time. date, start, end: as in schedule_block (the day as they said it).', ['todo']), ['todo: not said to be the to-do\'s id', 'leans on another tool\'s wording ("as in schedule_block")']);
assert.deepEqual(todoArgProblems('The notes about a to-do. task: its id.', ['task']), ['task: not said to be the to-do\'s id']);
assert.deepEqual(todoArgProblems('Plan a day: the to-dos, each with how long it takes.', ['items[].todo']), ['items[].todo: not said to be the to-do\'s id']);

fs.rmSync(home, { recursive: true, force: true });
console.log('to-do arguments in the descriptions: passed');
process.exit(0);
