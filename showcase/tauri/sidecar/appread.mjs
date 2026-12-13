// Round 4, E3 (the owner, 2026-12-13): what Roamies reads of Super Productivity, by code, on every route.
//
// The app's local REST API gives: /health, /status, /projects, /tags, /tasks (with query, projectId, tagId — "TODAY"
// among them — and includeDone), /tasks/:id, /notes, /task-repeat-cfgs, /simple-counters, /task-control/current and
// /focus. It gives no boards (kanban) and no planner: there is no route for them, so Roamies says so and never
// guesses (BOARDS_NOT_GIVEN).
//
// One source for the matrix: the app's own two tags (SP.urgentTag, SP.importantTag), read now. Roamies' own urgent and
// important marks are a mirror of those tags (calendar.mjs keeps the pair in step), so what is shown is what is sorted
// in Super Productivity, including tasks that are not on Roamies' to-do list.
//
// Nothing of a task but these fields is ever kept or passed on: its notes, its attachments and its sub-task tree are
// dropped as the answer is parsed, as they are in calendar.mjs.
import { SP } from './pi.mjs';

export const INBOX = 'INBOX_PROJECT';
export const APP_READS = Object.freeze(['inbox', 'matrix', 'projects', 'project', 'tags', 'boards']);
export const BOARDS_NOT_GIVEN = "Super Productivity's API gives no boards: its routes cover tasks, projects and tags only, so I can't read your kanban boards.";

const str = (v) => String(v ?? '').trim();
const tagsIn = (t) => (Array.isArray(t?.tagIds) ? t.tagIds.filter((x) => typeof x === 'string') : []);
/** A task cut down to what Roamies may keep: never its notes, its attachments or its sub-tasks. */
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

const few = (names, cap = 6) => (names.length <= cap ? names.join(', ') : `${names.slice(0, cap).join(', ')} and ${names.length - cap} more`);
/** One short line for him, worded by code: never a model's words, and never a to-do's words changed. */
export function appLine(what, { inbox = [], matrix = null, projects = [], project = null, tags = [], name = '' } = {}) {
  switch (what) {
    case 'inbox': return inbox.length ? `${inbox.length} in your inbox: ${few(taskTitles(inbox))}.` : 'Your inbox is empty.';
    case 'matrix': return matrix ? `In Super Productivity — Urgent and important: ${matrix.urgentImportant.length}; important, not urgent: ${matrix.importantNotUrgent.length}; urgent, not important: ${matrix.urgentNotImportant.length}; neither: ${matrix.neither.length}.` : 'There is nothing to sort.';
    case 'projects': return projects.length ? `${projects.length} project${projects.length === 1 ? '' : 's'}: ${few(projects.map((p) => `${p.title} (${p.tasks.length})`))}.` : 'There are no projects in Super Productivity.';
    case 'project': return project ? `${project.title}: ${project.tasks.length} open${project.tasks.length ? `, ${few(taskTitles(project.tasks))}` : ''}${project.backlog.length ? `; ${project.backlog.length} in its backlog` : ''}.` : `There is no project called "${str(name)}" in Super Productivity.`;
    case 'tags': return tags.length ? `${tags.length} tag${tags.length === 1 ? '' : 's'}: ${few(tags.map((t) => `${t.title} (${t.open})`))}.` : 'There are no tags in Super Productivity.';
    case 'boards': return BOARDS_NOT_GIVEN;
    default: return '';
  }
}
