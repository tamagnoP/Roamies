// Round 4, B1 (the owner, 2026-12-27; docs/reports/mini/harness-plan.md): the local model picks the kind of request from a fixed list
// (kinds.mjs), asked only where its own answer can't stand; code finds the to-do, reads the times, and shows the change for his
// yes (lite.mjs). A stand-in model answers from a script. Run: node test/kinds.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLAIM_CHANGE } from '../checks.mjs';
import { KINDS, KINDS_SYSTEM, KIND_EXAMPLES, blockName, createListKeeper, hisOwn, kindBody, kindWarm, readKind } from '../kinds.mjs';
import { LITE_TOOLS, createLiteRunner, liteBody, liteRequest, liteSystem } from '../lite.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // a Wednesday
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');

// ---- the list: fixed byte for byte, "none of these" in it, nothing of his in it, no tools with it
assert.deepEqual(KINDS.map((k) => k.letter), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
assert.deepEqual(KINDS.map((k) => k.key), ['block', 'giveup', 'offcalendar', 'done', 'move', 'due', 'new', 'none']);
for (const k of KINDS) assert.ok(KINDS_SYSTEM.includes(`\n${k.letter}: ${k.says}`), k.letter);
{
  const b = kindBody('mlx-community/gemma-4-e4b-it-4bit', 'Repaint the shed.');
  assert.equal(b.tools, undefined); assert.equal(b.temperature, 0); assert.ok(b.max_tokens <= 24); assert.deepEqual(b.logit_bias, { 100: -100 });
  assert.equal(b.messages[0].content, KINDS_SYSTEM); assert.ok(JSON.stringify(b).includes('Repaint the shed.')); assert.equal(b.messages.length, 2);
}
// ---- its answer: a letter on the list and a name, or nothing
assert.deepEqual(readKind('B: garden fence'), { key: 'giveup', name: 'garden fence' });
assert.deepEqual(readKind(' A: "Yoga".\n'), { key: 'block', name: 'Yoga' });
assert.deepEqual(readKind('H: none of these.'), { key: 'none', name: 'none of these' });
assert.deepEqual(readKind('H'), { key: 'none', name: '' });
for (const x of ['', 'K: gym', 'He wants a block.', 'Block: gym', 'AB: gym', null, undefined, 'a block for the gym']) assert.equal(readKind(x), null, String(x));
for (const [said, answer] of KIND_EXAMPLES) { const k = readKind(answer); assert.ok(k, said); if (k.key === 'none') assert.equal(k.name, ''); else assert.ok(k.name && ` ${said.toLowerCase()}`.includes(k.name.split(' ')[0]), said); }
assert.deepEqual(new Set(KIND_EXAMPLES.map(([, a]) => readKind(a).key)), new Set(KINDS.map((k) => k.key)), 'each kind has one');
// ---- a block's name: in his own words, without the times; else none
const name = (n, said) => blockName(n, said, { now: NOW });
assert.equal(name('Yoga', 'Yoga is on Saturday from seven to eight, stick that in.'), 'Yoga');
assert.equal(name('the statistics homework', 'Reserve ninety minutes for the statistics homework on Sunday at five.'), 'statistics homework');
assert.equal(name('ninety minutes for the statistics homework on Sunday at five', 'Reserve ninety minutes for the statistics homework on Sunday at five.'), 'statistics homework');
assert.equal(name('Thursday, nine to eleven', 'I want nobody bothering me on Thursday between nine and eleven, that\'s for the grant budget.'), '');
assert.equal(name('his diary', 'On Wednesday I\'m seeing the dentist, half past eight until nine. It needs to be in my diary.'), '', 'not his words');
assert.equal(name('that', 'Yoga is on Saturday from seven to eight, stick that in.'), ''); assert.equal(name('', 'x'), '');
assert.equal(name('Ringfence', 'Ringfence Friday morning, eight to twelve.'), 'Ringfence', 'a verb code doesn\'t know: he sees it before anything is saved');
assert.equal(name('reserve', 'Reserve Friday morning, eight to twelve.'), '', 'only the verb of his request (BROKEN M62)');

// ---- the list is asked only when the server has its opening ready (its first word is then never more than the plan's 0.7 s later)
{
  const sent = [], cached = [0, 516, 516, 0, 516]; let gone = false;
  const k = createListKeeper(async (b) => { if (gone) throw new Error('gone'); sent.push(b); return { usage: { prompt_tokens_details: { cached_tokens: cached.shift() ?? 516 } } }; });
  assert.equal(k.ready(), false, 'not before it was sent');
  await k.keep('m'); assert.equal(sent.length, 2, 'the first time twice: the opening is kept apart from the second on'); assert.equal(k.ready(), true);
  { const first = Array.from({ length: 24 }, (_, i) => kindWarm('m', i).messages[1].content.replace(/^He says: "/, '').slice(0, 3)); assert.equal(new Set(first).size, 24, 'they differ from the first letters on, and come back only once the server (12 checkpoints) has let the old ones go'); }
  assert.notEqual(sent[0].messages[1].content, sent[1].messages[1].content); assert.equal(sent[0].max_tokens, 1);
  k.used(2); assert.equal(k.ready(), true); k.used(2); assert.equal(k.ready(), false, 'a few requests on, the server has let it go');
  await k.keep('m'); assert.equal(sent.length, 3); assert.equal(k.ready(), true);
  k.asked(); k.used(3); assert.equal(k.ready(), true); k.reset(); assert.equal(k.ready(), false, 'another start of the server');
  gone = true; await assert.rejects(k.keep('m')); assert.equal(k.ready(), false);
}

// ---- the request loop
const TODOS = [{ id: 'g1', title: 'Garden fence' }, { id: 'n2', title: 'Newsletter' }, { id: 'v3', title: 'Visa form' }];
const PLAN = [{ todo: 'g1', title: 'Garden fence', start: new Date(2026, 10, 25, 16).getTime(), minutes: 60 }, { todo: 'n2', title: 'Newsletter', start: new Date(2026, 10, 25, 9).getTime(), minutes: 60 }];
const call = (n, a) => ({ toolCalls: [{ id: 'x', name: n, args: JSON.stringify(a) }], content: '' }), text = (content) => ({ content, toolCalls: [] });
const isList = (b) => b.messages[0].content === KINDS_SYSTEM;
/** main: the model's answers in turn; list: what it answers to the list (null: it is not expected to be asked). */
const go = async (said, main, list, { yes = true, kinds = true, ...more } = {}) => {
  const ran = [], shown = [], bodies = [], q = [...main];
  const tool = (n) => ({ execute: async (a) => { ran.push([n, a]); return `ok ${n}`; } });
  const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN : []), blockOf: async (id) => PLAN.find((b) => b.todo === id) ?? null });
  const chat = async (b) => { bodies.push(b); if (isList(b)) { if (list instanceof Error) throw list; assert.ok(list !== null, `the list was asked: ${said}`); return text(list); } const r = q.shift(); assert.ok(r, 'one answer more than scripted'); return r; };
  const out = await liteRequest({ chat, run, name: 'Office', model: 'gemma-4-e4b', said, state: '(state)', now: NOW, items: TODOS, kinds, blocked: (id) => PLAN.some((b) => b.todo === id), confirm: async (x) => { shown.push([x.tool, x.args]); return yes; }, ...more });
  return { out, ran, shown, lists: bodies.filter(isList).length, mains: bodies.filter((b) => !isList(b)) };
};

// ---- a remark is no request, whatever the list says (the owner, 2026-12-28): something that already happened, or that is said about somebody
// else. The list may offer only what his own words ask for or give up now; in doubt it offers nothing. No bench sentence is here
{
  const wrong = [], eq = (got, want, said) => { if (got !== want) wrong.push(`${want ? 'lost' : 'taken'}: ${said}`); };
  const block = (said) => hisOwn('block', said), give = (said, title) => hisOwn('giveup', said, title);
  for (const said of ['We were booked solid from nine to one on Friday.', 'My afternoon was reserved for interviews from one to five on Tuesday.', 'Paula fenced off Thursday from nine to ten for her garden.', 'The meeting room was taken from one to two on Friday.', 'Someone held two to three on Monday for the auditors.',
    'Tom booked Friday from three to four for his driving lesson.', 'The hall is reserved on Saturday from six to nine.', 'The kiln took me from nine to twelve on Sunday.', 'Thursday from two to three was for the newsletter, and it went well.', 'Friday from one to two belongs to the cleaners in our building.', 'The shop is open from nine to eleven on Sunday.',
    'Marta wants an hour on Thursday at three for her rehearsal.', 'I needed an hour for the kiln on Friday at two.', 'I had Monday from two to four blocked for the tax papers.', 'Saturday from one to two is for Paula\'s piano.', 'Marta says to keep Friday from two to three for the kiln.', 'Keep fit class ran from two to three on Friday.', 'My brother asked me to book Friday from two to three.', 'Spent Friday from two to three on the kiln.', 'Lunch Friday from one to two was awful.', 'She Friday from one to two.', 'Marta got the kiln on Friday from two to three.', 'Got the kiln going on Friday from two to three.']) eq(block(said), false, said);
  for (const said of ['Tomorrow from nine to ten belongs to the newsletter.', 'Friday, two to four, is mine for the kiln.', 'Saturday from ten to eleven is set aside for the garden fence.', 'I\'d like Thursday from three to four for the visa form.', 'Yoga is on Saturday from seven to eight, stick that in.', 'There\'s a fire drill on Monday, eleven to quarter past. Diary, please.',
    'From nine to ten tomorrow it\'s the gym, make sure that\'s in there.', 'I want nobody bothering me on Thursday between nine and eleven, that\'s for the grant budget.', 'On Wednesday I\'m seeing the dentist, half past eight until nine. It needs to be in my diary.', 'Friday between ten and noon belongs to the tax return, don\'t let anyone take it.', 'I was late last time, so keep Friday from two to three for the kiln.',
    'Shall I put an hour in for the kiln tomorrow at two? Yes, put it in.', 'Any chance of an hour for the piano tomorrow at one?', 'Marta can\'t, so I need an hour for the kiln tomorrow at two.', 'Friday, nine to ten, keep that for the kiln.', 'Give the kiln my whole Tuesday afternoon, one to five.', 'Ringfence Friday morning, eight to twelve, for the kiln.', 'Ringfence tomorrow from two to four for the kiln.', 'Kiln Friday from two to three.']) eq(block(said), true, said);
  for (const [said, t] of [['Marta isn\'t doing her visa form any more.', 'Visa form'], ['The students gave up on the newsletter at the last minute.', 'Newsletter'], ['I gave up on a garden fence once.', 'Garden fence'], ['Paula\'s newsletter was scrapped.', 'Newsletter'], ['He told me to forget about the newsletter.', 'Newsletter'], ['Dana took the newsletter off her list.', 'Newsletter'],
    ['My boss decided against the garden fence.', 'Garden fence'], ['The committee let the visa form go.', 'Visa form'], ['Paul isn\'t interested in the garden fence any more.', 'Garden fence'], ['Nobody at Tom\'s office needs the visa form now.', 'Visa form'], ['My aunt has given up on the garden fence.', 'Garden fence'], ['Her visa form isn\'t needed any more.', 'Visa form'], ['If it rains I may drop the garden fence.', 'Garden fence'],
    ['We scrapped the newsletter in March.', 'Newsletter'], ['Paula says the garden fence can go.', 'Garden fence']]) eq(give(said, t), false, said);
  for (const [said, t] of [['I won\'t be doing the garden fence after all.', 'Garden fence'], ['I\'ve given up on the newsletter.', 'Newsletter'], ['The visa form isn\'t needed any more.', 'Visa form'], ['I no longer need the visa form on there.', 'Visa form'], ['The garden fence can go, Marta is doing it.', 'Garden fence'], ['I\'m done trying with the garden fence, forget it.', 'Garden fence'],
    ['My sister already paid for the newsletter, so I don\'t need it on there.', 'Newsletter'], ['We cancelled the newsletter, it can go.', 'Newsletter'], ['Somebody else took over the newsletter, clear it out.', 'Newsletter'], ['Paula is handling the visa form, so it doesn\'t have to stay there.', 'Visa form'], ['The garden fence isn\'t worth it now, lose that one.', 'Garden fence'], ['My sister is putting the newsletter together from now on, so wipe it.', 'Newsletter'],
    ['I\'m not going to do the visa form, the deadline passed.', 'Visa form'], ['The newsletter is never going to happen, take it away.', 'Newsletter'], ['Get rid of the visa form.', 'Visa form'], ['The funding for the garden fence fell through. Get it out of my to-dos.', 'Garden fence']]) eq(give(said, t), true, said);
  assert.deepEqual(wrong, []);
  // in the loop: a claim to a remark leads to no offer, whatever the list picks
  let r = await go('We were booked solid from nine to one on Friday.', [text('I have added it to your calendar.')], 'A: booked solid'); assert.deepEqual([r.lists, r.shown], [1, []]); assert.equal(r.out.kind.used, false);
  r = await go('My aunt has given up on the garden fence.', [call('unschedule_block', { todo: 'Garden fence' })], 'B: garden fence'); assert.deepEqual(r.shown.map(([t]) => t).filter((t) => t === 'update_commitment'), []);
}

// 0. the model is always asked first: it tells a remark from a request better than the list does. A stretch of time in a remark
// offers nothing, and what the list said is kept for the rest of the request, never asked twice
{
  let r = await go('The bridge is shut from one to two on Saturday.', [text('I can\'t help with that here.')], null); assert.deepEqual([r.lists, r.shown.length, r.out.reply], [0, 0, 'I can\'t help with that here.']);
  r = await go('The newsletter goes from one to two on Saturday.', [call('update_commitment', { todo: 'Newsletter' })], 'E: newsletter'); assert.equal(r.lists, 1); assert.deepEqual(r.shown, []);
}
// 1. a claim with nothing done
{
  const said = 'Yoga is on Saturday from one to two in the afternoon, stick that in.', want = ['schedule_block', { title: 'Yoga', date: '2026-11-28', start: '13:00', end: '14:00' }];
  let r = await go(said, [text('I have added yoga to your calendar.')], 'A: Yoga');
  assert.equal(r.lists, 1); assert.deepEqual(r.shown.map(([t, a]) => [t, a.title, a.start, a.end]), [[want[0], 'Yoga', '13:00', '14:00']], 'shown first'); assert.equal(r.ran.length, 1); assert.equal(r.out.calls[0].by, 'list'); assert.equal(r.out.kind.key, 'block'); assert.equal(r.out.kind.used, true);
  r = await go(said, [text('I have added yoga to your calendar.')], 'A: Yoga', { yes: false });
  assert.deepEqual(r.ran, [], 'a no saves nothing'); assert.equal(r.out.reply, 'Nothing was changed.'); assert.equal(r.out.by, 'declined');
  r = await go(said, [text('I have added yoga to your calendar.')], 'A: Yoga', { yes: null }); assert.deepEqual(r.ran, []); assert.equal(r.out.by, 'unanswered');
  // whatever is wrong with the list's answer: what he hears is what he heard before
  for (const bad of ['H: none of these', 'A: his diary', 'A: Saturday, seven to eight', 'nonsense', '', 'D: Yoga', 'B: Yoga', new Error('the server is gone')]) {
    r = await go(said, [text('I have added yoga to your calendar.')], bad); assert.equal(r.out.reply, CLAIM_CHANGE, String(bad)); assert.deepEqual([r.ran, r.shown], [[], []], String(bad)); assert.equal(r.out.kind.used, false);
  }
  { const gone = Object.assign(new Error('stopped'), { name: 'AbortError' }); await assert.rejects(go(said, [text('I have added yoga to your calendar.')], gone), /stopped/, 'a request stopped stays stopped'); }
  // off: byte for byte as before
  r = await go(said, [text('I have added yoga to your calendar.')], null, { kinds: false }); assert.equal(r.out.reply, CLAIM_CHANGE); assert.equal(r.out.kind, undefined);
  // no time to keep: the change isn't whole, so it isn't offered
  r = await go('Yoga is on Saturday, stick that in.', [text('I have added yoga to your calendar.')], 'A: Yoga'); assert.deepEqual([r.ran, r.shown], [[], []]); assert.equal(r.out.reply, CLAIM_CHANGE);
}
{
  const r = await go('My sister is putting the newsletter together from now on, so wipe it.', [text('The newsletter has been removed from your list.')], 'B: newsletter');
  assert.deepEqual(r.shown, [['update_commitment', { id: 'n2', status: 'dropped' }]]); assert.deepEqual(r.ran, r.shown);
  // a to-do that isn't there
  const n = await go('My sister is baking the scones from now on, so wipe that.', [text('The scones have been removed from your list.')], 'B: scones'); assert.deepEqual([n.ran, n.shown], [[], []]);
}
// 2. given up read as something else: a block taken off is checked with the list first, and only "given up" changes it
{
  const said = 'I\'m never going to get round to the garden fence, take it away.';
  let r = await go(said, [call('unschedule_block', { todo: 'Garden fence' })], 'B: garden fence');
  assert.deepEqual(r.shown, [['update_commitment', { id: 'g1', status: 'dropped' }]]); assert.equal(r.out.calls[0].by, 'list'); assert.deepEqual(r.out.calls[0].model, { name: 'unschedule_block', args: { todo: 'Garden fence' } });
  for (const other of ['C: garden fence', 'H: none of these', 'E: garden fence', 'A: garden fence', 'junk', new Error('gone')]) { r = await go('The garden fence can wait, free its slot.', [call('unschedule_block', { todo: 'Garden fence' })], other); assert.deepEqual(r.shown, [['unschedule_block', { todo: 'g1' }]], String(other)); assert.equal(r.out.calls[0].by, 'model'); }
  r = await go('Take the piano lesson away.', [call('unschedule_block', { todo: 'piano lesson' })], 'H: none of these'); assert.deepEqual(r.shown, []); assert.match(r.out.reply, /^No open to-do is called "piano lesson"/);
  // a to-do changed with no status and no day: code would ask by when
  r = await go('The visa form isn\'t needed after all, wipe it.', [call('update_commitment', { todo: 'Visa form' })], 'B: off the list'); assert.deepEqual(r.shown, [['update_commitment', { id: 'v3', status: 'dropped' }]], 'the to-do the model named');
  r = await go('Change the visa form.', [call('update_commitment', { todo: 'Visa form' })], 'F: visa form'); assert.deepEqual(r.shown, []); assert.match(r.out.reply, /\? Nothing was changed\.$/, 'the question stays');
}
// he names the calendar himself: that is no giving up, so the list isn't asked
for (const s of ['I\'d like the garden fence gone from my calendar.', 'The garden fence can leave the diary.', 'Unbook the garden fence, I need that slot.']) { const r = await go(s, [call('unschedule_block', { todo: 'Garden fence' })], null); assert.equal(r.lists, 0, s); assert.deepEqual(r.ran, [['unschedule_block', { todo: 'g1' }]], s); }
// two opposite readings: the model would take something off, the list would book it (or the other way round): code's question stays
{
  let r = await go('Sweep out Friday from two to three.', [call('unschedule_block', { todo: 'Friday from two to three' })], 'A: Sweep out'); assert.deepEqual(r.shown, []); assert.match(r.out.reply, /^No open to-do is called "Friday from two to three"/); assert.equal(r.out.kind.used, false);
  r = await go('The visa form, by whenever.', [call('move_block', { todo: 'Visa form' })], 'B: visa form'); assert.deepEqual(r.shown, []); assert.equal(r.out.kind?.used ?? false, false);
}
// 3. a to-do tried for a block
{
  const r = await go('Ringfence tomorrow from two to four for the rebuttal letter.', [call('remember_commitment', { text: 'rebuttal letter' })], 'A: the rebuttal letter');
  assert.deepEqual(r.shown.map(([t, a]) => [t, a.title, a.start, a.end]), [['schedule_block', 'rebuttal letter', '14:00', '16:00']]);
}
// a stretch with no day in front of it (Y10; the owner, 2026-12-28): both hours are read, so the block is whole
{
  const r = await go('Reserve two to three on Friday for the kiln repair.', [text('I have added the kiln repair to your list for Friday.')], 'A: kiln repair');
  assert.deepEqual(r.shown.map(([t, a]) => [t, a.title, a.start, a.end]), [['schedule_block', 'kiln repair', '14:00', '15:00']]);
  const m = await go('Hold two to three tiles back for the kiln repair on Friday.', [text('I have added the kiln repair to your list for Friday.')], 'A: kiln repair'); assert.deepEqual(m.shown, [], 'a count, no stretch'); assert.equal(m.out.reply, CLAIM_CHANGE);
}
// 4. a question where none was needed; one about something missing stays
{
  const r = await go('Tomorrow at one I need an hour with the oscilloscope.', [text('Shall I add "oscilloscope" to your calendar for tomorrow at one?')], 'A: oscilloscope');
  assert.deepEqual(r.shown.map(([t, a]) => [t, a.title, a.start, a.minutes ?? a.end]), [['schedule_block', 'oscilloscope', '13:00', 60]]);
  const m = await go('Tomorrow I need some time with the oscilloscope.', [text('What time tomorrow?')], 'A: oscilloscope'); assert.deepEqual(m.shown, []); assert.equal(m.out.reply, 'What time tomorrow?');
}
// an offer in place of the change is such a question too; it stays where the list has nothing whole
{
  const said = 'Any chance of an hour for the piano tomorrow at one?', offer = 'I can add "piano" to your calendar for tomorrow at one.';
  const r = await go(said, [text(offer)], 'A: piano'); assert.deepEqual(r.shown.map(([t, a]) => [t, a.title, a.start]), [['schedule_block', 'piano', '13:00']]);
  const m = await go(said, [text(offer)], 'H: -'); assert.deepEqual(m.shown, []); assert.equal(m.out.reply, offer);
}
// ---- the list is not asked where the model's answer stands: a read, a plain answer, a remark, a can't, a change that is whole, one code did
{
  let r = await go('The kettle is loud today.', [text('It is, isn\'t it.')], null); assert.equal(r.lists, 0);
  r = await go('Any thoughts on dinner?', [text('Do you like soup?')], null); assert.equal(r.lists, 0, 'a question to a question with nothing of his in it');
  r = await go('Book me a taxi for Monday at eleven.', [text('I can\'t book taxis.')], null); assert.equal(r.lists, 0);
  r = await go('Set aside tomorrow two to four, I have to write the rebuttal letter.', [call('schedule_block', { todo: 'rebuttal letter' })], null); assert.equal(r.lists, 0); assert.equal(r.shown.length, 1);
  // a remark that names a to-do asks for nothing: the model's question or offer stays as it is
  for (const x of ['I can mark the newsletter as dropped.', 'Shall I drop the newsletter?']) { r = await go('The newsletter has a typo in it.', [text(x)], null); assert.equal(r.lists, 0, x); assert.equal(r.out.reply, x); }
  // a question or an offer only ever becomes a block, and only with a time of his
  r = await go('The newsletter is due on Friday at two, by some mistake.', [text('I can mark the newsletter as dropped.')], 'B: newsletter'); assert.deepEqual(r.shown, []); assert.equal(r.out.reply, 'I can mark the newsletter as dropped.');
  r = await go('Add the piano to it.', [text('Shall I add the piano to your list?')], null); assert.equal(r.lists, 0, 'no time given');
  // once in a request at most
  r = await go('I\'m never going to get round to the garden fence, take it away.', [call('unschedule_block', { todo: 'Garden fence' })], 'B: garden fence', { yes: false }); assert.equal(r.lists, 1);
}
// ---- nothing is added to the model's own request: the opening and every byte of it are the same with the list on and off
{
  const said = 'Yoga is on Saturday from one to two in the afternoon, stick that in.', a = await go(said, [text('Done.')], 'H: none of these'), b = await go(said, [text('Done.')], null, { kinds: false });
  assert.equal(JSON.stringify(a.mains), JSON.stringify(b.mains)); assert.equal(a.mains[0].messages[0].content, liteSystem('Office')); assert.deepEqual(liteBody('m', []).tools, LITE_TOOLS);
}
// ---- the local route only: Venice's and Claude's requests know nothing of it; the log has the kind's key, never a word of his
assert.match(read('../localroute.mjs'), /kinds: list\.ready\(\)/); assert.doesNotMatch(read('../veniceroute.mjs'), /kinds/); assert.match(read('../bench/localrun.mjs'), /kinds = !chat, route = 'local'/);
assert.match(read('../localroute.mjs'), /\.\.\.\(out\.kind \? \{ kind: out\.kind\.key, kindMs: out\.kind\.ms, kindUsed: out\.kind\.used \} : \{\}\)/);

// ---- the local route, against a stand-in server: the list is asked there, logged without a word of his, and its opening is kept ready
{
  const { startFakeLocal } = await import('./fakelocal.mjs'), { createLocalRoute } = await import('../localroute.mjs'), { settingsDefaults } = await import('../pi.mjs');
  const fake = await startFakeLocal(), logs = [], ledger = [], ran = [], d = settingsDefaults('/tmp');
  const settings = () => ({ ...d, local: { ...d.local, address: fake.address } }), wait = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); };
  const route = createLocalRoute({ settings, userName: 'Office', tool: (n) => ({ execute: async (a) => { ran.push([n, a]); return `ok ${n}`; } }), todos: () => TODOS, confirm: async () => true, record: (l) => ledger.push(l), log: (k, x) => logs.push([k, x]), now: () => NOW, keepAfterMs: 20 });
  // the first request after a start: the list isn't ready, so it isn't asked
  fake.answers.push({ content: 'The newsletter has been removed from your list.' }); assert.equal((await route.request('My sister is putting the newsletter together from now on, so wipe it.')).reply, CLAIM_CHANGE); assert.equal(fake.lists.length, 0);
  await wait(() => fake.warms.length >= 2); await new Promise((r) => setTimeout(r, 30)); logs.length = 0; ledger.length = 0; fake.warms.length = 0;
  fake.answers.push({ content: 'The newsletter has been removed from your list.' }); fake.kinds.push('B: newsletter');
  const out = await route.request('My sister is putting the newsletter together from now on, so wipe it.');
  assert.deepEqual(ran, [['update_commitment', { id: 'n2', status: 'dropped' }]]); assert.equal(out.calls[0].by, 'list'); assert.equal(fake.lists.length, 1);
  const line = logs.find(([k]) => k === 'local_request')[1]; assert.deepEqual([line.kind, line.kindUsed, typeof line.kindMs], ['giveup', true, 'number']); assert.doesNotMatch(JSON.stringify(logs), /newsletter|sister/i);
  assert.equal(ledger.filter((l) => l.kind === 'request').length, 2, 'each of the two requests has its line');
  // kept ready: a little after he has his answer, with nothing of his in it, and never the same words twice in a row
  await wait(() => fake.warms.length >= 1); const n = fake.warms.length; assert.ok(n >= 1);
  assert.doesNotMatch(JSON.stringify(fake.warms), /newsletter|sister|Garden/i); assert.equal(fake.warms[0].messages[0].content, KINDS_SYSTEM);
  fake.answers.push({ content: 'It is.' }); await route.request('The kettle is loud today.'); await wait(() => fake.warms.length > n);
  assert.notEqual(fake.warms.at(-1).messages[1].content, fake.warms[n - 1].messages[1].content, 'the server keeps the opening apart only when the words after it differ');
  // not when he speaks again first, and not after a request code did alone
  const was = fake.warms.length; fake.answers.push({ content: 'It is.' }, { content: 'Yes.' }); await route.request('The kettle is loud today.'); await route.request('The kettle is still loud.'); await wait(() => fake.warms.length > was); await new Promise((r) => setTimeout(r, 60));
  assert.equal(fake.warms.length, was + 1, 'once, after the last');
  await fake.close();
}

// ---- the harness knows kinds of request, never sentences: no four words in a row of any bench sentence, old or new, are in it
{
  const { SETS, WAS } = await import('../bench/local/sets.mjs');
  const w = (s) => String(s).toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) ?? [], runs = (s) => { const x = w(s); return x.slice(0, Math.max(0, x.length - 3)).map((_, i) => x.slice(i, i + 4).join(' ')); };
  const bench = new Set([...Object.values(WAS), ...Object.values(SETS)].flat().flatMap((t) => runs(t[0])));
  assert.ok(bench.size > 1500);
  // but one: the chat's i0 (2026-12-28) was written after the list and happens to share it; nothing is changed because of those sentences
  assert.deepEqual(runs(read('../kinds.mjs')).filter((x) => bench.has(x)), ['forty minutes for the']);
  assert.deepEqual([...Object.values(SETS)].flat().map((t) => t[0]).filter((x) => runs(x).includes('forty minutes for the')), [SETS.i[0][0]]);
}
console.log('the kinds of request, picked from a fixed list: passed');
