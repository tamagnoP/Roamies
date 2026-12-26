// Round 4, E6d (the owner, 2026-12-19): the hand-off to pi, found by code, in his own words, on every route.
//
// Nothing here asks a model anything. The same sentence gives the same prompt on Claude's route, on the local one and
// on Venice's, because code reads it before any of them: no tool for the local model, and not one word about pi in
// its prompt (E6c's lesson, LESSONS.md).
//
//   - The frames: "ask pi to …", "tell pi to …", "get pi to …", "have pi …", "let pi …", "hand/pass/send/give this
//     to pi: …", "can pi …", "use pi to …", and "pi, …". A frame stands at the start of what he said, after the small
//     polite words only, so a sentence that merely mentions pi is never a hand-off.
//   - What follows the frame is the task, word for word: the first letter made a capital and a full stop added when
//     there is none. Nothing of the conversation, no tidying, nothing added.
//   - What follows the frame and names nothing ("do that", "look at it", "the same", or fewer than three words) is no
//     hand-off: piAsked gives { ask } instead, and the route decides what to do with it (Claude's sends the request
//     to the model, as before; the local and Venice routes ask him what to ask pi and take his answer as the task).
//   - "pi" heard as "pie" or "py" (the voice helper, the owner, 2026-12-19) counts only inside a frame and only when
//     a task really follows: a verb, or the colon of "hand this to pie:". So "I'll have pie for dessert" and "the py
//     file is broken" are nothing to do with pi.
//   - The mode is decided by one list of changing verbs, here and nowhere else, so read-only or editing is the same
//     everywhere. Anything not on the list is read-only.

/** The question code asks when the frame names no task (off Claude's route). */
export const PI_VAGUE_ASK = 'What exactly should I ask pi?';

/** The verbs that make a hand-off one that can edit: a change, something made, or something run. */
export const EDIT_VERBS = ['fix', 'change', 'edit', 'add', 'remove', 'delete', 'drop', 'rename', 'write', 'rewrite', 'refactor', 'tidy', 'clean', 'install', 'uninstall', 'commit', 'push', 'format', 'update', 'upgrade', 'bump', 'merge', 'rebase', 'make', 'create', 'build', 'run', 'generate', 'implement', 'apply', 'move', 'split', 'replace', 'sort', 'patch', 'migrate', 'revert', 'set'];
/** The verbs a task may open with: what a misheard "pie" or "py" needs before it counts as pi. */
const TASK_VERBS = [...EDIT_VERBS, 'read', 'look', 'check', 'find', 'search', 'see', 'tell', 'show', 'explain', 'review', 'test', 'try', 'open', 'list', 'count', 'compare', 'describe', 'summarise', 'summarize', 'work', 'go', 'have'];

const POLITE = String.raw`(?:\s*(?:please|hey|ok|okay|so|and|now|then|right|could you|can you|would you|will you|i need you to|i want you to)[,\s]+)*`;
const PI = String.raw`(pie|py|pi)(?!\s+day\b)`; // BROKEN 37: "Pi Day" is a day
// Each frame: [regex, the group of the spelling, the group of the task, whether a colon ends the frame].
export const FRAMES = [
  new RegExp(`^${POLITE}(?:ask|tell|get)\\s+${PI}\\s+(?:to\\s+)?(.*)$`, 'i'),
  new RegExp(`^${POLITE}(?:have|let)\\s+${PI}\\s+(.*)$`, 'i'),
  new RegExp(`^${POLITE}use\\s+${PI}\\s+to\\s+(.*)$`, 'i'),
  new RegExp(`^${POLITE}(?:hand|pass|send|give|throw)\\s+(?:it|this|that|these|those|the\\s+[\\p{L}\\p{N}'’-]+)?\\s*(?:over\\s+)?(?:to|off\\s+to)\\s+${PI}\\s*([:,-]?)\\s*(.*)$`, 'iu'),
  new RegExp(`^${POLITE}(?:can|could|will|would|should)\\s+${PI}\\s+(.*?)\\s*\\??$`, 'i'),
  new RegExp(`^${PI}\\s*[,:]\\s*(.*)$`, 'i'),
];
// What names nothing at all: a bare pronoun, with or without a verb in front of it.
const VAGUE = /^(?:(?:do|look at|sort(?: out)?|deal with|handle|fix|check|take care of|take a look at|have a look at|see to|sort)\s+)?(?:it|that|this|them|those|the same|the lot|the thing)(?:\s+(?:out|over|up))?[.!?]*$/i;

// BROKEN 36 (the living table, step 1): pi the number. Said in "can / could / will / would / should pi …", "use pi to …" or "get
// pi to …" ("ask pi" and "tell pi" are always the program), with nothing about code in it: what a number is or does ("be
// irrational", "end in a zero"), so many decimals, or a circle's words.
const NUMBER_FRAME = new RegExp(`^${POLITE}(?:(?:can|could|will|would|should)\\s+pi|(?:use|get)\\s+pi\\s+to)\\s+(.+)$`, 'i');
const CODE_WORD = /\.[a-z]{1,4}\b|\b(?:code|script|function|file|files|folder|test|tests|build|project|repo|repository|loader|parser|column|table|bug|error|notebook)\b/i;
const NUMBER_SAID = /^(?:(?:ever|really|actually|also|just|then)\s+)*(?:be|end|equal|repeat|mean|exist|go on|stop|terminate|start with)\b|^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few|more)\b|\b(?:irrational|rational|transcendental|decimals?|digits?|fraction|circle|circles|circumference|radius|diameter|area|sphere)\b/i;
/** Whether his sentence is about pi the number. */
export function pisNumber(said) {
  const m = NUMBER_FRAME.exec(String(said ?? '').trim());
  return !!m && NUMBER_SAID.test(m[1]) && !CODE_WORD.test(m[1]);
}

const words = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean);
/** The task, in his own words: trimmed, its first letter a capital, ending in a full stop when it ends in none. */
function asPrompt(text, { question = false } = {}) {
  let t = String(text ?? '').trim().replace(/^[\s:,;-]+/, '').replace(/\s+$/, '');
  if (question) t = t.replace(/\?+$/, '').trim();
  if (!t) return '';
  if (!/[.!?]$/.test(t)) t += '.';
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// A verb only counts where a verb can stand: at the start of the task, or after "and", "then", "also", "or", "to"
// or a comma. So "look at the build" and "why the build is slow" are read-only, and "check the loader and fix it"
// can edit. Anything unclear is read-only.
const OPENS = new Set(['and', 'then', 'also', 'or', 'to', 'please']);
/** Whether the task asks for something to be changed, made or run (then pi may edit). */
export function editAsked(task) {
  const raw = words(task);
  const list = raw.map((w) => w.toLowerCase().replace(/[^\p{L}'’-]/gu, ''));
  return list.some((w, i) => EDIT_VERBS.includes(w) && (i === 0 || OPENS.has(list[i - 1]) || /,$/.test(raw[i - 1])));
}

/** What he said, read as an ask for pi. → { prompt, mode } (the hand-off code makes), { ask: PI_VAGUE_ASK } (a frame
 *  that names no task) or null (nothing to do with pi). Code only; no model sees this. */
export function piAsked(said) {
  const text = String(said ?? '').trim();
  if (!text || pisNumber(text)) return null;
  for (const [i, re] of FRAMES.entries()) {
    const m = re.exec(text);
    if (!m) continue;
    const colon = i === 3 ? m[2] === ':' : false;
    const rest = i === 3 ? m[3] : m[2];
    const spelling = m[1].toLowerCase();
    const task = String(rest ?? '').trim();
    // A misheard "pie" or "py" only counts where a task plainly follows.
    if (spelling !== 'pi') {
      const first = (words(task)[0] ?? '').toLowerCase().replace(/[^\p{L}'’-]/gu, '');
      if (!colon && !TASK_VERBS.includes(first)) return null;
      if (!colon && ['go', 'have'].includes(first) && !CODE_WORD.test(task)) return null; // BROKEN M53: "can pie go in the freezer overnight?"
    }
    if (!task || VAGUE.test(task) || words(task.replace(/[.!?]+$/, '')).length < 3) return { ask: PI_VAGUE_ASK };
    const prompt = asPrompt(task, { question: i === 4 });
    if (!prompt) return { ask: PI_VAGUE_ASK };
    return { prompt, mode: editAsked(prompt) ? 'edit' : 'read' };
  }
  return null;
}
