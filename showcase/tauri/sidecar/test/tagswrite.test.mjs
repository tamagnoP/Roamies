// Round 4, E6b: the tags and the project of a task, written by code through the app's own API. Super Productivity is
// stood in for by a small HTTP server on a loopback port; the real app is never called from here.
//
// Checked here, against the real tools:
//   1. a tag put on keeps every tag he did not ask about, and the line names what the task had before;
//   2. a tag taken off is a PATCH of that task's own tags: never a DELETE, and the tag stays in the app;
//   3. a tag or a project name that matches none: he is told, the nearest is a question, and nothing is written
//      without his yes;
//   4. a task that is in the app but has no to-do here: he is told and it is offered; nothing is written before
//      his yes;
//   5. a task is put in a project that is there already; no project is ever created;
//   6. "add a to-do to my thesis project: …" makes the to-do here and puts its task in that project;
//   7. over the whole run: no DELETE, and no POST to /tags or /projects.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tagswrite-home-')));
const TOKEN = 'Tk'.repeat(16), tokenFile = path.join(home, 'token');
fs.writeFileSync(tokenFile, `${TOKEN}\n`, { mode: 0o600 });

const { createCalendar } = await import('../calendar.mjs');

// ---- the stand-in for Super Productivity
const app = {
  seq: 0,
  tasks: new Map(),
  projects: [
    { id: 'INBOX_PROJECT', title: 'Inbox', taskIds: [], backlogTaskIds: [] },
    { id: 'thesis', title: 'Thesis', taskIds: [], backlogTaskIds: [] },
    { id: 'reading', title: 'Reading', taskIds: [], backlogTaskIds: [] },
  ],
  tags: [
    { id: 'EM_URGENT', title: 'Urgent', taskIds: [] },
    { id: 'EM_IMPORTANT', title: 'Important', taskIds: [] },
    { id: 'FINANCE', title: 'Finance', taskIds: [] },
    { id: 'FIELDWORK', title: 'Fieldwork', taskIds: [] },
  ],
  log: [],
};
const server = http.createServer((req, res) => {
  const parts = [];
  req.on('data', (d) => parts.push(d));
  req.on('end', () => {
    const url = new URL(req.url, 'http://x'), body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : undefined;
    app.log.push({ method: req.method, path: url.pathname, body });
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data })); };
    if (req.method === 'GET' && url.pathname === '/health') return send(200, { server: 'up', rendererReady: true });
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { code: 'UNAUTHORIZED', message: 'Invalid authorization token.' });
    const id = url.pathname.startsWith('/tasks/') ? decodeURIComponent(url.pathname.slice(7)) : null;
    if (req.method === 'GET' && url.pathname === '/tasks') return send(200, [...app.tasks.values()].filter((t) => url.searchParams.get('includeDone') === 'true' || !t.isDone));
    if (req.method === 'GET' && url.pathname === '/projects') return send(200, app.projects);
    if (req.method === 'GET' && url.pathname === '/tags') return send(200, app.tags);
    if (req.method === 'POST' && url.pathname === '/tasks') {
      const t = { id: `sp${++app.seq}`, title: String(body.title).trim(), isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT' };
      app.tasks.set(t.id, t);
      return send(201, t);
    }
    if (id && req.method === 'GET') return app.tasks.has(id) ? send(200, app.tasks.get(id)) : send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
    if (id && req.method === 'PATCH') {
      const t = app.tasks.get(id);
      if (!t) return send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
      const { isIgnoreShortSyntax, ...changes } = body;
      Object.assign(t, changes);
      return send(200, t);
    }
    send(404, { code: 'NOT_FOUND', message: 'Route not found' });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const theirs = (title, extra = {}) => { const t = { id: `their${++app.seq}`, title, isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', ...extra }; app.tasks.set(t.id, t); return t; };

// ---- Ladoa's own list, stood in for
const list = [];
let seq = 0;
const add = (text, { kind = 'commitment', priv = false } = {}) => { const c = { id: `c${++seq}`, text, due: null, status: 'open', kind, ...(priv ? { private: true } : {}) }; list.push(c); return c; };
const todos = {
  all: async () => list.map((c) => ({ ...c })),
  update: async (id, { status, dueMs }) => { const c = list.find((x) => x.id === id); if (status) c.status = status; if (dueMs !== undefined) c.due = dueMs; },
  rename: async (id, text) => { list.find((x) => x.id === id).text = text; },
  add: async (text) => add(text),
  commit: async (id) => { list.find((x) => x.id === id).kind = 'commitment'; },
};
const logged = [];
let answer = null; const asked = [];
const clock = new Date(2026, 10, 25, 14, 5).getTime();
const cal = createCalendar({ home, todos, port, tokenFile, now: () => clock, ask: async (o) => { asked.push(o.placeholder); if (answer === 'nobody') throw Object.assign(new Error('no answer'), { name: 'Unanswered' }); return answer; }, log: (kind, data) => logged.push({ kind, data }) });
const tool = (name) => cal.tools.find((t) => t.name === name);
const change = (args) => tool('change_task').execute(args, { seePrivate: true });
const addTo = (args) => tool('add_to_project').execute(args, { seePrivate: true });
const line = (text) => String(text).split('\n')[0];
const tagsOf = (title) => [...app.tasks.values()].find((t) => t.title === title).tagIds;
const projectOf = (title) => [...app.tasks.values()].find((t) => t.title === title).projectId;

// ---- the list goes into the app first (his yes), so the to-dos have tasks there
add('Budget review');
add('Grant report draft');
answer = 'Add them';
assert.equal(await cal.offerStart(), true);
assert.equal(list.length, 2);
answer = null;

// its task starts with the tags he already had on it
const budget = [...app.tasks.values()].find((t) => t.title === 'Budget review');
budget.tagIds = ['FINANCE'];

// ---- 1. a tag put on: every other tag stays, and the line names what it had
{
  const out = line(await change({ todo: 'the budget review', tag: 'urgent' }));
  assert.equal(out, 'Tagged "Budget review" as Urgent. It had: Finance.');
  assert.deepEqual(tagsOf('Budget review'), ['FINANCE', 'EM_URGENT'], 'the tag he did not ask about is kept');
  assert.ok(logged.some((l) => l.kind === 'calendar_tag'), 'logged');
  assert.equal(JSON.stringify(logged.filter((l) => l.kind === 'calendar_tag')).includes('Finance'), false, 'never the tag, never the task');
}
// the same tag again changes nothing
{
  const out = line(await change({ todo: 'Budget review', tag: 'Urgent' }));
  assert.match(out, /already tagged Urgent\. It had: Finance, Urgent\. Nothing was changed\.$/);
  assert.deepEqual(tagsOf('Budget review'), ['FINANCE', 'EM_URGENT']);
}

// ---- 2. a tag taken off: that task's own list only, and the tag stays in the app
{
  const before = app.log.length;
  const out = line(await change({ todo: 'budget review', tag: 'urgent', off: true }));
  assert.equal(out, 'Took Urgent off "Budget review". It had: Finance, Urgent.');
  assert.deepEqual(tagsOf('Budget review'), ['FINANCE'], 'only the one he named came off');
  assert.ok(app.tags.some((t) => t.id === 'EM_URGENT'), 'the tag itself stays in the app');
  assert.deepEqual(app.log.slice(before).filter((r) => r.method !== 'GET').map((r) => r.method), ['PATCH'], 'one PATCH, no DELETE');
}
// a tag it does not have
assert.match(line(await change({ todo: 'Budget review', tag: 'Fieldwork', off: true })), /isn't tagged Fieldwork\. It had: Finance\. Nothing was changed\.$/);

// ---- 3. a name that matches none: the nearest one as a question; nothing without his yes
{
  const before = app.log.length;
  answer = null; // no answer at all
  const out = line(await change({ todo: 'Budget review', tag: 'finanace' }));
  assert.match(out, /^There is no tag called "finanace" in Super Productivity\. Did you mean "Finance"\?/);
  assert.match(out, /Nothing was changed\.$/);
  assert.deepEqual(tagsOf('Budget review'), ['FINANCE'], 'nothing was written');
  assert.deepEqual(app.log.slice(before).filter((r) => r.method !== 'GET'), [], 'no write of any kind');
  assert.ok(asked.some((q) => /Did you mean "Finance"\?/.test(q)), 'he was asked');
}
{
  answer = 'Finance'; // his yes to the nearest
  const out = line(await change({ todo: 'Grant report draft', tag: 'finanace' }));
  assert.equal(out, 'Tagged "Grant report draft" as Finance. It had no tags.');
  assert.deepEqual(tagsOf('Grant report draft'), ['FINANCE']);
  answer = null;
}
{
  const out = line(await change({ todo: 'Budget review', tag: 'zzzzzzzz' }));
  assert.match(out, /nothing close to it\. I don't make tags, so nothing was changed\.$/);
  assert.equal(asked.filter((q) => /zzzzzzzz/.test(q)).length, 0, 'nothing near: nothing is asked and nothing is made');
}

// ---- 4. a task in the app that has no to-do here: said, offered, and nothing written before his yes
const paper = theirs('Read the new paper', { tagIds: [] });
{
  const before = app.log.length;
  answer = 'Leave it';
  const out = line(await change({ todo: 'Read the new paper', tag: 'Finance' }));
  assert.match(out, /^"Read the new paper" is a task in Super Productivity, but it isn't on my to-do list, so I haven't touched it\. Shall I bring it in\?/);
  assert.match(out, /nothing was changed\.$/);
  assert.deepEqual(app.tasks.get(paper.id).tagIds, [], 'nothing was written to it');
  assert.deepEqual(app.log.slice(before).filter((r) => r.method !== 'GET'), [], 'no write before his yes');
  assert.equal(list.some((c) => c.text === 'Read the new paper'), false, 'and nothing was added to the list');
}
{
  answer = 'Bring it in';
  const out = line(await change({ todo: 'Read the new paper', tag: 'Finance' }));
  assert.equal(out, 'Tagged "Read the new paper" as Finance. It had no tags.');
  assert.equal(list.some((c) => c.text === 'Read the new paper'), true, 'it is on the list now');
  assert.deepEqual(app.tasks.get(paper.id).tagIds, ['FINANCE']);
  answer = null;
}

// ---- 5. a task put in a project that is there already; none is ever created
{
  const out = line(await change({ todo: 'Budget review', project: 'Thesis' }));
  assert.equal(out, '"Budget review" is in Thesis now. It was in no project.');
  assert.equal(projectOf('Budget review'), 'thesis');
  const again = line(await change({ todo: 'Budget review', project: 'Reading' }));
  assert.equal(again, '"Budget review" is in Reading now. It was in Thesis.', 'the project it was in is named, so it can be undone exactly');
  assert.match(line(await change({ todo: 'Budget review', project: 'Reading' })), /already in Reading\. Nothing was changed\.$/);
}
{
  answer = null;
  const out = line(await change({ todo: 'Budget review', project: 'Fieldwork notes' }));
  assert.match(out, /^There is no project called "Fieldwork notes" in Super Productivity/);
  assert.equal(app.projects.length, 3, 'no project was created');
}

// ---- 6. a new to-do in a project
{
  const out = line(await addTo({ project: 'thesis', text: 'Book the confocal' }));
  assert.equal(out, 'Added "Book the confocal" to Thesis. It is on my to-do list too.');
  assert.equal(list.some((c) => c.text === 'Book the confocal'), true);
  assert.equal(projectOf('Book the confocal'), 'thesis');
  assert.equal(app.projects.length, 3, 'still no project created');
}

// ---- BROKEN M45: no such task, and no such tag or project either: said as both; one of them there: the task only
{
  const n0 = app.log.filter((r) => r.method !== 'GET').length;
  assert.equal(line(await change({ todo: 'along', tag: 'Marco' })), 'I can\'t find a to-do or a task called "along", and there is no tag called "Marco". Nothing was changed.');
  assert.equal(line(await change({ todo: 'lamp', project: 'kitchen' })), 'I can\'t find a to-do or a task called "lamp", and there is no project called "kitchen". Nothing was changed.');
  assert.equal(line(await change({ todo: 'garden party', tag: 'finance' })), 'I can\'t find a to-do or a task called "garden party". Nothing was changed.');
  assert.equal(line(await change({ todo: 'garden party', project: 'thesys' })), 'I can\'t find a to-do or a task called "garden party". Nothing was changed.', 'a project nearly named');
  assert.equal(app.log.filter((r) => r.method !== 'GET').length, n0, 'nothing written');
}

// ---- a tag and a project in one call are refused; neither is nothing
await assert.rejects(() => change({ todo: 'Budget review', tag: 'Finance', project: 'Thesis' }), /One at a time/);
await assert.rejects(() => change({ todo: 'Budget review' }), /Say which/);

// ---- a private to-do: changed on the local route only, nothing of it sent
{
  add('Clinic forms', { priv: true });
  await cal.sync('tool');
  let why = '';
  try { await tool('change_task').execute({ todo: 'Clinic forms', tag: 'Finance' }, {}); } catch (e) { why = e.message; } // no seePrivate: not code's own route
  assert.match(why, /^That is a private to-do: its tags and its project are changed on the local route only/);
  assert.equal(why.includes('Clinic forms'), false, 'its title is not in what a model is told, and neither are its tags');
  assert.equal(tagsOf('Clinic forms').length, 0, 'nothing was written');
  const mine = line(await change({ todo: 'Clinic forms', tag: 'Finance' })); // code's own path, on the local route
  assert.equal(mine, 'Tagged "Clinic forms" as Finance. It had no tags.');
}

// ---- "undo" (the owner, 2026-12-30): what his last request changed goes back, that tag or that project alone, by a write to that task
{
  const kept = async (args) => { const recs = []; const out = line(await tool('change_task').execute(args, { seePrivate: true, onWas: (r) => recs.push(r) })); return { out, recs }; };
  const t = [...app.tasks.values()].find((x) => x.title === 'Grant report draft'), sorted = () => !!cal.state().links[Object.keys(cal.state().links).find((k) => cal.state().links[k].task === t.id)].sorted;
  t.tagIds = ['FIELDWORK', 'FINANCE']; t.projectId = 'INBOX_PROJECT'; const was0 = sorted();
  // put on: off again, and every tag he put on since stays
  let r = await kept({ todo: 'Grant report draft', tag: 'Urgent' }); assert.equal(r.recs.length, 1); assert.deepEqual(r.recs[0].tag, { id: 'EM_URGENT', title: 'Urgent', off: false, at: 2 });
  t.tagIds = [...t.tagIds, 'EM_IMPORTANT']; assert.equal(await cal.putBack(r.recs[0]), true); assert.deepEqual(t.tagIds, ['FIELDWORK', 'FINANCE', 'EM_IMPORTANT']);
  t.tagIds = ['FIELDWORK', 'FINANCE']; await cal.sync('tool');
  // taken off: back where it was among the others, and the matrix as it was
  r = await kept({ todo: 'Grant report draft', tag: 'Fieldwork', off: true }); assert.deepEqual(t.tagIds, ['FINANCE']); assert.equal(await cal.putBack(r.recs[0]), true); assert.deepEqual(t.tagIds, ['FIELDWORK', 'FINANCE']);
  // changed since, or gone: left as it is
  r = await kept({ todo: 'Grant report draft', tag: 'Important' }); t.tagIds = ['FIELDWORK']; const n = app.log.filter((x) => x.method === 'PATCH').length; assert.equal(await cal.putBack(r.recs[0]), false); assert.equal(app.log.filter((x) => x.method === 'PATCH').length, n, 'nothing written');
  t.tagIds = ['FIELDWORK', 'FINANCE']; await cal.sync('tool');
  // the project: the one it was in, the inbox too; never one that is gone
  r = await kept({ todo: 'Grant report draft', project: 'Thesis' }); assert.deepEqual(r.recs[0].project, { from: 'INBOX_PROJECT', to: 'thesis', title: '' }); assert.equal(await cal.putBack(r.recs[0]), true); assert.equal(t.projectId, 'INBOX_PROJECT');
  await change({ todo: 'Grant report draft', project: 'Thesis' }); r = await kept({ todo: 'Grant report draft', project: 'Reading' }); assert.equal(r.recs[0].project.title, 'Thesis');
  const thesis = app.projects.find((x) => x.id === 'thesis'); thesis.isArchived = true; assert.equal(await cal.putBack(r.recs[0]), false); assert.equal(t.projectId, 'reading'); delete thesis.isArchived; assert.equal(await cal.putBack(r.recs[0]), true); assert.equal(t.projectId, 'thesis'); assert.equal(await cal.putBack(r.recs[0]), false, 'not twice');
  // nothing changed: nothing noted
  assert.equal((await kept({ todo: 'Grant report draft', project: 'Thesis' })).recs.length, 0); assert.equal((await kept({ todo: 'Grant report draft', tag: 'Finance' })).recs.length, 0);
  // urgent and important, set without a tag named: as they were, whether it had a place in the matrix too
  add('Loft'); await cal.sync('tool'); const id = list.at(-1).id, link = () => cal.state().links[id];
  assert.equal(!!link().sorted, false); await tool('set_priority').execute({ todo: id, urgent: true }, {}); assert.equal(link().sorted, true); await cal.setFlags(id, { urgent: false, important: false, sorted: false }); await cal.sync('tool'); assert.deepEqual([link().local.urgent, !!link().sorted, tagsOf('Loft')], [false, false, []]);
}

// ---- 7. over the whole run
assert.equal(app.log.some((r) => r.method === 'DELETE'), false, 'never a DELETE');
assert.equal(app.log.some((r) => r.method !== 'GET' && /^\/(?:tags|projects)/.test(r.path)), false, 'never a write to the tags or the projects themselves');
assert.deepEqual([...new Set(app.log.map((r) => `${r.method} ${r.path.replace(/^\/tasks\/.+/, '/tasks/:id')}`))].sort(), ['GET /health', 'GET /projects', 'GET /tags', 'GET /tasks', 'GET /tasks/:id', 'PATCH /tasks/:id', 'POST /tasks'].sort());

server.close();
console.log('tags and projects written by code (E6b): passed');
