// The living table, step 2 (the owner, 2026-12-26): one sentence taken through the whole of what code reads, in the app's own order
// (order.mjs), typed or spoken, on one of the three routes, for test/living-table.test.mjs. The readers are the app's; the
// local and Venice routes run the real lite request, Claude's the real codeRequest, as the sidecar does. The model is a
// stand-in that only records that it was reached; nothing is saved, opened or sent. Made-up to-dos (the bench's set L).
import { isBareNo, isClosing, isDismissal, isFillerOnly } from '../answers.mjs';
import { NOW, isToday, planFor, standIns, todosFor } from '../bench/world.mjs';
import { ROW_FRAMES, WORD_ROWS, decideAction } from '../checks.mjs';
import { companyAsk } from '../company.mjs';
import { isReviewAsk } from '../daily.mjs';
import { FRAMES as DONE_FRAMES, doneAsk, whichIt } from '../donewords.mjs';
import { FRAMES as FIELD_FRAMES } from '../fieldanswers.mjs';
import { FIND, WHERE, WHICH, findAsk } from '../findany.mjs';
import { isLeftAsk } from '../ledger.mjs';
import { codeRequest, createLiteRunner, liteRequest } from '../lite.mjs';
import { understand } from '../meaning.mjs';
import { IT_FRAMES, WHICH_ONE, referTo } from '../mentioned.mjs';
import { thinkAsk, useAsk } from '../models.mjs';
import { FIRST, SPOKEN, TYPED, firstOf } from '../order.mjs';
import { isMissionClose, isMissionOpen, smallFill } from '../phrases.mjs';
import { BOOK, PUT, WHICH_FRAMES, WHICH_QUESTION, blockOrDeadline, missingPiece, whichToDo } from '../pieces.mjs';
import { FRAMES as PI_FRAMES, piAsked } from '../piframe.mjs';
import { LIFT, liftAsk } from '../privacy.mjs';
import { isWaitingAsk } from '../quiet.mjs';
import { rateAsk } from '../rating.mjs';
import { cantLocally, cantOnVenice, privateAsk } from '../route.mjs';
import { isCheckAsk } from '../selfcheck.mjs';
import { isStandDown, isWake, standWords } from '../standdown.mjs';
import { FRAMES as CORRECT_FRAMES, readCorrection } from '../corrections.mjs';
import { isUndoAsk } from '../undo.mjs';
import { isVaultAsk } from '../vaultmap.mjs';
import { veniceGate } from '../veniceroute.mjs';

export const ROUTES = ['local', 'venice', 'claude'];
/** Every frame in the code, by its name in living-table.json, and the rows and readers that go by words alone. */
export const FRAMES = new Map(Object.entries({ ...ROW_FRAMES, done: DONE_FRAMES, which: WHICH_FRAMES.map((f) => f[1]), mentioned: IT_FRAMES, piece: [BOOK, PUT], field: FIELD_FRAMES.map((f) => f[0]), find: [WHERE, FIND, WHICH], correct: CORRECT_FRAMES, pi: PI_FRAMES, lift: LIFT })
  .flatMap(([k, list]) => list.map((re, i) => [`${k}.${i + 1}`, re])));
export const WORDS = WORD_ROWS;

// Which frames fit, seen from outside: each frame's own exec notes a match (RegExp's test, match and replace all go through it).
let hits = new Set();
for (const [name, re] of FRAMES) re.exec = function exec(s) { const m = RegExp.prototype.exec.call(this, s); if (m) hits.add(name); return m; };

const NAME = 'Jarvis', PERSONA = { name: NAME, address: 'sir' }, fill = smallFill(PERSONA);
const ITEMS = [...todosFor('L'), { id: 't6', title: 'Thesis chapter 3' }, ...todosFor('a')].map((t) => ({ ...t, kind: 'commitment' })); // t6: two to-dos share "thesis chapter"; set a's: its spent sentences are examples now
const PLAN = [...planFor('L'), ...planFor('a')], DUE = new Set(['k3f9', 'p2x7', 'e1']);
const blocked = (id) => PLAN.some((b) => b.todo === id), hasDue = (id) => DUE.has(id);
const HOURS = { dayStart: 540, dayEnd: 1080 }, CTX = { items: ITEMS, now: NOW, ...HOURS, name: NAME };
const FIELDS = { items: ITEMS, of: () => ({ done: false, due: NOW, block: { start: NOW, minutes: 60 }, urgent: false, important: false }) };
const OF_L = standIns('L'), OF_A = standIns('a'), A_IDS = new Set(todosFor('a').map((t) => t.id)); // a call about one of set a's to-dos is answered by its world
const pick = (of) => (a) => of(A_IDS.has(a?.todo ?? a?.id) ? OF_A : OF_L)(a);
const WORLD = { ...OF_L, tools: Object.fromEntries(Object.keys(OF_L.tools).map((n) => [n, pick((w) => w.tools[n])])), blocks: Object.fromEntries(Object.keys(OF_L.blocks).map((n) => [n, pick((w) => w.blocks[n])])) };

/** What code does with a sentence. how: 'typed' | 'spoken'; route; listed: how many to-dos were just named (0, 1 or 2);
 *  asked: its reply on screen asked him something.
 *  → { reader, frames: the frames that fitted there, action (of a decided row, by its name in the table), kind: 'action' |
 *  'tool' | 'question' | 'line' | 'named', what, shown: a change shown for a yes, partial: named by part of its title, stated:
 *  a due day only stated, entry: the one the app counts his no for }, or { reader: 'model' }. */
export async function walk(said, { how = 'typed', route = 'local', listed = 0, asked = false, corrects = false } = {}) { // corrects: a change to a to-do was just shown (corrections.mjs)
  const near = ['k3f9', 'p2x7'].slice(0, listed), levels = [[], [], near.map((id) => ITEMS.find((i) => i.id === id))];
  let out = null;
  const took = (reader, kind, what, more = {}) => { out = { reader, kind, what, shown: false, frames: [...hits], ...more }; return true; };
  const asking = (f) => { hits = new Set(); return f(); };
  const first = {
    standDown: () => isStandDown(said, ...standWords('stand down').length ? [standWords('stand down'), fill] : []) && took('standDown', 'action', 'standDown'),
    mission: () => (isMissionOpen(said, fill) ? took('mission', 'action', 'missionOpen') : isMissionClose(said, fill) && took('mission', 'action', 'missionClose')),
    company: () => { const c = companyAsk(said, fill); return !!c && took('company', 'action', c === 'on' ? 'companyOn' : 'companyOff'); },
    filler: () => isFillerOnly(said, [NAME, 'sir']) && took('filler', 'action', 'dropped'),
    wake: () => isWake(said, fill) && took('wake', 'action', 'wake'),
    closing: () => (asked && isDismissal(said, fill) ? took('closing', 'action', 'dismissed') : isClosing(said, fill) ? took('closing', 'action', 'thanks') : isBareNo(said, fill) && took('closing', 'action', 'no')), // flow.mjs closing()
  };
  if (firstOf(FIRST, first)) return out;

  // a sentence code completes with a title goes on from there: the first reader took it, the rest says what it led to
  const goOn = async (text, from, by) => {
    const then = { done: () => doneOf(text), which: () => whichOf(text), piece: () => pieceOf(text) };
    out = null; hits = new Set();
    const more = firstOf(['done', 'which', 'piece'], then) ? out : await onRoute(text, route);
    return { ...(more.reader === 'model' ? { kind: 'named', what: 'model', shown: false } : more), reader: from, frames: by };
  };
  let completed = null;
  const doneOf = (s) => { const d = asking(() => doneAsk(s, { items: ITEMS, fill })), t = d?.it ? whichIt(levels) : d; return !!t && (t.which ? took('done', 'question', 'which is done') : took('done', 'tool', 'update_commitment')); };
  const whichOf = (s) => {
    const w = asking(() => whichToDo(s, CTX));
    if (!w) return asking(() => !!blockOrDeadline(s, { ...CTX, blocked, hasDue })) && took('which', 'question', 'The block or the deadline?', { frames: [] });
    const t = w.it ? whichIt(levels) : w;
    if (!t) return false;
    if (t.which) return took('which', 'question', WHICH_QUESTION, { frames: w.it ? [...hits] : [] });
    completed = [w.fill(t), 'which', [...hits]];
    return took('which', 'named', 'model');
  };
  const pieceOf = (s) => { const p = asking(() => missingPiece(s, { ...CTX, free: () => [] })); return !!p && took('piece', 'question', p.question, { action: p.action }); };
  const middle = {
    review: () => isReviewAsk(said, fill) && took('review', 'action', 'review'),
    waiting: () => isWaitingAsk(said, fill) && took('waiting', 'action', 'waiting'),
    left: () => isLeftAsk(said, fill) && took('left', 'action', 'left'),
    check: () => isCheckAsk(said, fill) && took('check', 'action', 'check'),
    meaning: () => { const m = asking(() => understand(said, { fill })); return !!m?.action && took('meaning', 'action', m.action, { frames: [] }); },
    done: () => doneOf(said),
    which: () => whichOf(said),
    mentioned: () => {
      const r = asking(() => referTo(said, { ...CTX, list: near, fill, blocked, hasDue }));
      if (!r) return false;
      if (r.which) return took('mentioned', 'question', r.question ?? WHICH_ONE);
      completed = [r.texts?.[0] ?? r.text, 'mentioned', [...hits]];
      return took('mentioned', 'named', 'model');
    },
    find: () => { hits = new Set(); return !!findAsk(said, { persona: NAME }) && took('find', 'action', 'find'); },
    piece: () => pieceOf(said),
    vault: () => isVaultAsk(said, fill) && took('vault', 'line', 'the vault'),
    correct: () => { const r = corrects && asking(() => readCorrection(said, { last: { tool: 'move_block', id: 'k3f9', title: 'Budget review', said: 'Move the numbers to Friday at 10.', args: { todo: 'k3f9' } }, items: ITEMS, near })); return !!r && took('correct', 'tool', 'move_block', { shown: true }); },
    undo: () => isUndoAsk(said, fill) && took('undo', 'action', 'undo'),
  };
  if (firstOf(how === 'typed' ? TYPED : SPOKEN, middle)) return completed ? goOn(...completed) : out;
  return onRoute(said, route);
}

/** On the route, before any model (sidekick.mjs promptRun, in order.mjs's ON_ROUTE). */
async function onRoute(said, route) {
  const is = (reader, kind, what, more = {}) => ({ reader, kind, what, shown: false, frames: [...hits], ...more });
  hits = new Set();
  const p = privateAsk(said, fill);
  if (p) return is('private', 'action', p.back ? 'back' : 'private');
  if (useAsk(said, fill)) return is('use', 'action', 'use');
  if (rateAsk(said, fill)) return is('rate', 'action', 'rate');
  if (thinkAsk(said, fill)) return is('think', 'action', 'think');
  if (liftAsk(said)) return is('lift', 'action', 'lift');
  hits = new Set();
  const pi = piAsked(said);
  if (pi?.prompt) return is('pi', 'action', 'pi', { shown: true });
  if (pi?.ask && route !== 'claude') return is('pi', 'question', pi.ask);
  const cant = route === 'local' ? cantLocally(said) : route === 'venice' ? cantOnVenice(said) : null;
  if (cant) return is('cant', 'line', cant);
  // the real request, its tools the bench's made-up world; every question for a yes is noted and not answered
  let asked = 0, reached = 0;
  const run = createLiteRunner({ tool: (n) => (WORLD.tools[n] ? { execute: async (a) => WORLD.tools[n](a) } : null), blocks: WORLD.blocks, todos: async () => ITEMS, readDaily: async () => '## Plan', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN.filter(isToday) : []), blockOf: async (id) => PLAN.find((b) => b.todo === id) ?? null, dueOf: async () => null, noteThere: WORLD.noteThere });
  const confirm = async () => { asked++; return null; };
  const given = { said, run, now: NOW, hours: HOURS, items: ITEMS, persona: NAME, blocked, hasDue, confirm, fields: FIELDS };
  const d = decideAction(said, { ...CTX, blocked, hasDue });
  hits = new Set();
  const out = route === 'claude' ? await codeRequest(given)
    : await liteRequest({ ...given, chat: async () => { reached++; return { content: 'Right.', toolCalls: [], usage: null, firstMs: 1 }; }, name: 'Office', model: 'stand-in', state: '', confirmChanges: true, ...(route === 'venice' ? { gateReads: veniceGate() } : {}) });
  const row = d ? (d.changed ? 'change' : d.by ?? d.action) : null;
  if (!out || reached) {
    // code decided the action and the model only words it: a note, a reminder or a to-do code couldn't word, a file read out
    if (d && ['note', 'remind', 'todo'].includes(d.action)) return is('decided', 'tool', d.tool, { action: row });
    if (d?.action === 'read' && route !== 'claude') return is('decided', 'tool', d.tool, { action: row });
    return { reader: 'model', frames: [], shown: false };
  }
  if (out.fields) return is('field', 'line', 'field');
  const call = out.calls[0], shown = asked > 0;
  if (!call) return is('nothing', 'question', out.reply);
  if (call.asked && !shown) return is(call.name === 'remember_commitment' ? 'todo' : 'decided', 'question', out.reply, { action: row });
  const reader = call.name === 'remember_commitment' ? (d?.action === 'remind' ? 'reminder' : 'todo') : 'decided';
  return is(reader, 'tool', call.name, { shown, action: row, partial: !!d?.partial, stated: !!d?.stated, entry: call.entry ?? null });
}
