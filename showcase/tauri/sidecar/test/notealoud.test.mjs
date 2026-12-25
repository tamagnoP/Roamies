// BROKEN M23 (replies step 3, 2026-12-25): a note read aloud is the note's words: its title once, no Markdown marks, none
// of the header lines the app writes. On all three routes code reads a note through codeRequest (lite.mjs); a note the
// model read and then said nothing about is worded the same. Made-up notes only. Written before the change.
import assert from 'node:assert/strict';
import { codeRequest, createLiteRunner, liteRequest, liteState, noteAloud } from '../lite.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const HEADER = '---\nkind: meeting\ncreated: 2026-11-20 09:30\nabout: the boiler is serviced in May\ntags: [boiler, house]\nlinks: ["[[Kettle]]"]\nsource: voice\n---\n';

for (const [text, heard, what] of [
  ['# Boiler\n\n# Boiler\n\nServiced in May.\n', 'Boiler. Serviced in May.', 'the title once, though the note starts with it'],
  ['# Boiler\n\n## the boiler\n\nServiced in May.\n', 'Boiler. Serviced in May.', 'the same title, in other capitals and with "the"'],
  [`# Boiler\n\n${HEADER}\nServiced in May.\n`, 'Boiler. Serviced in May.', 'no header lines'],
  [`# Boiler\n\n${HEADER}# Boiler\n\nServiced in May.\n`, 'Boiler. Serviced in May.', 'neither the header nor the title again'],
  ['# Boiler\n\nServiced in May.\n\n## 2026-11-20 09:30\n\nThe valve was changed\n', 'Boiler. Serviced in May. 2026-11-20 09:30. The valve was changed.', 'an addition under its date'],
  ['# Boiler\n\n- **Valve** changed\n- [ ] ring the *plumber*\n- [x] order `seal_kit`\n1. drain it\n', 'Boiler. Valve changed. ring the plumber. order seal_kit, done. 1. drain it.', 'lists, boxes, bold and code'],
  ['# Boiler\n\nSee [[Kettle]], [[Tasks/Order seals|Order seals]] and [the manual](https://example.org/a_b).\n', 'Boiler. See Kettle, Order seals and the manual.', 'links by their words'],
  ['# Boiler\n\n> Quoted ==twice==\n\n---\n\n| Part | Price |\n|---|---:|\n| Seal | 4 |\n\n```sh\nls -la\n```\n#house\n', 'Boiler. Quoted twice. Part, Price. Seal, 4. ls -la. house.', 'quotes, rules, tables, code blocks and tags'],
  ['# Boiler\n\nThe valve was\nchanged in May.\n', 'Boiler. The valve was changed in May.', 'a line broken in the middle of a sentence'],
  ['# Boiler\n\n__init__.py, seal_kit_2 and 3 * 4 * 5 stay as they are.\n', 'Boiler. __init__.py, seal_kit_2 and 3 * 4 * 5 stay as they are.', 'signs that are no marks'],
  ['# Boiler\n\n---\nServiced in May: twice.\n---\nAnd in June.\n', 'Boiler. Serviced in May: twice. And in June.', 'his own rules are not a header'],
  ['# Boiler\n\nServiced in May.\n[Cut off: the note is longer than this.]', 'Boiler. Serviced in May. The note is longer than this.', 'a long note says it goes on'],
  ['# Boiler\n\n', 'The note "Boiler" is empty.', 'an empty note'],
  [`# Boiler\n\n${HEADER}`, 'The note "Boiler" is empty.', 'a note with a header alone'],
  ['# Is it on?\n\nYes.\n', 'Is it on? Yes.', 'a title that ends in its own mark'],
]) assert.equal(noteAloud(text), heard, what);
assert.equal(noteAloud('## Plan\n- [ ] Budget review\n- [x] Post\n', { titled: false }), 'Plan. Budget review. Post, done.', 'the day\'s note has no title line');

const NOTE = `# Boiler\n\n${HEADER}# Boiler\n\n- The **valve** was changed.\n`, HEARD = 'Boiler. The valve was changed.';
const tool = (n) => ({ execute: async () => (n === 'read_note' ? NOTE : `ok ${n}`) });
const runner = (said) => createLiteRunner({ tool, todos: async () => [], readDaily: async () => '## Plan\n- [ ] Budget review\n', now: () => NOW, said: () => said });
{
  // code reads it: every route (the local route's and Venice's liteRequest, Claude's codeDid, all through codeRequest)
  const said = 'Read me my note about the boiler.';
  const out = await codeRequest({ said, run: runner(said), now: NOW });
  assert.deepEqual([out.by, out.reply], ['code', HEARD]);
}
{
  // the model read it and gave no words of its own
  const go = async (said, call) => {
    const answers = [{ content: '', toolCalls: [{ id: 'a', name: call[0], args: JSON.stringify(call[1]) }] }, { content: '', toolCalls: [] }];
    return liteRequest({ chat: async () => ({ usage: null, firstMs: 1, ...answers.shift() }), run: runner(said), name: 'Office', model: 'm', said, state: liteState({ name: 'Office', now: NOW }), now: NOW });
  };
  let out = await go('Look at the boiler note for me.', ['read_note', { title: 'Boiler' }]);
  assert.deepEqual([out.by, out.reply], ['empty', HEARD]);
  out = await go('Anything in the daily note?', ['read_daily', {}]);
  assert.deepEqual([out.by, out.reply], ['empty', 'Plan. Budget review.']);
}
console.log('note read aloud tests passed');
