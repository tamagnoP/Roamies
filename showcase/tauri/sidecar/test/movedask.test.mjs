// MINI-1, BROKEN M10 (the owner, 2026-12-21): a question is never answered by the overlay moving to another screen;
// it stays open. The shell moves the overlay to the screen the cursor went to and calls __ladoaMoved (main.rs); the
// page takes the question off the old spot, unanswered, and shows it again once the move is over, beside the cursor.
// The overlay page (host.js) with the test stand-ins (page.mjs). Run: node test/movedask.test.mjs
import assert from 'node:assert/strict';
import { started } from './page.mjs';

const Q1 = 'Save "Order new pipettes"?', Q2 = 'Save "Book the seminar room"?';
const CHOICES = ['Save', "Don't save"];

const answers = (p) => p.sent.filter((m) => m.type === 'answer');
const shownAcks = (p) => p.sent.filter((m) => m.type === 'ask_shown');
const text = (p) => p.agent.bubble?.input?.placeholder ?? null;
const shown = (p) => (p.agent.bubble?.input?.choices ? text(p).split('\n')[0] : null);
const typingOn = (p) => p.invoked.filter(([c]) => c === 'set_typing').at(-1)?.[1].on ?? false;
const moveTo = async (p, { w = 1920, h = 1080, ox = 1440 } = {}) => {
  p.win.__ladoaMoved();
  await p.tick(0.05);
  p.win.innerWidth = w; p.win.innerHeight = h;
  p.win.__ladoaSafe({ top: 25, left: 0, bottom: 0, right: 0, ox, oy: 0 });
  p.win.dispatchEvent(new p.win.Event('resize'));
  await p.tick(1);
};

// ---- a yes/no question on screen: the move answers nothing; it is back on the new screen, and the click goes to it
{
  const p = await started();
  p.host({ kind: 'ask', id: 'q1', placeholder: Q1, choices: CHOICES, ack: true });
  await p.tick(0.5);
  assert.equal(shown(p), Q1);
  assert.equal(shownAcks(p).length, 1);
  p.win.__ladoaMoved();
  await p.tick(0.05);
  assert.deepEqual(answers(p), [], 'moving answers nothing, not even with no');
  await moveTo(p);
  assert.deepEqual(answers(p), [], 'nor once the move is over');
  assert.equal(shown(p), Q1, 'the question is open again on the new screen');
  assert.equal(shownAcks(p).length, 1, 'shown again, not asked again: its question is not said a second time');
  assert.equal(typingOn(p), true, 'its keys work again (Y, N, Enter)');
  p.agent.bubble.input.choices.onChoose(0);
  await p.tick(0.5);
  assert.deepEqual(answers(p).map((m) => [m.id, m.text]), [['q1', 'yes']], 'the click answers it');
}

// ---- the move is over when no resize comes (a screen of the same size): the question is back all the same
{
  const p = await started();
  p.host({ kind: 'ask', id: 'q1', placeholder: Q1, choices: CHOICES });
  await p.tick(0.5);
  p.win.__ladoaMoved();
  await p.tick(1);
  assert.deepEqual(answers(p), []);
  assert.equal(shown(p), Q1);
}

// ---- one put aside behind another (two at once): both stay open, the one on screen comes back first
{
  const p = await started();
  p.host({ kind: 'ask', id: 'q1', placeholder: Q1, choices: CHOICES });
  p.host({ kind: 'ask', id: 'q2', placeholder: Q2, choices: CHOICES });
  await p.tick(0.5);
  assert.equal(shown(p), Q2);
  await moveTo(p);
  assert.deepEqual(answers(p), [], 'neither is answered by the move');
  assert.equal(shown(p), Q2, 'the one on screen before the move is on screen after it');
  p.agent.bubble.input.choices.onChoose(1);
  await p.tick(0.7); // past the first half second, when nothing answers it (BROKEN M68)
  assert.equal(shown(p), Q1, 'and the one put aside comes back when it is answered');
  p.agent.bubble.input.choices.onChoose(0);
  await p.tick(0.5);
  assert.deepEqual(answers(p).map((m) => [m.id, m.text]), [['q2', null], ['q1', 'yes']]);
}

// ---- a question that takes words: it stays open too
{
  const p = await started();
  p.host({ kind: 'ask', id: 'w1', placeholder: 'What should the note be called?' });
  await p.tick(0.5);
  await moveTo(p);
  assert.deepEqual(answers(p), []);
  assert.equal(text(p), 'What should the note be called?', 'the question is open again on the new screen');
}

// ---- taken down by the sidecar while the overlay moves: it does not come back, and no answer is sent
{
  const p = await started();
  p.host({ kind: 'ask', id: 'q1', placeholder: Q1, choices: CHOICES });
  await p.tick(0.5);
  p.win.__ladoaMoved();
  p.host({ kind: 'cancel_ask', id: 'q1' });
  await moveTo(p);
  assert.equal(shown(p), null, 'a question taken down during the move is not shown again');
  assert.deepEqual(answers(p), []);
  assert.equal(typingOn(p), false, 'and the keyboard is not left with the overlay');
}

// ---- stand down while the overlay moves: the question is closed with it and does not come back
{
  const p = await started();
  p.host({ kind: 'ask', id: 'q1', placeholder: Q1, choices: CHOICES });
  await p.tick(0.5);
  p.win.__ladoaMoved();
  p.host({ kind: 'stand', on: true, clear: true });
  await moveTo(p);
  assert.equal(shown(p), null, 'nothing comes back after stand down');
  assert.deepEqual(answers(p), []);
  assert.equal(typingOn(p), false, 'and the keyboard is not left with the overlay');
}

console.log('a question stays open when the overlay moves to another screen: passed');
