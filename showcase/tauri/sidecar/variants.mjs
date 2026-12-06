// Local-only build, round 3, item 2, part 9 (the owner, 2026-12-06): code's questions, said in a few ways, the same on
// both routes, so the local route doesn't sound like a different butler. The bubble always shows code's question; only
// what is said changes. Each spoken form holds exactly the pieces code's question holds, in code's own forms (titles,
// days, times, numbers), so nothing is added and nothing left out. They are taken in turn for each kind, never the same
// one twice running. A question whose shape isn't here is said as code words it.
//
// The owner's rules (2026-12-06): code's clipped form ("Book …?", "Keep it open?", "Which day?") stays the bubble's text
// and is not said; a question about what Roamies would do is said as "Shall I …?" or "…: shall I …?" only; a question
// code words in full ("When will you do …?") is said as it is among the others. Claude's own sentence for a change
// (worded.mjs), when it passes code's checks, comes first.
//
// ‹slot› is a piece of code's question as it is; ‹Slot› the same with its first letter in capitals.
const Q = '(?:".*"|a private to-do)';
export const SHAPES = [
  // changes shown for a yes
  ['book', `^Book (?<name>${Q}) (?<rest>.+)\\?$`],
  ['move', `^Move the block for (?<name>${Q})(?<rest>.*)\\?$`],
  ['unbook', `^Take the block for (?<name>${Q}) off the calendar\\?$`],
  ['done', `^Mark (?<name>${Q}) as done\\?$`],
  ['dropped', `^Mark (?<name>${Q}) as dropped\\?$`],
  ['open', `^Mark (?<name>${Q}) as open\\?$`],
  ['due', `^Make (?<name>${Q}) due (?<rest>.+)\\?$`],
  ['remind', '^Remind you to (?<rest>.+)\\?$'],
  ['todo', `^Add the to-do (?<name>${Q})(?<rest>, due .+)?\\?$`],
  // learning a wording
  ['wording', '^Shall I take (?<words>".*") as (?<label>"[^"]*") from now on\\?$'],
  // the open items
  ['openItem', '^(?<text>".*") has been open since (?<day>[A-Z][a-z]+ \\d{1,2} [A-Z][a-z]+)(?<first>, the first of \\d+)?\\. Keep it open\\?$'],
  ['closeItem', '^Close the open item (?<text>".*")\\?$'],
  // check-ins, and the day's questions
  ['checkBlock', '^Your block for (?<title>.+) has ended\\. Is it done\\?$'],
  ['checkDue', '^(?<title>.+) was due at (?<at>\\d{1,2}:\\d{2})\\. Is it done\\?$'],
  ['checkAgain', '^Is (?<title>.+) done now\\?$'],
  ['checkWhen', '^When will you do (?<title>.+)\\?$'],
  ['missed', '^(?<title>.+) (?<was>was planned for \\d{1,2}:\\d{2} to \\d{1,2}:\\d{2}|was due at \\d{1,2}:\\d{2}) and isn\'t done\\. When will you do it\\?$'],
  ['newTime', '^(?<title>.+) needs a new time: it was (?<when>[A-Z][a-z]+ \\d{1,2} [A-Z][a-z]+, \\d{1,2}:\\d{2})\\. When will you do it\\?$'],
  // the calendar's choices
  ['overlap', `^(?<name>${Q}), (?<span>\\d{1,2}:\\d{2} to \\d{1,2}:\\d{2}) on (?<day>[^,]+), overlaps (?<what>.+)\\. Put it there anyway\\?$`],
  ['clear', `^(?<name>${Q}), (?<span>\\d{1,2}:\\d{2} to \\d{1,2}:\\d{2}) on (?<day>[^,]+): nothing is in the way any more\\. Put it there\\?$`],
  ['same', '^(?<title>.+) (?<how>is already booked for|already has a slot kept for) (?<at>.+)\\. Move it, or make a second one\\?$'],
  ['newTask', '^Is this (?<title>.+), or a new task\\?$'],
  ['twoDays', '^(?<a>[A-Z][a-z]+ the \\d{1,2}(?:st|nd|rd|th)) or (?<b>[A-Z][a-z]+ the \\d{1,2}(?:st|nd|rd|th))\\?$'],
  ['offer', '^(?<name>.+) is urgent and important and has no block\\. Book one\\?$'],
  ['closeToo', `^(?<name>${Q}) is dropped here\\. Close it in Super Productivity too\\?$`],
  ['adopt', '^Super Productivity has (?<n>\\d+) open (?<tasks>tasks?) that (?<be>isn\'t|aren\'t) on my to-do list\\. Add (?<it>it|them), and keep new ones on my list from now on\\?$'],
  // a missing piece
  ['day', '^Which day\\?$'],
  ['start', '^What time\\?$'],
  ['length', '^For how long\\?$'],
  ['when', '^When should I remind you\\?$'],
  ['by', '^By when\\?$'],
  ['to', '^To when\\?$'],
  ['bare', '^At (?<n>\\d{1,2}), or for \\k<n> minutes\\?$'],
  ['which', '^Which one\\?$'],
  ['blockOrDeadline', '^The block or the deadline\\?$'],
  ['whichDone', '^Which one is done: (?<list>.+)\\?$'],
].map(([kind, re]) => [kind, new RegExp(re)]);

export const VARIANTS = {
  book: ['Shall I book ‹name› ‹rest›?', 'Shall I put ‹name› on the calendar ‹rest›?', '‹Name› ‹rest›: shall I book it?'],
  move: ['Shall I move ‹name›‹rest›?', 'Shall I move the block for ‹name›‹rest›?', '‹Name›‹rest›: shall I move it?'],
  unbook: ['Shall I take ‹name› off the calendar?', 'Shall I clear the block for ‹name› from the calendar?', '‹Name›: shall I take it off the calendar?'],
  done: ['Shall I mark ‹name› as done?', 'Shall I tick off ‹name›?', '‹Name›: shall I mark it done?'],
  dropped: ['Shall I mark ‹name› as dropped?', 'Shall I drop ‹name›?', '‹Name›: shall I let it go?'],
  open: ['Shall I mark ‹name› as open?', 'Shall I reopen ‹name›?', '‹Name›: shall I open it again?'],
  due: ['Shall I make ‹name› due ‹rest›?', 'Shall I set ‹name› as due ‹rest›?', '‹Name›, due ‹rest›: shall I make it so?'],
  remind: ['Shall I remind you to ‹rest›?', '‹Rest›: shall I remind you?'],
  todo: ['Shall I add ‹name› to your list‹rest›?', 'Shall I note ‹name› as a to-do‹rest›?', '‹Name›‹rest›: shall I add it to your list?'],

  wording: ['Shall I take ‹words› as ‹label› from now on?', 'From now on, shall I take ‹words› as ‹label›?', '‹Words›: shall I take it as ‹label› from now on?'],

  openItem: ['‹Text› has been open since ‹day›‹first›. Shall I keep it open?', '‹Text›, open since ‹day›‹first›: shall I keep it open?'],
  closeItem: ['Shall I close the open item ‹text›?', 'The open item ‹text›: shall I close it?'],

  checkBlock: ['Your block for ‹title› has ended. Is it done?', 'Your block for ‹title› is over. Did you get it done?', '‹Title›: your block has ended. Is it done?'],
  checkDue: ['‹Title› was due at ‹at›. Is it done?', '‹Title› was due at ‹at›. Did you get it done?', '‹Title›, due at ‹at›: is it done?'],
  checkAgain: ['Is ‹title› done now?', 'Have you finished ‹title› now?', '‹Title›: is it done now?'],
  checkWhen: ['When will you do ‹title›?', 'When would you like to do ‹title›?', '‹Title›: when will you do it?'],
  missed: ['‹Title› ‹was› and isn\'t done. When will you do it?', '‹Title› ‹was› and isn\'t done. When would you like to do it?', '‹Title› ‹was›, and it isn\'t done. When will you do it?'],
  newTime: ['‹Title› needs a new time: it was ‹when›. When will you do it?', '‹Title› needs a new time: it was ‹when›. When would you like to do it?', '‹Title› was ‹when›, and needs a new time. When will you do it?'],

  overlap: ['‹Name›, ‹span› on ‹day›, overlaps ‹what›. Shall I put it there anyway?', '‹Name›, ‹span› on ‹day›, overlaps ‹what›: shall I put it there all the same?'],
  clear: ['‹Name›, ‹span› on ‹day›: nothing is in the way any more. Shall I put it there?', 'Nothing is in the way any more: shall I put ‹name› there, ‹span› on ‹day›?'],
  same: ['‹Title› ‹how› ‹at›. Shall I move it, or make a second one?', '‹Title› ‹how› ‹at›: shall I move it, or make a second one?'],
  newTask: ['Is this ‹title›, or a new task?', 'Is this ‹title›, or is it a new task?', 'Do you mean ‹title›, or a new task?'],
  twoDays: ['Do you mean ‹a› or ‹b›?', 'Is that ‹a› or ‹b›?'],
  offer: ['‹Name› is urgent and important and has no block. Shall I book one?', '‹Name› is urgent and important, with no block: shall I book one?'],
  closeToo: ['‹Name› is dropped here. Shall I close it in Super Productivity too?', '‹Name› is dropped here: shall I close it in Super Productivity as well?'],
  adopt: ['Super Productivity has ‹n› open ‹tasks› that ‹be› on my to-do list. Shall I add ‹it›, and keep new ones on my list from now on?', 'Super Productivity has ‹n› open ‹tasks› that ‹be› on my to-do list: shall I add ‹it›, and keep new ones on my list from now on?'],

  day: ['Which day would you like?', 'Which day should it be?'],
  start: ['What time would you like?', 'What time should it be?'],
  length: ['How long should it be?', 'How long would you like?'],
  when: ['When should I remind you?', 'When would you like me to remind you?', 'When shall I remind you?'],
  by: ['By when should it be done?', 'By when would you like it done?'],
  to: ['To when shall I move it?', 'To when would you like it moved?'],
  bare: ['Do you mean at ‹n›, or for ‹n› minutes?', 'Is that at ‹n›, or for ‹n› minutes?'],
  which: ['Which one do you mean?', 'Which one would you like?'],
  blockOrDeadline: ['Do you mean the block or the deadline?', 'Shall I change the block or the deadline?'],
  whichDone: ['Which one is done: ‹list›?', 'Which of these is done: ‹list›?'],
};
/** The kinds whose question is about what Roamies would do: said as "Shall I …?" or "…: shall I …?" only. */
export const SHALL = new Set(['book', 'move', 'unbook', 'done', 'dropped', 'open', 'due', 'remind', 'todo', 'wording', 'openItem', 'closeItem', 'overlap', 'clear', 'same', 'offer', 'closeToo', 'adopt']);

/** Code's question → { kind, parts } or null for a shape that isn't here. */
export function questionParts(question) {
  const q = String(question ?? '').trim();
  for (const [kind, re] of SHAPES) { const m = re.exec(q); if (m) return { kind, parts: { ...(m.groups ?? {}) } }; }
  return null;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fill = (t, parts) => t.replace(/‹([A-Za-z]+)›/g, (_, k) => { const v = parts[k.charAt(0).toLowerCase() + k.slice(1)] ?? ''; return k.charAt(0) === k.charAt(0).toUpperCase() ? cap(v) : v; });

/** → spoken(question): the next spoken form of code's question for its kind (code's own when its shape isn't here). */
export function createVariants() {
  const last = new Map(); // kind → the index said last
  return (question) => {
    const p = questionParts(question);
    if (!p) return question;
    const list = VARIANTS[p.kind], i = ((last.get(p.kind) ?? -1) + 1) % list.length;
    last.set(p.kind, i);
    return fill(list[i], p.parts);
  };
}
