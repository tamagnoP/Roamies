// The sets' made-up world, and the stand-in tools that answer from it (MINI-1, BROKEN M21; the owner, 2026-12-22).
// The local and Venice legs of the bench (bench/localrun.mjs, world: true) get these in place of the fixed lines: each
// set's own to-dos, calendar, notes, files and Super Productivity, the same ones Claude's leg writes into its
// throwaway home (bench/both.mjs), each line worded as the app's own tool words it (calendar.mjs, notes.mjs,
// files.mjs, appread.mjs). Nothing is changed and nothing of his is read: every task starts from the same world.
// A tool the app would refuse (no such to-do, note or file; a block that isn't there) throws the app's own words.
import { ALREADY_IN, ALREADY_TAGGED, NOT_TAGGED, addedLine, appLine, exactName, inboxOf, matrixOf, noSuchName, noSuchTask, projectNamed, projectedLine, projectsOf, tagsOf, taggedLine } from '../appread.mjs';
import * as APPREAD from '../appread.mjs';
import { dayFrom, minutesBetween, sameName } from '../calendar.mjs';
import { dayWords, hm } from '../when.mjs';
import { nameHas, nameSaid } from '../files.mjs'; // BROKEN M24: names matched as the app matches them
import { FRESH, outsideRefusal } from './local/sets.mjs'; // round 5, T4: a note outside Ladoa's folders is refused in the app's words

const noTaskLine = APPREAD.noTaskLine ?? ((title) => noSuchTask(title)); // BROKEN M45; a before commit older than it says what it said (bench/venice-all.sh)

export const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // Wednesday 25 November 2026, 14:05, as in the sets
export const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
export const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
// Set L's own to-dos besides these (round 3, item 6), two of them on today's calendar.
export const TODOS_L = [...TODOS, { id: 'e1', title: 'Ethics form' }, { id: 'l4', title: 'Lab inventory' }, { id: 'r2', title: 'Reading list' }, { id: 'a6', title: 'Conference abstract' }, { id: 'q8', title: 'Poster draft' }, { id: 'm9', title: 'Methods outline' }];
/** The living table, step 2: a set of fresh sentences has a world of its own (bench/local/fresh). */
const freshOf = (set) => (FRESH ?? []).find((f) => f.SET === set) ?? null;
export const todosFor = (set) => freshOf(set)?.WORLD.map(({ id, title }) => ({ id, title })) ?? (set === 'L' ? TODOS_L : TODOS);
/** Today's blocks, as the app's state gives them to the model (liteState's plan). */
export const PLAN = [{ title: 'Budget review', todo: 'k3f9', start: at(25, 10), minutes: 60 }, { title: 'Grant report draft', todo: 'p2x7', start: at(25, 15), minutes: 60 }];
export const PLAN_L = [{ title: 'Poster draft', todo: 'q8', start: at(25, 16, 30), minutes: 60 }, { title: 'Methods outline', todo: 'm9', start: at(25, 17, 30), minutes: 30 }];
const hour = (day, t) => { const [h, m] = t.split(':').map(Number); return at(day, h, m); };
export const planFor = (set) => freshOf(set)?.WORLD.filter((b) => b.from).map((b) => ({ title: b.title, todo: b.id, start: hour(b.day, b.from), minutes: (hour(b.day, b.to) - hour(b.day, b.from)) / 60_000 })) ?? (set === 'L' ? [...PLAN, ...PLAN_L] : PLAN);
/** Whether a block is on the sets' day. */
export const isToday = (b) => new Date(b.start).getDate() === 25;
/** Set U's days (its moves leave both blocks on Friday; the sets' comment) and set V's (nothing in V moves). */
const DAYS_U = { 25: PLAN, 27: [{ title: 'Budget review', todo: 'k3f9', start: at(27, 9), minutes: 60 }, { title: 'Grant report draft', todo: 'p2x7', start: at(27, 10), minutes: 60 }] };
/** The deadlines, as Claude's leg gives them to Super Productivity (18:00). */
export const DUE_AT = { k3f9: at(25, 18), p2x7: at(27, 18) };
/** The outline's counts, as the app's state gives them to the model. */
export const COUNTS = { open: 14, today: 3, week: 6, overdue: 1, none: 4 };
export const PROJECT = '~/Projects/thesis';
export const FILES = { 'segment.py': '# The segment step splits each image into cells.\n', 'README.md': '# Thesis\n\nThe image pipeline for chapter 2.\n', 'methods.md': '# Methods\n\nCells were imaged on the confocal.\n', methods: 'Methods, the short version.\n', 'src/data_loader.py': '# Loads the images.\n', 'src/plot_figures.py': '# Plots the figures.\n', 'pipeline/config.yaml': 'steps: [segment, measure]\n', 'logs/old-run.log': 'old\n' };
// Round 5, T4 (the owner's B2 a): the three notes are Ladoa's, in Notes/; two more for the rule that Ladoa adds only
// to notes in its four folders: one of his in a folder of his own, and one Ladoa wrote before its folders (its header).
export const NOTES = { 'Notes/Lab meeting.md': '# Lab meeting\n\nBring the slides.\n', 'Notes/Confocal booking.md': '# Confocal booking\n\nThursdays 9 to 11.\n', 'Notes/Antibodies.md': '# Antibodies\n\nThe antibody dilution is 1:500.\n', 'Daily/2026-11-25.md': '## Plan\n- [ ] Budget review\n',
  'Reading/Paper list.md': '# Paper list\n\n- Okafor 2024, the imaging methods.\n', 'Incubator.md': '---\ncreated: 2026-11-20 09:30\nabout: the incubator settings\nsource: voice\n---\nThe incubator is at 37 degrees and 5 % CO2.\n' };
// Round 4, E3: the app's own world for the reads (inbox, matrix, projects, tags); E6b: a tag of his own, for set Q.
export const APP_TASKS = [
  { id: 'sp1', title: 'Ring the lab about the freezer', projectId: 'INBOX_PROJECT', tagIds: [] },
  { id: 'sp2', title: 'Budget review', projectId: 'thesis', tagIds: ['EM_URGENT', 'EM_IMPORTANT'] },
  { id: 'sp3', title: 'Thesis chapter 2', projectId: 'thesis', tagIds: ['EM_IMPORTANT'] },
  { id: 'sp4', title: 'Grant report draft', projectId: 'thesis', tagIds: ['EM_URGENT'] },
  { id: 'sp5', title: 'Read the new paper', projectId: 'reading', tagIds: [] },
];
export const APP_PROJECTS = [
  { id: 'INBOX_PROJECT', title: 'Inbox', taskIds: ['sp1'], backlogTaskIds: [] },
  { id: 'thesis', title: 'Thesis', taskIds: ['sp2', 'sp3', 'sp4'], backlogTaskIds: [] },
  { id: 'reading', title: 'Reading', taskIds: ['sp5'], backlogTaskIds: [] },
];
export const APP_TAGS = [{ id: 'TODAY', title: 'Today', taskIds: ['sp2'] }, { id: 'EM_URGENT', title: 'Urgent', taskIds: ['sp2', 'sp4'] }, { id: 'EM_IMPORTANT', title: 'Important', taskIds: ['sp2', 'sp3'] }, { id: 'FINANCE', title: 'Finance', taskIds: [] }];
/** The line the app's outline ends with, for the model (calendar.mjs outline(), word for word; test/benchworld.test.mjs). */
export const OUTLINE_NOTE = 'This outline is all you are given of the list: no other title is sent to you. When they ask what is open or how the list stands, say these numbers and today\'s plan first; the details are there if they ask. A to-do\'s title or id comes from list_commitments with a filter (due, words, quadrant), and only when they ask about those to-dos or name one. The app reminds them itself when a to-do comes due, in its own words, and tells you nothing of it: when they answer such a reminder without naming the to-do ("done", "push it an hour"), find it with list_commitments, due "overdue" or "today".';
/** The id a to-do made by a stand-in is given (the store's form: c and six hex digits). */
export const NEW_ID = 'c4e21d0';

const quote = (t) => `"${t}"`;
const span = (b) => `${hm(b.start)} to ${hm(b.start + b.minutes * 60_000)}`;
const slot = (b) => `${dayWords(b.start)}, ${span(b)}`;
const clock = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t ?? '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
const dayKey = (d) => d.getDate();
const nameWords = (t) => sameName(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const DAY_HOW = 'date is "today", "tomorrow", a weekday or YYYY-MM-DD.';

/** The stand-in tools of one set: { tools: { name: (args) => text }, blocks: { schedule_block, move_block: (args) =>
 *  { text, say } } }, as the local route's runner takes them (localroute.mjs: say is the calendar's line for him). */
export function standIns(set) {
  const items = todosFor(set), plan = planFor(set), days = ['U', 'V'].includes(set) ? DAYS_U : Object.fromEntries([...new Set([25, ...plan.map((b) => new Date(b.start).getDate())])].map((d) => [d, plan.filter((b) => new Date(b.start).getDate() === d)]));
  const todo = (id) => { const t = items.find((x) => x.id === id); if (!t) throw new Error(`No to-do with id ${id}.`); return t; };
  const blockOf = (id) => plan.find((b) => b.todo === id) ?? null;
  const dayOf = (date) => { const d = dayFrom(String(date ?? ''), NOW); if (!d) throw new Error(DAY_HOW); return d; };
  const startOf = (d, start) => { const c = clock(start); if (c === null) throw new Error('start is a time, HH:MM.'); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, c).getTime(); };
  const lengthOf = (a) => (Number.isFinite(a.minutes) ? a.minutes : a.start && a.end ? minutesBetween(a.start, a.end) : null);

  const schedule = (a) => {
    const known = a.todo ? todo(a.todo) : null, name = known ? known.title : String(a.title ?? a.todo ?? '').trim().slice(0, 200).trim();
    const had = known ? blockOf(known.id) : null, length = lengthOf(a) ?? had?.minutes ?? null;
    if (!length) throw new Error(known ? `How long does ${quote(name)} take? Ask, then give minutes.` : 'How long does it take? Ask, then give minutes.');
    const start = startOf(dayOf(a.date), a.start), where = `${quote(name)} is on the calendar ${dayWords(start)}, ${span({ start, minutes: length })}`;
    const text = `${where}${had ? ` (moved from ${slot(had)})` : ''}${known ? '' : `, and on the to-do list as ${NEW_ID}`}.`;
    return { text, say: `${where}.` }; // BROKEN M22: the calendar's say, as the routes speak it now
  };
  const move = (a) => {
    const t = todo(a.todo), b = blockOf(t.id);
    if (!b) throw new Error(`${quote(t.title)} has no block to move. schedule_block places one.`);
    const length = lengthOf(a) ?? b.minutes, d = a.date ? dayOf(a.date) : new Date(b.start);
    const start = startOf(d, a.start ?? hm(b.start)), text = `${quote(t.title)} is now ${dayWords(start)}, ${span({ start, minutes: length })}.`;
    return { text, say: text };
  };
  const list = (a) => {
    const said = [], words = String(a.words ?? '').trim(), due = String(a.due ?? '').trim().toLowerCase().replace(/^due\s+/, '');
    let picked = items.slice();
    const d0 = new Date(NOW); d0.setHours(0, 0, 0, 0);
    const day = (n) => d0.getTime() + n * 864e5, back = (d0.getDay() + 6) % 7;
    if (due) {
      const key = due === 'today' ? 'today' : ['this week', 'week'].includes(due) ? 'week' : due === 'overdue' ? 'overdue' : ['none', 'no date', 'without a date', 'undated'].includes(due) ? 'none' : null;
      const has = (t) => DUE_AT[t.id] != null;
      if (key === 'today') picked = picked.filter((t) => has(t) && DUE_AT[t.id] >= day(0) && DUE_AT[t.id] < day(1));
      else if (key === 'week') picked = picked.filter((t) => has(t) && DUE_AT[t.id] >= day(-back) && DUE_AT[t.id] < day(7 - back));
      else if (key === 'overdue') picked = picked.filter((t) => has(t) && DUE_AT[t.id] < NOW);
      else if (key === 'none') picked = picked.filter((t) => !has(t));
      else { const d = dayFrom(due, NOW); if (!d) throw new Error('due is "today", "tomorrow", a weekday, YYYY-MM-DD, "this week", "overdue" or "none".'); picked = picked.filter((t) => has(t) && DUE_AT[t.id] >= d.getTime() && DUE_AT[t.id] < d.getTime() + 864e5); said.push(`due ${dayWords(d.getTime())}`); }
      if (key) said.push(key === 'none' ? 'without a date' : key === 'overdue' ? 'overdue' : key === 'week' ? 'due this week' : 'due today');
    }
    if (words) { const want = nameWords(words); picked = picked.filter((t) => { const has = nameWords(t.title); return want.every((x) => has.some((h) => h === x || h.startsWith(x))); }); said.push(`with ${quote(words)} in the title`); }
    if (!said.length) return [`To-do list, in outline: ${COUNTS.open} open: ${COUNTS.today} due today, ${COUNTS.week} due this week, ${COUNTS.overdue} overdue, ${COUNTS.none} without a date.`, `Planned for today: ${plan.filter(isToday).map((b) => `${span(b)} ${quote(b.title)} [${b.todo}]`).join('; ')}.`, OUTLINE_NOTE].join('\n');
    if (!picked.length) return `No open to-do is ${said.join(', and ')}.`;
    picked.sort((x, y) => (DUE_AT[x.id] ?? Infinity) - (DUE_AT[y.id] ?? Infinity));
    const line = (t) => { const b = blockOf(t.id); return `- ${t.id}: ${t.title}${DUE_AT[t.id] != null ? ` (due ${dayWords(DUE_AT[t.id])}, ${hm(DUE_AT[t.id])})` : ''}${b ? ` (on the calendar ${slot(b)})` : ''}`; };
    return [`${picked.length} open to-do${picked.length === 1 ? '' : 's'} ${said.join(', and ')}:`, ...picked.map(line)].join('\n');
  };
  const showDay = (a) => {
    const d = dayOf(a.date ?? 'today'), mine = (days[dayKey(d)] ?? []).filter((b) => new Date(b.start).toDateString() === d.toDateString());
    return mine.length ? `${dayWords(d.getTime())}:\n${mine.map((b) => `${span(b)} (${b.minutes} min): ${b.title} [${b.todo}]`).join('\n')}` : `Nothing is on the calendar ${dayWords(d.getTime())}.`;
  };

  const notes = Object.entries(NOTES).map(([rel, text]) => ({ rel, title: rel.split('/').at(-1).replace(/\.md$/, ''), folder: rel.includes('/') ? rel.split('/').slice(0, -1).join('/') : '', text }));
  const findNote = (title) => {
    const want = String(title ?? '').trim().toLowerCase();
    if (!want) throw new Error('Which note? Give its title.');
    const exact = notes.filter((n) => n.title.toLowerCase() === want);
    if (exact.length) return exact[0];
    const near = notes.filter((n) => n.title.toLowerCase().includes(want));
    if (near.length === 1) return near[0];
    if (near.length > 1) throw new Error(`Several notes match "${title}": ${near.map((n) => n.title).join('; ')}. Say which.`);
    throw new Error(`There's no note called "${title}". search_notes finds what there is.`);
  };
  /** BROKEN M17: what notes.mjs there() gives for a title in this vault. */
  const noteThere = (title, { near = false } = {}) => {
    const want = String(title ?? '').trim().toLowerCase(), mine = notes.filter((n) => n.folder !== 'Daily');
    const same = mine.filter((n) => n.title.toLowerCase() === want), part = same.length || !near || !want ? same : mine.filter((n) => n.title.toLowerCase().includes(want));
    if (part.length > 1) return { which: part.slice(0, 3).map((n) => n.title) };
    if (!part.length) return null;
    const no = outsideRefusal(part[0].title, 'Office');
    return { title: part[0].title, ...(no ? { refusal: no } : {}) };
  };
  const search = (a) => {
    const query = String(a.query ?? ''), terms = [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))].slice(0, 8), day = new Date(NOW).toISOString().slice(0, 10);
    if (!terms.length) return `${notes.length} notes. Most recently changed:\n${notes.map((n) => `- ${n.title} (${day})`).join('\n')}`;
    const scored = notes.map((n) => { const lower = n.text.toLowerCase(), title = n.title.toLowerCase(), hit = terms.filter((t) => title.includes(t) || lower.includes(t)); return { n, hit, all: hit.length === terms.length, score: hit.length * 100 + hit.reduce((s, t) => s + (title.includes(t) ? 20 : 0) + Math.min(10, lower.split(t).length - 1), 0) }; }).filter((s) => s.hit.length);
    const full = scored.filter((s) => s.all), pool = (full.length ? full : scored).sort((x, y) => y.score - x.score);
    if (!pool.length) return `No note mentions "${query}".`;
    const lines = (s) => s.n.text.split('\n').filter((l) => l.trim() && s.hit.some((t) => l.toLowerCase().includes(t))).slice(0, 3).map((l) => `  ${l.trim()}`);
    return `${full.length ? '' : 'No note has all of those words; these have some:\n'}${pool.map((s) => `- ${s.n.title}${s.n.folder && s.n.folder !== 'Notes' ? ` (in ${s.n.folder})` : ''} (note last changed ${day})${lines(s).length ? `\n${lines(s).join('\n')}` : ''}`).join('\n')}`;
  };

  const files = Object.entries(FILES).map(([rel, text]) => ({ rel, name: rel.split('/').at(-1), text }));
  const readFile = (a) => {
    const p = String(a.path ?? '').trim();
    if (!p) throw new Error('Which file? Give its name or path.');
    const rel = p.replace(/^(?:~\/Projects\/thesis\/|\.\/)/, '');
    let hit = files.find((f) => f.rel === rel);
    if (!hit && /[\\/]/.test(p)) throw new Error(`There's no file ${p}.`);
    if (!hit) {
      const want = p.toLowerCase(), stem = (n) => n.replace(/(.)\.[^.]+$/, '$1').toLowerCase(), exact = files.filter((f) => f.name.toLowerCase() === want), stems = files.filter((f) => stem(f.name) === want), hits = exact.length ? exact : stems.length ? stems : files.filter((f) => nameSaid(f.name, p));
      if (!hits.length) throw new Error(`There's no file called "${p}" in Office's project folders. find_files finds files by part of the name.`);
      if (hits.length > 1) throw new Error(`Several files are called "${p}": ${hits.map((f) => `${PROJECT}/${f.rel}`).join('; ')}. Say which, by its path.`);
      hit = hits[0];
    }
    return `${PROJECT}/${hit.rel} (${Buffer.byteLength(hit.text)} bytes):\n\n${hit.text}\n\n[End of the file.]`;
  };
  const findFiles = (a) => {
    const want = String(a.name ?? '').trim().toLowerCase();
    if (!want) throw new Error('Find which file? Give part of its name.');
    const glob = /[*?]/.test(want) ? new RegExp(`^${want.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`) : null;
    const hits = files.filter((f) => (glob ? glob.test(f.name.toLowerCase()) : nameHas(f.name, want)));
    return hits.length ? hits.map((f) => `${PROJECT}/${f.rel}`).join('\n') : `No file with "${a.name}" in its name in Office's project folders.`;
  };

  const taskOf = (named) => APP_TASKS.find((t) => sameName(t.title) === sameName(named)) ?? null;
  const tools = {
    remember_commitment: (a) => `Saved as ${NEW_ID}${a.due ? `, due ${a.due}` : ''}. I'll remind them${a.due ? ' when it is due' : ''}.`,
    update_commitment: (a) => { todo(a.id); return `${a.id} is now ${a.status ?? 'open'}${a.due ? `, due ${a.due}` : ''}.`; },
    list_commitments: list,
    schedule_block: (a) => schedule(a).text,
    move_block: (a) => move(a).text,
    unschedule_block: (a) => { const t = todo(a.todo); return blockOf(t.id) ? `${quote(t.title)} is off the calendar. It is still on the to-do list.` : `${quote(t.title)} has no block on the calendar.`; },
    show_day: showDay,
    set_priority: (a) => `${quote(todo(a.todo).title)}: ${[a.urgent === undefined ? '' : a.urgent ? 'urgent' : 'not urgent', a.important === undefined ? '' : a.important ? 'important' : 'not important'].filter(Boolean).join(' and ')}.`, // BROKEN M15: run by code
    write_note: (a) => {
      const name = String(a.title ?? '').trim();
      if (!name) throw new Error('The note needs a title: a few plain words.');
      if (!String(a.content ?? '').trim()) throw new Error('The note is empty.');
      const no = outsideRefusal(name, 'Office');
      if (no) throw new Error(no);
      const there = notes.find((n) => n.title.toLowerCase() === name.toLowerCase());
      const linked = a.task && items.some((t) => t.id === a.task) ? ', linked to its to-do\'s page' : '';
      if (there && !a.append) throw new Error(`A note called "${there.title}" already exists. Add to it with append true, or pick another title.`);
      return there ? `Added to the note "${there.title}"${linked}.` : `Saved the note "${name}" in the vault${linked}.`;
    },
    search_notes: search,
    read_note: (a) => { const n = findNote(a.title); return `# ${n.title}\n\n${n.text}`; },
    edit_note: (a) => { const n = findNote(a.title); return `Saved the change to "${n.title}"; its previous version is kept.`; },
    link_note: (a) => { if (!items.some((t) => t.id === a.task)) throw new Error('Which to-do? Give its id (list_commitments has them).'); const n = findNote(a.title); return `Linked the note "${n.title}" to the to-do's page.`; },
    open: (a) => `Opened ${a.target}.`,
    read_file: readFile,
    find_files: findFiles,
    read_app: (a) => {
      const made = projectsOf(APP_PROJECTS, APP_TASKS);
      return appLine(a.what, { inbox: inboxOf(APP_TASKS, APP_PROJECTS), matrix: matrixOf(APP_TASKS, APP_TAGS), projects: made, project: a.name ? projectNamed(made, a.name) : null, tags: tagsOf(APP_TAGS, APP_TASKS), name: a.name ?? '' });
    },
    change_task: (a) => {
      const task = taskOf(a.todo);
      if (!task) return a.project != null ? noTaskLine(a.todo, 'project', a.project, APP_PROJECTS.map((p) => p.title)) : noTaskLine(a.todo, 'tag', a.tag, APP_TAGS.map((t) => t.title));
      const before = task.tagIds.map((id) => APP_TAGS.find((t) => t.id === id)?.title).filter(Boolean);
      if (a.project != null) {
        const names = APP_PROJECTS.filter((p) => p.id !== 'INBOX_PROJECT').map((p) => p.title), use = exactName(a.project, names);
        if (!use) return noSuchName('project', a.project, names).line;
        const was = APP_PROJECTS.find((p) => p.id === task.projectId)?.title ?? '';
        return was === use ? ALREADY_IN({ title: task.title, project: use }) : projectedLine({ title: task.title, project: use, before: was });
      }
      const names = APP_TAGS.map((t) => t.title), use = exactName(a.tag, names);
      if (!use) return noSuchName('tag', a.tag, names).line;
      const has = task.tagIds.includes(APP_TAGS.find((t) => t.title === use).id), off = a.off === true;
      if (!off && has) return ALREADY_TAGGED({ title: task.title, tag: use, before });
      if (off && !has) return NOT_TAGGED({ title: task.title, tag: use, before });
      return taggedLine({ title: task.title, tag: use, off, before });
    },
    add_to_project: (a) => {
      const names = APP_PROJECTS.filter((p) => p.id !== 'INBOX_PROJECT').map((p) => p.title), use = exactName(a.project, names);
      return use ? addedLine({ title: String(a.text ?? '').trim(), project: use }) : noSuchName('project', a.project, names).line;
    },
  };
  return { tools, blocks: { schedule_block: schedule, move_block: move }, noteThere };
}
