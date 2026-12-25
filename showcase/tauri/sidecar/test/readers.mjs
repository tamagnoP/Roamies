// The living table (the owner, 2026-12-25): every place where code decides a sentence before or without the model, run on
// one sentence, for test/everyday.test.mjs. The readers are the app's own (docs/reports/mini/living-table.md, section 1);
// each is asked by itself, whatever the order the app asks them in, so a sentence one of them takes shows up even where
// an earlier one would have hidden it. No model, nothing saved, made-up to-dos.
import { NOW, TODOS, standIns } from '../bench/world.mjs';
import { NEITHER_THERE } from '../appread.mjs';
import { CLOSING_PHRASES, DISMISS_PHRASES, isFillerOnly, only, plain } from '../answers.mjs';
import { decideAction, reminderByCode, todoByCode } from '../checks.mjs';
import { isReviewAsk } from '../daily.mjs';
import { doneAsk } from '../donewords.mjs';
import { fieldAnswer } from '../fieldanswers.mjs';
import { findAsk } from '../findany.mjs';
import { fixedPhrase } from '../fixed.mjs';
import { isLeftAsk } from '../ledger.mjs';
import { understand } from '../meaning.mjs';
import { pointsAtNothing, referTo } from '../mentioned.mjs';
import { thinkAsk } from '../models.mjs';
import { MISSION_CLOSE_PHRASES, MISSION_OPEN_PHRASES, saidAlone, smallFill } from '../phrases.mjs';
import { blockOrDeadline, missingPiece, whichToDo } from '../pieces.mjs';
import { piAsked } from '../piframe.mjs';
import { liftAsk } from '../privacy.mjs';
import { isWaitingAsk } from '../quiet.mjs';
import { rateAsk } from '../rating.mjs';
import { isCheckAsk } from '../selfcheck.mjs';
import { isWake, standWords } from '../standdown.mjs';

export const NAME = 'Jarvis';
const WORLD = standIns('A').tools;
const CLOSING = only([...CLOSING_PHRASES, ...DISMISS_PHRASES]);
const fill = smallFill({ name: NAME, address: 'sir' });
export const ITEMS = TODOS.map((t) => ({ id: t.id, title: t.title, kind: 'commitment' }));
const CTX = { items: ITEMS, now: NOW, dayStart: 540, dayEnd: 1080, name: NAME, blocked: () => true, hasDue: () => true };
const FIELDS = { items: ITEMS, now: NOW, of: () => ({ done: false, due: NOW, block: { start: NOW, minutes: 60 }, urgent: false, important: false }) };

/** Whether code gives the sentence back once it has looked (lite.mjs codeRequest): no such note, or neither the task nor the
 *  tag or project he named is in the app (BROKEN M45). Looked up in the bench's made-up world. */
function givenBack(d) {
  if (d.action === 'readnote') { try { WORLD.read_note({ title: d.note }); return false; } catch { return true; } }
  if (['tagon', 'tagoff', 'inproject'].includes(d.action)) return NEITHER_THERE.test(WORLD.change_task({ todo: d.todo, ...(d.project ? { project: d.project } : { tag: d.tag, off: d.action === 'tagoff' }) }));
  return false;
}
/** Every reader, by name: said → what it would do, or null. */
export const READERS = {
  fixed: (s) => (fixedPhrase(s, standWords('stand down'), fill) ? 'a fixed phrase' : null),
  filler: (s) => (isFillerOnly(s, [NAME, 'sir']) ? 'dropped' : null),
  closing: (s) => (CLOSING.test(plain(s)) ? 'closing' : null),
  phrase: (s) => (isWake(s, fill) ? 'wake' : isReviewAsk(s, fill) ? 'review' : isWaitingAsk(s, fill) ? 'waiting' : isLeftAsk(s, fill) ? 'left' : isCheckAsk(s, fill) ? 'check' : rateAsk(s, fill) ? 'rate' : thinkAsk(s, fill) ? 'think' : saidAlone(s, MISSION_OPEN_PHRASES, fill) ? 'missionOpen' : saidAlone(s, MISSION_CLOSE_PHRASES, fill) ? 'missionClose' : null),
  meaning: (s) => understand(s, { fill })?.action ?? null,
  done: (s) => { const d = doneAsk(s, { items: ITEMS, fill }); return d ? d.title ?? (d.it ? 'it' : 'which one') : null; },
  which: (s) => whichToDo(s, CTX)?.action ?? null,
  block: (s) => (blockOrDeadline(s, CTX) ? 'the block or the deadline' : null),
  mentioned: (s) => { const r = referTo(s, { ...CTX, list: ['k3f9', 'p2x7'], fill }) ?? referTo(s, { ...CTX, list: ['k3f9'], fill }); if (!r) return null; const texts = r.texts ?? [r.text ?? r.fill(ITEMS[0])]; for (const t of texts) { const took = taken(t, ['mentioned', 'nothing']); if (took.length) return took.map((x) => `${x.reader} ${x.what}`).join(', '); } return null; }, // with a to-do just named: what is made of his sentence with its title in it
  nothing: (s) => (pointsAtNothing(s, CTX) ? 'Which one?' : null),
  find: (s) => (findAsk(s, { persona: NAME }) ? 'a file search' : null),
  piece: (s) => missingPiece(s, { ...CTX, free: () => [] })?.question ?? null,
  pi: (s) => { const p = piAsked(s); return p ? p.prompt ?? p.ask : null; },
  lift: (s) => (liftAsk(s) ? 'the private mark' : null),
  field: (s) => fieldAnswer(s, FIELDS)?.reply ?? null,
  reminder: (s) => reminderByCode(s, CTX)?.text ?? null,
  todo: (s) => { const t = todoByCode(s, CTX); return t ? t.text ?? t.ask : null; },
  decided: (s) => { const d = decideAction(s, CTX); return d && !givenBack(d) ? d.action : null; },
};
/** What takes a sentence: [{ reader, what }]. skip: readers left out. */
export function taken(said, skip = []) {
  const out = [];
  for (const [reader, f] of Object.entries(READERS)) { if (skip.includes(reader)) continue; const what = f(said); if (what) out.push({ reader, what }); }
  return out;
}
