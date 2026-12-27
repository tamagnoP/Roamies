// BROKEN M76 (the owner, 2026-12-27): the questions the overlay kept open. A question he sent away with the hide key (⌃⌥S) was
// gone from the screen, still open and still holding the keyboard, so a "y" typed next said yes to it unseen. And one whose sidecar
// had stopped (a crash, the watchdog, Restart Ladoa) stayed on screen with nobody behind it. The page (host.js) with the test
// stand-ins (page.mjs), and the shell's code read. Run: node test/keptopen.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { started } from './page.mjs';

const Q1 = 'Save "Order new pipettes"?', Q2 = 'Drop "Kettle review"?', CHOICES = ['Save', "Don't save"];
const answers = (p) => p.sent.filter((m) => m.type === 'answer').map((m) => [m.id, m.text]);
const text = (p) => p.agent.bubble?.input?.placeholder ?? null;
const typingOn = (p) => p.invoked.filter(([c]) => c === 'set_typing').at(-1)?.[1].on ?? false;
const key = (p, k) => { for (const f of p.els.find((e) => e.on?.keydown?.length && e.on?.select?.length).on.keydown) f({ key: k, preventDefault() {}, timeStamp: p.now() }); };
const asked = async (id = 'a1', placeholder = Q1, wait = 1) => { const p = await started(); p.host({ kind: 'ask', id, placeholder, choices: CHOICES }); await p.tick(wait); return p; };

// ---- the hide key: the question is closed with a no, as Esc closes it; nothing typed after it reaches it
{
  const p = await asked();
  assert.equal(typingOn(p), true);
  p.host({ kind: 'summon' }); await p.tick(1);
  assert.deepEqual(answers(p), [['a1', null]], 'closed: not a yes, nothing is changed');
  assert.equal(p.agent.visible, false, 'and it is gone, as the key says'); assert.equal(typingOn(p), false, 'the keyboard is given back');
  key(p, 'y'); await p.tick(1);
  assert.deepEqual(answers(p), [['a1', null]], 'a "y" typed next answers nothing');
}
// one that takes words: the same
{
  const p = await started(); p.host({ kind: 'ask', id: 'w1', placeholder: 'What should the note be called?' }); await p.tick(1);
  p.host({ kind: 'summon' }); await p.tick(1);
  assert.deepEqual(answers(p), [['w1', null]]); assert.equal(typingOn(p), false);
}
// pressed as the question comes (BROKEN M68: a key on its way never answers it): the question stays, on screen, unanswered
{
  const p = await asked('a1', Q1, 0.1);
  p.host({ kind: 'summon' }); await p.tick(1);
  assert.deepEqual(answers(p), []); assert.equal(text(p), Q1); assert.equal(p.agent.visible, true);
}
// one put aside under it comes up next, never open unseen
{
  const p = await asked(); p.host({ kind: 'ask', id: 'a2', placeholder: Q2, choices: CHOICES }); await p.tick(1);
  p.host({ kind: 'summon' }); await p.tick(1);
  assert.deepEqual(answers(p), [['a2', null]]); assert.equal(text(p), Q1); assert.equal(p.agent.visible, true, 'the one still open is on screen');
}
// the menu's Show Ladoa hides nothing, and with no question open the key hides and shows it as before
{
  const p = await asked(); p.host({ kind: 'summon', show: true }); await p.tick(1); assert.deepEqual(answers(p), []); assert.equal(text(p), Q1);
  const q = await started(); q.host({ kind: 'summon', show: true }); await q.tick(1); q.host({ kind: 'summon' }); await q.tick(1); assert.equal(q.agent.visible, false); q.host({ kind: 'summon' }); await q.tick(1); assert.equal(q.agent.visible, true);
}

// ---- the sidecar that asked is gone: its questions go with it, the ones put aside too, and no answer is sent
{
  const p = await asked(); p.host({ kind: 'ask', id: 'a2', placeholder: Q2, choices: CHOICES }); p.host({ kind: 'ask_more', n: 2 }); await p.tick(1);
  p.host({ kind: 'asker_gone' }); await p.tick(1);
  assert.equal(text(p), null); assert.deepEqual(answers(p), []); assert.equal(typingOn(p), false, 'the keyboard is given back');
  key(p, 'y'); await p.tick(1); assert.deepEqual(answers(p), []);
  // the new sidecar counts its questions from a1 again: only its own is there, and says nothing of others waiting
  p.host({ kind: 'ask', id: 'a1', placeholder: Q2, choices: CHOICES }); await p.tick(1);
  assert.equal(text(p), Q2); p.agent.bubble.input.choices.onChoose(0); await p.tick(1);
  assert.deepEqual(answers(p), [['a1', 'yes']]); assert.equal(text(p), null, 'the old one doesn\'t come back');
}
// while the overlay moves to another screen: the same
{
  const p = await asked(); p.win.__ladoaMoved(); p.host({ kind: 'asker_gone' }); await p.tick(1);
  assert.equal(text(p), null); assert.deepEqual(answers(p), []); assert.equal(typingOn(p), false);
}
// the shell says so when the sidecar ends by itself, and before another is started (Restart Ladoa)
{
  const rs = fs.readFileSync(new URL('../../src-tauri/src/sidecar.rs', import.meta.url), 'utf8');
  assert.match(rs, /to_overlays\(app, &json!\(\{ "kind": "asker_gone" \}\)\);\n\s*let generation = GENERATION\.fetch_add/, 'before a new one is started');
  assert.match(rs, /GENERATION\.load\(Ordering::SeqCst\) != generation \{\n\s*return;\n\s*\}\n\s*\{\n\s*let app2 = app\.clone\(\);\n\s*let _ = app\.run_on_main_thread\(move \|\| to_overlays\(&app2, &json!\(\{ "kind": "asker_gone" \}\)\)\);\n\s*\}/, 'and as soon as one has ended');
}
console.log('the questions the overlay kept open: passed');
