// Round 4, E3 (the owner, 2026-12-13): what Ladoa reads of Super Productivity, by code, on every route.
//
// The app's local REST API gives: /health, /status, /projects, /tags, /tasks (with query, projectId, tagId — "TODAY"
// among them — and includeDone), /tasks/:id, /notes, /task-repeat-cfgs, /simple-counters, /task-control/current and
// /focus. It gives no boards (kanban) and no planner: there is no route for them, so Ladoa says so and never
// guesses (BOARDS_NOT_GIVEN).
//
// One source for the matrix: the app's own two tags (SP.urgentTag, SP.importantTag), read now. Ladoa's own urgent and
// important marks are a mirror of those tags (calendar.mjs keeps the pair in step), so what is shown is what is sorted
// in Super Productivity, including tasks that are not on Ladoa's to-do list.
//
// Nothing of a task but these fields is ever kept or passed on: its notes, its attachments and its sub-task tree are
// dropped as the answer is parsed, as they are in calendar.mjs.
import { SP } from './pi.mjs';

export const INBOX = 'INBOX_PROJECT';
export const APP_READS = Object.freeze(['inbox', 'matrix', 'projects', 'project', 'tags', 'boards']);
export const BOARDS_NOT_GIVEN = "Super Productivity doesn't let other apps read its boards."; // BROKEN M20: no technical reason, read aloud

const str = (v) => String(v ?? '').trim();
const tagsIn = (t) => (Array.isArray(t?.tagIds) ? t.tagIds.filter((x) => typeof x === 'string') : []);
/** A task cut down to what Ladoa may keep: never its notes, its attachments or its sub-tasks. */
export const safeTask = (t) => ({
  id: str(t?.id), title: str(t?.title).slice(0, 200), done: !!t?.isDone, project: str(t?.projectId) || null,
  tags: tagsIn(t), urgent: tagsIn(t).includes(SP.urgentTag), important: tagsIn(t).includes(SP.importantTag),
  minutes: typeof t?.timeEstimate === 'number' && t.timeEstimate > 0 ? Math.round(t.timeEstimate / 60_000) : 0,
});
export const taskTitles = (tasks) => tasks.map((t) => t.title);
const open = (list) => list.filter((t) => t && !t.isDone && str(t.title));
const bare = (list) => open(list).filter((t) => !t.parentId);

/** The app's own inbox: the open tasks of its inbox project, sub-tasks aside. */
export const inboxOf = (tasks = [], projects = []) => {
  const id = (projects.find((p) => p?.id === INBOX) ?? { id: INBOX }).id;
  return bare(tasks).filter((t) => str(t.projectId) === id).map(safeTask);
};

/** The four quadrants, from the app's two matrix tags, each in the order the app keeps (the tag's own task order). */
export function matrixOf(tasks = [], tags = []) {
  const order = new Map();
  for (const tag of tags) if (Array.isArray(tag?.taskIds)) tag.taskIds.forEach((id, i) => { if (!order.has(str(id))) order.set(str(id), i); });
  const all = bare(tasks).map(safeTask).sort((a, b) => (order.get(a.id) ?? 1e6) - (order.get(b.id) ?? 1e6));
  const box = (u, i) => all.filter((t) => t.urgent === u && t.important === i);
  return { urgentImportant: box(true, true), importantNotUrgent: box(false, true), urgentNotImportant: box(true, false), neither: box(false, false), source: 'Super Productivity' };
}

/** The projects, each with its open tasks and its backlog, in the app's order. */
export const projectsOf = (projects = [], tasks = []) => projects.filter((p) => p && !p.isArchived && str(p.title)).map((p) => {
  const backlog = new Set((Array.isArray(p.backlogTaskIds) ? p.backlogTaskIds : []).map(str));
  const order = new Map((Array.isArray(p.taskIds) ? p.taskIds : []).map((id, i) => [str(id), i])); // the app's own order
  const mine = bare(tasks).filter((t) => str(t.projectId) === str(p.id)).map(safeTask).sort((a, b) => (order.get(a.id) ?? 1e6) - (order.get(b.id) ?? 1e6));
  return { id: str(p.id), title: str(p.title), tasks: mine.filter((t) => !backlog.has(t.id)), backlog: mine.filter((t) => backlog.has(t.id)) };
});
/** One project by the name he used (its whole title, capitals aside), or null. */
export const projectNamed = (projects, name) => projects.find((p) => p.title.toLowerCase() === str(name).toLowerCase() || p.title.toLowerCase().includes(str(name).toLowerCase())) ?? null;

/** The tags, in the app's order, each with how many open tasks carry it. */
export const tagsOf = (tags = [], tasks = []) => tags.filter((t) => t && str(t.title)).map((t) => ({
  id: str(t.id), title: str(t.title), open: bare(tasks).filter((x) => tagsIn(x).includes(str(t.id))).length,
}));

// ---- Round 4, E6b (the owner's yes of 2026-12-17): a task's tags and the project it is in, written by code.
// A tag or a project is used only when the app has it already: Ladoa creates neither, and deletes neither. A name
// that matches none is said as that, with the nearest one or two as a question; nothing is written without his yes.
const plain = (s) => str(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** How far apart two names are, letter by letter (Levenshtein). */
export function apart(a, b) {
  const x = plain(a), y = plain(b);
  if (x === y) return 0;
  let prev = [...Array(y.length + 1).keys()];
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) row.push(Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)));
    prev = row;
  }
  return prev[y.length];
}
/** The name among `names` that is exactly the one he said (capitals and punctuation aside), or null. */
export const exactName = (name, names = []) => names.find((n) => plain(n) === plain(name)) ?? null;
/** The one or two names nearest to the one he said: a name that holds his words, or one a few letters away
 *  (a third of its length, two at least). Nearest first; none when nothing is near. */
export function nearestNames(name, names = [], cap = 2) {
  const want = plain(name);
  if (!want) return [];
  const scored = names.map((n) => {
    const p = plain(n), d = apart(want, p);
    const holds = p.includes(want) || want.includes(p);
    return { name: n, d: holds ? Math.min(d, 1) : d, far: Math.max(2, Math.floor(Math.max(p.length, want.length) / 3)) };
  }).filter((x) => x.d > 0 && x.d <= x.far).sort((a, b) => a.d - b.d || a.name.localeCompare(b.name));
  return scored.slice(0, cap).map((x) => x.name);
}
/** He named a tag or a project the app doesn't have: said as that, with the nearest one or two as a question.
 *  → { line, near }: near is what the question offers (none when nothing is near, and then nothing is asked). */
export function noSuchName(kind, name, names = []) {
  const near = nearestNames(name, names);
  const head = `There is no ${kind} called "${str(name)}" in Super Productivity`;
  if (!near.length) return { line: `${head}, and nothing close to it. I don't make ${kind}s, so nothing was changed.`, near };
  return { line: `${head}. Did you mean ${near.map((n) => `"${n}"`).join(' or ')}?`, near };
}
/** A task that is in the app but has no to-do here: said as that, with the offer to bring it in. Nothing is
 *  written to it before his yes. */
export const notLinked = (title) => `"${str(title)}" is a task in Super Productivity, but it isn't on my to-do list, so I haven't touched it. Shall I bring it in?`;
export const NOT_BROUGHT = 'It stays as it is in Super Productivity: nothing was changed.';
/** He was asked which name he meant and said neither, or said nothing: nothing is written. */
export const NOT_SAID_YES = 'Nothing was changed.';
const listed = (names) => (names.length ? names.join(', ') : '');
/** What a task had before the change, so it can be undone exactly: its tags, or the project it was in. */
export const hadTags = (names = []) => (names.length ? `It had: ${listed(names)}.` : 'It had no tags.');
export const wasIn = (project) => (str(project) ? `It was in ${str(project)}.` : 'It was in no project.');
/** The line he hears after a tag is put on or taken off, naming what was there before it. */
export const taggedLine = ({ title, tag, off = false, before = [] }) => (off
  ? `Took ${str(tag)} off "${str(title)}". ${hadTags(before)}`
  : `Tagged "${str(title)}" as ${str(tag)}. ${hadTags(before)}`);
/** The line after a task is put in a project, naming the project it was in before. */
export const projectedLine = ({ title, project, before = '' }) => `"${str(title)}" is in ${str(project)} now. ${wasIn(before)}`;
/** The line after a new to-do is made in a project. */
export const addedLine = ({ title, project }) => `Added "${str(title)}" to ${str(project)}. It is on my to-do list too.`;
export const ALREADY_TAGGED = ({ title, tag, before = [] }) => `"${str(title)}" is already tagged ${str(tag)}. ${hadTags(before)} Nothing was changed.`;
export const NOT_TAGGED = ({ title, tag, before = [] }) => `"${str(title)}" isn't tagged ${str(tag)}. ${hadTags(before)} Nothing was changed.`;
export const ALREADY_IN = ({ title, project }) => `"${str(title)}" is already in ${str(project)}. Nothing was changed.`;
export const noSuchTask = (title) => `I can't find a to-do or a task called "${str(title)}". Nothing was changed.`;
/** BROKEN M45 (the living table, step 1): the task isn't there, and neither is the tag or the project he named with it (nor one
 *  nearly named so): code takes this as no request about a task at all (lite.mjs codeRequest). kind: 'tag' | 'project'. */
export const neitherThere = (title, kind, name) => `I can't find a to-do or a task called "${str(title)}", and there is no ${kind} called "${str(name)}". Nothing was changed.`;
export const NEITHER_THERE = /^I can't find a to-do or a task called ".*", and there is no (?:tag|project) called ".*"\. Nothing was changed\.$/s;
/** The line for a task that isn't there: names is the app's tags or projects. */
export const noTaskLine = (title, kind, name, names = []) => (exactName(name, names) || nearestNames(name, names).length ? noSuchTask(title) : neitherThere(title, kind, name));

// BROKEN M20 (replies step 3): these lines are heard, so they are sentences: "A, B and C", no counts in brackets, one
// of a thing worded as one.
const all = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const few = (names, cap = 6) => all(names.length <= cap ? names : [...names.slice(0, cap), `${names.length - cap} more`]);
const tasksOf = (n) => `${n} task${n === 1 ? '' : 's'}`;
const projectsLine = (ps) => {
  const n = (p, first) => (p.tasks.length ? `${p.title} with ${p.tasks.length}${first ? ` open task${p.tasks.length === 1 ? '' : 's'}` : ''}` : `${p.title} with ${first ? 'no open task' : 'none'}`);
  return `You have ${ps.length === 1 ? 'one project' : `${ps.length} projects`}: ${few(ps.map((p, i) => n(p, i === 0)))}.`;
};
const projectLine = ({ title, tasks, backlog }) => {
  const n = tasks.length, b = backlog.length, more = n ? ' more' : '';
  return `${title} has ${n ? `${n === 1 ? 'one' : n} open: ${few(taskTitles(tasks))}` : 'nothing open'}.${b ? ` ${b === 1 ? `One${more} is` : `${b}${more} are`} in its backlog.` : ''}`;
};
const tagsLine = (ts) => {
  const on = ts.filter((t) => t.open), none = ts.filter((t) => !t.open).map((t) => t.title);
  if (!on.length) return `You have ${ts.length === 1 ? 'one tag' : `${ts.length} tags`}, ${few(none)}, on no open task.`;
  const parts = on.slice(0, 6).map((t, i) => (i ? `${t.title} on ${t.open}` : `${t.title} is on ${tasksOf(t.open)}`));
  if (on.length > 6) return `${parts.join(', ')} and ${on.length - 6} more tags are in use.`;
  return none.length ? `${[...parts, `${few(none)} on none`].join(', ')}.` : `${all(parts)}.`;
};
/** One short line for him, worded by code: never a model's words, and never a to-do's words changed. */
export function appLine(what, { inbox = [], matrix = null, projects = [], project = null, tags = [], name = '' } = {}) {
  switch (what) {
    case 'inbox': return inbox.length ? `${inbox.length === 1 ? 'One task' : tasksOf(inbox.length)} in your inbox: ${few(taskTitles(inbox))}.` : 'Your inbox is empty.';
    case 'matrix': return matrix ? `In Super Productivity — Urgent and important: ${matrix.urgentImportant.length}; important, not urgent: ${matrix.importantNotUrgent.length}; urgent, not important: ${matrix.urgentNotImportant.length}; neither: ${matrix.neither.length}.` : 'There is nothing to sort.';
    case 'projects': return projects.length ? projectsLine(projects) : 'There are no projects in Super Productivity.';
    case 'project': return project ? projectLine(project) : `There is no project called "${str(name)}" in Super Productivity.`;
    case 'tags': return tags.length ? tagsLine(tags) : 'There are no tags in Super Productivity.';
    case 'boards': return BOARDS_NOT_GIVEN;
    default: return '';
  }
}
