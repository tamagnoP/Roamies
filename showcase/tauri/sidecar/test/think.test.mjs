// MINI-1, M3: thinking is never read aloud or shown in the bubble. One filter (think.mjs) takes out the four forms a
// model writes its thinking in, also when a tag comes split across chunks: Gemma 4's channel (<|channel>…<channel|>),
// <think>, <thinking> and <thought>. It runs where a model's text enters the app, before the voice and the bubble:
// Claude's route (agentstream.mjs, the reply and the side calls), the local and Venice routes (lite.mjs liteRequest)
// and the local side calls (localroute.mjs oneShot). Run: npm test
import assert from 'node:assert/strict';
import { AgentStream } from '@kenkaiiii/gg-agent';
import { agentEvents } from '../agentstream.mjs';
import { liteRequest, liteState } from '../lite.mjs';
import { createLocalRoute } from '../localroute.mjs';
import { settingsDefaults } from '../pi.mjs';
import { ThinkFilter, withoutThinking } from '../think.mjs';
import { startFakeLocal } from './fakelocal.mjs';

const FORMS = [['<|channel>thought\n', '<channel|>'], ['<think>', '</think>'], ['<thinking>', '</thinking>'], ['<thought>', '</thought>']];
const streamed = (chunks) => { const f = new ThinkFilter(); return chunks.map((c) => f.push(c)).join('') + f.flush(); };

// ---- each form, whole
for (const [open, close] of FORMS) {
  assert.equal(withoutThinking(`${open}thought\nThe user wants the time.\n${close}It is ten past two.`), 'It is ten past two.', open);
  assert.equal(withoutThinking(`Sure. ${open}secret plan${close}Done.`), 'Sure. Done.', `${open} in the middle`);
  assert.equal(withoutThinking(`A. ${open}one${close}B. ${open}two${close}C.`), 'A. B. C.', `${open} twice`);
}
// Gemma 4 as its chat template writes it (the pinned snapshot's chat_template.jinja)
assert.equal(withoutThinking('<|channel>thought\nHe asked about his next block.\n<channel|>Your next block is at three.'), 'Your next block is at three.');
assert.equal(withoutThinking('<THINK>x</Think>ok'), 'ok', 'any case');

// ---- Gemma's channels: the pinned template names one, `thought`. Only that one is thinking; an answer in any other
// channel is kept, without its markers (the opening tag, the name line, the closing tag)
assert.equal(withoutThinking('<|channel>final\nThe answer.<channel|>'), 'The answer.', 'a final channel');
assert.equal(streamed([...'<|channel>final\nThe answer.<channel|>']), 'The answer.', 'a final channel, one character at a time');
assert.equal(withoutThinking('<|channel>thought\nPlan.\n<channel|><|channel>final\nIt is two.<channel|>'), 'It is two.', 'thought, then final');
assert.equal(withoutThinking('<|channel>answer\nYes.<channel|> Bye.'), 'Yes. Bye.', 'any other name');
assert.equal(withoutThinking('<|channel>final\nYes.'), 'Yes.', 'a final channel left open');
assert.equal(withoutThinking('<|channel>thought<channel|>Hi.'), 'Hi.', 'a thought channel with nothing in it');
assert.equal(withoutThinking('<|channel>thought'), '', 'a thought name cut at the end');
assert.equal(withoutThinking('<|channel>thought<chan'), '', 'a thought name and half a closing tag at the end');
for (const s of ['<|channel>final\nThe answer.<channel|>', '<|channel>thought\nx<channel|>Yes.']) {
  const want = withoutThinking(s);
  for (let i = 0; i <= s.length; i++) assert.equal(streamed([s.slice(0, i), s.slice(i)]), want, `${JSON.stringify(s)} cut at ${i}`);
}
{
  const f = new ThinkFilter();
  assert.equal(f.push('<|channel>thou'), '', 'no part of a name goes out');
  assert.equal(f.push('ght\nsecret<channel|>Hi.'), 'Hi.');
}

// ---- nested blocks: nothing inside an outer block comes through
assert.equal(withoutThinking('<think>a <thinking>b</thinking> c</think>Answer.'), 'Answer.', 'nested');
assert.equal(streamed([...'<think>a <thinking>b</thinking> c</think>Answer.']), 'Answer.', 'nested, one character at a time');
assert.equal(withoutThinking('<think>a <think>b <thought>c</thought> d</think> e</think>Answer.'), 'Answer.', 'three deep');
assert.equal(withoutThinking('<thinking>a <|channel>final\nb<channel|> c</thinking>Answer.'), 'Answer.', 'a final channel inside thinking');
assert.equal(withoutThinking('<|channel>final\nA <think>x</think>B<channel|>'), 'A B', 'thinking inside a final channel');
assert.equal(withoutThinking('<think>a <thinking>b</thinking> c'), '', 'an outer block left open');
assert.equal(withoutThinking('<think>a</thinking>b'), 'b', 'any closing form ends the block');

// ---- split tags: every place a reply can be cut in two, and one character at a time
for (const [open, close] of FORMS) {
  const s = `Hi. ${open}secret${close} Bye.`;
  for (let i = 0; i <= s.length; i++) assert.equal(streamed([s.slice(0, i), s.slice(i)]), 'Hi.  Bye.', `${open} cut at ${i}`);
  assert.equal(streamed([...s]), 'Hi.  Bye.', `${open} one character at a time`);
}
// what goes out before the end never holds thinking or the start of a tag
{
  const f = new ThinkFilter();
  assert.equal(f.push('Hi. <thi'), 'Hi. ');
  assert.equal(f.push('nk>secr'), '');
  assert.equal(f.push('et</th'), '');
  assert.equal(f.push('ink> Bye.'), ' Bye.');
  assert.equal(f.flush(), '');
}

// ---- thinking left open at the end is still thinking; a closing tag alone is taken out
assert.equal(withoutThinking('Hi. <thinking>half a thought'), 'Hi. ');
assert.equal(withoutThinking('<|channel>thought\nnever closed'), '');
assert.equal(withoutThinking('Done.</think>'), 'Done.');
assert.equal(withoutThinking('Done.<channel|> Bye.'), 'Done. Bye.');

// ---- what only looks like a tag stays
for (const s of ['3 < 4 and 5 > 4.', '<b>bold</b>', 'On <thin ice>.', 'Ends with <', 'Ends with <thi', '<|channel ok', 'I think so.', '<thinker>'])
  assert.equal(withoutThinking(s), s, s);
{ const f = new ThinkFilter(); assert.equal(f.push('x <'), 'x '); assert.equal(f.flush(), '<', 'a held "<" goes out at the end'); }
{ const f = new ThinkFilter(); f.push('<think>a'); f.flush(); assert.equal(f.push('next turn'), 'next turn', 'each turn starts outside a block'); }

// ---- Claude's route: the reply and the side calls (agentstream.mjs), both ways of signing in
{
  async function* turn() {
    for (const c of ['Sure', '. <thi', 'nking>He wants', ' the time.</thin', 'king>It is ', 'two.', ' <th']) yield { type: 'text_delta', text: c };
    yield { type: 'turn_end', usage: {} };
    for (const c of ['<|chan', 'nel>thought\nx<chan', 'nel|>Bye.']) yield { type: 'text_delta', text: c };
    yield { type: 'turn_end', usage: {} };
  }
  const seen = [];
  for await (const e of agentEvents(new AgentStream(turn(), () => {}))) seen.push(e);
  const text = seen.filter((e) => e.type === 'text_delta').map((e) => e.text).join('');
  assert.equal(text, 'Sure. It is two. <thBye.');
  assert.ok(!/He wants|thought|<\/?thi|channel/.test(text), 'no thinking and no tag reaches the reply');
  assert.deepEqual(seen.map((e) => e.type).filter((t, i, a) => t !== a[i - 1]), ['text_delta', 'turn_end', 'text_delta', 'turn_end'], 'what a turn held goes out before its end');
  assert.ok(seen.every((e) => e.type !== 'text_delta' || e.text), 'no empty text');
}
{
  async function* cut() { yield { type: 'text_delta', text: 'Fine. <thought>half' }; }
  const seen = [];
  for await (const e of agentEvents(new AgentStream(cut(), () => {}))) seen.push(e);
  assert.equal(seen.filter((e) => e.type === 'text_delta').map((e) => e.text).join(''), 'Fine. ', 'a stream that ends inside a block');
}

// ---- the local and Venice routes (both through liteRequest)
const NOW = new Date(2026, 10, 25, 14, 5).getTime();
for (const [open, close] of FORMS) {
  const chat = async () => ({ content: `${open}thought\nHe asks for a joke.\n${close}Why did the scarecrow win? He was outstanding in his field.`, toolCalls: [], usage: null });
  const out = await liteRequest({ chat, run: async () => ({ ok: true, text: '' }), name: 'Office', model: 'm', said: 'Tell me a joke.', state: liteState({ name: 'Office', now: NOW }), now: NOW });
  assert.equal(out.reply, 'Why did the scarecrow win? He was outstanding in his field.', `liteRequest, ${open}`);
}

// ---- the local side calls (a briefing, a pi update, the handover's part two)
{
  const fake = await startFakeLocal();
  const d = settingsDefaults('/tmp/x'), s = { ...d, local: { ...d.local, address: fake.address } };
  const route = createLocalRoute({ settings: () => s, userName: 'Office', tool: () => null, todos: () => [], now: () => NOW });
  for (const [open, close] of FORMS) {
    fake.answers.push({ content: `${open}Plan the briefing.${close}You have two blocks today.` });
    assert.equal(await route.oneShot({ kind: 'briefing', system: 's', text: 't' }), 'You have two blocks today.', `oneShot, ${open}`);
  }
  fake.answers.push({ content: '<think>only thinking</think>' });
  await assert.rejects(route.oneShot({ kind: 'briefing', system: 's', text: 't' }), /no answer/, 'thinking alone is no answer');
  await fake.close();
}

console.log('thinking, never read aloud or shown (MINI-1, M3): passed');
