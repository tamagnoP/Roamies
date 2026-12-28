// Queue item 10's plan (39a), built in the owner's second queue, item 5 (2026-11-30): understanding what he means.
// The table (meanings.json) and its rule, near words, the recogniser's alternatives, the wordings he teaches, the bench's
// sets (test/meaning-sets.json, written before any tuning), the verbs of the mark and find rows, the setting, and the
// wiring in sidekick.mjs, the shell and the voice helper.
import assert from 'node:assert/strict';
import { SPOKEN, TYPED } from '../order.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CLAIM_LINES, CONFIRMS, claimOf, createClaimGate } from '../claims.mjs';
import { REVIEW_PHRASES } from '../daily.mjs';
import { doneAsk } from '../donewords.mjs';
import { findAsk } from '../findany.mjs';
import { LEFT_PHRASES } from '../ledger.mjs';
import { ACTIONS, ACTION_NAMES, ACTION_OF_TOOL, LEARN, NEVER_NEAR, TOOL_OF, VERB_CLASSES, addWording, editDistance, learnable, learnedOf, lettersOff, meaningOf, nearWord, soundKey, understand, usedWording, wordingKey, wordingWords } from '../meaning.mjs';
import { ACTS, buildPage, wordingsPanel } from '../mission.mjs';
import { MISSION_CLOSE_PHRASES, MISSION_OPEN_PHRASES, smallFill } from '../phrases.mjs';
import { LEARN_MODES, PROTECTING, codeReference, loadSettings, protects, settingsDefaults } from '../pi.mjs';
import { SettingsProblem } from '../settingsproblem.mjs';
import { WAITING_PHRASES } from '../quiet.mjs';
import { CHECK_PHRASES } from '../selfcheck.mjs';
import { WAKE_PHRASES } from '../standdown.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const means = (t, o = {}) => meaningOf(t, { fill, ...o });
const act = (t, o) => means(t, o)?.action ?? null;

// ---- 1. the table: seven actions, a tool for each but wake, the fixed phrases not among them
assert.deepEqual(ACTION_NAMES, ['wake', 'missionOpen', 'missionClose', 'review', 'waiting', 'left', 'check', 'brief', 'carried']); // round 4, E5: a briefing he asks for, and what carried over
assert.deepEqual(TOOL_OF, { missionOpen: 'open_mission_control', missionClose: 'close_mission_control', review: 'review_day', waiting: 'whats_waiting', left: 'what_left', check: 'self_check', brief: 'give_briefing', carried: 'what_carried_over' });
assert.equal(ACTION_OF_TOOL.review_day, 'review');
const table = JSON.parse(read('meanings.json'));
assert.ok(!JSON.stringify(table.actions).match(/stand down|company|private|back to claude|alone again|thanks|never mind/), 'the fixed phrases, the closing words and the dismissals stay lists');
for (const a of Object.values(ACTIONS)) assert.ok(a.targets.length && a.frame.size && a.mustNot.size);

// ---- 2. every sentence today's tables match, matched the same (saidAlone widened from sentences to slots)
const j = (p) => (Array.isArray(p) ? p.join(' ') : p);
for (const [name, list] of [['wake', WAKE_PHRASES], ['missionOpen', MISSION_OPEN_PHRASES], ['missionClose', MISSION_CLOSE_PHRASES], ['review', REVIEW_PHRASES], ['waiting', WAITING_PHRASES], ['left', LEFT_PHRASES], ['check', CHECK_PHRASES]]) {
  for (const p of list) assert.equal(act(j(p)), name, `${name}: ${j(p)}`);
}
// the small words, pairs and persona around them, as saidAlone takes them
for (const t of ['Hey Jarvis, can you bring up Mission Control, please?', 'um, could you review my day', 'so, Jarvis, what left the Mac today?', 'can you, what did I miss']) assert.ok(act(t), t);

// ---- 3. the must-not cases of the phrase tests stay out; one changes sides by this item, and is named
const phraseNots = ['bring me should control', 'bring the mission control slides', 'and bring up mission control', 'close mission control and the browser', 'wake up at 7', 'are you there yet', 'review my day and book a call', 'anything waiting for the bus', 'what left the room', 'stand down the committee', 'no thanks'];
for (const t of phraseNots) assert.equal(act(t), null, `still not: ${t}`);
assert.equal(act('bring mission control up'), 'missionOpen', 'changes sides by this item: "up" is a frame word');

// ---- 4. the bench's sets, written before any tuning: the must-not set matches nothing, near words allowed; the should
// set (mine, unseeded: his own wordings weren't there) has no wrong action
const sets = JSON.parse(read('test/meaning-sets.json'));
assert.ok(sets.mustNot.length >= 150);
const hits = sets.mustNot.filter((t) => act(t));
assert.deepEqual(hits, [], 'the must-not set: zero matches');
let matched = 0, unsure = 0;
for (const [name, list] of Object.entries(sets.shouldA)) {
  assert.ok(ACTIONS[name], name);
  for (const t of list) { const a = act(t); assert.ok(a === null || a === name, `wrong action for "${t}": ${a}`); if (a) matched++; else unsure++; }
}
console.log(`  bench, shouldA: ${matched} matched, ${unsure} unsure (to the model), 0 wrong; must-not: 0 of ${sets.mustNot.length}`);

// ---- 4b. round 4, E5 (BROKEN 22 and 23): asking for a briefing, and asking what carried over. Both answered by
// code on every route, like the review.
for (const t of ['give me my morning briefing', 'my briefing please', 'brief me', 'can I have the evening briefing', "what's my briefing", 'morning briefing', 'brief me on the day', 'give me the briefing']) assert.equal(act(t), 'brief', t);
for (const t of ['what carried over from yesterday', 'what carried over', 'where did we leave off', 'what did we leave open yesterday', 'what carried over from the last conversation', 'anything carried over', 'what was carried over from yesterday']) assert.equal(act(t), 'carried', t);
// the must-nots: a remark about a briefing, a refusal, and someone else's
for (const t of ['the morning briefing was useful yesterday', "don't brief me now", 'no briefing today', 'brief the committee', 'she carried the boxes over', 'the meeting carried on', 'carry on']) assert.equal(act(t), null, `not: ${t}`);

// ---- 5. the rule's parts
assert.equal(act('Mission Control, please'), 'missionOpen', 'the target alone takes the default');
assert.equal(act('could I see mission control'), 'missionOpen');
assert.equal(act("let's have mission control up"), 'missionOpen');
assert.equal(act('put mission control away'), 'missionClose', 'a verb with its particle after the target');
assert.equal(act('put mission control up'), 'missionOpen');
assert.equal(act('get rid of mission control'), 'missionClose');
assert.equal(act('what is mission control?'), null, 'a question about it');
assert.equal(act("don't open mission control"), null, 'negated');
assert.equal(act('she opened mission control'), null, 'someone else, the past');
assert.equal(act('open close mission control'), null, 'two verbs');
assert.equal(act('mission control mission control'), null, 'the target once');
assert.deepEqual(means('bring the mission control slides'), { unsure: 'left over' }, 'not sure: the model has the tool');
assert.equal(means('what time is it'), null, 'no target: nothing');
assert.equal(act('what did I send today'), null, '"I": not what Ladoa sent');
assert.equal(act('what did you send today'), 'left');
assert.equal(act('how was your day'), null);

// ---- 6. near words: one target word exact, the other near; never both; neverNear; nearly off
assert.equal(soundKey('mission'), 'MXN'); assert.equal(soundKey('mix shop and'), 'MKSXPNT'); assert.equal(soundKey('should'), 'XLT'); assert.equal(soundKey('remote'), 'RMT');
assert.equal(soundKey('everything'), soundKey('every thing'));
assert.equal(editDistance('mision', 'mission'), 1); assert.equal(editDistance('ab', 'ba'), 1);
assert.deepEqual([4, 5, 7, 8].map(lettersOff), [0, 1, 1, 2]);
assert.ok(nearWord(['mix', 'shop', 'and'], 'mission'), 'his example');
assert.ok(!nearWord(['should'], 'mission'), 'shares 1 of 3');
assert.ok(!nearWord(['remote'], 'mission'));
assert.ok(nearWord(['version'], 'mission'), 'near by its sound key (FRXN holds MX…N\'s X and N): neverNear is what keeps "version control" out');
assert.deepEqual(means('mix shop and control'), { action: 'missionOpen', by: 'near' });
assert.deepEqual(means('close mision control'), { action: 'missionClose', by: 'near' });
assert.deepEqual(means('open mission controls'), { action: 'missionOpen', by: 'near' });
assert.deepEqual(means('is every thing all right'), { action: 'check', by: 'near' });
assert.equal(act('bring me should control'), null, 'not by the text rule (his answer 2): by the alternatives, the model or a learned wording');
assert.equal(act('bring me remote control'), null);
for (const t of ['open the remote control', 'show me version control', 'open the climate control', 'show me the control room', 'open control panel']) assert.equal(act(t), null, `neverNear: ${t}`);
assert.ok(NEVER_NEAR.some((p) => p.join(' ') === 'remote control'));
assert.equal(act('mission control mix shop'), null);
assert.equal(act('mix shop and control', { near: false }), null, 'nearly off: no near words');
assert.equal(act('mision kontrol'), null, 'both near: never');
assert.equal(act("don't open mix shop and control"), null, 'a must-not word outside the misheard words');

// ---- 7. the recogniser's alternatives: tried for matching only, one action among them
assert.deepEqual(understand('bring me should control', { fill, alts: ['bring me mission control', 'bring me should control'] }), { action: 'missionOpen', by: 'alternative' });
assert.equal(understand('bring me should control', { fill, alts: ['bring me mission control', 'review my day'] })?.action, undefined, 'two actions among them: not sure');
assert.deepEqual(understand('open mission control', { fill, alts: ['review my day'] }), { action: 'missionOpen', by: 'exact' }, 'the top text first');
assert.equal(understand('bring me mission control slides', { fill, alts: ['bring me mix shop and control'] })?.action, undefined, 'alternatives: exactly, never near');
assert.equal(understand('open mission control', { fill, on: false }), null, 'understanding off: today\'s tables only');

// ---- 8. wordings he teaches: what may be learned, matched whole only, kept 50 at most, a key for the ones asked about
const opts = { fill, titles: ['Grant slides', 'Call the bank'], masked: ['Zorbina Quell'], fixed: (t) => /stand down|we have company|keep this private/i.test(t), wordings: [] };
assert.deepEqual(learnable('Jarvis, show me the control room please', 'missionOpen', opts), ['show', 'me', 'the', 'control', 'room'], 'the small words and the persona aside');
assert.deepEqual(wordingWords('can you, show me the control room, sir', fill), ['show', 'me', 'the', 'control', 'room']);
for (const [t, why] of [
  ['show me the whole control room of this lovely little house', 'more than 8 words'], ['show me control room 2', 'a number'], ['show me the control room at three', 'a number word'],
  ['show me the grant slides room', 'a to-do title'], ['show me zorbina quell room', 'a word on the masking list'], ['stand down the control room', 'a fixed phrase'],
  ['open mission control', 'the table takes it already'], ['review the control room', 'another action\'s target'], ["don't show the control room", 'a must-not word'],
]) assert.equal(learnable(t, 'missionOpen', opts), null, why);
assert.equal(learnable('rise and shine', 'wake', opts), null, 'wake has no tool: never learned');
assert.equal(learnable('make mission control go away', 'missionClose', opts)?.join(' '), 'make mission control go away', 'the plan\'s example: learned for close');
let list = addWording([], ['show', 'me', 'the', 'control', 'room'], 'missionOpen', 1000, 'w1');
assert.deepEqual(list, [{ id: 'w1', words: ['show', 'me', 'the', 'control', 'room'], action: 'missionOpen', learned: 1000, used: 0, lastUsed: null }]);
assert.equal(learnable('show me the control room', 'missionOpen', { ...opts, wordings: list }), null, 'kept already');
assert.equal(learnedOf('Jarvis, show me the control room, please', list, fill)?.id, 'w1', 'whole, the small words aside');
for (const t of ['show me the control room and the log', 'show the control room', 'show me the control room show me the control room']) assert.equal(learnedOf(t, list, fill), null, `whole only: ${t}`);
assert.deepEqual(understand('show me the control room', { fill, wordings: list }), { action: 'missionOpen', by: 'learned', wording: list[0] }, 'a learned wording first');
assert.deepEqual(understand('jarvis, bring me should kontrol', { fill, alts: ['show me the control room'], wordings: list }).by, 'alternative', 'an alternative may be a learned wording');
list = usedWording(list, 'w1', 2000); assert.deepEqual([list[0].used, list[0].lastUsed], [1, 2000]);
let many = [];
for (let i = 0; i < LEARN.keep; i++) many = addWording(many, [`w${i}`], 'review', 10 + i, `id${i}`);
many = usedWording(many, 'id0', 5000);
many = addWording(many, ['newest'], 'review', 9999, 'idnew');
assert.equal(many.length, LEARN.keep); assert.ok(many.some((x) => x.id === 'id0'), 'a used one stays'); assert.ok(!many.some((x) => x.id === 'id1'), 'the oldest unused goes');
assert.match(wordingKey(['show', 'me']), /^[0-9a-f]{16}$/); assert.ok(!wordingKey(['show', 'me']).includes('show'));

// ---- 9. the mark and find rows: their verbs by meaning, the title and the name exact
const items = [{ id: 'c1', title: 'Grant slides' }];
assert.deepEqual(doneAsk('mark grant slides as complete', { items, fill }), { id: 'c1', title: 'Grant slides' });
assert.deepEqual(doneAsk('grant slides is finished', { items, fill }), { id: 'c1', title: 'Grant slides' });
assert.deepEqual(doneAsk('strike grant slides off', { items, fill }), { id: 'c1', title: 'Grant slides' });
assert.deepEqual(doneAsk("I've completed grant slides", { items, fill }), { id: 'c1', title: 'Grant slides' });
assert.deepEqual(doneAsk("I'm finished with that", { items, fill }), { it: true });
assert.equal(doneAsk('mark grant slide as complete', { items, fill }), null, 'the title stays exact');
assert.ok(VERB_CLASSES.markOff.includes('strike') && VERB_CLASSES.doneWords.includes('completed'));
assert.equal(findAsk('where did I store budget.xlsx')?.said, 'budget.xlsx');
assert.equal(findAsk('where have I stored budget.xlsx')?.said, 'budget.xlsx');
assert.equal(findAsk('where can I locate budget.xlsx')?.said, 'budget.xlsx');
assert.ok(findAsk('locate the budget spreadsheet'), 'locate, with a type word');

// ---- 10. the claim check: what only the app can say, held until the tool did it
for (const [s, kind] of [['Nothing is waiting.', 'waiting'], ['Everything is fine, sir.', 'check'], ['Mission Control is closed.', 'missionClosed'], ['Starting your daily review.', 'review'], ['No requests have left the Mac today.', 'left']]) assert.equal(claimOf(s), kind, s);
for (const s of ['Everything is fine with the slides.', 'I am doing the peer review today.', 'I left the Mac on.', 'The queue at the bank is long.', 'Mission Control is not closed yet?']) assert.equal(claimOf(s), null, s);
for (const [kind, tool] of [['missionClosed', 'close_mission_control'], ['review', 'review_day'], ['waiting', 'whats_waiting'], ['left', 'what_left'], ['check', 'self_check']]) { assert.ok(CONFIRMS[kind].has(tool)); assert.ok(CLAIM_LINES[kind]); }
{ let out = ''; const g = createClaimGate({ emit: (t) => { out += t; } }); g.push('Nothing is waiting. '); g.end(); assert.equal(out, CLAIM_LINES.waiting, 'unbacked: replaced'); }
{ let out = ''; const g = createClaimGate({ emit: (t) => { out += t; } }); g.push('Nothing is waiting. '); g.tool('whats_waiting', true); g.end(); assert.equal(out, 'Nothing is waiting. '); }

// ---- 11. the setting: on, nearly, learn ("ask", "quiet", "off"); learn protects, a wrong value refuses requests
assert.deepEqual(settingsDefaults(os.tmpdir()).understanding, { on: true, nearly: true, learn: 'ask', learnShapes: 'ask', privateTitles: false }); // learnShapes: round 3, item 6 (answer 4)
assert.ok(PROTECTING.includes('understanding.learnShapes') && protects('understanding.learnShapes'), 'learnShapes protects too');
assert.deepEqual(LEARN_MODES, ['ask', 'quiet', 'off']);
assert.ok(PROTECTING.includes('understanding.learn') && protects('understanding.learn') && protects('understanding') && !protects('understanding.nearly'));
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'meaning-')));
const write = (u) => { const d = settingsDefaults(home); if (u === undefined) delete d.understanding; else d.understanding = u; writeSettings(home, d); };
write({ on: false, nearly: false, learn: 'quiet' }); { const s = loadSettings(home); assert.deepEqual(s.understanding, { on: false, nearly: false, learn: 'quiet', learnShapes: 'ask', privateTitles: false }); assert.ok(s.missing.includes('understanding.learnShapes'), 'round 3, item 6: a file from before takes "ask"'); assert.ok(s.missing.includes('understanding.privateTitles'), 'item 6, step 5: a file from before names the new part'); }
write({ on: true, nearly: true, learn: 'ask', privateTitles: true }); assert.equal(loadSettings(home).understanding.privateTitles, true);
write({ on: true, nearly: true, learn: 'ask', privateTitles: 'yes' }); { const s = loadSettings(home); assert.equal(s.understanding.privateTitles, false, 'a wrong value: left out'); assert.ok(s.invalid.some((i) => i.name === 'understanding.privateTitles')); }
assert.ok(!protects('understanding.privateTitles'), 'not protecting: a wrong value takes the default, which leaves them out');
write(undefined); { const s = loadSettings(home); assert.deepEqual(s.understanding, { on: true, nearly: true, learn: 'ask', learnShapes: 'ask', privateTitles: false }); assert.ok(s.missing.includes('understanding')); }
write({ on: true, nearly: 'yes', learn: 'ask' }); assert.ok(loadSettings(home).invalid.some((i) => i.name === 'understanding.nearly'), 'nearly: named, its default used');
for (const bad of [{ on: true, nearly: true, learn: 'sometimes' }, { on: true, nearly: true, learn: 'ask', learnShapes: 'always' }, 'yes']) { // learnShapes: round 3, item 6
  write(bad);
  assert.throws(() => loadSettings(home), (e) => e instanceof SettingsProblem && e.problem.kind === 'value' && e.problem.wrong.some((w) => /understanding/.test(w.name)), `refused: ${JSON.stringify(bad)}`);
}
fs.rmSync(home, { recursive: true, force: true });
const ref = JSON.stringify(codeReference(os.tmpdir()));
assert.ok(ref.includes('"understanding"') && ref.includes('remote control') && ref.includes('wording_learned'), 'shown under reference');

// ---- 12. Mission Control: the wordings on the Settings page, each with Forget (asked first)
assert.ok(ACTS.includes('wording_forget'));
const panel = wordingsPanel({ name: 'Jarvis', learn: 'ask', wordings: [{ id: 'w1', words: 'show me the control room', action: 'open Mission Control', learned: Date.UTC(2026, 10, 30), used: 2 }] });
assert.equal(panel.title, 'Your wordings · 1');
assert.deepEqual(panel.items[0].actions, [{ act: 'wording_forget', label: 'Forget', id: 'w1', ask: 'Forget the wording "show me the control room"?' }]);
assert.equal(panel.items[0].sub, 'open Mission Control · learned Monday 30 November · used 2 times');
assert.match(wordingsPanel({ learn: 'off' }).note, /^None learned yet\. Learning is off/);
assert.ok(JSON.stringify(buildPage('settings', { wordings: [], learn: 'ask' }, 'keys')).includes('Your wordings'), 'under Settings → Keys and wordings (round 3, item 5)');

// ---- 13. the wiring
const side = read('sidekick.mjs');
assert.match(side, /meaning: \(\) => meaningTaken\(text, byVoice, alts\),/);
assert.deepEqual(SPOKEN.slice(3, 7), ['check', 'meaning', 'done', 'which'], 'spoken: after the tables, before the done words, find and the model');
assert.deepEqual(TYPED.slice(5, 9), ['check', 'meaning', 'mentioned', 'find'], 'typed: the same (follow-ups, 2026-12-09: what was just mentioned after the tables)');
assert.match(side, /const m = understand\(text, \{ alts, wordings: wordingsNow\(\), fill: standPhrase\(\)\[1\], on: u\.on, nearly: u\.nearly \}\);\n\s*if \(m && !m\.action\) logLine\('meaning_unsure', \{ why: m\.unsure \}\);/, 'logged by shape, never the words');
assert.doesNotMatch(side, /logLine\([^)]*\balts\b/, 'the alternatives are never logged');
assert.match(side, /onSpoken\(m\.text\.trim\(\), m\.area, m\.window \?\? null, Array\.isArray\(m\.alts\)/);
for (const t of ['close_mission_control', 'review_day', 'whats_waiting', 'what_left', 'self_check', 'give_briefing', 'what_carried_over']) { // round 4, E5: the last two
  assert.match(side, new RegExp(`\\{ name: '${t}', description: \`[^\`]*\`,\\n\\s*parameters: z\\.object\\(\\{\\}\\), execute: async \\(\\) => actionTool\\('${t}', '\\w+', `), t);
}
assert.match(side, /function actionTool\(name, action, now, result\) \{\n\s*logLine\('phrase_tool', \{ tool: name \}\);\n\s*claimGateNow\?\.tool\(name, true\);/);
assert.match(side, /const byVoice = !!askNow\?\.byVoice, said = askNow\?\.text \?\? '';[^\n]*\n/, 'round 4, E5: his words are kept for the briefing he asks for');
assert.match(side, /if \(now\) now\(\); else afterRun = \(\) => actionDone\(action, byVoice, said\);\n\s*setImmediate\(interruptQuietly\);/, 'it ends the request; code answers after it');
assert.match(side, /\{ const then = afterRun, done = askNow; afterRun = null; askNow = null; if \(then \|\| done\?\.ran\) setImmediate\(\(\) => \{ then\?\.\(\); offerWording\(done\); \}\); \}/);
assert.match(side, /if \(!done\?\.ran \|\| !done\.own \|\| done\.image \|\| done\.note \|\| done\.answer\) return;\n\s*if \(done\.called\.length !== 1 \|\| ACTION_OF_TOOL\[done\.called\[0\]\] !== done\.ran\) return;/, 'only his own words, one action tool and nothing else');
assert.match(side, /if \(company\.on\(\) \|\| stood\?\.on\(\)\) return;/, 'not asked with company, nor stood down');
assert.match(side, /enqueue\(text, \{ interrupt: true, image: takeSnap\(\), byVoice: true, answer: window != null \}\)/, 'an answer heard in a question\'s window is never learned');
assert.match(side, /else if \(a === 'wording_forget'\) \{ if \(m\.confirmed === true && id\) forgetWording\(id\); \}/, 'Forget, after the page\'s confirmation');
assert.match(side, /const m = moved\(\), context = voiceContext\(\); contextSent = JSON\.stringify\(context\); send\(\{ type: 'voice_config',[^\n]*sound: !!config\.sound, context,/, 'the word list goes with the voice\'s settings (item 6, step 5)');
assert.match(read('pi.mjs'), /const DURING = new Set\(\[[^\]]*'close_mission_control', 'review_day', 'whats_waiting', 'what_left', 'self_check',/);
const shell = fs.readFileSync(new URL('../../src-tauri/src/voice.rs', import.meta.url), 'utf8');
assert.match(shell, /o\.remove\("alts"\);/, 'no page is given the alternatives');
assert.match(shell, /"window": msg\.get\("window"\), "alts": msg\.get\("alts"\) \}\)/, 'the sidecar is');
assert.match(fs.readFileSync(new URL('../../src-tauri/src/main.rs', import.meta.url), 'utf8'), /to_voice\(app, &json!\(\{ "cmd": "context", "words": words \}\)\);/);
const helper = fs.readFileSync(new URL('../../src-tauri/voice/main.swift', import.meta.url), 'utf8');
assert.match(helper, /ctx\.contextualStrings\[\.general\] = words\n\s*do \{ try await analyzer\.setContext\(ctx\) \}/);
assert.match(helper, /if !alts\.isEmpty \{ msg\["alts"\] = alts \}/);
// Round 5, T3, Q5: the words the app listens for take "Ladoa" in place of "Roamies"; the persona's name comes with the word list, from the settings (BROKEN 42)
assert.match(helper, /req\.contextualStrings = \["Ladoa"\] \+ Context\.words/);
assert.ok(!/JARVIS/.test(helper), 'no persona\'s name is fixed in the helper');
for (const f of ['../answers.mjs', '../findany.mjs', '../meaning.mjs', '../facts.mjs']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(/'ladoa'|\|ladoa\||'Ladoa'/.test(t), f); assert.ok(!/roamie/i.test(t), `${f}: no "Roamies" left`); }
assert.ok(!/roamie/i.test(helper), 'nor in the voice helper');

console.log('understanding what he means: passed');
