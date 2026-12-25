// Round 4, E6b (the owner's yes to guarantee 1's new wording, 2026-12-17): a task's tags and the project it is in,
// changed by code on every route. Written before the code. Made-up tasks, tags and projects only.
//
// What is checked here:
//   1. the words he can use, on every route (checks.mjs: taskAsked, decideAction, BY_CODE_ALONE);
//   2. a tag or a project name that matches none in the app: he is told, the nearest one or two are a question,
//      and nothing is written without his yes (appread.mjs: nearestNames, noSuchName);
//   3. the line he hears after a change names what was there before it (taggedLine, projectedLine);
//   4. a task that is in Super Productivity but not on the to-do list: he is told, and it is offered (notLinked);
//   5. nothing here ever makes or deletes a tag or a project.
import assert from 'node:assert/strict';
import { ALREADY_IN, ALREADY_TAGGED, NOT_BROUGHT, NOT_TAGGED, addedLine, apart, exactName, hadTags, nearestNames, neitherThere, noSuchName, noSuchTask, notLinked, projectedLine, taggedLine, wasIn } from '../appread.mjs';
import { DECIDED, decideAction, taskAsked } from '../checks.mjs';
import { BY_CODE_ALONE, codeRequest, createLiteRunner } from '../lite.mjs';

const ITEMS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
const decide = (said) => decideAction(said, { items: ITEMS, now: new Date(2026, 10, 25, 14, 5).getTime(), name: 'Jarvis' });

// ---- 1. the words: a tag put on
for (const [said, tag, todo] of [
  ['Tag the budget review as finance.', 'finance', 'budget review'],
  ['Tag Thesis chapter 2 with important.', 'important', 'Thesis chapter 2'],
  ['Add the tag finance to the grant report draft.', 'finance', 'grant report draft'],
  ['Put the tag today on the budget review.', 'today', 'budget review'],
]) {
  const a = taskAsked(said);
  assert.equal(a?.what, 'tagon', said);
  assert.equal(a.tag.toLowerCase(), tag, `${said}: the tag`);
  assert.equal(a.todo.toLowerCase(), todo.toLowerCase(), `${said}: the task`);
  const d = decide(said);
  assert.equal(d?.action, 'tagon', `${said}: decided`);
  assert.equal(d.tool, 'change_task');
}

// ---- 1. the words: a tag taken off (the tag itself stays in the app; only this task loses it)
for (const [said, tag, todo] of [
  ['Take the tag urgent off the budget review.', 'urgent', 'budget review'],
  ['Remove the tag important from Thesis chapter 2.', 'important', 'Thesis chapter 2'],
  ['Untag the grant report draft as urgent.', 'urgent', 'grant report draft'],
]) {
  const a = taskAsked(said);
  assert.equal(a?.what, 'tagoff', said);
  assert.equal(a.tag.toLowerCase(), tag, `${said}: the tag`);
  assert.equal(a.todo.toLowerCase(), todo.toLowerCase(), `${said}: the task`);
  assert.equal(decide(said)?.action, 'tagoff', `${said}: decided`);
}

// ---- 1. the words: a task put in a project, and a new to-do made in one
for (const [said, project] of [['Put the budget review in my reading project.', 'reading'], ['Move Thesis chapter 2 to my thesis project.', 'thesis'], ['File the grant report draft under the reading project.', 'reading']]) {
  const a = taskAsked(said);
  assert.equal(a?.what, 'inproject', said);
  assert.equal(a.project.toLowerCase(), project, `${said}: the project`);
  assert.equal(decide(said)?.action, 'inproject', `${said}: decided`);
}
{
  const a = taskAsked('Add a to-do to my thesis project: book the confocal.');
  assert.equal(a?.what, 'projecttodo');
  assert.equal(a.project.toLowerCase(), 'thesis');
  assert.equal(a.text, 'Book the confocal');
  const d = decide('Add a to-do to my thesis project: book the confocal.');
  assert.equal(d?.action, 'projecttodo', 'a to-do for a project is not the plain "add a to-do" row');
  assert.equal(d.tool, 'add_to_project');
}

// ---- 1. the four actions are code's own, on every route
for (const a of ['tagon', 'tagoff', 'inproject', 'projecttodo']) assert.ok(BY_CODE_ALONE.includes(a), `${a}: done by code alone`);
for (const a of ['tagon', 'tagoff', 'inproject', 'projecttodo']) assert.ok(DECIDED.some((r) => r.action === a), `${a}: a row of its own`);

// ---- 1. what is not one of these: the old rows still decide
assert.equal(taskAsked('Mark the budget review as done.'), null, '"as done" is the done words, not a tag');
assert.equal(decide('Mark the budget review as done.')?.action, 'mark');
assert.equal(decide('Add a to-do: finish the slides.')?.action, 'todo', 'a plain new to-do is unchanged');
assert.equal(decide('Take the budget review off the calendar.')?.action, 'unbook', 'a block is not a tag');
assert.equal(taskAsked('What tags do I use in Super Productivity?'), null, 'a question is a read, not a change');
assert.equal(taskAsked('My tags are a mess at the moment.'), null, 'a remark changes nothing');
assert.equal(taskAsked("Don't tag anything for now."), null, 'a refusal changes nothing');

// ---- 2. a name that matches none in the app: the nearest one or two, as a question, and nothing written
const TAGS = ['Urgent', 'Important', 'Today', 'Finance', 'Fieldwork'];
const PROJECTS = ['Thesis', 'Reading'];
assert.deepEqual(nearestNames('finanace', TAGS), ['Finance'], 'one letter out');
assert.deepEqual(nearestNames('finance', TAGS), [], 'an exact name is not a near one');
assert.equal(exactName('FINANCE', TAGS), 'Finance', 'capitals aside');
assert.ok(nearestNames('fiance', TAGS).length >= 1 && nearestNames('fiance', TAGS).length <= 2, 'at most two are offered');
assert.deepEqual(nearestNames('zzzzzzzz', TAGS), [], 'nothing near: nothing is offered');
assert.equal(apart('finance', 'Finance'), 0);
{
  const one = noSuchName('tag', 'finanace', TAGS);
  assert.match(one.line, /^There is no tag called "finanace" in Super Productivity\. Did you mean "Finance"\?$/);
  const none = noSuchName('tag', 'zzzzzzzz', TAGS);
  assert.deepEqual(none.near, []);
  assert.match(none.line, /nothing close to it\. I don't make tags, so nothing was changed\.$/);
  const proj = noSuchName('project', 'readng', PROJECTS);
  assert.match(proj.line, /^There is no project called "readng" in Super Productivity\. Did you mean "Reading"\?$/);
  // two near ones are both named, in one question
  const two = noSuchName('tag', 'fin', ['Finance', 'Final', 'Reading']);
  assert.equal(two.near.length, 2);
  assert.match(two.line, /Did you mean "[^"]+" or "[^"]+"\?$/);
}

// ---- 3. the line after a change names what was there before it
assert.equal(taggedLine({ title: 'Budget review', tag: 'urgent', before: ['finance'] }), 'Tagged "Budget review" as urgent. It had: finance.');
assert.equal(taggedLine({ title: 'Budget review', tag: 'urgent', before: [] }), 'Tagged "Budget review" as urgent. It had no tags.');
assert.equal(taggedLine({ title: 'Budget review', tag: 'urgent', off: true, before: ['urgent', 'finance'] }), 'Took urgent off "Budget review". It had: urgent, finance.');
assert.equal(projectedLine({ title: 'Budget review', project: 'Thesis', before: 'Reading' }), '"Budget review" is in Thesis now. It was in Reading.');
assert.equal(projectedLine({ title: 'Budget review', project: 'Thesis', before: '' }), '"Budget review" is in Thesis now. It was in no project.');
assert.equal(hadTags([]), 'It had no tags.');
assert.equal(wasIn(''), 'It was in no project.');
assert.match(addedLine({ title: 'Book the confocal', project: 'Thesis' }), /^Added "Book the confocal" to Thesis\./);
assert.match(ALREADY_TAGGED({ title: 'Budget review', tag: 'urgent', before: ['urgent'] }), /already tagged urgent\. It had: urgent\. Nothing was changed\.$/);
assert.match(NOT_TAGGED({ title: 'Budget review', tag: 'lab', before: ['urgent'] }), /isn't tagged lab\. It had: urgent\. Nothing was changed\.$/);
assert.match(ALREADY_IN({ title: 'Budget review', project: 'Thesis' }), /already in Thesis\. Nothing was changed\.$/);
assert.match(noSuchTask('the freezer log'), /^I can't find a to-do or a task called "the freezer log"\. Nothing was changed\.$/);

// ---- 4. a task in the app that is not on the to-do list: said, and offered, before anything is written
assert.match(notLinked('Read the new paper'), /^"Read the new paper" is a task in Super Productivity, but it isn't on my to-do list, so I haven't touched it\. Shall I bring it in\?$/);
assert.match(NOT_BROUGHT, /nothing was changed\.$/);

// ---- 5. none of these lines ever says a tag or a project was made or deleted
for (const line of [
  taggedLine({ title: 'A', tag: 'b', before: [] }),
  projectedLine({ title: 'A', project: 'B', before: '' }),
  addedLine({ title: 'A', project: 'B' }),
  noSuchName('tag', 'x', TAGS).line,
  noSuchName('tag', 'zzzzzzzz', TAGS).line,
  notLinked('A'),
]) assert.doesNotMatch(line, /\b(?:deleted|removed the tag from the app|created a new tag|made a new project)\b/i, line);

// ---- the same on all three routes: codeRequest is the one path Claude's route (codeDid), the local route and
// Venice's (liteRequest) take, so what it calls here is what each of them calls. No model is asked.
{
  const seen = [];
  const RESULTS = {
    change_task: (a) => (a.off ? `Took ${a.tag} off "${a.todo}". It had: ${a.tag}, Finance.` : a.project ? `"${a.todo}" is in ${a.project} now. It was in no project.` : `Tagged "${a.todo}" as ${a.tag}. It had: Finance.`),
    add_to_project: (a) => `Added "${a.text}" to ${a.project}. It is on my to-do list too.`,
  };
  const tool = (n) => (RESULTS[n] ? { execute: async (a) => { seen.push({ n, a }); return RESULTS[n](a); } } : null);
  const ask = async (said) => {
    seen.length = 0;
    const run = createLiteRunner({ tool, todos: async () => ITEMS, readDaily: async () => '', said: () => said, now: () => new Date(2026, 10, 25, 14, 5).getTime() });
    const out = await codeRequest({ said, run, now: new Date(2026, 10, 25, 14, 5).getTime(), items: ITEMS, persona: 'Jarvis' });
    return { out, call: seen[0] };
  };
  let r = await ask('Tag the budget review as finance.');
  assert.equal(r.out?.by, 'code', 'no model is asked');
  assert.equal(r.call.n, 'change_task');
  assert.equal(r.call.a.tag.toLowerCase(), 'finance');
  assert.equal(r.call.a.off, undefined);
  assert.match(r.out.reply, /^Tagged .* It had: Finance\.$/, 'the line he hears names what was there before');

  r = await ask('Take the tag urgent off the budget review.');
  assert.equal(r.call.n, 'change_task');
  assert.equal(r.call.a.off, true);

  r = await ask('Put the budget review in my reading project.');
  assert.equal(r.call.n, 'change_task');
  assert.equal(r.call.a.project.toLowerCase(), 'reading');
  assert.equal(r.call.a.tag, undefined, 'a project and a tag never go in one call');

  r = await ask('Add a to-do to my thesis project: book the confocal.');
  assert.equal(r.call.n, 'add_to_project');
  assert.equal(r.call.a.project.toLowerCase(), 'thesis');
  assert.equal(r.call.a.text, 'Book the confocal');

  // BROKEN M45 (the living table, step 1): neither the task nor the tag (or project) is in the app: not a change to a task at
  // all ("Tag along with Marco."): the request goes on, as if code had read nothing; with one of them there, code's line
  const change = RESULTS.change_task;
  RESULTS.change_task = (a) => neitherThere(a.todo, a.project ? 'project' : 'tag', a.project ?? a.tag);
  for (const said of ['Tag along with Marco.', 'Put the lamp in the kitchen project.']) { r = await ask(said); assert.equal(r.call.n, 'change_task'); assert.equal(r.out, null, said); }
  RESULTS.change_task = (a) => noSuchTask(a.todo);
  r = await ask('Tag the garden party as finance.');
  assert.deepEqual([r.out?.by, r.out?.reply], ['code', 'I can\'t find a to-do or a task called "garden party". Nothing was changed.']);
  RESULTS.change_task = change;

  // a remark and a refusal: no call at all
  for (const said of ['My tags are a mess at the moment.', "Don't tag anything for now."]) {
    const q = await ask(said);
    assert.equal(q.call, undefined, said);
  }
}

console.log('tags and projects (E6b): ok');
