// Round 3, item 3, step 4 (feature 46; the owner's answers of 2026-12-06 and 2026-12-08): Venice by API key. Run: npm test.
//   1. Venice's list as Roamies keeps it (venice.mjs modelsFrom), on rows shaped like the owner's GET of 2026-12-08:
//      text models only, each with privacy, tools, reasoning, context, end-to-end encryption and TEE.
//   2. Which model may be used (refusedWhy): private, with tools, not end-to-end encrypted (that step isn't built), not
//      offline; anonymized refused outright; the line for each.
//   3. The address: Venice's two URLs only, a redirect an error (veniceFetch).
//   4. The body: Venice's own switches fixed, nothing the local server alone takes, the reasoning by the list.
//   5. createVenice: nothing while venice.use is off or with no key; the list read with the key (a ledger line, kept in
//      state.json); checked before every request within the day, read again when older, failing closed; the key only in
//      the Authorization header, never logged.
//   6. The route (veniceroute.mjs): masked at the door, private items never sent, a ledger line naming Venice.
//   7. route.mjs: where a request goes with Venice chosen; the lines; ledger.mjs's "To Venice".
//   8. The sidecar's wiring, by its source.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LINES, LIST_MAX_AGE_MS, VENICE_PARAMETERS, createVenice, isVeniceEntry, marksOf, modelsFrom, refusedWhy, veniceBody, veniceFetch, veniceIdOf } from '../venice.mjs';
import { createVeniceRoute, maskBody } from '../veniceroute.mjs';
import { BACK_AGAIN, SWITCH_VENICE, SWITCH_VENICE_OFFLINE, cantOnVenice, createAnnouncer, routeFor } from '../route.mjs';
import { ledgerLine, leftLine } from '../ledger.mjs';
import { assignNumbers, cleanMask, createMasker } from '../mask.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const read = (f) => fs.readFileSync(path.join(SIDECAR, f), 'utf8');
const spec = (privacy, cap, more = {}) => ({ privacy, availableContextTokens: 500000, capabilities: { supportsFunctionCalling: true, supportsReasoning: true, supportsE2EE: false, supportsTeeAttestation: false, ...cap }, ...more });
const LIST = { object: 'list', data: [
  { id: 'qwen-4-35b-a3b', type: 'text', model_spec: spec('private', { supportsReasoningEffort: true, reasoningEffortOptions: ['none', 'low', 'medium', 'high'] }, { name: 'Qwen 4 35B A3B' }) },
  { id: 'grok-4-20-multi-agent', type: 'text', model_spec: spec('private', { supportsFunctionCalling: false }) },
  { id: 'llama-3.3-70b', type: 'text', model_spec: spec('private', { supportsReasoning: false }, { availableContextTokens: 128000 }) },
  { id: 'e2ee-glm-5-3-p', type: 'text', model_spec: spec('private', { supportsE2EE: true, supportsTeeAttestation: true }) },
  { id: 'e2ee-named-only', type: 'text', model_spec: spec('private', {}) },
  { id: 'made-up-anonymized', type: 'text', model_spec: spec('anonymized', {}) },
  { id: 'no-privacy-said', type: 'text', model_spec: { capabilities: { supportsFunctionCalling: true } } },
  { id: 'resting', type: 'text', model_spec: spec('private', {}, { offline: true }) },
  { id: 'flux-image', type: 'image', model_spec: spec('private', {}) },
  { id: 'qwen-4-35b-a3b:enable_web_search=on', type: 'text', model_spec: spec('private', {}) },
  { id: 'Capital-Id', type: 'text', model_spec: spec('private', {}) },
  { id: 'llama-3.3-70b', type: 'text', model_spec: spec('anonymized', {}) },
] };

// ---- 1. the list
const models = modelsFrom(LIST);
assert.deepEqual(models.map((m) => m.id), ['qwen-4-35b-a3b', 'grok-4-20-multi-agent', 'llama-3.3-70b', 'e2ee-glm-5-3-p', 'e2ee-named-only', 'made-up-anonymized', 'no-privacy-said', 'resting'], 'text models only; an id with a suffix or a capital, and a repeat, left out');
assert.deepEqual(models[0], { id: 'qwen-4-35b-a3b', name: 'Qwen 4 35B A3B', privacy: 'private', tools: true, reasoning: true, efforts: ['none', 'low', 'medium', 'high'], context: 500000, e2ee: false, tee: false, offline: false });
assert.equal(models[3].e2ee && models[3].tee, true);
assert.equal(models[4].e2ee, true, 'an id starting e2ee- counts as end-to-end encrypted, whatever the flags say');
assert.equal(models[6].privacy, 'unknown');
assert.equal(modelsFrom({ data: 'x' }), null); assert.equal(modelsFrom(null), null); assert.deepEqual(modelsFrom({ data: [] }), []);
assert.equal(modelsFrom({ data: Array.from({ length: 900 }, (_, i) => ({ id: `m${i}`, type: 'text' })) }).length, 500, 'at most 500 kept');

// ---- 2. which may be used
const why = (id) => refusedWhy(id, models);
assert.equal(why('qwen-4-35b-a3b'), '');
assert.equal(why('llama-3.3-70b'), '', 'a private model with tools and no reasoning');
assert.equal(why('grok-4-20-multi-agent'), 'grok-4-20-multi-agent can\'t use tools on Venice, so nothing was sent.');
assert.equal(why('e2ee-glm-5-3-p'), 'e2ee-glm-5-3-p is end-to-end encrypted, and Roamies can\'t use those models yet (that step isn\'t built), so nothing was sent.');
assert.match(why('e2ee-named-only'), /end-to-end encrypted/);
assert.equal(why('made-up-anonymized'), 'Venice marks made-up-anonymized anonymized: it passes your words on to another company, so nothing was sent.');
assert.equal(why('no-privacy-said'), 'Venice doesn\'t mark no-privacy-said private, so nothing was sent.');
assert.equal(why('resting'), 'Venice says resting is offline, so nothing was sent.');
assert.equal(why('gone-model'), 'Venice\'s list doesn\'t have gone-model, so nothing was sent.');
assert.equal(refusedWhy('x', null), 'Venice\'s list doesn\'t have x, so nothing was sent.');
assert.equal(refusedWhy('made-up-anonymized', models, 'so nothing changed'), 'Venice marks made-up-anonymized anonymized: it passes your words on to another company, so nothing changed.');
assert.equal(marksOf(models[0]), 'private · tools · reasoning');
assert.equal(marksOf(models[3]), 'private · tools · reasoning · end-to-end encrypted');
assert.equal(marksOf(models[2]), 'private · tools · no reasoning');
assert.equal(marksOf(null), 'not in Venice\'s list');
assert.ok(isVeniceEntry('venice:qwen-4-35b-a3b') && !isVeniceEntry('venice:a:b') && !isVeniceEntry('qwen') && veniceIdOf('venice:x') === 'x' && veniceIdOf('x') === null);

// ---- 3. the address
{
  const asked = [];
  const f = veniceFetch({ fetchImpl: async (u, init) => { asked.push([u, init.redirect]); return { ok: true }; } });
  await f('https://api.venice.ai/api/v1/models?type=text');
  await f('https://api.venice.ai/api/v1/chat/completions', { method: 'POST' });
  assert.deepEqual(asked, [['https://api.venice.ai/api/v1/models?type=text', 'error'], ['https://api.venice.ai/api/v1/chat/completions', 'error']]);
  for (const bad of ['https://api.venice.ai/api/v1/models', 'https://api.venice.ai/api/v1/models?type=all', 'https://api.venice.ai/api/v1/image/generate', 'https://api.venice.ai/api/v1/chat/completions/', 'http://api.venice.ai/api/v1/chat/completions',
    'https://api.venice.ai.evil.example/api/v1/chat/completions', 'https://venice.ai/api/v1/chat/completions', 'https://api.venice.ai/api/v1/chat/completions?x=1', 'https://api.anthropic.com/v1/messages']) {
    await assert.rejects(f(bad), /venice: refused/, bad);
  }
  assert.equal(asked.length, 2, 'nothing else was asked');
}

// ---- 4. the body
{
  const lite = { model: 'gemma-4-e4b', temperature: 0, max_tokens: 200, enable_thinking: false, logit_bias: { 100: -100 }, tools: [{ type: 'function', function: { name: 'show_day' } }], messages: [{ role: 'system', content: 'Opening.' }], transient_context: 'Office: hello' };
  const b = veniceBody(lite, { id: 'qwen-4-35b-a3b', maxTokens: 1024, level: 'low', model: models[0] });
  assert.deepEqual(Object.keys(b).sort(), ['max_tokens', 'messages', 'model', 'reasoning_effort', 'temperature', 'tools', 'venice_parameters']);
  assert.deepEqual(b.messages, [{ role: 'system', content: 'Opening.' }, { role: 'user', content: 'Office: hello' }], 'the newest message last');
  assert.deepEqual({ model: b.model, max_tokens: b.max_tokens, reasoning_effort: b.reasoning_effort }, { model: 'qwen-4-35b-a3b', max_tokens: 1024, reasoning_effort: 'low' });
  assert.deepEqual(b.venice_parameters, { include_venice_system_prompt: false, enable_web_search: 'off', enable_web_scraping: false, enable_web_citations: false, enable_x_search: false, strip_thinking_response: true });
  assert.ok(Object.isFrozen(VENICE_PARAMETERS));
  const off = veniceBody(lite, { id: 'qwen-4-35b-a3b', level: 'off', model: models[0] });
  assert.equal(off.venice_parameters.disable_thinking, true); assert.equal(off.reasoning_effort, 'none');
  const none = veniceBody(lite, { id: 'llama-3.3-70b', level: 'high', model: models[2] });
  assert.equal(none.venice_parameters.disable_thinking, true, 'a model the list says doesn\'t reason: thinking off'); assert.equal(none.reasoning_effort, undefined);
  const plain = veniceBody(lite, { id: 'x', level: 'medium', model: { ...models[0], efforts: [] } });
  assert.equal(plain.reasoning_effort, undefined, 'a level the model doesn\'t list isn\'t sent'); assert.equal(plain.venice_parameters.disable_thinking, undefined);
  assert.equal(veniceBody(lite, { id: 'x' }).max_tokens, 1024, 'venice.maxTokens, 1,024 when not given');
}

// ---- 5. createVenice
function harness({ on = true, key = 'vk-TEST-not-real-0123456789', status = 200, body = LIST, now = 1_800_000_000_000 } = {}) {
  const h = { asked: [], ledger: [], log: [], state: {}, keyAsks: 0, on, key, status, body, now };
  h.v = createVenice({
    settings: () => ({ venice: { use: h.on, maxTokens: 1024 } }), key: async () => { h.keyAsks++; return h.key; },
    readState: () => h.state, writeState: (st) => { h.state = st; }, record: (l) => h.ledger.push(ledgerLine(l)), log: (k, d) => h.log.push([k, d]), now: () => h.now,
    fetchImpl: async (u, init) => {
      h.asked.push({ u, init });
      if (u.endsWith('/models?type=text')) return { ok: h.status === 200, status: h.status, json: async () => h.body, text: async () => '' };
      const sse = [`data: ${JSON.stringify({ choices: [{ delta: { content: 'Noted, Person 1.' } }] })}\n\n`, `data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 900, completion_tokens: 4, prompt_tokens_details: { cached_tokens: 100 } } })}\n\n`, 'data: [DONE]\n\n'];
      return { ok: true, status: 200, body: (async function* () { for (const x of sse) yield new TextEncoder().encode(x); })() };
    },
  });
  return h;
}
{
  const h = harness({ on: false });
  assert.equal(await h.v.check('qwen-4-35b-a3b'), LINES.off);
  assert.deepEqual(await h.v.readList('on'), { problem: LINES.off });
  assert.equal(h.keyAsks, 0, 'venice.use off: the Keychain isn\'t asked'); assert.equal(h.asked.length, 0, 'and nothing is sent');
}
{
  const h = harness({ key: null });
  assert.equal(await h.v.check('qwen-4-35b-a3b'), LINES.noKey); assert.equal(h.asked.length, 0, 'no key: nothing sent');
}
{
  const h = harness();
  assert.equal(h.v.usable('qwen-4-35b-a3b'), false, 'no list kept yet: not usable by the chooser');
  assert.equal(await h.v.check('qwen-4-35b-a3b'), '', 'the list read, then the model checked');
  assert.equal(h.asked.length, 1); assert.equal(h.asked[0].u, 'https://api.venice.ai/api/v1/models?type=text');
  assert.deepEqual(h.asked[0].init.headers, { authorization: 'Bearer vk-TEST-not-real-0123456789' }, 'the key only in the Authorization header');
  assert.equal(h.state.venice.at, h.now); assert.equal(h.state.venice.models.length, 8);
  assert.deepEqual(h.ledger.map((l) => [l.kind, l.where, l.provider]), [['models', 'provider', 'venice']], 'its list read: a ledger line');
  assert.deepEqual(h.log.at(-1), ['venice_list', { why: 'day', models: 8, private: 6, anonymized: 1, tools: 7, e2ee: 2, usable: 2 }]);
  assert.equal(await h.v.check('e2ee-glm-5-3-p'), why('e2ee-glm-5-3-p')); assert.equal(await h.v.check('made-up-anonymized'), why('made-up-anonymized'));
  assert.equal(h.asked.length, 1, 'within the day: not read again');
  assert.ok(h.v.usable('qwen-4-35b-a3b') && !h.v.usable('grok-4-20-multi-agent'));
  h.now += LIST_MAX_AGE_MS;
  assert.equal(await h.v.check('qwen-4-35b-a3b'), ''); assert.equal(h.asked.length, 2, 'a day old: read again first');
  // Venice changes a model from private to anonymized: refused at the next read
  h.now += LIST_MAX_AGE_MS; h.body = { data: [{ ...LIST.data[0], model_spec: spec('anonymized', {}) }] };
  assert.match(await h.v.check('qwen-4-35b-a3b'), /anonymized/);
  // the list can't be read: refused, nothing sent
  h.now += LIST_MAX_AGE_MS; h.status = 500;
  assert.equal(await h.v.check('qwen-4-35b-a3b'), LINES.noList);
  h.status = 401; assert.equal(await h.v.check('qwen-4-35b-a3b'), LINES.listKey);
  h.status = 200; h.body = { error: 'x' }; assert.equal(await h.v.check('qwen-4-35b-a3b'), LINES.noList, 'not a list: refused');
  // a chat request: the key in its header only; the reply streamed
  h.body = LIST; await h.v.readList('key');
  const r = await h.v.chat({ body: { model: 'qwen-4-35b-a3b', messages: [] } });
  assert.equal(r.content, 'Noted, Person 1.');
  const last = h.asked.at(-1);
  assert.equal(last.u, 'https://api.venice.ai/api/v1/chat/completions'); assert.equal(last.init.headers.authorization, 'Bearer vk-TEST-not-real-0123456789'); assert.equal(last.init.redirect, 'error');
  assert.ok(!last.init.body.includes('vk-TEST'), 'the key isn\'t in the body');
  assert.ok(!JSON.stringify(h.log).includes('vk-TEST') && !JSON.stringify(h.ledger).includes('vk-TEST') && !JSON.stringify(h.state).includes('vk-TEST'), 'nor in the log, the ledger or state.json');
}
{ // a key the Keychain can't give: refused, nothing sent
  const h = harness(); h.v = createVenice({ settings: () => ({ venice: { use: true } }), key: async () => { throw new Error('keychain'); }, readState: () => ({}), writeState: () => {}, fetchImpl: async () => { h.asked.push(1); } });
  assert.equal(await h.v.check('x'), LINES.noKeychain); assert.equal(h.asked.length, 0);
}

// ---- 6. the route: masked at the door, private items never sent, a ledger line naming Venice
{
  const { entries } = cleanMask({ people: ['Maria Lopez'], organisations: [], projects: [], other: [] });
  const mk = createMasker(entries, assignNumbers(entries, {}).table);
  const sent = [], ledger = [], ran = [];
  const venice = { check: async () => '', markOf: () => models[0], chat: async ({ body }) => { sent.push(JSON.parse(JSON.stringify(body))); return { content: 'Noted: Person 1 is on the list.', toolCalls: [], usage: { prompt_tokens: 50, completion_tokens: 9 } }; } };
  const settings = () => ({ calendar: { dayStart: 540, dayEnd: 1080 }, local: { historyExchanges: 4, maxSteps: 3, confirmChanges: true }, persona: { name: 'Jarvis' }, venice: { use: true, maxTokens: 1024 } });
  const route = createVeniceRoute({ venice, settings, userName: 'Office', now: () => new Date(2026, 10, 25, 14, 5).getTime(), masker: () => mk, hide: (t) => String(t).replaceAll('Secret plan', '[private]'), record: (l) => ledger.push(ledgerLine(l)),
    todos: () => [{ id: 'a1', title: 'Budget review', due: null }, { id: 'p9', title: 'Secret plan', due: null, private: true }], blocks: () => ({ a1: { start: new Date(2026, 10, 25, 16).getTime(), minutes: 60 }, p9: { start: new Date(2026, 10, 25, 17).getTime(), minutes: 30 } }),
    tool: (n) => ({ execute: async (a, ctx) => { ran.push([n, ctx.seePrivate ?? false]); return 'Secret plan'; } }) });
  const out = await route.request('Tell Maria Lopez I\'ll be late.', { id: 'qwen-4-35b-a3b', level: 'low' });
  assert.equal(out.reply, 'Noted: Maria Lopez is on the list.', 'swapped back before it is shown');
  const all = JSON.stringify(sent);
  assert.ok(!all.includes('Maria Lopez') && all.includes('Person 1'), 'his words masked at the door');
  assert.ok(all.includes('Budget review') && !all.includes('Secret plan') && !all.includes('17:30'), 'the private to-do and its block never sent');
  assert.match(sent[0].messages[0].content, /stand-ins such as "Person 1"/, 'the note on stand-ins in the opening');
  assert.deepEqual(sent[0].venice_parameters, { ...VENICE_PARAMETERS }); assert.equal(sent[0].reasoning_effort, 'low');
  assert.deepEqual(ledger.map((l) => [l.kind, l.provider, l.model, l.tokens.new, l.tokens.out, l.swaps, l.swapsBack, l.thinking]), [['request', 'venice', 'qwen-4-35b-a3b', 50, 9, 1, 1, 'low']]);
  assert.deepEqual(route.history().map((h) => h.said), ['Tell Maria Lopez I\'ll be late.'], 'its own history, in his words');
  const bad = await createVeniceRoute({ venice: { check: async () => 'Refused here.' }, settings }).request('hi', { id: 'x' });
  assert.deepEqual(bad, { problem: 'Refused here.' }, 'a model that fails its checks: nothing sent');
  const net = await createVeniceRoute({ venice: { check: async () => '', markOf: () => null, chat: async () => { throw Object.assign(new Error(LINES.silent), { venice: true, network: true }); } }, settings, now: () => 0 }).request('hi', { id: 'x' });
  assert.deepEqual(net, { problem: LINES.silent, network: true });
  assert.deepEqual(maskBody({ messages: [{ role: 'assistant', tool_calls: [{ id: 't', function: { name: 'write_note', arguments: '{"title":"Maria Lopez"}' } }] }] }, mk, {}).messages[0].tool_calls[0].function.arguments, '{"title":"Person 1"}', 'a call it made, masked again in the history it gets');
}

// ---- 7. where a request goes, the lines, the ledger's answer
const on = { address: 'http://127.0.0.1:8099/v1', whenOffline: true };
assert.equal(routeFor({ chosen: 'venice', local: on }), 'venice');
assert.equal(routeFor({ chosen: 'venice', local: on, privateThis: true }), 'local', 'a private request: the local model alone');
assert.equal(routeFor({ chosen: 'venice', local: {}, privateMode: true }), 'none', 'private, the local model off: nothing sent anywhere');
assert.equal(routeFor({ chosen: 'venice', local: on, offline: true }), 'local', 'no network at all, local.whenOffline: the local model');
assert.equal(routeFor({ chosen: 'venice', local: { ...on, whenOffline: false }, offline: true }), 'venice');
assert.equal(routeFor({ chosen: 'claude', local: on }), 'claude', 'Venice never answers in place of Claude');
const a = createAnnouncer();
assert.equal(a.before('venice', 'chosen'), SWITCH_VENICE); assert.equal(a.before('venice', 'chosen'), '');
assert.equal(a.before('claude'), BACK_AGAIN);
assert.equal(createAnnouncer().before('local', 'venice-offline'), SWITCH_VENICE_OFFLINE);
assert.equal(cantOnVenice('ask pi to tidy the repo'), ''); // round 4, E6d: code makes the hand-off here too
assert.match(cantOnVenice('What is pi?'), /^pi writes and runs code for you/); // what is no hand-off still gets its line
assert.equal(cantOnVenice('what is the capital of Spain?'), '');
{
  const t = new Date(2026, 10, 25, 14).getTime();
  const lines = [ledgerLine({ t, kind: 'models', provider: 'venice' }), ledgerLine({ t, kind: 'request', provider: 'venice', model: 'qwen-4-35b-a3b', tokens: { new: 29_000, cacheRead: 1000, out: 300 } }), ledgerLine({ t, kind: 'request', provider: 'venice', model: 'qwen-4-35b-a3b', tokens: { new: 10, out: 5 }, fileTexts: 1, fileChars: 96 })];
  const said = leftLine(lines, t);
  assert.match(said, /^To Venice: 2 requests, 30,010 tokens sent and 305 answered; its list of models, read once\. File texts sent to Venice: 1 \(96 characters\)\. /);
  assert.doesNotMatch(said, /Nothing went to the provider today/);
  assert.match(leftLine([lines[0]], t), /^To Venice: its list of models, read once; no request\./);
}

// ---- 8. the sidecar's wiring, by its source
const sk = read('sidekick.mjs');
assert.match(sk, /const claudeHeld = \(\) => otherChosen\(\);/, 'nothing to Anthropic while a Venice model is chosen (guarantee 1: the provider answering)');
assert.match(sk, /const VENICE_BASE = \(typeof ROAMIES_BUNDLED === 'undefined' && \/\^http:\\\/\\\/127\\\.0\\\.0\\\.1:\\d\{2,5\}\$\/\.test\(process\.env\.ROAMIES_TEST_VENICE \?\? ''\) && process\.env\.ROAMIES_TEST_VENICE\) \|\| VENICE_ORIGIN;/, 'the stand-in address: tests only, 127.0.0.1 only, compiled out of the bundle');
assert.match(read('../src-tauri/src/sidecar.rs'), /"ROAMIES_TEST_VENICE",/, 'on TEST_ONLY_ENV');
assert.match(sk, /if \(gate\.entry\(id\)\.setting\) return veniceKeyBox\(given, via\);/, 'Venice\'s key goes to the Keychain only');
assert.match(sk, /async function veniceKey\(\) \{\n  if \(!veniceUse\(\)\) return null;/, 'the Keychain asked only while venice.use is true');
assert.match(sk, /if \(route === 'venice'\) \{[^\n]*return venicePrompt\(/);
assert.match(sk, /\? 'skip' : 'claude'; \/\/ round 3, item 3, step 4: an instruction of the app's isn't sent to Venice either/);
assert.match(sk, /if \(veniceWas\) \{ const v = venice\.stored\(\); if \(!v \|\| Date\.now\(\) - v\.at >= LIST_MAX_AGE_MS\) veniceList\('start'\);/, 'started with venice.use on and no list from the last day: read once');
assert.equal((sk.match(/keychain\.(?:get|set|delete)\(/g) ?? []).length, 3, 'the Keychain: read, saved and forgotten in one place each');
assert.match(read('veniceroute.mjs'), /t\.execute\(a, \{ \.\.\.ctx, signal, local: true, heard: said, turn, count \}\)/, 'no seePrivate; a file\'s text in the smaller part');
for (const f of ['venice.mjs', 'veniceroute.mjs']) assert.doesNotMatch(read(f), /console\.(?:log|error)\([^)]*key/i, `${f}: the key is never printed`);
assert.doesNotMatch(read('venice.mjs'), /\bcharacter_slug\b|enable_e2ee/, 'no persona of Venice\'s, and E2EE not switched on');
console.log('Venice by API key (round 3, item 3, step 4): passed');
