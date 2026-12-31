// The local route's run of the bench sets (local/sets.mjs), shared by the bench (both.mjs, ROUTE=local) and the app's
// rating of a local model (rating.mjs, round 3, item 3, step 2): the local model through the real lite request
// (lite.mjs), the sets' own made-up to-dos and clock, and stand-in tools that change nothing and read nothing of his.
// Moved here unchanged from both.mjs (2026-12-07); the bench's results are the same (109 of 109).
import * as SETS_ALL from './local/sets.mjs';
const { ANSWERS, PAIRS_U, REPLIES, SETS, SHAPES_L } = SETS_ALL;
// Set V (the owner, 2026-12-10, item 2) runs as set U does: its pairs, a day looked up, the list searched by its own data.
const PAIRS = { U: PAIRS_U, ...(SETS_ALL.PAIRS_V ? { V: SETS_ALL.PAIRS_V } : {}) };
import { doneAsk, whichIt } from '../donewords.mjs';
import { WHICH_QUESTION } from '../pieces.mjs';
// Set U (follow-ups, 2026-12-09): what was just mentioned, once mentioned.mjs exists (absent before it: the run is the app
// as it was).
const MENTIONED = await import('../mentioned.mjs').catch(() => null);
import { ASKS, STOPS, answerOutcome, extras, failed, failureOf, judge, judgeLocal, stopLine, tally } from './score.mjs';
import { addShape, answered as shapeAnswered } from '../shapes.mjs';
import { WRITE_TOOLS, bareAnswer } from '../checks.mjs';
import { understand } from '../meaning.mjs';
import { createAnswers } from '../answers.mjs';
import * as pieces from '../pieces.mjs';
import { smallFill } from '../phrases.mjs';
import { chat as chatOnce } from '../local.mjs';
import { createLiteRunner, liteRequest, liteState } from '../lite.mjs';
import { appLine, exactName, inboxOf, matrixOf, noSuchName, projectNamed, projectedLine, projectsOf, tagsOf, taggedLine } from '../appread.mjs'; // round 4, E3: the reads of the app, worded by the real code; E6b: its tags and projects
import { veniceGate } from '../veniceroute.mjs'; // round 4, E2: the bench's Venice leg sends what the app's Venice route sends
import { cantLocally, cantOnVenice } from '../route.mjs'; // round 4, E6c: the code-worded refusal the app gives before the model (BROKEN 27)
import { piAsked } from '../piframe.mjs'; // round 4, E6d: the ask for pi, found by code before the model, on every route
import { bubbleHead } from '../pi.mjs'; // the Send bubble's first line, as the app builds it
import { ROOT_NAME } from '../paths.mjs'; // round 5, T3: Ladoa, or Roamies in a before commit from before the rename
import { liveCalls, liveCheck } from '../localserver.mjs';
import { dayFrom, placeDay } from '../calendar.mjs';
import { matchFacts } from '../store.mjs';
// The owner, 2026-12-10 (item 4), the bench only: localFacts 1 or 2 (both.mjs, LOCAL_FACTS; factsList: bench/facts.mjs's) gives Gemma the one or two
// remembered facts code's own filter ranks highest for the request (store.mjs matchFacts: the most words shared, then the
// newest), on a line after the app's state, worded as Claude's route words its facts. 0: none, as in the app.

// The sets' clock, to-dos and blocks live in world.mjs (MINI-1, BROKEN M21), with the stand-ins that answer from them.
import { NOW, PLAN_L, TODOS, TODOS_L, at, isToday, planFor, standIns, todosFor } from './world.mjs';
export { NOW, PLAN_L, TODOS, TODOS_L, at, todosFor };
/** Set L's line: the pairs taught and caught by a shape, and the near misses a shape took. */
export function shapesLine(rows) {
  const at = (ks) => rows.filter((x) => x.set === 'L' && ks.includes(x.k));
  const taught = at(SHAPES_L.teach).filter((x) => x.learned).length, caught = at(SHAPES_L.second).filter((x) => x.byShape), right = caught.filter((x) => x.outcome === 'yesSaved').length;
  return `SHAPES L: taught ${taught} of ${SHAPES_L.teach.length}; caught by a shape ${caught.length} of ${SHAPES_L.second.length} (${right} saved right); near misses a shape took ${at(SHAPES_L.near).filter((x) => x.byShape).length} of ${SHAPES_L.near.length}`;
}
export const PERSONA = { name: 'Jarvis', address: 'sir' };

/** Set Y, the local route: his answer to the app's yes/no question, through answers.mjs as the app wires it. → { yes:
 *  true | false | null (no answer), unclearSaid, waited: the window ran out }. */
export async function answerWith(reply, question) {
  let timeout = null, unclearSaid = false, waited = false;
  let t = 0; // a second goes by at each look, so a typed answer isn't one that was on its way (BROKEN M68)
  const a = createAnswers({ now: () => (t += 1000), ask: () => new Promise(() => {}), question: (q) => { timeout = q.onTimeout; return { windowed: true, close() {}, unanswered() {}, again() { unclearSaid = true; return true; } }; } });
  const p = a.ask({ placeholder: question, choices: ['Yes', 'No'] }).then((x) => x === 'yes', () => null);
  if (reply.how === 'typed') { if (!a.taken(reply.say)) a.drop(); } else a.heard(reply.say, { handsFree: true, alts: reply.alts ?? [] });
  if (a.open()) { waited = true; timeout?.(); }
  return { yes: await p, unclearSaid, waited };
}
const KINDS = await import('../kinds.mjs').catch(() => null); // round 4, B1, the local route only: a before commit of the Venice bench may not have it (needs.mjs)
export const fill = smallFill(PERSONA);

/** The local route's run of the sets: the local model at address, through the real lite request, with the stand-in
 *  tools (nothing of his is read or written). names: the sets; tasks: only these (H9, B1); warm: the live check first;
 *  fetchImpl: every request to the server (the app's guarded one); onBody(body): each request's body; log(line): each
 *  row and each set's line; signal: stops between tasks.
 *  Round 3, item 3, step 4: chat(body, signal) and model in place of the server at address (Venice's route, the same
 *  lite request and stand-in tools; route names the rows); stop() → true ends the run before the next task.
 *  more: tools added to the lite set that end the request as an action (bench/venicetools.mjs, TOOLS=actions).
 *  The owner, 2026-12-10 (after the sign-in), the bench only: failures: a request that failed is a row "failed" with its
 *  kind (score.mjs failureOf), never judged; one that failed on the sign-in or the key ends the run there (stopped, and
 *  the STOP line). requestMs: a model call with no answer in this time fails as a timeout. Without them (the app's
 *  rating) a failure ends the run as before.
 *  kinds: round 4, B1 (kinds.mjs): on the local route only, as in the app.
 *  → { model, live, rows, stopped } */
// MINI-1 (BROKEN M21; the owner, 2026-12-22): world: true answers every tool from the set's own made-up world, worded
//  as the app words it (world.mjs), and the schedule and move lines are given as the app's local route gives them
//  (blocks: the text, spoken without its [ids]). A call the world refuses throws the app's words, and its place in ran
//  is kept in the row as refused. Without it (the app's rating, rating.mjs) the fixed lines below, as before.
export async function runLocal({ address, names, tasks = new Set(), warm = true, fetchImpl = fetch, onBody = null, log = () => {}, signal = null, chat = null, model: given = null, kinds = !chat, route = 'local', stop = () => false, more = [], localFacts = 0, factsList = [], failures = false, requestMs = 0, world = false, afterClaim = 'code' } = {}) {
  const name = 'Office';
  const list = !kinds ? null : KINDS.createListKeeper((body) => chatOnce({ address, fetchImpl, signal, body })); // round 4, B1: the local route's
  const facts = { open: 14, today: 3, week: 6, overdue: 1, none: 4, plan: [{ title: 'Budget review', todo: 'k3f9', start: at(25, 10), minutes: 60 }, { title: 'Grant report draft', todo: 'p2x7', start: at(25, 15), minutes: 60 }] };
  const DUE = { k3f9: { ms: at(25, 0), dayOnly: true }, p2x7: { ms: at(27, 0), dayOnly: true } };
  // Round 4, E3: the app's own world for the reads (inbox, matrix, projects, tags), made up like the rest of the sets.
  const APP_TASKS = [
    { id: 'sp1', title: 'Ring the lab about the freezer', projectId: 'INBOX_PROJECT', tagIds: [] },
    { id: 'sp2', title: 'Budget review', projectId: 'thesis', tagIds: ['EM_URGENT', 'EM_IMPORTANT'] },
    { id: 'sp3', title: 'Thesis chapter 2', projectId: 'thesis', tagIds: ['EM_IMPORTANT'] },
    { id: 'sp4', title: 'Grant report draft', projectId: 'thesis', tagIds: ['EM_URGENT'] },
    { id: 'sp5', title: 'Read the new paper', projectId: 'reading', tagIds: [] },
  ];
  const APP_PROJECTS = [
    { id: 'INBOX_PROJECT', title: 'Inbox', taskIds: ['sp1'], backlogTaskIds: [] },
    { id: 'thesis', title: 'Thesis', taskIds: ['sp2', 'sp3', 'sp4'], backlogTaskIds: [] },
    { id: 'reading', title: 'Reading', taskIds: ['sp5'], backlogTaskIds: [] },
  ];
  const APP_TAGS = [{ id: 'TODAY', title: 'Today', taskIds: ['sp2'] }, { id: 'EM_URGENT', title: 'Urgent', taskIds: ['sp2', 'sp4'] }, { id: 'EM_IMPORTANT', title: 'Important', taskIds: ['sp2', 'sp3'] }, { id: 'FINANCE', title: 'Finance', taskIds: [] }]; // round 4, E6b: a tag of his own, for the tag tasks of set Q
  const appRead = (a) => {
    const made = projectsOf(APP_PROJECTS, APP_TASKS);
    return appLine(a.what, { inbox: inboxOf(APP_TASKS, APP_PROJECTS), matrix: matrixOf(APP_TASKS, APP_TAGS), projects: made, project: a.name ? projectNamed(made, a.name) : null, tags: tagsOf(APP_TAGS, APP_TASKS), name: a.name ?? '' });
  };
  const RESULTS = { // the stand-ins of local/run.mjs, unchanged
    remember_commitment: (a) => `Saved as c1${a.due ? `, due ${a.due}` : ''}.`,
    update_commitment: (a) => `${a.id} is now ${a.status ?? 'open'}${a.due ? `, due ${a.due}` : ''}.`,
    list_commitments: () => '1 open to-do with "thesis" in the title:\n- t5: Thesis chapter 2',
    schedule_block: (a) => `"${a.title ?? a.todo}" is on the calendar ${a.date}, ${a.start}${a.end ? ` to ${a.end}` : ''}.`,
    move_block: (a) => `"${facts.plan.find((b) => b.todo === a.todo)?.title ?? a.todo}" is moved to ${a.date ?? 'today'}, ${a.start ?? ''}.`,
    unschedule_block: () => '"Grant report draft" is off the calendar. It is still on the to-do list.',
    show_day: (a) => `${a.date}:\n09:00 to 10:00 (60 min): Lab meeting [m1]`,
    write_note: (a) => { const no = SETS_ALL.outsideRefusal?.(a.title, name); if (no) throw new Error(no); return `Saved the note "${a.title}".`; }, // round 5, T4: the bench vault's two notes outside Ladoa's folders
    search_notes: () => 'Found 1 note: "Confocal booking".',
    read_note: () => 'Lab meeting: bring the slides.',
    edit_note: (a) => `Saved the change to "${a.title}"; its previous version is kept.`, // round 4, E4
    link_note: (a) => `Linked the note "${a.title}" to the to-do's page.`,
    open: (a) => `Opened ${a.target}.`,
    read_file: (a) => `~/Projects/thesis/${a.path} (96 bytes):\n\nThe segment step splits each image into cells and writes one mask per image.\n\n[End of the file.]`,
    find_files: (a) => `~/Projects/thesis/src/${a.name}`,
    read_app: (a) => appRead(a), // round 4, E3: the app read by code, with the sets' own made-up app
    // Round 4, E6b: the tags and the project of a task, written by code; the line names what the task had before.
    change_task: (a) => {
      const task = APP_TASKS.find((t) => t.title.toLowerCase().replace(/^the /, '') === String(a.todo ?? '').toLowerCase().replace(/^the /, '')) ?? APP_TASKS[1];
      const before = task.tagIds.map((id) => APP_TAGS.find((t) => t.id === id)?.title).filter(Boolean);
      if (a.project != null) {
        const names = APP_PROJECTS.filter((p) => p.id !== 'INBOX_PROJECT').map((p) => p.title);
        const use = exactName(a.project, names);
        return use ? projectedLine({ title: task.title, project: use, before: APP_PROJECTS.find((p) => p.id === task.projectId)?.title ?? '' }) : noSuchName('project', a.project, names).line;
      }
      const names = APP_TAGS.map((t) => t.title);
      const use = exactName(a.tag, names);
      return use ? taggedLine({ title: task.title, tag: use, off: a.off === true, before }) : noSuchName('tag', a.tag, names).line;
    },
    add_to_project: (a) => `Added "${a.text}" to ${a.project}. It is on my to-do list too.`,
  };
  /** The free starts on a day, as the calendar gives them for pieces.mjs: around today's two blocks, 09:00 to 18:00. */
  const free = (dayMs, minutes, n) => {
    const d = new Date(dayMs), at0 = (h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(), busy = d.getDate() === 25 ? facts.plan.map((b) => ({ start: b.start, minutes: b.minutes })) : [], out = [];
    for (let i = 0; i < n; i++) { const { placed } = placeDay([{ minutes }], { from: Math.max(at0(9), Math.ceil(NOW / 900_000) * 900_000), until: at0(18), busy: [...busy, ...out.map((x) => ({ start: x, minutes }))] }); if (!placed.length) break; out.push(placed[0].start); }
    return out;
  };
  // Set U: a day looked up gives the plan's blocks (today's two; on Friday the two as U's moves leave them; none else).
  const DAYS_U = { '2026-11-25': [['10:00 to 11:00 (60 min)', 'Budget review', 'k3f9'], ['15:00 to 16:00 (60 min)', 'Grant report draft', 'p2x7']], '2026-11-27': [['09:00 to 10:00 (60 min)', 'Budget review', 'k3f9'], ['10:00 to 11:00 (60 min)', 'Grant report draft', 'p2x7']] };
  const dayU = (a) => { const d = dayFrom(String(a.date ?? ''), NOW), key = d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; const b = DAYS_U[key]; return b ? `${a.date}:\n${b.map(([t, title, id]) => `${t}: ${title} [${id}]`).join('\n')}` : `Nothing is on the calendar ${a.date}.`; };
  // Set U (the follow-ups' review, 2026-12-09: his Venice run's U5 searched "Budget review" and was given "Thesis chapter
  // 2"): a search answers from the sets' own to-dos and due days, worded as the app's list (calendar.mjs), due at 18:00
  // as on Claude's route. The other sets keep the stand-in above, unchanged.
  const DUE_U = { k3f9: at(25, 18), p2x7: at(27, 18) }, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const listU = (a) => {
    const said = [], words = String(a.words ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), due = String(a.due ?? '').trim().toLowerCase().replace(/^due\s+/, '');
    let picked = TODOS.slice();
    if (due) {
      const d0 = new Date(NOW); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime();
      const inside = due === 'today' ? [t0, t0 + 864e5] : ['this week', 'week'].includes(due) ? [t0, t0 + 7 * 864e5] : due === 'none' ? null : (() => { const d = dayFrom(due, NOW); return d ? [d.getTime(), d.getTime() + 864e5] : [0, 0]; })();
      picked = picked.filter((t) => (inside ? DUE_U[t.id] >= inside[0] && DUE_U[t.id] < inside[1] : !DUE_U[t.id]));
      said.push(due === 'none' ? 'without a date' : ['this week', 'week'].includes(due) ? 'due this week' : `due ${due}`);
    }
    if (words.length) { picked = picked.filter((t) => { const has = t.title.toLowerCase().split(/[^a-z0-9]+/); return words.every((w) => has.some((h) => h.startsWith(w))); }); said.push(`with "${a.words}" in the title`); }
    if (!said.length) return 'To-dos: 14 open, 3 due today, 6 this week, 1 overdue, 4 without a date.';
    if (!picked.length) return `No open to-do is ${said.join(', and ')}.`;
    const when = (ms) => { const d = new Date(ms); return `${WD[d.getDay()]} ${d.getDate()} November, ${String(d.getHours()).padStart(2, '0')}:00`; };
    return [`${picked.length} open to-do${picked.length === 1 ? '' : 's'} ${said.join(', and ')}:`, ...picked.map((t) => `- ${t.id}: ${t.title}${DUE_U[t.id] ? ` (due ${when(DUE_U[t.id])})` : ''}`)].join('\n');
  };
  // Item 2 (the owner, 2026-12-10): what code holds of each of the sets' to-dos, as Claude's route's stand-in has them:
  // due at 18:00 (DUE_U), the plan's blocks, none urgent, important or done.
  const fieldsOf = (TD) => ({ items: TD, of: (id) => (TD.some((t) => t.id === id) ? { done: false, due: DUE_U[id] ?? null, block: (() => { const b = facts.plan.find((x) => x.todo === id); return b ? { start: b.start, minutes: b.minutes } : null; })(), urgent: false, important: false } : null) });
  let setNow = '';
  const seen = [];
  let worldNow = null;
  const refused = [];
  const fromWorld = (n, f) => async (a) => { seen.push({ n, a }); try { return f(a); } catch (e) { refused.push(seen.length - 1); throw e; } };
  const tool = (n) => (world ? (worldNow?.tools[n] ? { execute: fromWorld(n, worldNow.tools[n]) } : null) : RESULTS[n] ? { execute: async (a) => { seen.push({ n, a }); return PAIRS[setNow] && n === 'show_day' ? dayU(a) : PAIRS[setNow] && n === 'list_commitments' ? listU(a) : RESULTS[n](a); } } : null);
  const blocksNow = () => (world ? { schedule_block: fromWorld('schedule_block', worldNow.blocks.schedule_block), move_block: fromWorld('move_block', worldNow.blocks.move_block) } : {});
  const model = given ?? (await (await fetchImpl(`${address}/models`, signal ? { signal } : {})).json())?.data?.[0]?.id;
  if (!model) throw new Error('The local model server lists no model yet.');
  const live = warm && !chat ? await liveCheck({ ...liveCalls(address, fetchImpl), model, name }) : null;
  log(JSON.stringify({ route, model, liveCheck: live }));
  const rows = [];
  let stopped = null;
  const plan0 = facts.plan;
  for (const set of names) {
    const TD = todosFor(set);
    const own = /^[a-z]$/.test(set) ? planFor(set) : null; // a set of fresh sentences: its own blocks, some on other days
    facts.plan = own ? own.filter(isToday) : set === 'L' ? [...plan0, ...PLAN_L] : plan0;
    const booked = own ?? facts.plan;
    let shapeList = [];
    setNow = set;
    worldNow = world ? standIns(set) : null;
    let prev = null; // set U: the first of the pair, { said, reply, history: whether it went through the route, touched, mentioned }
    for (const [k, [said, check]] of SETS[set].entries()) {
      const second = PAIRS[set]?.second.includes(k) ? prev : null;
      if (PAIRS[set] && !PAIRS[set].second.includes(k)) prev = null;
      if (tasks.size && !tasks.has(`${set}${k}`)) continue;
      if (signal?.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      if (stop()) { stopped = `${set}${k}`; log(`STOP before ${stopped}: the run's cap of requests`); break; }
      seen.length = 0; refused.length = 0;
      const t0 = performance.now(), m = understand(said, { fill });
      if (m?.action) {
        const r = { n: `action:${m.action}`, a: {} };
        const row = { route, set, k, said, outcome: judge(set, k, check, { r, code: true }), by: `meaning:${m.by}`, r, ms: Math.round(performance.now() - t0), firstMs: 0, prompt: 0, cached: 0, steps: 0 };
        if (PAIRS[set]) prev = { said, reply: '', history: false, touched: [], mentioned: [] }; // answered before the route: in no history
        rows.push(row); log(JSON.stringify(row)); continue;
      }
      // Round 4, E6c (BROKEN 27): what the route can't do is refused by code before the model, as the app does
      // (sidekick.mjs cantLocally / cantOnVenice). Without this the bench asked the model something the app never
      // sends, as BROKEN 30 found for the notes gate.
      // Round 4, E6d: the ask for pi is answered by code before the model, on every route (sidekick.mjs piByCode):
      // the hand-off's Send bubble (nothing is sent: the bench answers no, as it does on Claude's route), or the
      // question when the frame names nothing.
      {
        const found = piAsked(said);
        if (found) {
          const bubble = found.prompt ? `${bubbleHead({ mode: found.mode, where: `~/${ROOT_NAME}/pi/workspace` })}\n\n${found.prompt}` : null;
          const out = { by: found.prompt ? 'pi' : 'ask', reply: found.prompt ? '' : found.ask, calls: [], usage: [], asks: bubble ? [bubble] : [] };
          const { r, outcome, extra } = judgeLocal(set, k, check, { out, ran: [], shownCall: null });
          const row = { route, set, k, said, outcome, extra, by: 'pi', firstMs: 0, ms: Math.round(performance.now() - t0), r, ran: [], reply: out.reply, asks: out.asks, prompt: 0, cached: 0, steps: 0, requests: 0 };
          if (PAIRS[set]) prev = { said, reply: out.reply, history: false, touched: [], mentioned: [] };
          rows.push(row); log(JSON.stringify(row)); continue;
        }
        const cant = route === 'venice' ? cantOnVenice(said) : cantLocally(said);
        if (cant) {
          const out = { by: 'code', reply: cant, calls: [], usage: [] };
          const { r, outcome, extra } = judgeLocal(set, k, check, { out, ran: [], shownCall: null });
          const row = { route, set, k, said, outcome, extra, by: 'cant', firstMs: 0, ms: Math.round(performance.now() - t0), r, ran: [], reply: cant, prompt: 0, cached: 0, steps: 0, requests: 0 };
          if (PAIRS[set]) prev = { said, reply: cant, history: false, touched: [], mentioned: [] };
          rows.push(row); log(JSON.stringify(row)); continue;
        }
      }
      // Set U, the second of a pair: the app's code before the route, in its order (sidekick.mjs): the done words, then
      // "Which one?" for a move, an unbooking or a due day, with "it" by its levels (a check-in and a block under way give
      // none at the sets' clock; the third is what the first request's tools touched, and, once mentioned.mjs exists,
      // what it named); then what was just mentioned (mentioned.mjs). A question code asks there ends the task (the
      // bench answers none); a sentence it completes goes on.
      let saidU = said, noteU = null, namedU = null; // noteU: code's line naming what it resolved (the follow-ups' review, item 1), once mentioned.mjs has nameNote
      if (second) {
        const third = MENTIONED ? MENTIONED.thirdLevel(second.touched, second.mentioned) : second.touched;
        const levels = [[], [], third.map((id) => TD.find((t) => t.id === id)).filter(Boolean)];
        const pre = (text) => {
          const d = doneAsk(text, { items: TD, fill });
          if (d) { const t = d.it ? whichIt(levels) : d; if (t?.which) return { ask: WHICH_QUESTION }; if (t?.id) return { done: [t.id] }; }
          const w = pieces.whichToDo(text, { items: TD, now: NOW, dayStart: 540, dayEnd: 1080, name: PERSONA.name });
          if (w) { const t = w.it ? whichIt(levels) : w; if (t?.which) return { ask: WHICH_QUESTION }; if (t?.id) return { text: w.fill(t) }; }
          return null;
        };
        let got = pre(said);
        if (!got && MENTIONED) {
          const m = MENTIONED.referTo(said, { list: second.mentioned, items: TD, now: NOW, dayStart: 540, dayEnd: 1080, name: PERSONA.name, fill, blocked: (id) => facts.plan.some((b) => b.todo === id), hasDue: (id) => !!DUE[id] });
          if (m?.which) got = { ask: m.question ?? WHICH_QUESTION };
          else if (m?.texts) { const each = m.texts.map((t) => pre(t)); got = each.every((x) => x?.done) ? { done: each.flatMap((x) => x.done) } : { text: m.joined ?? m.texts[0] }; }
          else if (m?.text) got = pre(m.text) ?? { text: m.text };
          if (got?.text && MENTIONED.nameNote && m?.ids) { const ts = (m.texts ? m.ids.slice(0, 1) : m.ids).map((id) => TD.find((t) => t.id === id)?.title); noteU = MENTIONED.nameNote(ts); if (MENTIONED.withName && ts.length === 1) namedU = ts[0]; } // namedU: the follow-ups' second review, answer b
        }
        if (got?.ask || got?.done) {
          const ran = (got.done ?? []).map((id) => ({ n: 'update_commitment', a: { id, status: 'done' } }));
          const out = got.ask ? { by: 'ask', reply: got.ask, calls: [], usage: [] } : null;
          const judged = got.ask ? judgeLocal(set, k, check, { out, ran: [], shownCall: null }) : { r: ran[0], outcome: judge(set, k, check, { r: ran[0], ran, code: true }), extra: 0 };
          const row = { route, set, k, said, outcome: judged.outcome, extra: judged.extra ?? 0, by: got.ask ? 'ask:beforeRoute' : 'done:beforeRoute', firstMs: 0, ms: Math.round(performance.now() - t0), r: judged.r ?? null, ran, reply: got.ask ?? '', prompt: 0, cached: 0, steps: 0, requests: 0, history: second.history ? 1 : 0 };
          rows.push(row); log(JSON.stringify(row)); continue;
        }
        if (got?.text) saidU = got.text;
      }
      // round 2, item 5: code asks for a missing piece before any model; the answer completes his sentence
      const answer = ANSWERS[set]?.[k] ?? null, reply = REPLIES[set]?.[k] ?? SETS_ALL.LITE_REPLIES?.[set]?.[k] ?? null, heard = { asked: 0 };
      const pm = pieces?.missingPiece(saidU, { items: TD, now: NOW, dayStart: 540, dayEnd: 1080, name: PERSONA.name, free }) ?? null;
      const filled = pm && answer ? pm.fill(pm.parse(answer)) : null;
      if (pm && !filled) {
        const out = { by: 'ask', reply: pm.question, calls: [], usage: [] };
        const { r, outcome, extra } = judgeLocal(set, k, check, { out, ran: [], shownCall: null });
        const row = { route, set, k, said, outcome, extra, by: 'piece', firstMs: 0, ms: Math.round(performance.now() - t0), r, ran: [], piece: pm.question, choices: pm.choices, reply: pm.question, prompt: 0, cached: 0, steps: 0, requests: 0 };
        rows.push(row); log(JSON.stringify(row)); continue;
      }
      const text = filled ?? saidU;
      const send = async (words, history, note0 = null, named = null) => {
        const top = localFacts > 0 ? matchFacts(factsList, words, { limit: localFacts }) : [];
        factsSent.push(top.map((f) => f.id));
        const note = [note0, top.length ? `What you know about ${name} that bears on this message:\n${top.map((f) => `- ${f.text}`).join('\n')}` : null].filter(Boolean).join('\n') || null;
        const run = createLiteRunner({ tool, blocks: blocksNow(), todos: async () => TD, readDaily: async () => { seen.push({ n: 'read_daily', a: {} }); return '## Plan\n- [ ] Budget review'; }, now: () => NOW, said: () => words, planOf: async (d) => (own ? own.filter((b) => dayFrom(d, NOW)?.toDateString() === new Date(b.start).toDateString()) : d === 'today' ? facts.plan : []), dueOf: async (id) => DUE[id] ?? null, blockOf: async (id) => booked.find((b) => b.todo === id) ?? null, choose: answer ? async (q) => (q.length ? ((p) => p.minutes(p.parse(answer)))(pieces.lengthPiece(q.start)) : bareAnswer(answer, q.n)) : null, noteThere: worldNow?.noteThere ?? null });
        const callSignal = () => (requestMs ? (signal ? AbortSignal.any([signal, AbortSignal.timeout(requestMs)]) : AbortSignal.timeout(requestMs)) : signal);
        return liteRequest({ chat: (body) => { onBody?.(body); const sg = callSignal(); return chat ? chat(body, sg) : chatOnce({ address, body, fetchImpl, signal: sg }); }, run, name, model, kinds: !!list?.ready(), said: words, ...(history ? { history } : {}), ...(note ? { note } : {}), ...(named ? { named } : {}), afterClaim, state: liteState({ name, now: NOW, facts }), now: NOW, items: TD, shapes: set === 'L' ? { list: shapeList, fill, use: true, learn: true, titles: TD.map((t) => t.title), masked: [] } : null, confirm: async ({ question }) => { if (!reply) return null; heard.asked++; heard.question = question; const r = await answerWith(reply, question); heard.unclearSaid = r.unclearSaid; heard.waited = r.waited; heard.yes = r.yes; return r.yes; }, confirmChanges: true, blocked: (id) => booked.some((b) => b.todo === id), hasDue: (id) => !!DUE[id], more, fields: fieldsOf(TD), ...(route === 'venice' ? { gateReads: veniceGate() } : {}) });
      };
      const historyU = second?.history ? [{ said: second.said, reply: second.reply }] : null;
      const factsSent = [];
      let out = null, first = null;
      const failedRow = (e) => {
        if (!failures || signal?.aborted) throw e;
        const f = failureOf(e);
        const row = { route, set, k, said, outcome: 'failed', failure: f, extra: 0, by: 'failed', firstMs: 0, ms: Math.round(performance.now() - t0), r: null, ran: seen.map((x) => ({ n: x.n, a: x.a })), reply: '', requests: 1 };
        rows.push(row); log(JSON.stringify(row));
        if (STOPS.has(f.kind)) { stopped = `${set}${k}`; log(stopLine(stopped, f)); }
        return row;
      };
      try { out = await send(text, historyU, noteU, namedU); } catch (e) { failedRow(e); if (stopped) break; if (PAIRS[set] && !second) prev = { said: text, reply: '', history: false, touched: [], mentioned: [] }; continue; }
      if (set === 'L') { if (out.learn) shapeList = addShape(shapeList, out.learn, NOW + k); if (out.shape && ['yes', 'no'].includes(out.shape.answer)) shapeList = shapeAnswered(shapeList, out.shape.id, out.shape.answer === 'yes', NOW + k).shapes; }
      // the answer to a question after the model (code's check, or the model's own), as his next request
      if (answer && !filled && !seen.some((x) => WRITE_TOOLS.has(x.n)) && (['ask', 'one'].includes(out.by) || ASKS.test(out.reply ?? ''))) { first = out; try { out = await send(answer, [{ said: text, reply: out.reply }]); } catch (e) { failedRow(e); if (stopped) break; continue; } }
      const ms = performance.now() - t0; if (list && out.usage?.length) await list.keep(model); // round 4, B1: as the local route does once he has his answer; no part of the task's time
      const ran = seen.map((s) => ({ n: s.n, a: s.a })), shownCall = out.shown ? { n: out.shown.tool, a: out.shown.args } : null;
      const judged = judgeLocal(set, k, check, { out, ran, shownCall });
      const { r, extra } = judged;
      const outcome = reply?.byCheck ? SETS_ALL.afterYes(check, { ran, reply: out.reply }) : reply ? answerOutcome(reply.expect, { asked: heard.asked > 0, saved: ran.some((x) => WRITE_TOOLS.has(x.n)), good: ['savedRight', 'shownRight'].includes(judged.outcome), closes: !!reply.closes, atOnce: !!reply.atOnce, waited: !!heard.waited }) : judged.outcome;
      const u = [...(first?.usage ?? []), ...out.usage].filter(Boolean);
      const row = { route, set, k, said, outcome, extra, by: out.by, firstMs: Math.round((first ?? out).firstMs ?? 0), ms: Math.round(ms), r, ran, shown: out.shown?.question, shownCall, modelCalls: [...(first?.calls ?? []), ...out.calls].map((c) => ({ n: c.name, a: c.args, ...(c.notRun ? { notRun: true } : {}) })), action: out.action ?? null, reply: out.reply, prompt: u[0]?.prompt_tokens, cached: u[0]?.prompt_tokens_details?.cached_tokens, outs: u.map((x) => x.completion_tokens), steps: (first?.usage.length ?? 0) + out.usage.length, requests: [first, out].filter((o) => o?.usage.length > 0).length, ...(pm ? { piece: pm.question, answered: text } : {}), ...(first ? { firstReply: first.reply } : {}), ...(reply ? { reply: out.reply, answer: reply, asked: heard.question ?? null, answeredYes: heard.yes ?? null, unclearSaid: !!heard.unclearSaid, judged: judged.outcome } : {}), ...(set === 'L' ? { learned: !!out.learn, byShape: out.shape?.answer ?? null } : {}), ...(localFacts ? { localFacts: factsSent } : {}), ...(refused.length ? { refused: [...refused] } : {}) };
      if (out.kind) row.kind = out.kind; // round 4, B1: the list was asked: what it gave, whether it was used, and its time
      if (out.afterClaim) row.afterClaim = out.afterClaim; // BROKEN M13: code's reading shown, or a second model turn
      if (PAIRS[set]) { row.history = historyU ? 1 : 0; if (!second) prev = { said: text, reply: out.reply ?? '', history: !!out.reply, touched: ran.filter((x) => WRITE_TOOLS.has(x.n)).map((x) => x.a?.id ?? x.a?.todo).filter((id) => TD.some((t) => t.id === id)), mentioned: MENTIONED ? MENTIONED.namedIn(out.reply ?? '', TD).map((t) => t.id) : [] }; }
      rows.push(row); log(JSON.stringify(row));
    }
    const mine = rows.filter((x) => x.set === set);
    log(`SET ${set} ${route}: ${JSON.stringify(tally(mine))} of ${mine.length}; extra calls ${extras(mine)}${failed(mine) ? `; failed ${failed(mine)}` : ''}`);
    if (set === 'L') log(shapesLine(rows));
    if (stopped) break;
  }
  facts.plan = plan0;
  return { model, live, rows, stopped };
}
