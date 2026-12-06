// The owner, 2026-11-28 21:26: one table of small words (smallwords.json) for every phrase answered by code, in the
// sidecar and the shell; "bring Mission Control" without "up"; "can you" for the stand-down phrase; a bare "no" answered
// "Very good." by code; hesitation alone never sent; a question with buttons takes its words before any of these.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BARE_NO_LINE, BARE_NO_PHRASES, CLOSING_PHRASES, DISMISS_PHRASES, isBareNo, isClosing, isDismissal, isFillerOnly } from '../answers.mjs';
import { isReviewAsk } from '../daily.mjs';
import { createFlow } from '../flow.mjs';
import { isLeftAsk } from '../ledger.mjs';
import { SMALL_PAIRS, SMALL_WORDS, afterSmall, isMissionClose, isMissionOpen, saidAlone, smallFill } from '../phrases.mjs';
import { codeReference, settingsDefaults, STAND_RESERVED } from '../pi.mjs';
import { isWaitingAsk } from '../quiet.mjs';
import { privateAsk } from '../route.mjs';
import { isStandDown, isWake } from '../standdown.mjs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const table = JSON.parse(read('smallwords.json'));

// ---- 1. the table: his words, the pairs only as pairs, the persona's name and form of address added
assert.deepEqual(SMALL_WORDS, ['please', 'now', 'okay', 'ok', 'hey', 'hi', 'uh', 'um', 'so', 'well', 'just'], 'his words, with "so", "well" and "just" back (the owner, 2026-11-29)');
assert.deepEqual(SMALL_WORDS, table.words); assert.deepEqual(SMALL_PAIRS, table.pairs);
assert.deepEqual(SMALL_PAIRS, [['can', 'you'], ['could', 'you']]);
const fill = smallFill({ name: 'Jarvis', address: 'sir' });
assert.deepEqual(fill, [...SMALL_WORDS, 'jarvis', 'sir']);
assert.deepEqual(smallFill({ name: 'Friday', address: "ma'am" }), [...SMALL_WORDS, 'friday', 'maam']);
assert.ok(saidAlone('Hey Jarvis, can you stand down now, please', ['stand down'], fill));
for (const t of ['So, Jarvis, stand down', 'so stand down', 'well, stand down', 'just stand down, please']) assert.ok(saidAlone(t, ['stand down'], fill), `the owner, 2026-11-29: ${t}`);
for (const t of ['can stand down', 'you stand down', 'could stand down', 'stand down you', 'and stand down', 'then stand down', 'stand down Roamies']) assert.ok(!saidAlone(t, ['stand down'], fill), `not: ${t}`);
assert.ok(!saidAlone('please', ['stand down'], fill) && !saidAlone('', ['stand down'], fill) && !saidAlone('can you', ['stand down'], fill), 'small words alone are nothing');
assert.ok(!saidAlone('wake up wake up', [['wake', 'up']], fill), 'once, unless the phrase may repeat');
assert.ok(saidAlone('thanks, thank you', CLOSING_PHRASES, fill, { repeat: true }));
assert.equal(afterSmall('Jarvis, um, can you keep this private: remind me', fill), 'keep this private: remind me');
assert.equal(afterSmall('remind me', fill), 'remind me');

// ---- 2. every family, with the same small words; the cases from the 28 November session among them
const families = {
  'stand down': [(t) => isStandDown(t, 'stand down', fill), ['Jarvis, can you please stand down?', 'hey jarvis stand down', 'uh, stand down, sir'], ['you can stand down', 'stand down the committee', 'can you stand down the committee']],
  'wake up': [(t) => isWake(t, fill), ['Hey, Jarvis, wake up.', 'okay, are you there?', 'could you wake up now'], ['wake up at 7', 'are you there yet']],
  'Mission Control': [(t) => isMissionOpen(t, fill), ['Jarvis, uh, please bring mission control.', 'Bring mission control.', 'bring the mission control, sir', 'Jarvis, can you bring up Mission Control?', 'um, show me mission control', 'so bring up mission control', 'So, Jarvis, just bring mission control'], ['bring mission control up', 'bring me should control', 'bring the mission control slides', 'and bring up mission control']],
  'close Mission Control': [(t) => isMissionClose(t, fill), ['uh, close mission control', 'hey, could you hide the Mission Control'], ['close mission control and the browser']],
  'private mode': [(t) => privateAsk(t, fill)?.mode === true, ['Jarvis, keep this private.', 'hey, can you go private', 'um, private mode'], ['is this private?', 'private schools']],
  'back to Claude': [(t) => privateAsk(t, fill)?.back === true, ['okay Jarvis, back to Claude', 'could you go back to Claude please'], ['back to Claude and ask it']],
  closing: [(t) => isClosing(t, fill), ['thanks', 'okay, thank you, sir', 'so, thanks', 'well, thank you'], ['thanks for that, now open Zotero', 'no thanks']],
  dismissal: [(t) => isDismissal(t, fill), ['hey, never mind', 'uh, forget it, Jarvis'], ['never mind the report, book the call']],
  'bare no': [(t) => isBareNo(t, fill), ['no', 'No.', 'no thanks', 'Nope.', 'nothing', 'no, Jarvis', 'uh, no thank you, sir', 'all good'], ['no, book it for Friday', 'not now', 'no idea', 'nothing on Friday?', 'know', "no that's wrong", '']],
  review: [(t) => isReviewAsk(t, fill), ['hey Jarvis, review my day'], ['review my day and book a call']],
  waiting: [(t) => isWaitingAsk(t, fill), ['can you, what did I miss'], ['anything waiting for the bus']],
  'left the Mac': [(t) => isLeftAsk(t, fill), ['hi, what left the Mac today?'], ['what left the room']],
};
for (const [name, [is, yes, no]] of Object.entries(families)) {
  for (const t of yes) assert.ok(is(t), `${name}: ${t}`);
  for (const t of no) assert.ok(!is(t), `${name}, not: ${t}`);
}
assert.deepEqual(privateAsk('Jarvis, can you keep this private: remind me at 5 to call the doctor.', fill), { request: 'remind me at 5 to call the doctor.' }, 'a private request after the small words');
assert.deepEqual(privateAsk('So, Jarvis, keep this private: x', fill), { request: 'x' }, '"so" is one of the small words again (the owner, 2026-11-29)');
assert.equal(privateAsk('and keep this private: x', fill), null, '"and" is not one of them');

// ---- 3. every phrase answered by code goes through the one matcher
for (const [file, re] of [['standdown.mjs', /export const isStandDown = [^\n]*saidAlone\(/], ['standdown.mjs', /export const isWake = [^\n]*saidAlone\(/], ['phrases.mjs', /export const isMissionOpen = [^\n]*saidAlone\(/],
  ['answers.mjs', /export const isClosing = [^\n]*saidAlone\(/], ['answers.mjs', /export const isDismissal = [^\n]*saidAlone\(/], ['answers.mjs', /export const isBareNo = [^\n]*saidAlone\(/],
  ['daily.mjs', /export const isReviewAsk = [^\n]*saidAlone\(/], ['quiet.mjs', /export const isWaitingAsk = [^\n]*saidAlone\(/], ['ledger.mjs', /export const isLeftAsk = [^\n]*saidAlone\(/],
  ['route.mjs', /if \(saidAlone\(text, PRIVATE_PHRASES, fill, \{ repeat: true \}\)\) return \{ mode: true \};/]]) assert.match(read(file), re, file);
const mission = read('mission.mjs');
assert.doesNotMatch(mission, /^\s*import\b/m, 'Mission Control\'s module still imports nothing (guarantee 11)');
const side = read('sidekick.mjs');
for (const name of ['isReviewAsk', 'isWaitingAsk', 'isLeftAsk', 'privateAsk']) assert.match(side, new RegExp(`const ${name} = \\(text\\) => \\w+\\(text, standPhrase\\(\\)\\[1\\]\\);`), `${name}: with the persona's small words`);
assert.match(side, /fill: \(\) => standPhrase\(\)\[1\], persona: \(\) => personaWords\(\),/, 'flow.mjs gets them too');
// the shell: sent the words and the pairs; matches with both (stand.rs, whose tests read smallwords.json)
const rs = fs.readFileSync(new URL('../../src-tauri/src/stand.rs', import.meta.url), 'utf8');
assert.match(rs, /pub fn matches\(text: &str, phrase: &\[String\], fill: &\[String\], pairs: &\[Vec<String>\]\) -> bool/);
assert.ok(rs.includes('include_str!("../../sidecar/smallwords.json")'));
// in the reference, and no stand-down phrase may be set to one of them
const ref = codeReference(os.tmpdir());
assert.deepEqual(ref.conversation?.smallWordsForPhrases?.words ?? findIn(ref, 'smallWordsForPhrases').words, SMALL_WORDS);
assert.deepEqual(findIn(ref, 'bareNo'), { words: [...BARE_NO_PHRASES], line: BARE_NO_LINE, rule: findIn(ref, 'bareNo').rule });
for (const p of ['no', 'nope', 'bring mission control', 'open mission control', 'go private', 'back to claude']) assert.ok(STAND_RESERVED().includes(p), `reserved: ${p}`);
function findIn(o, key) { if (!o || typeof o !== 'object') return undefined; if (key in o) return o[key]; for (const v of Object.values(o)) { const f = findIn(v, key); if (f !== undefined) return f; } return undefined; }

// ---- 4. hesitation alone: never sent; "okay" and the like are not hesitation
for (const t of ['So', 'so, um', 'uh', 'Um.', 'well', 'Jarvis, um', 'uh, sir']) assert.ok(isFillerOnly(t, ['jarvis', 'sir']), `hesitation: ${t}`);
for (const t of ['okay', 'ok', 'please', 'so book it', 'yes', 'no', 'Jarvis', 'sir', '', 'so what']) assert.ok(!isFillerOnly(t, ['jarvis', 'sir']), `not: ${t}`);
assert.match(side, /if \(settingsGate\(true\)\) return;[^\n]*\n\s*if \(isFillerOnly\(text, personaWords\(\)\)\) \{ ui\(\{ kind: 'heard' \}\); if \(window != null\) flow\.windowPhrase\(text, window\); else logLine\('filler_dropped', \{ by: 'voice' \}\); return; \}/, 'spoken: before the card is released');
assert.match(side, /if \(text\?\.trim\(\) && isFillerOnly\(text, personaWords\(\)\)\) \{ logLine\('filler_dropped', \{ by: 'typed' \}\); return; \}[^\n]*\n\s*if \(text\?\.trim\(\)\) releaseCard\(\);/, 'typed');

// ---- 5. flow.mjs: the bare no ends the exchange with "Very good." (the form of address added by the caller);
// hesitation in an answer window is dropped and the window goes on; a bubble with buttons takes its words first (R1)
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'phrases-')));
const settings = () => ({ ...settingsDefaults(home), closingReply: 'Any time.', autoListenQuestions: true });
const logs = [], announced = [];
let took = null, asked = false;
const bubble = { heard: (t) => { if (took && took.test(t)) { logs.push(['bubble_took', t]); return true; } return false; } };
const flow = createFlow({ home, settings, announce: async (t, o) => { announced.push([t, !!o?.closing]); }, bubbles: () => [bubble], cardAsked: () => asked, fill: () => fill, persona: () => ['jarvis', 'sir'], log: (k, d) => logs.push([k, d]) });
assert.equal(flow.closing('no, book it for Friday'), false);
assert.equal(flow.closing('No, Jarvis.'), true);
await new Promise((r) => setTimeout(r, 20));
assert.deepEqual(announced.at(-1), ['Very good.', true], 'said with the form of address (closing: the address clock allows it)');
assert.deepEqual(logs.find(([k]) => k === 'exchange_end'), ['exchange_end', { by: 'no' }]);
assert.equal(flow.closing('thanks'), true); await new Promise((r) => setTimeout(r, 20));
assert.deepEqual(announced.at(-1), ['Any time.', true], 'a closing phrase keeps its own reply');
// R1: where a question with buttons is open, its words are its own: sidekick.mjs asks the bubbles first, both ways
assert.match(side, /else if \(!pi\.bubble\(\) && !answers\.open\(\) && flow\.closing\(text\)\) \{ ui\(\{ kind: 'heard' \}\); return; \}/, 'spoken: closing only with no bubble open');
assert.match(side, /if \(!pi\.bubble\(\) && !answers\.open\(\) && flow\.closing\(text\)\) return;/, 'typed: the same');
const fsrc = read('flow.mjs');
assert.match(fsrc, /const took = bubbles\(\)\.some\(\(b\) => b\.heard\(text, \{ handsFree: true, alts \}\)\);\n(?:\s*\/\/[^\n]*\n)*\s*if \(!took && isFillerOnly\(text, persona\(\)\)\)[^\n]*\n\s*if \(!took && w\.q\.kind === 'reply'\) \{ closeWindow\('answered'\); return closing\(text\) \? 'closing' : 'request'; \}/, 'in an answer window: the bubbles first, then hesitation, then closing');
assert.ok(DISMISS_PHRASES.includes('leave it'));

fs.rmSync(home, { recursive: true, force: true });
console.log('one table of small words, the bare no and hesitation: passed');
