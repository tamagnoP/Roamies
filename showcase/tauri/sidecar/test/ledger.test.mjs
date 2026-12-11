// Local-only build, feature 32: the ledger (ledger.mjs). Numbers, names and kinds only; "what left the Mac today?"
// answered by code from it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KINDS, UNSEEN, countTools, createLedger, estimateCall, isLeftAsk, leftLine, ledgerLine, shortModel, signInFailed } from '../ledger.mjs';

const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
// A line holds numbers, names and the kind; whatever else a caller passes is not kept.
const l = ledgerLine({ t: at(26, 9), kind: 'request', provider: 'anthropic', model: 'claude-x', tokens: { new: 1200, cacheRead: 14000, cacheWrite: 0, out: 80 }, marked: 1, screenshots: 1, windowTexts: 2, text: 'my secret request', prompt: 'x', said: 'y' });
assert.deepEqual(l, { t: at(26, 9), kind: 'request', where: 'provider', provider: 'anthropic', model: 'claude-x', tokens: { new: 1200, cacheRead: 14000, cacheWrite: 0, out: 80 }, captures: { marked: 1, screenshots: 1, photos: 0 }, windowTexts: 2, fileTexts: 0, fileChars: 0, noteTexts: 0, noteChars: 0, swaps: 0, swapsBack: 0, private: false });
assert.ok(!JSON.stringify(l).includes('secret'));
assert.throws(() => ledgerLine({ kind: 'chat' }), /no ledger kind/);
assert.deepEqual(KINDS, ['request', 'briefing', 'piSummary', 'piUpdate', 'fold', 'memory', 'handover', 'warmup', 'pi', 'own', 'signInFailed', 'download', 'models']); // models: Venice's list read with the key (round 3, item 3, step 4)
// the model's name, never a folder of the owner's (the owner, 2026-11-26)
for (const [m, want] of [['/Users/office/.cache/huggingface/hub/models--mlx-community--gemma-4-e4b-it-4bit/snapshots/475b9088', 'gemma-4-e4b-it-4bit'], ['/Users/office/models/my-gemma', 'my-gemma'], ['~/m/x', 'x'], ['C:\\Users\\o\\m', 'm'], ['e4b', 'e4b'], ['mlx-community/gemma-4-e4b-it-4bit', 'mlx-community/gemma-4-e4b-it-4bit'], ['claude-sonnet-5-5', 'claude-sonnet-5-5']]) assert.equal(shortModel(m), want, m);
assert.equal(ledgerLine({ kind: 'warmup', where: 'mac', model: '/Users/office/models/my-gemma' }).model, 'my-gemma');
assert.deepEqual(countTools(['take_screenshot', 'read_window', 'see_photo', 'read_window', 'write_note']), { screenshots: 1, photos: 1, windowTexts: 2 });
// A call that ended in an error carried nothing, so it isn't counted (the owner, 2026-11-29: 3 calls, one failed)
assert.deepEqual(countTools(['take_screenshot', 'take_screenshot', 'take_screenshot', 'read_window'], ['take_screenshot', 'read_window']), { screenshots: 2, photos: 0, windowTexts: 0 });
assert.deepEqual(countTools(['see_photo'], ['take_screenshot', '']), { screenshots: 0, photos: 1, windowTexts: 0 }, 'a failure of another tool takes nothing off');
{ const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /if \(e\.isError\) use\.failed\.push\(toolNames\.get\(e\.toolCallId\) \?\? ''\);/, 'each failed call, by name, as it ends');
  assert.match(side, /\.\.\.countTools\(u\.names, u\.failed\)/, 'and taken off the ledger line'); }

// The file: appended, read back, pruned after limits.ledgerDays, never with content.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-')), file = path.join(dir, 'ledger.jsonl');
let clock = at(26, 10);
const ledger = createLedger({ file, keepDays: () => 90, now: () => clock });
ledger.record({ kind: 'request', provider: 'anthropic', model: 'claude-x', tokens: { new: 1000, cacheRead: 15000, out: 60 }, screenshots: 1, text: 'never kept' });
ledger.record({ kind: 'fold', provider: 'anthropic', model: 'claude-h', tokens: { new: 3000, out: 400 } });
ledger.record({ kind: 'request', where: 'mac', provider: 'local', model: 'gemma-4-e4b', tokens: { new: 200, cacheRead: 900, out: 30 } });
ledger.record({ kind: 'pi', where: 'provider' });
ledger.record({ kind: 'request', provider: 'anthropic', model: 'claude-x', tokens: { new: 500, cacheRead: 15500, out: 40 }, marked: 1, windowTexts: 1 });
assert.equal((fs.statSync(file).mode & 0o777).toString(8), '600');
assert.ok(!fs.readFileSync(file, 'utf8').includes('never kept'));
assert.equal(ledger.lines().length, 5);
assert.equal(ledger.left(), 'Sent to anthropic today: 2 requests, 1 fold of the conversation; 35,000 tokens sent (30,500 of them read from its cache) and 500 answered. Screen captures: 1 marked area, 1 screenshot. Window texts: 1. No file texts. No note texts. 1 request stayed on this Mac, with the local model. 1 hand-off to pi. ' + UNSEEN);
// Feature 14: the file and note texts a request carried, with their characters; the local model's said apart
{
  const day = [ledgerLine({ t: at(26, 9), kind: 'request', provider: 'anthropic', fileTexts: 2, fileChars: 1234, noteTexts: 1, noteChars: 50, text: 'never kept' }), ledgerLine({ t: at(26, 9), kind: 'request', provider: 'anthropic', fileTexts: 1, fileChars: 6 }), ledgerLine({ t: at(26, 9), kind: 'request', where: 'mac', provider: 'local', fileTexts: 1, fileChars: 900 })];
  assert.deepEqual([day[0].fileTexts, day[0].fileChars, day[0].noteTexts, day[0].noteChars, day[0].text], [2, 1234, 1, 50, undefined]);
  const said = leftLine(day, at(26, 10));
  assert.match(said, / No window texts\. File texts: 3 \(1,240 characters\)\. Note texts: 1 \(50 characters\)\. 1 request stayed on this Mac, with the local model\. File texts read by the local model: 1 \(900 characters\)\. /);
}
// the local model's warm-ups are told apart from the requests that stayed on this Mac
{
  const f2 = path.join(path.dirname(file), 'ledger-warm.jsonl'), l2 = createLedger({ file: f2, keepDays: () => 90, now: () => clock });
  l2.record({ kind: 'warmup', where: 'mac', provider: 'local', model: 'm' });
  assert.match(l2.left(), /Nothing was asked of the local model on this Mac, apart from 1 warm-up checking it\./);
  l2.record({ kind: 'request', where: 'mac', provider: 'local', model: 'm' }); l2.record({ kind: 'request', where: 'mac', provider: 'local', model: 'm' });
  assert.match(l2.left(), /2 requests stayed on this Mac, with the local model, besides 1 warm-up checking it\./);
}
assert.equal(UNSEEN, 'Not counted, because Roamies can\'t see them: what the claude program sends to Anthropic by itself without reporting it (it connects when it starts, and makes small checks such as counting tokens), and pi\'s own requests.');
// A failed sign-in: its own kind, named apart, not among what was sent (the owner, 2026-11-26)
for (const e of ['Not logged in · Please run /login', 'Invalid API key · Please run /login', 'HTTP 401 Unauthorized', new Error('authentication_error')]) assert.ok(signInFailed(e), String(e));
for (const e of ['fetch failed', 'Request 4011 failed', 'rate limit']) assert.ok(!signInFailed(e), e);
// The owner, 2026-12-11: the claude program's words for a login that ran out are a failed sign-in, and only sentences
// that say the sign-in failed are
const SIGNIN_WORDS = [
  'Failed to authenticate: this login reached its time limit and cannot be renewed. Run `claude auth login` to sign in again, or use `claude setup-token` and set CLAUDE_CODE_OAUTH_TOKEN for unattended jobs',
  'Error: Failed to authenticate: this login reached its time limit and cannot be renewed. Run `claude auth login` to sign in again',
  'Failed to authenticate. API Error: 401 {"type":"error","error":{"type":"authentication_error","message":"OAuth token has expired."}}',
  'OAuth token has expired. Please obtain a new token or refresh your existing token.',
  'This login has expired.',
];
const NOT_SIGNIN = [
  'This request reached its time limit.',
  'The request reached its time limit and was stopped.',
  'Claude stopped answering for two minutes, so I gave up on that one.',
  'Your session reached its usage limit. It resets at 17:00.',
  'Claude usage limit reached.',
  'Your credit balance is too low to access the Anthropic API.',
  'Failed to connect to api.anthropic.com: ECONNREFUSED',
  'Failed to fetch the list of models.',
  'Failed to read the settings file.',
  'API Error: 500 Internal server error',
  'overloaded_error: Overloaded',
  'Prompt is too long',
  'Request timed out.',
  'Claude Code stopped: error_during_execution',
  'The token count reached its limit.',
  'Your free trial has expired.',
  'The login window was opened.',
  'Signed in as the owner; the token was renewed.',
];
for (const e of SIGNIN_WORDS) assert.ok(signInFailed(e) && signInFailed(new Error(e)), `a failed sign-in: ${e}`);
for (const e of NOT_SIGNIN) assert.ok(!signInFailed(e), `not a failed sign-in: ${e}`);
{
  const fail = (t) => ledgerLine({ t, kind: 'signInFailed', provider: 'claude-code', model: 'claude-x' });
  assert.equal(leftLine([fail(at(26, 9)), fail(at(26, 9, 5))], at(26, 10)), `No request to the provider was answered today. 2 requests to claude-code failed at sign-in and got no answer; what they sent before failing, if anything, isn't known. ${UNSEEN}`);
  const both = leftLine([fail(at(26, 9)), ledgerLine({ t: at(26, 9), kind: 'request', provider: 'claude-code', tokens: { new: 10, out: 5 } })], at(26, 10));
  assert.match(both, /^Sent to claude-code today: 1 request; 10 tokens sent .* 1 request to claude-code failed at sign-in and got no answer; what it sent before failing, if anything, isn't known\./);
}
assert.match(fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8'), /recordRequest\(err\); \/\/ feature 32/, 'a failed request is recorded with its error');
// Yesterday's lines are not today's.
assert.equal(leftLine(ledger.lines(), at(27, 9)), `Nothing went to the provider today. ${UNSEEN}`);
// What the claude program reported making by itself: in the totals, and said.
assert.equal(leftLine([ledgerLine({ t: at(26, 9), kind: 'request', provider: 'claude-code', tokens: { new: 10, cacheRead: 1000, out: 5 } }), ledgerLine({ t: at(26, 9), kind: 'own', provider: 'claude-code', model: 'claude-haiku-5-5', tokens: { new: 500, out: 40 } })], at(26, 10)), `Sent to claude-code today: 1 request; 1,510 tokens sent (1,000 of them read from its cache) and 45 answered. Of these, 500 tokens were requests the claude program reported making by itself. No screen captures. No window texts. No file texts. No note texts. ${UNSEEN}`);
// The claude program's download (the owner, 2026-11-28 19:24): named apart, never counted as a request or in tokens
{
  const dl = ledgerLine({ t: at(26, 9), kind: 'download', provider: 'registry.npmjs.org', model: 'claude program' });
  assert.equal(leftLine([dl], at(26, 10)), `Nothing went to the provider today. The claude program was downloaded from registry.npmjs.org, after your yes; it carried nothing of yours, only the request for the file. ${UNSEEN}`);
  const with1 = leftLine([dl, ledgerLine({ t: at(26, 9), kind: 'request', provider: 'anthropic', tokens: { new: 10, out: 5 } })], at(26, 10));
  assert.match(with1, /^Sent to anthropic today: 1 request; 10 tokens sent/); assert.doesNotMatch(with1, /registry\.npmjs\.org and|anthropic and registry/);
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /logLine\('download_done', \{ host, ok: true, ms: Date\.now\(\) - t0, bytes \}\);\n\s*ledger\.record\(\{ kind: 'download', where: 'provider', provider: host, model: 'claude program' \}\);/, 'recorded only once it is done');
}
// A private request that reached the provider would be said (stage 4 makes sure none does).
assert.match(leftLine([ledgerLine({ t: at(26, 9), kind: 'request', provider: 'anthropic', private: true })], at(26, 10)), /1 private request went to the provider\./);
clock = at(26, 10) + 91 * 864e5;
ledger.record({ kind: 'briefing', provider: 'anthropic', model: 'claude-x', tokens: { new: 10 } });
assert.equal(ledger.prune(), 0, 'pruned already, when the line was recorded');
assert.deepEqual(ledger.lines().map((x) => x.kind), ['briefing'], 'older than 90 days: gone');
fs.rmSync(dir, { recursive: true, force: true });

// The question, said alone, is the app's: never sent to a model.
for (const t of ['What left the Mac today?', 'um, what has left the Mac today', 'What did you send today?', 'what left this mac today']) assert.ok(isLeftAsk(t), t);
for (const t of ['What left the room?', 'What left the Mac today and why?', 'Tell me what left the Mac today in detail']) assert.ok(!isLeftAsk(t), t);
const brainSrc = fs.readFileSync(new URL('../brain.mjs', import.meta.url), 'utf8'), sideSrc = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8'), docs = fs.readFileSync(new URL('../../../../LOCAL-ONLY.md', import.meta.url), 'utf8');
assert.match(brainSrc, /else if \(e\.type === 'own_usage'\) for \(const \[m, tokens\] of Object\.entries\(e\.byModel\)\) \{ try \{ onUsage\?\.\(\{ provider: 'claude-code', model: m, tokens, own: true \}\);/, 'side calls: the program\'s own requests too');
assert.match(sideSrc, /const sideUse = \(kind\) => \(u\) => ledger\.record\(\{ kind: u\.own \? 'own' : kind,/);
assert.ok(docs.replace(/\s+/g, ' ').includes(UNSEEN.replace("Roamies can't", "Roamies can't")), 'LOCAL-ONLY.md says the same sentence');
// Round 2 (the owner, 2026-12-03, answer 3 (c)): a model call on the API route stopped before the provider reported its
// tokens is counted as an estimate, characters ÷ 4, marked so in its line and in "what left the Mac today?"
const est = estimateCall({ system: 'x'.repeat(4000), tools: [{ name: 'open', description: 'Opens an app.', input_schema: { type: 'object' } }], messages: [{ role: 'user', content: 'Hello' }], outChars: 120 });
assert.deepEqual(est, { calls: 1, new: Math.round((4000 + JSON.stringify([{ name: 'open', description: 'Opens an app.', input_schema: { type: 'object' } }]).length + JSON.stringify([{ role: 'user', content: 'Hello' }]).length) / 4), out: 30 });
assert.deepEqual(estimateCall(), { calls: 1, new: 1, out: 0 }, 'empty lists still have their brackets');
const cut = ledgerLine({ t: at(26, 11), kind: 'request', provider: 'anthropic', model: 'claude-x', tokens: { new: 1000 + est.new, cacheRead: 5000, out: 40 + est.out }, estimate: est });
assert.deepEqual(cut.estimate, { calls: 1, new: est.new, out: 30 }, 'the estimated part, kept with the line');
assert.equal(Object.hasOwn(ledgerLine({ t: at(26, 11), kind: 'request', tokens: { new: 5 } }), 'estimate'), false, 'a line with nothing estimated has no field');
assert.equal(Object.hasOwn(ledgerLine({ t: at(26, 11), kind: 'request', tokens: { new: 5 }, estimate: { new: 0, out: 0 } }), 'estimate'), false);
assert.equal(ledgerLine({ t: at(26, 11), kind: 'request', tokens: { new: 5 }, estimate: { new: 900, out: 2, words: 'secret' } }).estimate.new, 5, 'never more than the line counts; nothing but numbers');
const plainDay = ledgerLine({ t: at(26, 12), kind: 'request', provider: 'anthropic', tokens: { new: 100, out: 10 } });
const said = leftLine([cut, plainDay], at(26, 20));
assert.match(said, new RegExp(`Of the tokens sent and answered, ${(est.new + est.out).toLocaleString('en-GB')} are an estimate \\(characters ÷ 4\\), for 1 model call stopped before the provider reported its count\\.`));
assert.doesNotMatch(leftLine([plainDay], at(26, 20)), /estimate/, 'nothing said when nothing was estimated');
assert.match(leftLine([cut, { ...cut, t: at(26, 13) }], at(26, 20)), /for 2 model calls stopped before the provider reported their counts\./);
assert.match(sideSrc, /estimateCut\(\); \/\/ round 2: a call Stop cut off/, 'counted when the stream ends quietly');
assert.match(sideSrc, /estimateCut\(\); \/\/ round 2: a call stopped before the provider reported its tokens, estimated \(API route\)\n    recordRequest\(err\);/, 'and when it throws, before the ledger line');
console.log('ledger tests passed');
