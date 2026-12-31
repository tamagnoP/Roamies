// Local-only build (feature 23): the lite request for the local model.
//
// The opening (the prompt and the tools) is fixed byte for byte for a given name, so the server can reuse it: no
// time, no state, nothing that changes is in it. What changes goes in the newest message, labelled as coming from the
// app. The model chooses the action and the to-do, by its title; its tools have no time, day or length fields. Code
// reads those from his sentence and places them by the action (checks.mjs), with the other checks: one change per
// request, no unconfirmed claims, code-worded lines after a change. What code decided from his words (checks.mjs's
// DECIDED) is saved at once; a change the model chose is shown first as a code-worded question for a yes
// (`local.confirmChanges`). An action code decided that needs nothing from the model (a reminder code can read whole,
// off the calendar, mark done, a new due time, show a day, open an app) is done by code alone, with no model call; the
// model is asked only for what it must supply (a to-do's or a note's free text). A reply that is a tool call written
// out as text is never shown, spoken or run (writtenCall). Here are the prompt, the tools, the runner that turns a call
// and the placed times into the real tools' arguments, and the request loop.
import { NEITHER_THERE } from './appread.mjs'; // BROKEN M45
import { cleanAbout, cleanKind, cleanTags } from './header.mjs'; // round 4, E4: the header's three model fields, checked before they are passed on (a model's own tool call may still carry them)
import { BLOCK_OR_DEADLINE, CLAIM_CHANGE, NOTHING_BOOKED, NOT_SAVED, NOT_YOUR_CALENDAR, othersCalendar, verbAlone, QUESTIONS, alreadyLine, readTimes, readingForYes, sameNamed, bareFilled, bareQuestion, changeQuestion, createRequestCheck, givenTitle, kindFor, matchTitle, newBlockTitle, normal, priorityWords, reminderByCode, reminderLine, todoByCode, updateLine } from './checks.mjs';
import { entryOf } from './livingtable.mjs';
import { INSTEAD_OF, blockName, hisOwn, kindBody, namesCalendar, readKind } from './kinds.mjs'; // round 4, B1
import { stoppedLine, whyStopped } from './remarks.mjs'; // BROKEN M80, and the owner, 2026-12-30: somebody else's giving up, a remark and a note
import { createRefusals, refusedLine } from './refusals.mjs'; // BROKEN M72
import { blockMinutes, dayFrom } from './calendar.mjs';
import { ymd } from './daily.mjs';
import { shortOf } from './describe.mjs';
import { isMissionControl } from './meaning.mjs';
import { argsOf, fitAll, fitShape, READS, shapeOf } from './shapes.mjs'; // round 3, item 6
import { WHICH_ONE, pointsAtNothing, withName } from './mentioned.mjs'; // the follow-ups' second review, answer b
import { fieldAnswer } from './fieldanswers.mjs'; // the owner, 2026-12-10, item 2
import { withoutThinking } from './think.mjs'; // MINI-1, M3
import { onlyOffers } from './claims.mjs';
import { READ_KIND, READ_NOT_NOW, READ_QUESTION, READ_REFUSED, notARead, readAsk } from './readsask.mjs'; // round 4, A2a: a note, the day's note or a file is read only when his words ask for it

export const LITE_MAX_TOKENS = 200;

/** The fixed prompt. `name` is the owner's name from the settings. */
export function liteSystem(name) {
  return `You are ${name}'s companion on his Mac, answering on the Mac itself while the main assistant is not in use. Answers are spoken: one or two short plain sentences, no lists, no markdown.
You can only: keep his to-dos and reminders, put to-dos on his calendar and say what is on it, keep notes in his notes vault, read today's daily note when he asks for it, find and read a file he names in his project folders, and open an app he names. Call a tool for each of these; never say something is done unless a tool's result says so.
Choose the tool for what he asks and name the to-do by its title, in his words. Never give a time, a day or a length: the app reads them from what he said.
For anything else (changing files, coding, the web, the screen, drawing, clicking in apps) say in one sentence that you can't do that here, and do nothing.`;
}

// Round 2, item 3 (the owner's 2c): each tool's description is its short form in the catalogue (describe.mjs).
const fn = (name, properties, required = []) => ({ type: 'function', function: { name, description: shortOf(name), parameters: { type: 'object', properties, required } } });
const S = { type: 'string' };
// BROKEN M25: the words of the day he asked by ("this week", "due tomorrow", "Friday"), which the model also puts in
// list_commitments' title words. Code reads the day from his sentence as the due; as title words they matched nothing.
const DAY_WORD = /^(?:due|by|on|for|in|this|next|coming|the|week|weekend|today|tonight|tomorrow|overdue|(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2}(?:st|nd|rd|th)|\d{4}-\d{2}-\d{2})$/i;
const notDayWords = (w) => String(w ?? '').split(/\s+/).filter((x) => x && !DAY_WORD.test(x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}-]+$/gu, ''))).join(' ');
const TODO = { type: 'string', description: 'the to-do\'s title, in his words' };
// Words that point at a to-do and name none.
const NO_NAME = /^(?:it|that|this|them|these|those|both|one|block|slot|to-?do|task|reminder|(?:(?:that|this|first|second|third|last|other|next) )(?:one|block|to-?do|task)|first|second|third|last)$/i;
/** The fixed tool set: names are the real names, bare; no time, day or length fields. */
export const LITE_TOOLS = [
  fn('remember_commitment', { text: S }, ['text']),
  fn('update_commitment', { todo: TODO, status: { type: 'string', enum: ['done', 'dropped'] } }, ['todo']),
  fn('list_commitments', { words: S }),
  fn('schedule_block', { todo: { type: 'string', description: 'the to-do\'s title, or what the time is for, in his words' } }, ['todo']),
  fn('move_block', { todo: TODO }, ['todo']),
  fn('unschedule_block', { todo: TODO }, ['todo']),
  fn('show_day', {}),
  fn('write_note', { title: S, content: S, append: { type: 'boolean' } }, ['title', 'content']), // round 4, E4: the header's three model fields are not asked of the local model (they cost tasks there, measured); code writes its about from the note's first line
  fn('search_notes', { query: S }, ['query']),
  fn('read_note', { title: S }, ['title']),
  fn('read_daily', {}),
  fn('read_file', { file: S }, ['file']),
  fn('find_files', { name: S }, ['name']),
  fn('open', { app: S }, ['app']),
];
export const LITE_NAMES = LITE_TOOLS.map((t) => t.function.name);
/** The action a call takes instead of itself: open naming Mission Control, which is always Ladoa's own window, never
 *  macOS's (the owner, 2026-12-03, turn 3). → 'open_mission_control', or null. */
export function actionCall(name, args = {}) {
  return name === 'open' && isMissionControl(args?.app ?? args?.target) ? 'open_mission_control' : null;
}

const pad = (n) => String(n).padStart(2, '0');
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The newest message's state line, labelled as the app's: the time, the to-do counts and today's blocks.
 *  facts: { open, today, week, overdue, none, plan: [{ title, todo, start, minutes }] } */
export function liteState({ name, now = Date.now(), facts = null }) {
  const d = new Date(now);
  const when = `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const parts = [`Now: ${when}.`];
  if (facts?.unread) parts.push(`The to-do list couldn't be read (${facts.unread}): say that, never that it is empty.`); // BROKEN M75
  else if (facts) {
    parts.push(`To-dos: ${facts.open} open, ${facts.today} due today, ${facts.week} this week, ${facts.overdue} overdue, ${facts.none} without a date.`);
    const hm = (ms) => { const x = new Date(ms); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
    parts.push(facts.plan?.length ? `Today's blocks: ${facts.plan.map((b) => `"${b.title}" ${hm(b.start)} to ${hm(b.start + b.minutes * 60_000)}`).join('; ')}.` : 'Nothing is on the calendar today.');
  }
  return `(From the app, not said by ${name}. ${parts.join(' ')})`;
}
/** Runs a lite call through the real tools, with his times as code placed them. tool(name) → the tool object
 *  ({ execute }); blocks: { schedule_block, move_block } → (args, signal) → { text, say } (the calendar's own line for
 *  him); todos() → the open to-dos [{ id, title }]; readDaily() → today's daily note as text; planOf(day, as the
 *  calendar tools take it) → that day's blocks [{ todo, title, start (ms), minutes }]; dueOf(id) → { ms, dayOnly } or
 *  null. Called as run(name, args, place, signal, { confirm }), place(name, args, { title }) → { places } or { ask }
 *  (the request's check); confirm({ tool, args, question }) → true (yes), false (no) or null (no answer), asked
 *  before a change is saved, when given. → { ok, text, say } (say: the line for him, for a tool that changes
 *  something), { ask } (a code-worded line), or { declined: 'no' | 'none', tool, args, question } (shown, not saved). */
export function createLiteRunner({ tool, blocks = {}, todos = async () => [], readDaily, now = () => Date.now(), said = () => '', before = () => [], planOf = async () => [], dueOf = async () => null, choose = null, owner = [], hidden = () => false, noteThere = null, blockOf = async (id) => (await planOf('today')).find((b) => b.todo === id) ?? null, lengthOf = async () => null }) { // lengthOf(id): the length a to-do has in the calendar, with a block or without; choose({ length, start, tool, args }) → minutes (BROKEN M85) // before(): the exchanges before this one [{ said, reply }], for an answer to a question about a note (remarks.mjs) // blockOf(id): its block as it is now, on any day ({ minutes }) // noteThere(title, { near }): notes.mjs there(); // hidden(title): a to-do this route must not see has that name
  const fail = (e) => ({ ok: false, text: String(e?.message ?? e).slice(0, 600) });
  const run = async (name, args, signal) => {
    const t = tool(name);
    if (!t) return { ok: false, text: `No tool ${name}.` };
    try { return { ok: true, text: String(await t.execute(args, { signal }) ?? '') }; } catch (e) { return fail(e); }
  };
  const isoAt = (ms) => { const d = new Date(ms); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  const dueArg = (due) => (due ? (due.dayOnly ? ymd(new Date(due.ms)) : isoAt(due.ms)) : undefined);
  const hm = (ms) => { const x = new Date(ms); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
  const sameDue = (a, b) => !!a && !!b && ymd(new Date(a.ms)) === ymd(new Date(b.ms)) && (a.dayOnly || (!b.dayOnly && hm(a.ms) === hm(b.ms)));
  const which = { ask: 'Which to-do do you mean? Nothing was changed.' };
  // BROKEN M20: no open to-do has the name he gave: said as that; "which" stays for words that name none, and for a
  // private to-do this route doesn't see (hidden).
  const noSuch = (given) => { const t = String(given ?? '').replace(/\s+/g, ' ').trim().replace(/^(?:the|my|a|an)\s+/i, '').replace(/[\s.!?]+$/, ''); return !t || t.length > 60 || NO_NAME.test(t) || hidden(t) ? which : { ask: `No open to-do is called "${t}". Nothing was changed.` }; };
  const find = async (given) => matchTitle(given, [...await todos(), ...(await planOf('today')).map((b) => ({ id: b.todo, title: b.title }))].filter((x) => x.id && x.title));
  const changed = (r) => (r.ok ? { ...r, say: r.say ?? r.text } : r);
  // Round 3, item 6: dry, the call as it would run (its tool and the real arguments, his times placed) and nothing run,
  // asked or saved: { dry: { tool, args } }, or what the call gives instead (a question, "which to-do?").
  const make = (dry) => async function liteRun(name, a = {}, place = () => ({ places: {} }), signal, { confirm: asked = null, offer = null } = {}) { // offer: asks him where code's own reading needs no yes but an offer does (a note that is there, BROKEN M17)
    let confirm = asked;
    // A change, shown first when confirm is given: nothing is saved without a yes.
    const commit = async (tool, args, title, exec, priv = false, exists = false) => {
      if (dry) return { dry: { tool, args } };
      if (confirm) {
        const question = changeQuestion({ tool, args, title, now: now(), private: priv, exists }); // a private title is never shown or spoken
        let yes = null;
        try { yes = await confirm({ tool, args, question }); } catch { yes = null; }
        if (yes !== true) return { declined: yes === false ? 'no' : 'none', tool, args, question };
      }
      return exec();
    };
    const why = whyStopped(said(), { tool: name, status: a.status, title: a.todo }, before()); // BROKEN M80: before anything is asked, shown or written, whoever called it
    if (why) return { ask: stoppedLine(why, said()), by: 'code' };
    // Feature 14: the file tools read; no time, day or to-do is placed for them.
    if (name === 'read_file') return run(name, { path: String(a.file ?? a.path ?? '') }, signal);
    if (name === 'find_files') return run(name, { name: String(a.name ?? '') }, signal);
    if (['schedule_block', 'move_block', 'unschedule_block'].includes(name) && othersCalendar(said(), owner)) return { ask: `${NOT_YOUR_CALENDAR} ${NOT_SAVED}`, by: 'code' }; // BROKEN M67
    const titled = ['update_commitment', 'schedule_block', 'move_block', 'unschedule_block', 'set_priority'].includes(name);
    const found = titled ? await find(a.todo) : null;
    if (found?.ask) return found;
    let tw = (titled ? a.titleWords : null) ?? found?.title ?? (titled ? String(a.todo ?? '') : '');
    // Round 3 (Venice's bench, W2 and W3): a new block's title that holds his times is cut to its own words, and his
    // times are read from his whole sentence.
    const cut = name === 'schedule_block' && found?.none && a.titleWords == null ? newBlockTitle(tw, said(), { now: now() }) : null;
    if (cut) { a = { ...a, todo: cut }; tw = cut; } else if (cut === '') tw = '';
    let p = place(name, a, { title: tw }); // the owner, 2026-12-04: the words of a title he said
    // The owner, 2026-12-05: a bare number ("actually make it 5"): code asks "At 5, or for 5 minutes?" with buttons
    // (choose), and places his sentence as the answer completes it. No way to ask: the question is the line.
    if (p.bare && dry) return { ask: bareQuestion(p.bare) };
    if (p.bare && choose) {
      const how = await choose({ n: p.bare });
      const words = how ? bareFilled(said(), p.bare, how) : null;
      if (!words) return { declined: 'none', tool: name, args: {}, question: bareQuestion(p.bare) };
      p = place(name, a, { title: tw, words });
    }
    if (p.ask) return { ask: p.ask };
    let pl = p.places ?? {};
    switch (name) {
      case 'remember_commitment': {
        const kind = kindFor(said()), text = givenTitle(a.text, said(), { due: !!pl.due, kind, now: now() }), args = { text, ...(pl.due ? { due: dueArg(pl.due) } : {}), kind };
        // The owner, 2026-12-23 (item 5): a to-do the model makes with a name already on the list: code offers the
        // existing one (its due date, shown for a yes), never a second; with no day there is nothing to change.
        const same = kind === 'reminder' ? null : sameNamed(text, await todos());
        if (same && !pl.due) return { ask: alreadyLine(same.title, !!same.private) };
        if (same) {
          const up = { id: same.id, due: dueArg(pl.due) };
          return commit('update_commitment', up, same.private ? '' : same.title, async () => {
            const r = await run('update_commitment', up, signal);
            return r.ok ? { ...r, say: updateLine({ title: same.title, ms: pl.due.ms, dayOnly: !!pl.due.dayOnly, now: now() }) } : r;
          }, !!same.private);
        }
        return commit(name, args, text, async () => {
          const r = await run(name, args, signal);
          return r.ok ? { ...r, say: reminderLine({ text, kind, ms: pl.due?.ms ?? null, dayOnly: !!pl.due?.dayOnly, now: now() }) } : r;
        });
      }
      case 'update_commitment': {
        if (found.none) return noSuch(a.todo);
        if (pl.from && !sameDue(pl.from, await dueOf(found.id))) return which;
        const args = { id: found.id, ...(a.status ? { status: a.status } : {}), ...(pl.due ? { due: dueArg(pl.due) } : {}) };
        return commit(name, args, found.private ? '' : found.title, async () => {
          const r = await run(name, args, signal);
          return r.ok ? { ...r, say: updateLine({ title: found.title, status: a.status ?? '', ms: pl.due?.ms ?? null, dayOnly: !!pl.due?.dayOnly, now: now() }) } : r;
        }, !!found.private);
      }
      case 'list_commitments': {
        const words = pl.due ? notDayWords(a.words) : String(a.words ?? '').trim();
        return run(name, { ...(words ? { words } : {}), ...(pl.due ? { due: pl.due } : {}) }, signal);
      }
      case 'schedule_block': case 'move_block': {
        let id = found.none ? '' : found.id;
        if (name === 'move_block' && pl.from) {
          const at = (await planOf(pl.from.date)).filter((b) => !pl.from.clock || hm(b.start) === pl.from.clock);
          if (id ? !at.some((b) => b.todo === id) : at.length !== 1) return { ask: 'Which block do you mean? Nothing was changed.' };
          id ||= at[0].todo;
        }
        if (name === 'move_block' && !id) return noSuch(a.todo);
        if (!id && verbAlone(a.todo, said())) return { ask: `${NOTHING_BOOKED} ${NOT_SAVED}` }; // BROKEN M62
        // BROKEN M38: "shorten … by 15 minutes": what is left of the block as it is; with nothing left, the length is asked
        if (pl.less) {
          const b = await blockOf(id), left = b ? b.minutes - pl.less : null;
          if (!b) return fail(new Error(`${found.private ? 'That to-do' : `"${found.title}"`} has no block to move.`));
          if (left <= 0) return { ask: `${QUESTIONS.length} ${NOT_SAVED}` };
          pl = { ...pl, minutes: left };
        }
        // BROKEN M85 (the owner, 2026-12-31): no block there: a new one, always shown for a yes; with no day or no time for it, he hears that there is none
        const to = name === 'move_block' && !(await blockOf(id)) ? 'schedule_block' : name;
        if (to !== name) {
          if (!dry) confirm ??= offer;
          if (!(pl.date && pl.start) || !(confirm || dry)) return { ask: `${found.private ? 'That to-do' : `"${found.title}"`} has no block to move. ${NOT_SAVED}`, by: 'code' };
        }
        if (to === 'schedule_block' && id && !pl.end && pl.minutes == null && !dry) {
          const args = { todo: id, ...(pl.date ? { date: pl.date } : {}), ...(pl.start ? { start: pl.start } : {}) }, minutes = (await lengthOf(id)) || (choose ? await choose({ length: true, start: pl.start, tool: to, args }) : null);
          if (!minutes) return choose ? { declined: 'none', tool: to, args, question: QUESTIONS.length } : { ask: `${QUESTIONS.length} ${NOT_SAVED}` };
          pl = { ...pl, minutes };
        }
        if (pl.minutes != null) { try { blockMinutes(pl.minutes); } catch (e) { return fail(e); } } // the owner, 2026-12-05: under 5 minutes refused by code, before a yes
        const args = { ...(id ? { todo: id } : { title: String(a.todo ?? '').trim() }), ...(pl.date ? { date: pl.date } : {}), ...(pl.start ? { start: pl.start } : {}), ...(pl.end ? { end: pl.end } : {}), ...(pl.minutes ? { minutes: pl.minutes } : {}) };
        return commit(to, args, found.none || found.private ? '' : found.title, async () => {
          if (blocks[to]) { try { const r = await blocks[to](args, signal); return { ok: true, text: String(r?.text ?? ''), say: String(r?.say ?? r?.text ?? '') }; } catch (err) { return fail(err); } }
          return changed(await run(to, args, signal));
        }, !!found.private);
      }
      case 'unschedule_block':
        if (!found.none && pl.from && !(await planOf(pl.from.date)).some((b) => b.todo === found.id && (!pl.from.clock || hm(b.start) === pl.from.clock))) return { ask: 'Which block do you mean? Nothing was changed.' }; // BROKEN M61: his day isn't the block's
        return found.none ? noSuch(a.todo) : commit(name, { todo: found.id }, found.private ? '' : found.title, async () => changed(await run(name, { todo: found.id }, signal)), !!found.private);
      case 'set_priority': { // BROKEN M15: by code only (checks.mjs priorityAsked); the local model has no tool for it
        if (found.none) return noSuch(a.todo);
        const flags = { ...(typeof a.urgent === 'boolean' ? { urgent: a.urgent } : {}), ...(typeof a.important === 'boolean' ? { important: a.important } : {}) }, args = { todo: found.id, ...flags };
        return commit(name, args, found.private ? '' : found.title, async () => { const r = await run(name, args, signal); return r.ok ? { ...r, say: `${found.private ? 'That to-do' : `"${found.title}"`} is marked ${priorityWords(flags)}.` } : r; }, !!found.private);
      }
      case 'show_day': return run(name, { date: pl.date ?? 'today' }, signal);
      case 'read_app': return run(name, { what: String(a.what ?? 'inbox'), ...(a.name ? { name: String(a.name) } : {}) }, signal); // round 4, E3: by code only; the app is read, never the screen
      // Round 4, E6b: a task's tags and the project it is in. The tool itself asks when a name matches none in the
      // app, or when the task is there but not on the to-do list; nothing is written before that yes.
      case 'change_task': return run(name, { todo: String(a.todo ?? ''), ...(a.tag != null ? { tag: String(a.tag) } : {}), ...(a.off === true ? { off: true } : {}), ...(a.project != null ? { project: String(a.project) } : {}) }, signal);
      case 'add_to_project': return run(name, { project: String(a.project ?? ''), text: String(a.text ?? '') }, signal);
      case 'write_note': { const args = { title: String(a.title ?? ''), content: String(a.content ?? ''), ...(a.append === true ? { append: true } : {}), ...(cleanKind(a.kind) ? { kind: cleanKind(a.kind) } : {}), ...(cleanAbout(a.about) ? { about: cleanAbout(a.about) } : {}), ...(cleanTags(a.tags) ? { tags: cleanTags(a.tags) } : {}) }; 
        // BROKEN M17: looked for before it is shown, so the question says what the yes does: a note that is there is added
        // to, one Ladoa may not add to is said so at once, and with none there is nothing to add to: a new one.
        let there = null;
        if (noteThere) { try { there = await noteThere(args.title, { near: a.near === true }); } catch { there = null; } }
        if (there?.which) return { ask: `Which note: ${there.which.map((t) => `"${t}"`).join(', ').replace(/, ([^,]*)$/, ' or $1')}? Nothing was changed.` };
        if (there?.refusal) return { ok: false, text: there.refusal };
        if (!there && noteThere && a.only) return { ok: false, notHere: true, text: `There's no note called "${args.title}".` };
        const exists = !!there && args.append !== true;
        if (exists) confirm ??= offer;
        if (there && (!exists || confirm || dry)) Object.assign(args, { title: there.title, append: true }); else if (!there && noteThere) delete args.append;
        return commit(name, args, args.title, async () => changed(await run(name, args, signal)), false, exists);
      }
      case 'search_notes': return run(name, { query: String(a.query ?? '') }, signal);
      case 'read_note': return run(name, { title: String(a.title ?? '') }, signal);
      // Round 4, E4: edit_note shows the change itself and keeps the previous version, so it is run as it is;
      // link_note adds a line to a note and its to-do's page, so it is shown for a yes like the other changes.
      case 'edit_note': return run(name, { title: String(a.title ?? ''), ...(Array.isArray(a.changes) ? { changes: a.changes.map((c) => ({ find: String(c?.find ?? ''), replace: String(c?.replace ?? '') })) } : {}), ...(typeof a.text === 'string' ? { text: a.text } : {}) }, signal);
      case 'link_note': { // BROKEN M11: asked with the to-do's title, never its id
        const args = { title: String(a.title ?? ''), task: String(a.task ?? '') }, t = (await todos()).find((x) => x.id === args.task);
        return commit(name, args, t && !t.private ? t.title : '', async () => changed(await run(name, args, signal)), !!t?.private);
      }
      case 'read_daily': try { return { ok: true, text: String(await readDaily() ?? '') || 'Today\'s daily note is empty.' }; } catch (e) { return fail(e); }
      case 'open': { const args = { target: String(a.app ?? '') }; return commit(name, args, args.target, async () => changed(await run(name, args, signal))); }
      default: return { ok: false, text: `No tool ${name}.` };
    }
  };
  const liteRun = make(false);
  liteRun.dry = make(true);
  return liteRun;
}

/** The fixed arguments of every lite request. */
/** Gemma 4 opens its thinking channel by itself after a refused call, even with thinking off, and spends the reply on
 *  it: for a Gemma 4 model the channel's opening token (100) is barred. */
export const NO_THINKING = (model) => (/gemma-4/i.test(String(model ?? '')) ? { logit_bias: { 100: -100 } } : {});
export const liteBody = (model, messages, extra = {}) => ({ ...(model ? { model } : {}), temperature: 0, max_tokens: LITE_MAX_TOKENS, enable_thinking: false, ...NO_THINKING(model), tools: LITE_TOOLS, messages, ...extra });
/** The fixed opening alone, for the warm-up: the server keeps it, so the first real request doesn't read it. */
export const warmBody = (model, name) => ({ ...liteBody(model, [{ role: 'system', content: liteSystem(name) }], { transient_context: `(From the app, not said by ${name}. A warm-up: answer with one word.)` }), max_tokens: 1 });

/** His newest message: the earlier local exchanges (as text, so the opening before it never changes), the app's
 *  state, and what he said. */
export function liteMessage({ name, said, state, history = [], note = null }) { // note: code's line after the state (mentioned.mjs nameNote; the follow-ups' review, 2026-12-09)
  const earlier = history.length ? `Earlier in this conversation:\n${history.map((h) => `${name}: ${h.said}\nYou: ${h.reply}`).join('\n')}\n\n` : '';
  return `${earlier}${state}${note ? `\n${note}` : ''}\n\n${name}: ${said}`;
}
const plainResult = (t) => String(t ?? '').replace(/\s*\[[A-Za-z0-9_-]{2,}\]/g, '').trim();
/** BROKEN M27 and M22 (the owner, 2026-12-22): a tool's text as he hears it: no [ids], no "- id: " before a to-do's
 *  title, and no sentence written for the model (one naming a tool, the outline's note to the model, "Ask, then …").
 *  A list's lines follow its heading, joined with semicolons. */
const MODEL_LINE = /^This outline is all you are given\b/; // calendar.mjs outline(): its last line, to the model, whole
const FOR_MODEL = /\b[a-z]+_[a-z_]+\b|^Ask, then\b|^Give (?:either|its|todo)\b|\(an id\)/;
export function heardText(text) {
  const keep = (line) => line.split(/(?<=[.!?])\s+/).filter((x) => x.trim() && !FOR_MODEL.test(x.trim())).join(' ').trim();
  const out = [];
  let head = null, items = [];
  const flush = () => { if (head !== null) out.push(items.length ? `${head} ${items.join('; ')}.` : head); else out.push(...items); head = null; items = []; };
  for (const raw of String(text ?? '').split('\n')) {
    if (MODEL_LINE.test(raw.trim())) continue;
    const l = keep(plainResult(raw));
    if (!l) continue;
    const b = /^-\s+(?:(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]+:\s+)?(.+)$/.exec(l);
    if (b && head !== null) { items.push(b[1].replace(/[.;]+$/, '')); continue; }
    flush();
    if (/:$/.test(l) && !b) { head = l; continue; }
    out.push(b && b[0] !== `- ${b[1]}` ? b[1] : l);
  }
  flush();
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

/** BROKEN M23 (replies step 3): a note as read_note gives it ("# title", then the whole file), or the day's note (titled
 *  false), as he hears it: the title once, no header lines, no Markdown marks, each heading, list line or paragraph
 *  a sentence of its own (the voice leaves list lines and headings out, speech.mjs). His words are never changed. */
const HEADER_LINE = /^(?:[A-Za-z][\w-]*:(?:\s.*)?|\s+\S.*|-\s.*|)$/; // "key: value", and a list under a key; a line of his own words between two rules is not one
const NOTE_CUT = '[Cut off: the note is longer than this.]'; // notes.mjs read_note
const unmarked = (line) => line.split(/(`+[^`]*`+)/).map((x, i) => (i % 2 ? x.replace(/^`+|`+$/g, '') : x
  .replace(/!\[\[[^\]]*\]\]/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\[\[[^\]|]*\|([^\]]+)\]\]/g, '$1').replace(/\[\[([^\]|#]*)(?:#\^?([^\]]*))?\]\]/g, (_, p, h) => p.split('/').pop() || h || '')
  .replace(/\[\^[^\]]+\]/g, '')
  .replace(/(?<!\w)(\*\*|__)(?=\S)(.+?)(?<=\S)\1(?!\w|\.\w)/g, '$2').replace(/(~~|==)(?=\S)(.+?)(?<=\S)\1/g, '$2')
  .replace(/(?<![\w*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\w*])/g, '$1').replace(/(?<![\w_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\w_])/g, '$1')
  .replace(/(^|\s)#(?=\p{L})/gu, '$1').replace(/\\([\\`*_{}[\]()#+.!>~|=-])/g, '$1'))).join('').replace(/\s+/g, ' ').trim();
export function noteAloud(text, { titled = true } = {}) {
  let body = String(text ?? '').replace(/\r\n?/g, '\n'), title = '', cut = false;
  if (titled) { const m = /^# ([^\n]*)\n*/.exec(body); if (m) { title = m[1].trim(); body = body.slice(m[0].length); } }
  if (body.trimEnd().endsWith(NOTE_CUT)) { cut = true; body = body.trimEnd().slice(0, -NOTE_CUT.length); }
  const head = /^\s*---[ \t]*\n([\s\S]*?\n)??---[ \t]*(?:\n|$)/.exec(body);
  if (head && (head[1] ?? '').split('\n').every((l) => HEADER_LINE.test(l))) body = body.slice(head[0].length);
  body = body.replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%/g, '');
  const parts = [];
  let open = false, fenced = false; // open: the last part is a paragraph or a list line that may go on
  const add = (t, more = false) => { if (t) parts.push(t); open = more && !!t; };
  for (const raw of body.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(raw)) { fenced = !fenced; open = false; continue; }
    if (fenced) { add(raw.trim()); continue; }
    const l = raw.replace(/^\s*(?:>\s?)+/, '').replace(/^\[![\w-]+\][+-]?\s*/, '').trimEnd();
    if (!l.trim() || /^\s*(?:([-*_])\s*)(?:\1\s*){2,}$/.test(l) || /^\s*=+$/.test(l) || (/^[\s|:-]+$/.test(l) && l.includes('--'))) { open = false; continue; }
    const h = /^\s{0,3}#{1,6}\s+(.*?)[\s#]*$/.exec(l);
    if (h) { add(unmarked(h[1])); continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { add(l.trim().slice(1, -1).split('|').map(unmarked).filter(Boolean).join(', ')); continue; }
    const item = /^\s*(?:[-*+•]|(\d{1,3}[.)]))\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(l);
    if (item) { const t = unmarked(item[3]); add(t && `${item[1] ? `${item[1]} ` : ''}${t}${item[2]?.trim() ? `${/[.!?]$/.test(t) ? ' Done.' : ', done'}` : ''}`, true); continue; }
    const t = unmarked(l);
    if (open && t) parts[parts.length - 1] += ` ${t}`; else add(t, true);
  }
  const same = (t) => normal(t).replace(/^(?:the|my|a|an) /, '');
  if (title && parts.length && same(parts[0]) === same(title)) parts.shift();
  if (!parts.length) return title ? `The note "${title}" is empty.` : '';
  return [title, ...parts, cut ? 'The note is longer than this.' : ''].filter(Boolean).map((t) => (/[.!?:;,…]["'”’)]*$/.test(t) ? t : `${t}.`)).join(' ');
}

/** A day as show_day gives it, worded by code for him: "Friday 28 November: 09:00 to 10:00, Lab meeting; 15:00 to
 *  16:00, Grant report draft." (ids and lengths aside); a line that isn't a block (the sync's notice) after it. */
export function dayReply(text) {
  const [head = '', ...rest] = String(text ?? '').split('\n');
  const blocks = [], tail = [];
  for (const l of rest) {
    const m = /^(\d{2}:\d{2} to \d{2}:\d{2})(?: \(\d+ min\))?: (.+)$/.exec(plainResult(l));
    if (m) blocks.push(`${m[1]}, ${m[2]}`); else if (l.trim()) tail.push(plainResult(l));
  }
  const first = blocks.length ? `${head.replace(/:\s*$/, '')}: ${blocks.join('; ')}.` : plainResult(head);
  const line = [first, ...tail].filter(Boolean).join(' ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** Whether a reply is a tool call written out as text, by its shape, never by tool names: the model's own control
 *  tokens (`<|"|>`, `<|tool_call>`), a name joined to braces with a field in them (`unschedule_block{todo:…}`), or to
 *  brackets with a field set or nothing in them (`open(app="Zotero")`, `show_day()`), at the start of the reply (a
 *  sentence about code further on stays), or JSON that opens with a call's fields (`{"name": …}`). */
export function writtenCall(reply) {
  const t = String(reply ?? '');
  const lead = String.raw`^\s*(?:\`\`\`\w*\s*)?(?:call:\s*)?[A-Za-z_][\w.]*`;
  return /<\|[^\s|>]{0,20}\|?>|<[^\s<>|]{1,20}\|>/.test(t)
    || new RegExp(`${lead}\\s?\\{\\s*(?:"?[A-Za-z_]\\w*"?\\s*:|\\})`).test(t)
    || new RegExp(`${lead}\\(\\s*(?:[A-Za-z_]\\w*\\s*=|\\))`).test(t)
    || /^\s*(?:```\w*\s*)?[{[]\s*\{?\s*"(?:name|tool|tool_name|function|tool_calls?|arguments|parameters)"\s*:/.test(t);
}
export const WRITTEN_CALL = 'I couldn\'t do that here. Nothing was changed.';
export const WRITTEN_CALL_AFTER = 'I couldn\'t do the rest of that here; nothing more was changed.';
/** The actions code decided that need nothing from the model: done by code alone (show is a read and never asks).
 *  Round 2, item 6: a block booked for an open to-do and a block moved, too. */
export const BY_CODE_ALONE = ['unbook', 'mark', 'due', 'open', 'show', 'book', 'move', 'app', 'readnote', 'editnote', 'linknote', 'tagon', 'tagoff', 'inproject', 'projecttodo', 'priority', 'addnote', 'notefor']; // BROKEN M15: 'priority'; round 4, E3: 'app' reads what is kept in Super Productivity, by code, on every route; E6b: its tags and projects are written by code, on every route
/** Round 4, E6b: the actions that need no to-do of Ladoa's list in his sentence (the task is named in his own
 *  words, and may be one the app has and the list hasn't). */
const NO_TODO_NEEDED = ['show', 'open', 'app', 'readnote', 'editnote', 'addnote', 'notefor', 'tagon', 'tagoff', 'inproject', 'projecttodo'];

/** What a call runs when code decided the action (checks.mjs's DECIDED): code's tool, with the to-do whose whole
 *  title is in his sentence (a change to a to-do is decided only then), the app as he named it, and the model's text
 *  (a reminder's, a new to-do's, a note's). */
function decidedCall(d, name, a) {
  const todo = d.title?.title ?? d.fresh ?? a.todo ?? a.text ?? '';
  switch (d.tool) {
    case 'remember_commitment': return { text: a.text ?? a.content ?? a.todo ?? '' };
    case 'update_commitment': return { todo, ...(d.status ? { status: d.status } : {}), ...(d.words ? { titleWords: d.words } : {}) };
    case 'set_priority': return { todo, ...(d.words ? { titleWords: d.words } : {}), urgent: d.urgent, important: d.important };
    case 'unschedule_block': case 'schedule_block': case 'move_block': return { todo, ...(d.words ? { titleWords: d.words } : {}) };
    case 'write_note': return name === 'write_note' ? a : { title: a.title ?? a.todo ?? 'Note', content: a.content ?? a.text ?? '' };
    case 'open': return { app: d.app ?? a.app ?? '' };
    default: return a;
  }
}

/** A change a tool refused, as he hears it (round 5, T4): the refusal's own words when they say nothing was saved. */
const refusedAs = (text) => { const why = heardText(text) || 'it failed'; return /^Nothing was (?:saved|changed)\b/.test(why) ? why : `That didn't work: ${why.replace(/[.\s]+$/, '')}. ${NOT_SAVED}`; };

/** One request to the local model, with the checks of checks.mjs. chat(body) → { content, toolCalls, usage, firstMs,
 *  noStreamRetries }; run(name, args, place, signal, { confirm }) → { ok, text, say }, { ask } or { declined }
 *  (createLiteRunner). history: [{ said, reply }], oldest first. items: the open to-dos [{ id, title }] (a title in
 *  his sentence, for the actions code decides). confirm({ tool, args, question }) → true, false or null: asks him
 *  about a change the model chose (the yes/no bubble, its answer window, never kept); confirmChanges false saves
 *  those at once. The first call sends the opening as messages and his newest message as the server's transient
 *  context, so the server reuses the opening; later calls of the same request carry it as an ordinary message.
 *  → { reply, by ('code' | 'model' | 'tools' | 'ask' | 'one' | 'declined' | 'unanswered' | 'replaced' | 'steps' | 'refused' |
 *  'empty' | 'action'), calls: [{ name, args, ok, asked, by: 'code' | 'model', shown }], shown: { tool, args, question }
 *  (the change shown for a yes), action (by 'action': 'open_mission_control', for open naming Mission Control; code
 *  opens Ladoa's own window),
 *  noStreamRetries, usage: [per model call], firstMs } */
/** Round 2, item 6 (the catalogue plan's point 4): a request code does alone, before any model, on both routes (the
 *  local route's liteRequest, Claude's route in sidekick.mjs): when code knows the action and all its pieces, code
 *  runs the tool through run (createLiteRunner's, the real tools) and words the line; no model is asked.
 *    - a reminder code can read whole (reminderByCode); a new to-do (todoByCode);
 *    - an action code decided that needs nothing from the model (the owner, 2026-11-27; BY_CODE_ALONE): code's tool
 *      with the to-do whose whole title is in his sentence, his times placed by code, the app as he named it; saved at
 *      once. A day looked up ("what's on Friday?") is worded from show_day's result.
 *  blocked(id): whether that to-do has a block (a move needs one). → null (not code's: the model's), or { by: 'code'
 *  (done, or the tool's failure said), 'ask' (a question worded by code; nothing saved), 'action' (open naming
 *  Mission Control: out.action), reply, calls: [{ name, args, ok, by: 'code', asked }], action } */
export async function codeRequest({ said, run, now = Date.now(), hours = { dayStart: 540, dayEnd: 1080 }, items = [], persona = '', blocked = () => false, hasDue = () => false, confirm = null, check = null, fields = null, apps = [] }) { // fields: { items, of } (fieldanswers.mjs); apps: the apps he has opened before (BROKEN M42)
  const c = check ?? createRequestCheck({ said, now, hours, items, name: persona, blocked, hasDue, apps });
  const place = (n, a, o) => c.place(n, a, o);
  const calls = [];
  const done = (by, reply, more = {}) => ({ by, reply, calls, ...more });
  const failed = (res, what) => `That didn't work: ${(heardText(res.text) || what).replace(/[.\s]+$/, '')}. ${NOT_SAVED}`; // BROKEN M22: no tool's name in what he hears
  // The owner, 2026-12-10 (item 2): a question about a to-do's own fields, answered from what code holds.
  const fa = fields ? (() => { try { return fieldAnswer(said, { items: fields.items ?? items, of: fields.of, now }); } catch { return null; } })() : null;
  if (fa) return done('code', fa.reply, { fields: fa.field });
  // A reminder code can read whole, and a new to-do: made by code.
  const mine = reminderByCode(said, { items, now, ...hours, name: persona });
  const todo = mine ? null : todoByCode(said, { items, now, ...hours, name: persona });
  if (todo?.ask) { calls.push({ name: 'remember_commitment', args: {}, ok: false, by: 'code', asked: true }); return done('ask', todo.ask); }
  const made = mine ? { text: mine.text, action: 'remind', due: mine.due } : todo ? { text: todo.text, action: 'todo', due: todo.due } : null;
  if (made) {
    const res = await run('remember_commitment', { text: made.text }, () => ({ action: made.action, places: { due: made.due } }));
    calls.push({ name: 'remember_commitment', args: { text: made.text }, ok: !!res.ok, by: 'code' });
    if (res.ask) return done('code', res.ask); // BROKEN M80
    if (!res.ok) return done('code', failed(res, made.action === 'remind' ? 'the reminder was not saved' : 'the to-do was not saved'));
    c.result('remember_commitment', res);
    return done('code', c.lines.join(' '));
  }
  const d0 = c.decided;
  // The owner, 2026-12-04: which to-do, for part of a title more than one has; the block or the deadline, for a to-do
  // with both (asked with buttons before this on the app's paths; here, a line).
  if (d0?.which || (d0?.action === 'change' && d0.both)) { calls.push({ name: d0.tool ?? 'move_block', args: {}, ok: false, by: 'code', asked: true }); return done('ask', d0.which ? 'Which to-do do you mean? Nothing was changed.' : `${BLOCK_OR_DEADLINE} Nothing was changed.`); }
  if (!(d0 && BY_CODE_ALONE.includes(d0.action) && (NO_TODO_NEEDED.includes(d0.action) || d0.fresh ? true : !!d0.title))) return null;
  // Part of a title: shown first for a yes, always (the owner, 2026-12-04); with no way to ask, not code's.
  const forYes = !!(d0.partial || d0.stated || d0.fresh || d0.yes); // the owner, 2026-12-26: a due day only stated, too; a new block whose title code took from his sentence, and a to-do dropped
  if (forYes && !confirm) return null;
  const added = d0.action === 'addnote' ? { title: d0.note, content: d0.text, append: true, near: true, ...(d0.loose ? { only: true } : {}) } : d0.action === 'notefor' ? { title: d0.note, content: d0.text } : null; // BROKEN 45 and M17: his words for the title and the text, always shown for a yes
  if (added && !confirm) return null;
  // Round 4, E4: the three note actions code decides from his words — the title he used, and for a change his own
  // quoted words (the app still shows it before anything is saved).
  const noteArgs = d0.action === 'readnote' ? { title: d0.note } : d0.action === 'editnote' ? { title: d0.note, changes: [{ find: d0.find, replace: d0.replace }] } : d0.action === 'linknote' ? { title: d0.note, task: d0.title?.id ?? '' } : null;
  // Round 4, E6b: the tag, the project and the task he named, in his own words (checks.mjs taskAsked).
  const taskArgs = d0.action === 'tagon' ? { todo: d0.todo, tag: d0.tag }
    : d0.action === 'tagoff' ? { todo: d0.todo, tag: d0.tag, off: true }
      : d0.action === 'inproject' ? { todo: d0.todo, project: d0.project }
        : d0.action === 'projecttodo' ? { project: d0.project, text: d0.text } : null;
  const callName = d0.tool, callArgs = taskArgs ?? noteArgs ?? added ?? (d0.action === 'show' ? {} : d0.action === 'app' ? { what: d0.what, ...(d0.name ? { name: d0.name } : {}) } : decidedCall(d0, callName, {}));
  const act = actionCall(callName, callArgs);
  if (act) { calls.push({ name: act, args: {}, ok: true, by: 'code' }); return done('action', '', { action: act }); }
  const res = await run(callName, callArgs, place, undefined, forYes || added ? { confirm } : {});
  if (taskArgs && res.ok && NEITHER_THERE.test(String(res.text ?? ''))) return null; // BROKEN M45: neither the task nor the tag or project is in the app
  // Round 4, E4: a note code tried to read, change or link that the tool wouldn't (another note by that name, a
  // guard of its own): nothing is said and nothing is changed here — the request goes on to the model, as before.
  if (res.notHere || (noteArgs && !res.ok && !res.declined && !res.ask)) return null;
  const entry = forYes || added ? entryOf(d0, said, { now, ...hours, name: persona }) : null; // the living table, step 2: whose question it was, for the count of noes
  if (res.declined) {
    calls.push({ name: callName, args: res.args ?? callArgs, ok: false, by: 'code', shown: true, answer: res.declined, ...(entry ? { entry } : {}) });
    return done(res.declined === 'no' ? 'declined' : 'unanswered', NOT_SAVED, { shown: { tool: res.tool, args: res.args, question: res.question } });
  }
  calls.push({ name: callName, args: callArgs, ok: !!res.ok, by: 'code', ...(res.ask ? { asked: true } : {}), ...(forYes || (added && res.ok) ? { shown: true, answer: 'yes', ...(entry ? { entry } : {}) } : {}) });
  if (res.ask) return done(res.by ?? 'ask', res.ask);
  if (added && !res.ok) return done('code', refusedAs(res.text));
  if (!res.ok) return done('code', d0.action === 'show' ? `That didn't work: ${(heardText(res.text) || 'it failed').replace(/[.\s]+$/, '')}.` : failed(res, 'it failed'));
  if (d0.action === 'show') return done('code', dayReply(res.text) || 'Nothing is on the calendar that day.');
  if (d0.action === 'app') return done('code', String(res.text ?? '').trim() || 'I couldn\'t read that from Super Productivity.');
  if (d0.action === 'readnote') return done('code', noteAloud(res.text) || 'That note is empty.'); // round 4, E4: his own words; BROKEN M23: as he hears them
  if (d0.action === 'editnote' || d0.action === 'linknote') return done('code', String(res.text ?? '').trim() || 'Done.'); // its line is code's own (appread.mjs)
  if (d0.action === 'priority') return done('code', res.say);
  if (taskArgs) return done('code', String(res.text ?? '').split('\n')[0].trim() || 'Done.'); // round 4, E6b: code's own line, naming what the task had before
  c.result(callName, res);
  return done('code', c.lines.join(' ') || 'Done.');
}

// ---- Round 3, item 6 (the owner's yes of 2026-12-07): the sentence shapes, on both routes ----
const SAME_KEYS = ['id', 'todo', 'title', 'text', 'status', 'due', 'date'];
const clockMin = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** A call's time as start, length and end, in minutes (the owner's answer 2 of 2026-12-07: the same length in another
 *  form, minutes or a start and an end that give it, is the same). A call whose minutes and end disagree: null. */
function spanOf(a) {
  const raw = (k) => (a?.[k] == null || a[k] === '' ? null : a[k]);
  const st = clockMin(raw('start')), en = clockMin(raw('end')), mn = raw('minutes') == null ? null : Number(raw('minutes'));
  if (raw('start') != null && st == null) return { other: `${raw('start')}|${raw('end')}|${raw('minutes')}` };
  if (raw('end') != null && en == null) return { other: `${raw('start')}|${raw('end')}|${raw('minutes')}` };
  if (mn != null && !Number.isFinite(mn)) return null;
  if (st != null && en != null && mn != null && en - st !== mn) return null;
  return { start: st, minutes: mn ?? (st != null && en != null ? en - st : null), end: en ?? (st != null && mn != null ? st + mn : null) };
}
/** Whether two calls are the same change: the tool, the to-do (or a new entry's words, in any case), the day, the
 *  time, the length (in any form), the status and the due time. */
export function sameCall(x, y, now = Date.now()) {
  if (!x || !y || x.tool !== y.tool) return false;
  const day = (v) => { const d = typeof v === 'string' ? dayFrom(v, now) : null; return d ? ymd(d) : v ?? null; };
  const norm = (a, k) => { const v = a?.[k]; if (v == null || v === '') return null; if (k === 'date') return day(v); if (k === 'text' || k === 'title') return String(v).toLowerCase().replace(/\s+/g, ' ').trim(); return typeof v === 'number' ? v : String(v); };
  const sx = spanOf(x.args), sy = spanOf(y.args);
  return !!sx && !!sy && JSON.stringify(sx) === JSON.stringify(sy) && SAME_KEYS.every((k) => norm(x.args, k) === norm(y.args, k));
}
/** Code's replay of a candidate shape on his sentence (answer 2): the call the shape gives, worked out as it would run
 *  (run.dry, a fresh check placing his times), is the call that ran: { tool, args }. */
export async function shapeReplay({ said, shape, real, run, fill = [], now = Date.now(), hours, items = [], persona = '', blocked = () => false, hasDue = () => false }) {
  const f = fitShape(shape, said, fill);
  if (!f || typeof run?.dry !== 'function') return false;
  const c = createRequestCheck({ said, now, hours, items, name: persona, blocked, hasDue });
  let res = null;
  try { res = await run.dry(shape.tool, argsOf(shape, f.text), (n, a, o) => c.place(n, a, o)); } catch { return false; }
  return !!res?.dry && sameCall(res.dry, real, now);
}
/** A learned shape the sentence fits, after code's own rules and before the model (on both routes): the shape's call,
 *  his times placed by code, always shown for his yes (answer 3); no model is asked. A fit that doesn't work out as a
 *  call (no such to-do, a time code would ask about, another change code read from his words, two shapes that fit
 *  differently) isn't used: the sentence goes to the model, as before. shapes: { list, fill }. → null, or { by: 'shape'
 *  (saved) | 'declined' | 'unanswered' | 'ask' | 'code' (failed), reply, calls, shown, shape, answer: 'yes' | 'no' |
 *  'none' | null } */
export async function shapeRequest({ said, run, shapes, now = Date.now(), hours = { dayStart: 540, dayEnd: 1080 }, items = [], persona = '', blocked = () => false, hasDue = () => false, confirm = null, check = null }) {
  if (!shapes?.list?.length || !confirm || typeof run?.dry !== 'function') return null;
  const fit = fitAll(shapes.list, said, shapes.fill ?? []);
  if (!fit?.shape) return fit?.conflict ? { conflict: true } : null;
  const s = fit.shape, args = argsOf(s, fit.text);
  const c = check ?? createRequestCheck({ said, now, hours, items, name: persona, blocked, hasDue });
  if (c.decided?.tool && c.decided.tool !== s.tool) return null;
  const fresh = createRequestCheck({ said, now, hours, items, name: persona, blocked, hasDue });
  let dry = null;
  try { dry = await run.dry(s.tool, args, (n, a, o) => fresh.place(n, a, o)); } catch { dry = null; }
  if (!dry?.dry) return null;
  const res = await run(s.tool, args, (n, a, o) => c.place(n, a, o), undefined, { confirm });
  const call = { name: s.tool, args, by: 'shape' };
  if (res.declined) return { by: res.declined === 'no' ? 'declined' : 'unanswered', reply: NOT_SAVED, calls: [{ ...call, ok: false, shown: true, answer: res.declined }], shown: { tool: res.tool, args: res.args, question: res.question }, shape: s, answer: res.declined };
  if (res.ask) return { by: res.by ?? 'ask', reply: res.ask, calls: [{ ...call, ok: false, asked: true }], shape: s, answer: null };
  if (!res.ok) return { by: 'code', reply: `That didn't work: ${(heardText(res.text) || 'it failed').replace(/[.\s]+$/, '')}. ${NOT_SAVED}`, calls: [{ ...call, ok: false, shown: true, answer: 'yes' }], shape: s, answer: 'yes' };
  c.result(s.tool, res);
  return { by: 'shape', reply: c.lines.join(' ') || res.say || 'Done.', calls: [{ ...call, ok: true, shown: true, answer: 'yes' }], shape: s, answer: 'yes' };
}

/** shapes (round 3, item 6), or null: { list: the shapes kept, fill: the small words, use: fit them, learn: offer one
 *  after a yes, titles, masked: the never rules' }. With learn, a change the model chose that was shown, said yes to
 *  and ran, the request's one change (reads aside: the owner's answer 3 of 2026-12-07), whose shape code's replay
 *  gives back (shapeReplay), is out.learn. */
export async function liteRequest(o) {
  const holder = { learnt: null };
  const out = await liteRequestOnce({ ...o, holder });
  const c = out.calls.filter((x) => !READS.has(x.name));
  if (holder.learnt && c.length === 1 && c[0].ok && c[0].by === 'model' && c[0].shown && c[0].answer === 'yes' && c[0].name === holder.learnt.tool) out.learn = holder.learnt;
  return out;
}
async function liteRequestOnce({ chat, run, name, model, said, state, history = [], note = null, maxSteps = 4, now = Date.now(), hours = { dayStart: 540, dayEnd: 1080 }, items = [], confirm = async () => null, confirmChanges = true, persona = '', blocked = () => false, hasDue = () => false, shapes = null, holder = {}, more = [], named = null, fields = null, gateReads = null, afterClaim = 'code', apps = [], kinds = false }) { // kinds: round 4, B1, the local route only
  // afterClaim (BROKEN M13): 'code', 'both' (and a second model turn where code has no reading) or 'off' // gateReads: round 4, A2a, the kinds gated on Venice's route (readsask.mjs gatedKinds); null on the local route // fields: what code holds of each to-do (item 2) // named: the one to-do code resolved, put in front of a reply that leaves it out (the owner, 2026-12-10, answer b) // persona: its name, which may come before "remind me" and the other frames
  const system = { role: 'system', content: liteSystem(name) }, newest = liteMessage({ name, said, state, history, note });
  // Venice's tools, proposed (2026-12-08), measured by the bench only (TOOLS=actions): more, tools with no arguments
  // that end the request as an action code does, as open naming Mission Control does. Nothing passes more in the app.
  const moreNames = new Set(more.map((t) => t.function.name)), withMore = more.length ? { tools: [...LITE_TOOLS, ...more] } : {};
  const messages = [system, { role: 'user', content: newest }];
  const out = { reply: '', by: 'model', calls: [], noStreamRetries: 0, usage: [], firstMs: null };
  const check = createRequestCheck({ said, now, hours, items, name: persona, blocked, hasDue, apps });
  const place = (n, a, o) => check.place(n, a, o);
  let lastRead = '', lastReadName = '', seeded = false, failedChange = ''; // failedChange: the last change the tool refused (round 5, T4)
  const done = (by, reply) => { out.by = by; out.reply = reply; return out; };
  // Round 2, item 6: what code does alone, with no model call (codeRequest).
  const coded = await codeRequest({ said, run, now, hours, items, persona, blocked, hasDue, confirm, check, fields, apps });
  if (coded) { out.calls.push(...coded.calls); if (coded.action) out.action = coded.action; if (coded.shown) out.shown = coded.shown; if (coded.fields) out.fields = coded.fields; return done(coded.by, coded.reply); }
  // Round 3, item 6: a learned shape, before the model.
  if (shapes?.use) {
    const sh = await shapeRequest({ said, run, shapes, now, hours, items, persona, blocked, hasDue, confirm, check });
    if (sh?.conflict) out.shapeConflict = true;
    else if (sh) { out.calls.push(...sh.calls); if (sh.shown) out.shown = sh.shown; out.shape = { id: sh.shape.id, tool: sh.shape.tool, answer: sh.answer }; return done(sh.by, sh.reply); }
  }
  if (pointsAtNothing(said, { now, ...hours, name: persona })) return done('ask', WHICH_ONE); // BROKEN M16
  // Feature 14: reading a file he named, decided by code ("read segment.py"): code reads it first (the file tool finds
  // it by name in his folders); the model only words the answer. What the tool refuses is said as it is.
  if (check.decided?.action === 'read') {
    const res = await run('read_file', { file: check.decided.file }, place);
    out.calls.push({ name: 'read_file', args: { file: check.decided.file }, ok: !!res.ok, by: 'code' });
    if (!res.ok) return done('code', heardText(res.text) || 'That file couldn\'t be read.'); // BROKEN M22: never "find_files finds …"
    check.result('read_file', res);
    lastRead = res.text; lastReadName = 'read_file';
    messages.push({ role: 'assistant', content: null, tool_calls: [{ id: 'code_read_file', type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ file: check.decided.file }) } }] }, { role: 'tool', tool_call_id: 'code_read_file', content: res.text });
    seeded = true;
  }
  let retried = false;
  // Round 4, B1 (the owner, 2026-12-27; kinds.mjs): where the model's own answer can't stand, it picks the kind of request from a
  // fixed list, once in a request at most. Used only when it is whole: a to-do given up that is on the list, or a stretch of time
  // for something he named; always shown for a yes. Anything else leaves what he hears as it was.
  const dryOf = async (n, a) => { try { return (await run.dry(n, a, place))?.dry ?? null; } catch { return null; } };
  let picked = null; // what the list gave: { k }, kept for the rest of the request
  const listed = async (named = '', from = null) => { // named: the to-do as the model named it; from: what it would take the place of
    if (!kinds || typeof run?.dry !== 'function') return null;
    if (!picked) {
      picked = { k: null };
      const t0 = performance.now(), kind = out.kind = { key: null, ms: 0, used: false };
      try { const r = await chat(kindBody(model, said)); out.usage.push(r.usage ?? null); picked.k = readKind(withoutThinking(r.content)); } catch (e) { if (['AbortError', 'TimeoutError'].includes(e?.name)) throw e; }
      kind.ms = Math.round(performance.now() - t0); kind.key = picked.k?.key ?? null;
    }
    const k = picked.k;
    let call = null;
    if (from && !INSTEAD_OF[k?.key]?.includes(from)) return null;
    if (k?.key === 'giveup') { const t = [named, k.name].map((x) => (x ? matchTitle(x, items) : null)).find((x) => x?.title); if (t && hisOwn('giveup', said, t.title)) call = { name: 'update_commitment', args: { todo: t.title, status: 'dropped' } }; }
    if (k?.key === 'block') { const title = blockName(k.name, said, { now, ...hours }); if (title && hisOwn('block', said)) call = { name: 'schedule_block', args: { todo: title } }; }
    const dry = call && await dryOf(call.name, call.args);
    if (!dry || (k.key === 'block' && !(dry.args.start && (dry.args.end || dry.args.minutes)))) return null;
    out.kind.used = true;
    return call;
  };
  /** A change code offers in place of what the model said: shown for a yes, then made. → the request's end. */
  const offer = async (tool, args, placed, by) => {
    const res = await run(tool, args, placed, undefined, { confirm });
    if (res.declined) {
      out.calls.push({ name: tool, args, ok: false, by, shown: true, answer: res.declined });
      out.shown = { tool: res.tool, args: res.args, question: res.question };
      return done(res.declined === 'no' ? 'declined' : 'unanswered', NOT_SAVED);
    }
    out.calls.push({ name: tool, args, ok: !!res.ok, by, ...(res.ask ? { asked: true } : { shown: true, answer: 'yes' }) });
    if (res.ask) return done(res.by ?? 'ask', res.ask);
    if (res.ok) { check.result(tool, res); return done(by, check.lines.join(' ')); }
    return done('code', `That didn't work: ${(heardText(res.text) || 'it failed').replace(/[.\s]+$/, '')}. ${NOT_SAVED}`);
  };
  const refusals = createRefusals();
  turns: for (;;) { // BROKEN M13: one more model turn at most, after a claim with no tool run (afterClaim 'both')
  for (let step = 0; step <= maxSteps; step++) {
    const r = await chat(step === 0 && !seeded ? liteBody(model, [system], { transient_context: newest, ...withMore }) : liteBody(model, messages, withMore));
    out.usage.push(r.usage ?? null); out.noStreamRetries += r.noStreamRetries ?? 0;
    if (out.firstMs == null) out.firstMs = r.firstMs ?? null;
    if (!r.toolCalls?.length) { out.reply = withoutThinking(r.content).trim(); break; } // MINI-1, M3: never its thinking
    if (step === maxSteps) return done('steps', 'That needed more steps than I can take here. Nothing more was changed.');
    // Mission Control (turn 3): open naming it ends the request; no other call of the turn runs and nothing goes back to
    // the model. Code opens Ladoa's own window once the request has ended, never macOS's, with no yes (it only shows).
    const acts = r.toolCalls.map((c) => { let a = {}; try { a = JSON.parse(c.args || '{}'); } catch { a = {}; } return actionCall(c.name, a) ?? (moreNames.has(c.name) ? c.name : null); });
    const at = acts.findIndex(Boolean);
    if (at >= 0) {
      out.calls.push(...r.toolCalls.map((c, i) => (i === at ? { name: acts[at], args: {}, ok: true, by: 'model', ...(acts[at] !== c.name ? { model: { name: c.name, args: c.args } } : {}) } : { name: c.name, args: c.args, ok: false, notRun: true })));
      out.action = acts[at];
      return done('action', check.lines.join(' '));
    }
    const one = check.turn(r.toolCalls.map((c) => c.name));
    if (one) { out.calls.push(...r.toolCalls.map((c) => ({ name: c.name, args: c.args, ok: false, notRun: true }))); return done('one', [...check.lines, one].join(' ')); }
    messages.push({ role: 'assistant', content: r.content || null, tool_calls: r.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.args } })) });
    let stop = null, again = false;
    const from = out.calls.length;
    for (const c of r.toolCalls) {
      let args = {};
      try { args = JSON.parse(c.args || '{}'); } catch { args = null; }
      if (stop) { messages.push({ role: 'tool', tool_call_id: c.id, content: 'Not run.' }); continue; }
      if (!LITE_NAMES.includes(c.name) || !args || typeof args !== 'object' || Array.isArray(args)) {
        out.calls.push({ name: c.name, args: args ?? {}, ok: false });
        messages.push({ role: 'tool', tool_call_id: c.id, content: `Refused: ${LITE_NAMES.includes(c.name) ? 'the arguments are not valid JSON' : `there is no tool ${c.name}`}. Nothing was changed.` });
        again = true;
        continue;
      }
      // Code decided the action from his words: code's tool runs and is saved at once. Else a change the model chose
      // is shown first. BROKEN M48: an action code does alone (codeRequest) and gave back is not code's any more: a note
      // that isn't there ("add milk to my shopping list note").
      const d = check.changes(c.name) && !BY_CODE_ALONE.includes(check.decided?.action) ? check.decided : null;
      let callName = d ? d.tool : c.name, callArgs = d ? decidedCall(d, c.name, args) : args, by = d ? 'code' : 'model', first = null; // first: the model's own call, where the list's took its place
      const ask0 = !d && check.changes(callName) && confirmChanges ? confirm : null;
      // Round 3, item 6: after his yes, before it runs (the to-dos as they were), code's replay of the shape it teaches.
      const ask = ask0 && shapes?.learn ? async (q) => {
        const y = await ask0(q);
        if (y === true) {
          const cand = shapeOf(said, { n: c.name, a: args }, { fill: shapes.fill ?? [], titles: shapes.titles ?? [], masked: shapes.masked ?? [] });
          holder.learnt = cand?.tool && await shapeReplay({ said, shape: cand, real: { tool: q.tool, args: q.args }, run, fill: shapes.fill ?? [], now, hours, items, persona, blocked, hasDue }) ? cand : null;
        }
        return y;
      } : ask0;
      // Round 4, A2a: a note's text, the day's note or a file is read only when his own words ask for it; with the
      // words there and the intention unclear, one fixed question first (readsask.mjs). Venice's route only.
      // Round 4, E6c (BROKEN 3, 4 and 34): a sentence where the word is not his vault at all reads nothing on every
      // route, gate or no gate.
      const kindOf = READ_KIND[callName] ?? null;
      const readKind = gateReads?.includes?.(kindOf) ? kindOf : (kindOf && kindOf !== 'files' && notARead(said, kindOf) ? kindOf : null);
      if (readKind) {
        const want = readAsk(said, readKind);
        let allowed = want === 'yes';
        if (want === 'ask') { let y = null; try { y = await confirm({ tool: callName, args: callArgs, question: READ_QUESTION[readKind] }); } catch { y = null; } allowed = y === true; }
        if (!allowed) {
          out.calls.push({ name: callName, args: callArgs, ok: false, by, notRead: want === 'yes' ? 'no' : want });
          messages.push({ role: 'tool', tool_call_id: c.id, content: want === 'no' ? READ_REFUSED[readKind] : READ_NOT_NOW[readKind] });
          again = true;
          continue;
        }
      }
      // B1: a block is taken off only once the list has said it isn't given up; a question of code's about what the model
      // chose is asked only once the list has nothing whole to show.
      const instead = (l) => { first = { name: callName, args: callArgs }; callName = l.name; callArgs = l.args; by = 'list'; };
      if (kinds && by === 'model' && callName === 'unschedule_block' && !namesCalendar(said) && await dryOf(callName, callArgs)) { const l = await listed(callArgs.todo, callName); if (l) instead(l); }
      let res = await run(callName, callArgs, place, undefined, { confirm: by === 'list' ? confirm : ask, offer: confirm });
      if (kinds && res.ask && by === 'model' && res.by !== 'code' && Object.values(INSTEAD_OF).some((x) => x.includes(callName))) { const l = await listed(callArgs.todo, callName); if (l) { instead(l); res = await run(callName, callArgs, place, undefined, { confirm }); } }
      if (res.ask) { out.calls.push({ name: callName, args: callArgs, ok: false, asked: true, by }); stop = { by: res.by ?? 'ask', reply: res.ask }; messages.push({ role: 'tool', tool_call_id: c.id, content: 'Asked him.' }); continue; }
      if (res.declined) {
        out.calls.push({ name: callName, args: callArgs, ok: false, by, ...(first ? { model: first } : {}), shown: true, answer: res.declined });
        out.shown = { tool: res.tool, args: res.args, question: res.question };
        check.called();
        stop = { by: res.declined === 'no' ? 'declined' : 'unanswered', reply: NOT_SAVED };
        messages.push({ role: 'tool', tool_call_id: c.id, content: 'Not saved.' });
        continue;
      }
      out.calls.push({ name: callName, args: callArgs, ok: !!res.ok, by, ...(d ? { model: { name: c.name, args } } : first ? { model: first } : {}), ...(ask || first ? { shown: true, answer: 'yes' } : {}) });
      check.result(callName, res);
      if (check.changes(callName)) failedChange = res.ok ? '' : String(res.text || 'it failed');
      if (!(res.ok && check.changes(callName))) { again = true; if (res.ok) { lastRead = res.text; lastReadName = callName; } }
      messages.push({ role: 'tool', tool_call_id: c.id, content: res.text || (res.ok ? 'Done.' : 'Failed.') });
    }
    if (stop) return done(stop.by, [...check.lines, stop.reply].join(' '));
    if (!again) return done('tools', check.lines.join(' '));
    refusals.turn();
    if (refusals.end(step, out.calls.slice(from).some((c) => c.ok))) return done('refused', [...check.lines, failedChange ? refusedAs(failedChange) : refusedLine(refusals.count, out.calls.some((c) => c.ok && check.changes(c.name)))].join(' '));
  }
  // A tool call written out as text: never shown, spoken or run; a code-worded line instead.
  if (writtenCall(out.reply)) { out.written = true; return done('written', check.lines.length ? [...check.lines, WRITTEN_CALL_AFTER].join(' ') : WRITTEN_CALL); }
  // An empty answer after a read: the result itself, without its ids; never in place of a refused change (failedChange).
  const empty = !out.reply && !failedChange && lastRead;
  const worded = { show_day: dayReply, read_note: noteAloud, read_daily: (t) => noteAloud(t, { titled: false }) }[lastReadName] ?? heardText;
  const f = check.finish(empty ? worded(lastRead) : out.reply); // BROKEN M27: worded for him; M23: a note too
  // BROKEN M13 (the owner, 2026-12-22): a change asked, a claim and no change tool called: code's own reading shown
  // for a yes first; where code has none, with afterClaim 'both', the model gets one more turn, told what happened.
  if (f.replaced && f.changeClaimed && check.changeAsked && !out.calls.some((c) => check.changes(c.name)) && afterClaim !== 'off' && !retried) {
    const reading = confirmChanges ? readingForYes(said, { items, now, ...hours, name: persona }) : null;
    if (reading) {
      out.afterClaim = 'code';
      return offer(reading.tool, reading.args, () => ({ action: reading.action, places: reading.due ? { due: reading.due } : {} }), 'code');
    }
    if (afterClaim === 'both') {
      retried = true; out.afterClaim = 'model';
      messages.push({ role: 'assistant', content: out.reply || '' }, { role: 'user', content: `(From the app, not said by ${name}: no tool ran, so nothing was changed. Call the tool for what ${name} asked, or say in one short sentence that you can't.)` });
      seeded = true; out.reply = '';
      continue turns;
    }
  }
  // B1: nothing was called, and he would hear that nothing was done, a question or an offer: with a time he gave (only ever
  // a block then: a to-do that is only named asks for nothing).
  if (kinds && !out.calls.length && ((f.replaced && f.reply.includes(CLAIM_CHANGE)) || (!f.replaced && (/\?["”')\]]*\s*$/.test(f.reply) || f.reply.split(/(?<=[.!?])\s+|\n+/).some(onlyOffers)) && readTimes(said, { now, ...hours }).times.length))) {
    const l = await listed('', f.replaced ? null : 'question');
    if (l) return offer(l.name, l.args, place, 'list');
  }
  if (f.replaced) { out.replaced = f.replaced; out.changeClaimed = !!f.changeClaimed; } // the owner, 2026-12-05: logged, never the words
  // Round 5, T4: a change the tool refused, and nothing from the model after it: the refusal, in code's words, worded
  // for him (heardText, BROKEN M22 and M27)
  if (!f.reply && failedChange) return done('code', refusedAs(failedChange));
  let final = f.reply;
  if (named && f.by === 'model' && !empty) { final = withName(f.reply, named); if (final !== f.reply) out.named = true; }
  return done(f.by === 'model' && empty ? 'empty' : f.by, final);
  }
}
