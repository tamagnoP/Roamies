// Local-only build, feature 23 stage 4: which model answers, decided by code (route.mjs).
import assert from 'node:assert/strict';
import { BACK_AGAIN, SWITCH_OFFLINE, SWITCH_PRIVATE, cantLocally, createAnnouncer, isNetworkError, privateAsk, routeFor } from '../route.mjs';

// ---- private: alone, a mode; at the start of a request, that request; "back to Claude" alone ends the mode
assert.deepEqual(privateAsk('Keep this private.'), { mode: true });
assert.deepEqual(privateAsk('um, private mode'), { mode: true });
assert.deepEqual(privateAsk('Back to Claude.'), { back: true });
assert.deepEqual(privateAsk('Keep this private: remind me at 5 to call the doctor.'), { request: 'remind me at 5 to call the doctor.' });
assert.deepEqual(privateAsk('Privately, add a to-do: book the clinic'), { request: 'add a to-do: book the clinic' });
assert.equal(privateAsk('Is this private?'), null);
assert.equal(privateAsk('Add a to-do: keep this private folder tidy'), null, 'only at the start');
assert.equal(privateAsk('Tell me about private schools'), null);
assert.equal(privateAsk('Go back to Claude and ask it something'), null, '"back to Claude" only alone');

// ---- where a request goes
const on = { address: 'http://127.0.0.1:8080/v1', whenOffline: true }, off = { address: '', whenOffline: true };
assert.equal(routeFor({ local: on }), 'claude');
assert.equal(routeFor({ offline: true, local: on }), 'local');
assert.equal(routeFor({ offline: true, local: { ...on, whenOffline: false } }), 'claude', 'local.whenOffline false: no switch');
assert.equal(routeFor({ offline: true, local: off }), 'claude', 'no local model: nothing to switch to');
assert.equal(routeFor({ privateMode: true, local: on }), 'local');
assert.equal(routeFor({ privateThis: true, local: on }), 'local');
assert.equal(routeFor({ privateMode: true, local: off }), 'none', 'private and no local model: nothing is sent anywhere');
assert.equal(routeFor({ privateThis: true, offline: false, local: off }), 'none');

// ---- a network error before any reply switches; a slow or failing provider doesn't
const err = (code, message = 'x', cause) => Object.assign(new Error(message), { code, cause });
assert.ok(isNetworkError(err('ENOTFOUND')));
assert.ok(isNetworkError(new TypeError('fetch failed', { cause: err('ECONNREFUSED') })));
assert.ok(isNetworkError(new Error('getaddrinfo ENOTFOUND api.anthropic.com')));
assert.ok(isNetworkError(new Error('The Internet connection appears to be offline.')));
assert.ok(!isNetworkError(err('ETIMEDOUT', 'timed out')), 'slow: no switch');
assert.ok(!isNetworkError(new Error('529 overloaded')));
assert.ok(!isNetworkError(new Error('401 unauthorized')));
assert.ok(!isNetworkError(Object.assign(new Error('aborted'), { name: 'AbortError' })));

// ---- never silent: the first local reply after a switch, and the first of Claude's after
const a = createAnnouncer();
assert.equal(a.before('claude'), '');
assert.equal(a.before('local', 'offline'), SWITCH_OFFLINE);
assert.equal(a.before('local', 'offline'), '', 'once per switch');
assert.equal(a.before('local', 'private'), SWITCH_PRIVATE, 'a new reason is said');
assert.equal(a.before('claude'), BACK_AGAIN);
assert.equal(a.before('claude'), '');

// ---- what the local model can't do, refused by code
for (const t of ['What is on my screen?', 'Take a screenshot', 'Draw a diagram of the cell cycle', 'Click the send button', 'Type this into Mail']) assert.match(cantLocally(t), /^That needs Claude: .+ can't be done with the local model\. Nothing was sent\.$/, t);
// Round 4, E6d: a hand-off to pi is refused nowhere now (code makes it on every route); pi talk that is no hand-off
// still gets its own line, saying what pi is and how to hand it something (test/e6d.test.mjs).
assert.equal(cantLocally('Ask pi to fix the tests'), '');
assert.match(cantLocally('What is pi?'), /^pi writes and runs code for you/);
for (const t of ['Remind me at 5 to call home', 'What is on my calendar today?', 'Note down that the pie chart is wrong', 'Add a to-do: email Pia']) assert.equal(cantLocally(t), '', t);
// Mission Control's new look, addition (a) (the owner, 2026-12-09): a line saying who answers names the model and where it runs
{
  const { named, createAnnouncer: make, SWITCH_CHOSEN: C, SWITCH_OFFLINE: O, SWITCH_PRIVATE: P, SWITCH_VENICE: V, SWITCH_VENICE_OFFLINE: VO, PRIVATE_ON: ON, BACK_AGAIN: B } = await import('../route.mjs');
  const n = { local: 'Gemma 4 E4B', claude: 'Claude Sonnet 5.5', venice: 'qwen-4-35b-a3b' };
  assert.equal(named(C, n), 'Gemma 4 E4B on this Mac is answering, as you chose.');
  assert.equal(named(O, n), 'Claude can\'t be reached, so Gemma 4 E4B on this Mac is answering.');
  assert.equal(named(P, n), 'Private: Gemma 4 E4B on this Mac is answering, and nothing goes to Claude.');
  assert.equal(named(VO, n), 'Venice can\'t be reached, so Gemma 4 E4B on this Mac is answering.');
  assert.equal(named(V, n), 'qwen-4-35b-a3b at Venice is answering, as you chose.');
  assert.equal(named(B, n), 'Claude Sonnet 5.5 at Anthropic is answering again.');
  assert.equal(named(ON, n), 'Private mode is on: Gemma 4 E4B on this Mac answers, and nothing goes to Claude until you say "back to Claude".');
  { // the names the sidecar gives: Roamies' own model by its label ("Gemma 4 E4B", not the key "e4b"); a Venice model by
    // the name Venice's list gives (model_spec.name, kept by venice.mjs modelsFrom), else its id (the owner, 2026-12-09)
    const side = (await import('node:fs')).readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
    assert.match(side, /const localName = \(\) => tryv\(\(\) => \{ const l = settingsNow\(\)\.local; if \(ownLocal\(l\)\) return modelOf\(l\.start\.model\)\?\.label \?\? /);
    assert.match(side, /const veniceName = \(id\) => \(id \? tryv\(\(\) => venice\.markOf\(id\)\?\.name, ''\) \|\| id : id\);/);
    assert.match(side, /if \(isVeniceEntry\(entry\)\) \{ const id = veniceIdOf\(entry\), name = veniceName\(id\);/);
  }
  assert.equal(named(C, {}), C, 'no name known: the line as it was');
  for (const l of [C, O, P, VO, ON]) assert.doesNotMatch(named(l, n), /the local model/i, 'never a bare "the local model"');
  const a = make({ names: () => n }); assert.equal(a.before('local', 'chosen'), named(C, n)); assert.equal(a.before('local', 'chosen'), ''); assert.equal(a.before('claude'), named(B, n));
  const broken = make({ names: () => { throw new Error('settings'); } }); assert.equal(broken.before('local', 'private'), P, 'the names can\'t be read: the line as it was');
}
// The sidecar: every line that says who answers goes through the names (sidekick.mjs)
{
  const side = (await import('node:fs')).readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /const announcer = createAnnouncer\(\{ names: answerNames \}\);/);
  assert.match(side, /const line = named\(privateOnLine\(wakeCost\(\)\), answerNames\(\)\);/); // round 4, E6c: the private line names the model and says what waking it costs
  assert.match(side, /const choiceName = \(entry\) => answererOf\(entry\)\.line;/);
  assert.doesNotMatch(side, /'The local model, as you chose'|'The local model · this Mac'|'The Local Model \(This Mac\)'|'the local model on this Mac'/, 'no bare "the local model" where it says who answers');
}
console.log('route tests passed');
