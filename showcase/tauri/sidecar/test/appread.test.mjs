// Round 4, E3 (the owner, 2026-12-13): what Ladoa reads of Super Productivity, by code, on every route — the inbox,
// the Eisenhower matrix as the app itself sorts it, the projects and their tasks, the tags, and the boards (which its
// API does not give). Written before the code. Made-up tasks only.
import assert from 'node:assert/strict';
import { APP_READS, BOARDS_NOT_GIVEN, appLine, inboxOf, matrixOf, projectsOf, safeTask, tagsOf, taskTitles } from '../appread.mjs';

const TAGS = [
  { id: 'TODAY', title: 'Today', taskIds: ['t2'] },
  { id: 'EM_URGENT', title: 'Urgent', taskIds: ['t2', 't1'] },
  { id: 'EM_IMPORTANT', title: 'Important', taskIds: ['t1', 't3'] },
  { id: 'lab', title: 'Lab', taskIds: ['t3'] },
];
const PROJECTS = [
  { id: 'INBOX_PROJECT', title: 'Inbox', taskIds: ['t4'], backlogTaskIds: [] },
  { id: 'thesis', title: 'Thesis', taskIds: ['t1', 't3'], backlogTaskIds: ['t5'] },
];
const TASKS = [
  { id: 't1', title: 'Grant report draft', isDone: false, projectId: 'thesis', tagIds: ['EM_URGENT', 'EM_IMPORTANT'], notes: 'a private note', attachments: [{ path: '/secret' }], timeEstimate: 3_600_000 },
  { id: 't2', title: 'Budget review', isDone: false, projectId: 'thesis', tagIds: ['TODAY', 'EM_URGENT'] },
  { id: 't3', title: 'Thesis chapter 2', isDone: false, projectId: 'thesis', tagIds: ['EM_IMPORTANT', 'lab'] },
  { id: 't4', title: 'Ring the lab about the freezer', isDone: false, projectId: 'INBOX_PROJECT', tagIds: [] },
  { id: 't5', title: 'Read the new paper', isDone: false, projectId: 'thesis', tagIds: [] },
  { id: 't6', title: 'Old thing', isDone: true, projectId: 'INBOX_PROJECT', tagIds: [] },
  { id: 't7', title: 'A sub-task', isDone: false, parentId: 't1', projectId: 'thesis', tagIds: [] },
];

// ---- only the fields Ladoa keeps: no notes, no attachments, no sub-task tree
{
  const t = safeTask(TASKS[0]);
  assert.deepEqual(Object.keys(t).sort(), ['done', 'id', 'important', 'minutes', 'project', 'tags', 'title', 'urgent']);
  assert.equal(t.title, 'Grant report draft'); assert.equal(t.urgent, true); assert.equal(t.important, true);
  assert.equal(JSON.stringify(t).includes('secret'), false, 'an attachment never leaves the app');
  assert.equal(JSON.stringify(t).includes('private note'), false, 'a task\'s notes never leave the app');
}

// ---- the inbox: the open tasks of the app's own inbox project, sub-tasks and done ones aside
{
  const inbox = inboxOf(TASKS, PROJECTS);
  assert.deepEqual(taskTitles(inbox), ['Ring the lab about the freezer']);
  assert.equal(appLine('inbox', { inbox }), 'One task in your inbox: Ring the lab about the freezer.'); // BROKEN M20: worded to be heard
  assert.equal(appLine('inbox', { inbox: [] }), 'Your inbox is empty.');
}

// ---- the matrix: the app's own two tags, in the order the app keeps them, not Ladoa's marks
{
  const m = matrixOf(TASKS, TAGS);
  assert.deepEqual(taskTitles(m.urgentImportant), ['Grant report draft']);
  assert.deepEqual(taskTitles(m.urgentNotImportant), ['Budget review']);
  assert.deepEqual(taskTitles(m.importantNotUrgent), ['Thesis chapter 2']);
  assert.deepEqual(taskTitles(m.neither).sort(), ['Read the new paper', 'Ring the lab about the freezer'], 'a sub-task is not a card of its own');
  assert.equal(m.source, 'Super Productivity', 'the app is the one source: its EM tags, read now');
  assert.match(appLine('matrix', { matrix: m }), /Urgent and important: 1/);
  // the app's own order inside a quadrant is kept (its tag's task order), never sorted by title here
  const both = [TASKS[0], { ...TASKS[1], tagIds: ['EM_URGENT', 'EM_IMPORTANT'] }];
  const two = matrixOf(both, [{ id: 'EM_URGENT', taskIds: ['t2', 't1'] }, { id: 'EM_IMPORTANT', taskIds: ['t1', 't2'] }]);
  assert.deepEqual(taskTitles(two.urgentImportant), ['Budget review', 'Grant report draft']);
}

// ---- the projects and their tasks, and the backlog kept apart
{
  const p = projectsOf(PROJECTS, TASKS);
  const thesis = p.find((x) => x.title === 'Thesis');
  assert.deepEqual(taskTitles(thesis.tasks), ['Grant report draft', 'Thesis chapter 2', 'Budget review'], "the app's own order first, then the rest of its tasks");
  assert.deepEqual(taskTitles(thesis.backlog), ['Read the new paper']);
  assert.match(appLine('projects', { projects: p }), /Thesis with 3\b/);
  assert.equal(appLine('project', { project: thesis }), 'Thesis has 3 open: Grant report draft, Thesis chapter 2 and Budget review. One more is in its backlog.');
  assert.equal(appLine('project', { project: null, name: 'Teaching' }), 'There is no project called "Teaching" in Super Productivity.');
}

// ---- the tags, the two matrix tags and Today named as the app's own
{
  const t = tagsOf(TAGS, TASKS);
  assert.deepEqual(t.map((x) => x.title), ['Today', 'Urgent', 'Important', 'Lab']);
  assert.equal(t.find((x) => x.id === 'lab').open, 1);
  assert.match(appLine('tags', { tags: t }), /\bLab\b/);
}

// ---- the boards: its API gives none, and that is said plainly, never guessed at
{
  assert.match(BOARDS_NOT_GIVEN, /board/i);
  assert.equal(appLine('boards', {}), BOARDS_NOT_GIVEN);
  assert.ok(!/\b(?:probably|might|I think)\b/i.test(BOARDS_NOT_GIVEN), 'plainly, with no guess');
}

// ---- BROKEN M20 (replies step 3): every line reads as speech: no counts in brackets, no technical words, a list with its
// "and", one of a thing worded as one
{
  const T = (title, open) => ({ title, open }), P = (title, n, backlog = 0) => ({ title, tasks: Array.from({ length: n }, (_, i) => ({ title: `Task ${i + 1}` })), backlog: Array(backlog).fill({ title: 'Later' }) }), I = (...t) => t.map((title) => ({ title }));
  for (const [line, want] of [
    [appLine('tags', { tags: [T('Today', 0), T('Urgent', 2), T('Important', 2), T('Finance', 0)] }), 'Urgent is on 2 tasks, Important on 2, Today and Finance on none.'],
    [appLine('tags', { tags: [T('Urgent', 1), T('Lab', 3)] }), 'Urgent is on 1 task and Lab on 3.'],
    [appLine('tags', { tags: [T('Lab', 1)] }), 'Lab is on 1 task.'],
    [appLine('tags', { tags: [T('Today', 0), T('Lab', 0)] }), 'You have 2 tags, Today and Lab, on no open task.'],
    [appLine('tags', { tags: [T('Lab', 0)] }), 'You have one tag, Lab, on no open task.'],
    [appLine('tags', { tags: 'ABCDEFGH'.split('').map((x) => T(x, 1)) }), 'A is on 1 task, B on 1, C on 1, D on 1, E on 1, F on 1 and 2 more tags are in use.'],
    [appLine('projects', { projects: [P('Inbox', 1), P('Thesis', 3), P('Reading', 1)] }), 'You have 3 projects: Inbox with 1 open task, Thesis with 3 and Reading with 1.'],
    [appLine('projects', { projects: [P('Inbox', 2), P('Teaching', 0)] }), 'You have 2 projects: Inbox with 2 open tasks and Teaching with none.'],
    [appLine('projects', { projects: [P('Teaching', 0)] }), 'You have one project: Teaching with no open task.'],
    [appLine('project', { project: P('Reading', 1) }), 'Reading has one open: Task 1.'],
    [appLine('project', { project: P('Reading', 2) }), 'Reading has 2 open: Task 1 and Task 2.'],
    [appLine('project', { project: P('Reading', 8, 2) }), 'Reading has 8 open: Task 1, Task 2, Task 3, Task 4, Task 5, Task 6 and 2 more. 2 more are in its backlog.'],
    [appLine('project', { project: P('Reading', 0) }), 'Reading has nothing open.'],
    [appLine('project', { project: P('Reading', 0, 1) }), 'Reading has nothing open. One is in its backlog.'],
    [appLine('inbox', { inbox: I('Ring the lab', 'Order the slides', 'Post the form') }), '3 tasks in your inbox: Ring the lab, Order the slides and Post the form.'],
    [BOARDS_NOT_GIVEN, "Super Productivity doesn't let other apps read its boards."],
  ]) { assert.equal(line, want); assert.doesNotMatch(line, /\(\d+\)|\bAPI\b|\broutes?\b/); }
}

// ---- what a read may ask for, as the tool and the bench take it
{
  assert.deepEqual([...APP_READS], ['inbox', 'matrix', 'projects', 'project', 'tags', 'boards']);
}
console.log('what is read of Super Productivity, by code: passed');
