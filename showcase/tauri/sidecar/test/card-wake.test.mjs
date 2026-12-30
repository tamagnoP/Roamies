// The owner, 2026-11-28 20:17, items 2 and 4: a card he was asked about stays until answered, dropped ("never mind")
// or he asks something else; "Jarvis, wake up" is answered by code. The phrases, flow.mjs's handling, and where the
// page and the sidecar do it. The sidecar run is test/wake-card-run.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DISMISS_PHRASES, isDismissal } from '../answers.mjs';
import { createFlow } from '../flow.mjs';
import { STAND_RESERVED, settingsDefaults } from '../pi.mjs';
import { WAKE_LINE, WAKE_PHRASES, isWake, standFill } from '../standdown.mjs';
import { page } from './page.mjs';

// ---- the wake phrases, alone, with the small words
const fill = standFill({ name: 'Jarvis', address: 'sir' });
for (const t of ['Hey, Jarvis, wake up.', 'Wake up, Jarvis.', 'Jarvis, wake up.', 'Jarvis, uh, wake up please', 'Jarvis, are you there?', 'You there?', 'can you wake up, sir', 'Okay Jarvis, could you wake up now']) assert.ok(isWake(t, fill), t);
for (const t of ['wake up at 7 tomorrow', 'remind me to wake up', 'wake up the server', 'is anyone there', 'are you there yet', 'what time did I wake up', 'Jarvis, you there, are you there', 'wake', 'there']) assert.ok(!isWake(t, fill), `not: ${t}`);
assert.equal(WAKE_LINE, 'I\'m here.');
// the stand-down phrase can't be set to one of them, nor to a dismissal
for (const p of [...WAKE_PHRASES.map((w) => w.join(' ')), 'never mind', 'leave it']) assert.ok(STAND_RESERVED().includes(p), p);

// ---- the dismissals, alone
for (const t of ['never mind', 'Never mind, Jarvis.', 'uh, nevermind', 'forget it', 'forget about it, please', "it doesn't matter", "doesn't matter", 'leave it']) assert.ok(isDismissal(t, fill), t);
for (const t of ['never mind the report, what about the plot?', 'forget it was due', 'leave it on the calendar', 'no', 'thanks', 'never']) assert.ok(!isDismissal(t), `not: ${t}`);
assert.equal(DISMISS_PHRASES.length, 7);

// ---- flow.mjs: "never mind" ends the exchange with nothing said, only while a card is kept
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'card-wake-')));
const settings = () => ({ ...settingsDefaults(home), closingReply: 'Any time.', autoListenQuestions: true });
const logs = [], announced = [];
let asked = false;
const flow = createFlow({ home, settings, announce: async (t) => { announced.push(t); }, cardAsked: () => asked, log: (k, d) => logs.push([k, d]) });
assert.equal(flow.closing('never mind'), false, 'no card kept: not taken');
asked = true;
assert.equal(flow.closing('never mind'), true, 'a card kept: dropped');
assert.deepEqual(logs.at(-1), ['exchange_end', { by: 'dropped' }]);
assert.deepEqual(announced, [], 'nothing said');
assert.equal(flow.closing('thanks'), true, 'a closing phrase still closes');
await new Promise((r) => setTimeout(r, 20));
assert.deepEqual(announced, ['Any time.']);
asked = false;
assert.equal(flow.closing('what should I book'), false);

// ---- the page: the reply bubble that asked is kept (no lingering close), listening leaves it as it is, release lets it go
const src = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const agent = src('../../../ladoa/agent.js'), host = src('../../../ladoa/host.js'), ink = src('../../../ladoa/ink.js');
assert.match(agent, /if \(!bb\.hover && !bb\.expanded && !bb\.kept && !R\.voiceOut\?\.playing\(\)\) bb\.dwell \+= dt;/, 'a kept bubble does not count down');
assert.match(agent, /keepAsked: \(on\) => \{ if \(on\) \{ if \(b && b\.kind === 'speech' && !b\.input && !b\.closing\) b\.kept = true; \} else \{ for \(const bb of \[b, \.\.\.dying\]\) if \(bb\?\.kept\) \{ bb\.kept = false; bb\.dwell = 0; \} \} \},/);
assert.match(host, /if \(m\.kind === 'keep'\) \{ getAgent\(\)\?\.keepAsked\?\.\(!!m\.on\); Ladoa\.ink\?\.keepAsked\?\.\(!!m\.on\); return; \}/);
assert.match(host, /if \(ask\?\.choices\) return;\n(?:\s*\/\/[^\n]*\n)*\s*if \(a\.keptOpen\) return;\n\s*if \(ask\) finishAsk\(null\);\n\s*endTalk\(\);/, 'listening: no step away, no listening bubble in its place');
assert.match(ink, /function remKeep\(on\) \{ if \(!remOpen\(\)\) return; REM\.until = on \? Infinity : now\(\) \+ 2\.5; \}/, 'the list card too');

// ---- the sidecar: kept after a reply ending with a question (both routes), released by the next words, reset by stand down
const side = src('../sidekick.mjs');
assert.match(side, /function keepCard\(reply\) \{ if \(!needsAnswer\(reply, personaWords\(\)\)\) return; cardKept = true; ui\(\{ kind: 'keep', on: true \}\); \}/);
assert.match(side, /ui\(\{ kind: 'agent', e: stalled \? [^\n]*\n\s*if \(!stalled && !cut\) keepCard\(lastReply\);/, 'Claude\'s route');
assert.match(side, /const ended = stalled \|\| askNow\?\.corrected \? null : refusedOut \?\? oneCall\.line\(\), cut = controller\.signal\.aborted && ended === null;/, 'cut: aborted, unless the request ended after a fixed-shape tool (the owner\'s second queue, item 4) or a run of refused calls (BROKEN M72); nothing is said of one whose question gave way to "No, I meant …" (2026-12-30)');
assert.match(side, /ui\(\{ kind: 'say', text: sir\(full\), mood, tag: priv \? PRIVATE_TAG : LOCAL_TAG \}\);\n\s*keepCard\(full\);/, 'the local route');
assert.match(side, /if \(settingsGate\(true\)\) return;[^\n]*\n\s*if \(isFillerOnly\(text, personaWords\(\)\)\) [^\n]*\n\s*releaseCard\(\);[^\n]*\n\s*if \(isWake\(text, standPhrase\(\)\[1\]\)\) \{ ui\(\{ kind: 'heard' \}\); wakeAsked\(true\); return; \}/, 'spoken');
assert.match(side, /if \(text\?\.trim\(\) && settingsGate\(false\)\) return;[^\n]*\n\s*if \(text\?\.trim\(\) && isFillerOnly\(text, personaWords\(\)\)\) [^\n]*\n\s*if \(text\?\.trim\(\)\) releaseCard\(\);[^\n]*\n\s*if \(text\?\.trim\(\) && isWake\(text, standPhrase\(\)\[1\]\)\) \{ wakeAsked\(false\); return; \}/, 'typed');
assert.match(side, /cardKept = false; \/\/ the page takes everything down\n\s*ui\(\{ kind: 'stand', on: true, clear: true \}\);/);
assert.match(side, /cardAsked: \(\) => cardWords,/);

// ---- the page itself: a kept bubble outlasts its usual time and the answer window's listening; released, it goes
{
  const p = page();
  await p.tick(0.5);
  p.host({ kind: 'say', text: 'You have three open to-dos. Which would you like booked?' }); await p.tick(1);
  assert.ok(p.agent.bubble, 'the reply is on screen');
  p.host({ kind: 'keep', on: true });
  p.host({ kind: 'voice', type: 'state', state: 'listening', wave: true }); await p.tick(20);
  assert.ok(p.agent.bubble, 'kept: still there after 20 s and the answer window\'s listening');
  assert.equal(p.agent.keptOpen, true);
  assert.ok(Number.isFinite(p.agent.keep.spin), 'the page-rest reading is untouched');
  p.host({ kind: 'voice', type: 'final', text: 'never mind' }); p.host({ kind: 'keep', on: false }); await p.tick(10);
  assert.equal(p.agent.bubble, null, 'released: it closes as any bubble does');
  p.host({ kind: 'say', text: 'Done.' }); await p.tick(10);
  assert.equal(p.agent.bubble, null, 'not kept: it closes by itself');
}

fs.rmSync(home, { recursive: true, force: true });
console.log('a card kept until answered and "wake up" by code: passed');
