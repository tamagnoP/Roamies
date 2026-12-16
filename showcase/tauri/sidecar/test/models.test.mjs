// Round 3, item 3, step 1 (feature 48): the models that may be chosen (settings/models.json "models"), what is chosen
// (state.json), the thinking levels and the phrases, matched exactly (models.mjs); the route with the local model chosen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODELS, THINK_PHRASES, anthropicIds, changeAloud, chosen, crossCheck, effortOf, nameOf, phraseLevel, pickFor, thinkAsk, underCeiling, useAsk } from '../models.mjs';
import { SWITCH_CHOSEN, createAnnouncer, routeFor } from '../route.mjs';
import { ledgerLine } from '../ledger.mjs';
import { STAND_RESERVED, loadSettings, settingsDefaults } from '../pi.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const H = 'claude-haiku-5-5', S = 'claude-sonnet-5-5';
const models = { choices: [H, S, 'local'], default: H, thinking: 'low', thinkingCeiling: 'medium', thinkingEffort: 'high' };

// the defaults: every Anthropic model, Opus 5.5 (the owner, 2026-12-11; Haiku before), thinking low as before, the ceiling high, a phrase medium
assert.deepEqual(settingsDefaults('/Users/x').models, { choices: anthropicIds(), default: 'claude-opus-5-5', thinking: 'low', thinkingCeiling: 'high', thinkingEffort: 'medium' });
assert.ok(anthropicIds().includes(H) && anthropicIds().includes(S));

// the parts, one by one
assert.ok(MODELS.choices.ok([H, 'local']));
for (const bad of [[], [H, H], ['gpt-5'], 'claude-haiku-5-5', [H, 3]]) assert.ok(!MODELS.choices.ok(bad), JSON.stringify(bad));
// Round 3, item 3, step 4: a Venice model as "venice:<id>", the id in full: no suffix (":enable_web_search=on"), no capitals
assert.ok(MODELS.choices.ok([H, 'venice:llama-3.3-70b', 'venice:x']));
for (const bad of [['venice:'], ['venice:Qwen'], ['venice:a:enable_web_search=on'], ['venice:a b'], ['Venice:x'], [`venice:${'a'.repeat(81)}`]]) assert.ok(!MODELS.choices.ok(bad), JSON.stringify(bad));
assert.ok(MODELS.default.ok('venice:x') && !MODELS.default.ok('venice:x:y'));
assert.deepEqual(crossCheck({ ...models, choices: [H, 'venice:x'] }, { veniceUse: false })[1].map((p) => p.why), ['it lists a Venice model, but venice.use is false']);
assert.deepEqual(crossCheck({ ...models, choices: [H, 'venice:x'] }, { veniceUse: true })[1], []);
assert.deepEqual(chosen({ ...models, choices: [H, 'venice:x'] }, { models: { chosen: 'venice:x' } }).venice, 'x');
assert.equal(pickFor('venice', { ...models, choices: [H, 'venice:x', 'venice:y'] }, H), 'venice:x');
assert.equal(pickFor('venice', { ...models, choices: [H, 'venice:x', 'venice:y'] }, 'venice:y'), 'venice:y');
assert.equal(pickFor('venice', { ...models, choices: [H, 'venice:x', 'venice:y'], default: 'venice:y' }, H), 'venice:y');
assert.equal(nameOf('venice:x'), 'x (Venice)');
assert.match(MODELS.choices.why(['gpt-5']), /"gpt-5" is not one of Anthropic's models/);
for (const l of ['off', 'low', 'medium', 'high']) assert.ok(MODELS.thinking.ok(l) && MODELS.thinkingCeiling.ok(l));
assert.ok(!MODELS.thinking.ok('max') && !MODELS.thinkingEffort.ok('off'));

// across the parts: "local" needs local.address; the default must be listed (one not written is the first listed)
assert.deepEqual(crossCheck(models, { localAddress: 'http://127.0.0.1:8080/v1' })[1], []);
assert.deepEqual(crossCheck(models, { localAddress: '' })[1].map((p) => p.name), ['models.choices']);
assert.deepEqual(crossCheck({ ...models, default: 'claude-opus-5-5' }, { written: { default: 'claude-opus-5-5' }, localAddress: 'x' })[1].map((p) => p.name), ['models.default']);
assert.equal(crossCheck({ ...models, choices: [S], default: H }, { written: {} })[0].default, S);

// what is chosen: state.json's when listed, else the default (fell names what it held); the level under the ceiling
assert.deepEqual(chosen(models, {}), { entry: H, local: false, venice: null, thinking: 'low', fell: null });
assert.deepEqual(chosen(models, { models: { chosen: 'local', thinking: 'medium' } }), { entry: 'local', local: true, venice: null, thinking: 'medium', fell: null });
assert.deepEqual(chosen(models, { models: { chosen: 'claude-opus-5-5', thinking: 'high' } }), { entry: H, local: false, venice: null, thinking: 'medium', fell: 'claude-opus-5-5' });
assert.equal(chosen(models, { models: { thinking: 'loud' } }).thinking, 'low');
assert.equal(underCeiling('high', 'low'), 'low');
assert.equal(underCeiling('off', 'low'), 'off');
// a phrase: thinkingEffort under the ceiling, never below the everyday level
assert.equal(phraseLevel(models, 'low'), 'medium');
assert.equal(phraseLevel({ ...models, thinkingCeiling: 'high' }, 'low'), 'high');
assert.equal(phraseLevel({ ...models, thinkingEffort: 'low' }, 'medium'), 'medium');
assert.equal(effortOf('off'), null); assert.equal(effortOf('medium'), 'medium'); assert.equal(effortOf('max'), null);
assert.equal(nameOf('local'), 'The local model');
assert.equal(nameOf(H, () => ({ name: 'Claude Haiku 5.5' })), 'Claude Haiku 5.5');

// "use …": said alone, with the small words; never inside a sentence, never by meaning
assert.equal(useAsk('use Claude'), 'claude');
assert.equal(useAsk('Please use Venice.'), 'venice');
assert.equal(useAsk('use the local model, please'), 'local');
for (const t of ['use Claude to write this', 'switch to the local model', 'can I use Claude for this?', 'use the local one', 'go local']) assert.equal(useAsk(t), null, t);
// a thinking phrase: at the start or the end, with more said; the request without it
assert.deepEqual(thinkAsk('Think it through: should I move the review?'), { text: 'should I move the review?' });
assert.deepEqual(thinkAsk('Please think hard about this, is the grant worth it?'), { text: 'is the grant worth it?' });
assert.deepEqual(thinkAsk('Plan my week. Take your time on this one.'), { text: 'Plan my week.' });
assert.deepEqual(thinkAsk('Plan my week, think it through'), { text: 'Plan my week.' });
assert.deepEqual(thinkAsk('Is it worth it? Think hard about this.'), { text: 'Is it worth it?' });
for (const t of ['think it through', 'I need to think it through', 'I think it through each time', 'Do you think hard about things?']) assert.equal(thinkAsk(t), null, t);
assert.equal(THINK_PHRASES.length, 3);
// the entry each picks
assert.equal(pickFor('claude', models, S), S, 'the current Claude');
assert.equal(pickFor('claude', models, 'local'), H, 'the default');
assert.equal(pickFor('claude', { ...models, default: 'local' }, 'local'), H, 'the first Claude listed');
assert.equal(pickFor('local', models, H), 'local');
assert.equal(pickFor('local', { ...models, choices: [H] }, H), null);
assert.equal(pickFor('venice', models, H), null);
// they can't be the stand-down phrase
assert.ok(['use claude', 'use venice', 'use the local model'].every((p) => STAND_RESERVED().includes(p)));

// the route: with the local model chosen, every request to it; off: nowhere; private and offline as before
const on = { address: 'http://127.0.0.1:8080/v1', whenOffline: true };
assert.equal(routeFor({ local: on, chosen: 'local' }), 'local');
assert.equal(routeFor({ local: { address: '' }, chosen: 'local' }), 'none');
assert.equal(routeFor({ local: on, chosen: 'claude' }), 'claude');
assert.equal(routeFor({ local: on, privateThis: true, chosen: 'claude' }), 'local');
assert.equal(routeFor({ local: on, offline: true }), 'local');
{ const a = createAnnouncer(); assert.equal(a.before('local', 'chosen'), SWITCH_CHOSEN); assert.equal(a.before('local', 'chosen'), ''); assert.equal(a.before('claude'), 'Claude is answering again.'); }

// the ledger: the level a request thought at, only when it did
assert.equal(ledgerLine({ kind: 'request', thinking: 'medium' }).thinking, 'medium');
assert.equal('thinking' in ledgerLine({ kind: 'request', thinking: null }), false);
assert.equal('thinking' in ledgerLine({ kind: 'request', thinking: 'secret words' }), false);

// settings/models.json: protecting; a wrong value refuses requests, named
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'models-'));
  try {
    loadSettings(home);
    const d = settingsDefaults(home);
    const tryWith = (m) => { writeSettings(home, { ...d, models: { ...d.models, ...m } }); try { return loadSettings(home).models; } catch (e) { return e.message; } };
    assert.match(tryWith({ thinking: 'max' }), /models\.thinking should be "off", "low", "medium" or "high"/);
    assert.match(tryWith({ choices: [H, 'local'] }), /models\.choices should be/, '"local" without local.address');
    assert.match(tryWith({ default: S, choices: [H] }), /models\.default should be one of models\.choices/);
    assert.deepEqual(tryWith({ choices: [S, H], default: S, thinking: 'off' }), { choices: [S, H], default: S, thinking: 'off', thinkingCeiling: 'high', thinkingEffort: 'medium' });
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// Round 4, E6 (BROKEN 18): a change of model is said aloud, once. Shown always; said in a spoken exchange, and
// outside one while "speakNotices" is on (what the app did on his behalf is said as well as shown).
{
  const L = 'Switched to Claude Haiku 5.5 at Anthropic.';
  assert.deepEqual(changeAloud(L, { exchange: true, speakNotices: false }), { say: true, line: L }, 'a spoken exchange: always');
  assert.deepEqual(changeAloud(L, { exchange: false, speakNotices: true }), { say: true, line: L }, 'typed, with the notices rule on');
  assert.deepEqual(changeAloud(L, { exchange: false, speakNotices: false }), { say: false, line: L }, 'typed, with it off: shown only');
  assert.deepEqual(changeAloud(L, { exchange: true, last: L }), { say: false, line: L }, 'the same change is not said twice');
  assert.deepEqual(changeAloud('', { exchange: true }), { say: false, line: '' }, 'no line, nothing said');
  assert.deepEqual(changeAloud('  Claude is answering again.  ', { exchange: true, last: 'Claude is answering again.' }), { say: false, line: 'Claude is answering again.' }, 'the same words, spaces aside');
  const other = 'The model at 127.0.0.1:1234 on this Mac is answering, as you chose.';
  assert.equal(changeAloud(other, { exchange: false, speakNotices: true, last: L }).say, true, 'a different change is said');
}
// and the wiring: every place the model changes goes through the one line that shows and says it
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /function modelChanged\(line, mood = 'happy'\) \{/, 'one place says a change of model');
  assert.match(side, /changeAloud\(line, \{ exchange: flow\.spoken\(\), speakNotices: noticesOn\(\), last: lastModelLine \}\)/, 'the decision is models.mjs\'s');
  for (const re of [/a === 'model_choose'[^\n]*modelChanged\(line\)/, /chooseModel\(model, 'menu'\); if \(line\) modelChanged\(line\)/, /chooseModel\(id\.slice\(7\), 'menu'\); if \(line\) modelChanged\(line\)/, /fellNote = ''; modelChanged\(f, 'concerned'\)/, /codeExchange\(said, line\); modelChanged\(line\)/]) assert.match(side, re, String(re));
  assert.doesNotMatch(side, /chooseModel\([^\n]*\); if \(line\) \{ say\(line/, 'no chooser says a change of model its own way');
}
console.log('the models chosen and how much they think (round 3, item 3, step 1): passed');
