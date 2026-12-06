// Local-only build, round 3, item 2, part 9 (the owner, 2026-12-06; not merged until he has read them): the question for
// a yes, said in a few ways, the same on both routes, so the local route doesn't sound like a different butler. Each
// variant holds exactly the pieces code's question holds, in code's own forms (the title in quotes, the day, the times,
// the length), so nothing is added and nothing left out; only the words around them change. The bubble always shows
// code's question. They are taken in turn for each kind, never the same one twice running. A question whose shape isn't
// here is said as code words it. Claude's own sentence (worded.mjs), when it passes code's checks, comes first.
//
// The templates: ‹name› is the title in quotes (or "a private to-do"), ‹rest› what follows it in code's question.
export const VARIANTS = {
  book: ['Book ‹name› ‹rest›?', 'Shall I book ‹name› ‹rest›?', 'Shall I put ‹name› on the calendar ‹rest›?', '‹Name› ‹rest›: shall I book it?'],
  move: ['Move the block for ‹name›‹rest›?', 'Shall I move ‹name›‹rest›?', 'Shall I move the block for ‹name›‹rest›?', '‹Name›‹rest›: shall I move it?'],
  unbook: ['Take the block for ‹name› off the calendar?', 'Shall I take ‹name› off the calendar?', 'Shall I clear the block for ‹name› from the calendar?'],
  done: ['Mark ‹name› as done?', 'Shall I mark ‹name› as done?', 'Shall I tick off ‹name›?', '‹Name›: shall I mark it done?'],
  dropped: ['Mark ‹name› as dropped?', 'Shall I mark ‹name› as dropped?', 'Shall I drop ‹name›?', '‹Name›: shall I let it go?'],
  open: ['Mark ‹name› as open?', 'Shall I mark ‹name› as open?', 'Shall I reopen ‹name›?'],
  due: ['Make ‹name› due ‹rest›?', 'Shall I make ‹name› due ‹rest›?', '‹Name›, due ‹rest›: shall I change it?'],
  remind: ['Remind you to ‹rest›?', 'Shall I remind you to ‹rest›?', 'Would you like me to remind you to ‹rest›?'],
  todo: ['Add the to-do ‹name›‹rest›?', 'Shall I add ‹name› to your list‹rest›?', 'Shall I note ‹name› as a to-do‹rest›?'],
};
const NAME = '("[^"]*"|a private to-do)';
/** Code's question → its kind and pieces, or null for a shape that isn't here. */
export function questionParts(question) {
  const q = String(question ?? '').trim();
  let m;
  if ((m = new RegExp(`^Book ${NAME} (.+)\\?$`).exec(q))) return { kind: 'book', name: m[1], rest: m[2] };
  if ((m = new RegExp(`^Move the block for ${NAME}(.*)\\?$`).exec(q))) return { kind: 'move', name: m[1], rest: m[2] };
  if ((m = new RegExp(`^Take the block for ${NAME} off the calendar\\?$`).exec(q))) return { kind: 'unbook', name: m[1], rest: '' };
  if ((m = new RegExp(`^Mark ${NAME} as (done|dropped|open)\\?$`).exec(q))) return { kind: m[2], name: m[1], rest: '' };
  if ((m = new RegExp(`^Make ${NAME} due (.+)\\?$`).exec(q))) return { kind: 'due', name: m[1], rest: m[2] };
  if ((m = /^Remind you to (.+)\?$/.exec(q))) return { kind: 'remind', name: '', rest: m[1] };
  if ((m = new RegExp(`^Add the to-do ${NAME}(, due .+)?\\?$`).exec(q))) return { kind: 'todo', name: m[1], rest: m[2] ?? '' };
  return null;
}
const fill = (t, p) => t.replace('‹Name›', p.name.charAt(0).toUpperCase() + p.name.slice(1)).replace('‹name›', p.name).replace('‹rest›', p.rest);

/** → spoken(question): the next variant of code's question for its kind (code's own when its shape isn't here). */
export function createVariants() {
  const last = new Map(); // kind → the index said last
  return (question) => {
    const p = questionParts(question);
    if (!p) return question;
    const list = VARIANTS[p.kind], i = ((last.get(p.kind) ?? -1) + 1) % list.length;
    last.set(p.kind, i);
    return fill(list[i], p);
  };
}
