// MINI-1, M2 (the owner, 2026-12-20): two questions at once, first come, first served. Claude's route runs tool calls
// that aren't sequential side by side, and each can ask for a yes before it saves. A yes or a no, spoken or clicked,
// only ever goes to the question that is on screen and was said; the second is shown and said only after the first is
// answered; while one waits, the bubble says so; a question is never answered by another one arriving.
// answers.mjs and the overlay page (host.js) as sidekick.mjs joins them (its ask(): an id, a message to the page, the
// page's answer back, and the page's bubble taken by something of his own while it is open). Run: node test/twoasks.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIRST, createAnswers } from '../answers.mjs';
import { started } from './page.mjs';

const flush = () => new Promise((r) => setImmediate(r));

async function joined(extra = {}) {
  const p = await started();
  const pending = new Map();
  let seq = 0;
  const ask = (opts, signal) => {
    const id = `a${++seq}`;
    const { inLine, ...rest } = opts;
    if (!inLine) answers.cover?.(true);
    p.host({ kind: 'ask', id, ...rest });
    return new Promise((done) => {
      let over = false;
      const end = (a) => { if (over) return; over = true; if (!inLine) answers.cover?.(false); done(a); };
      pending.set(id, end);
      signal?.addEventListener('abort', () => { pending.delete(id); p.host({ kind: 'cancel_ask', id }); end(null); }, { once: true });
    });
  };
  const answers = createAnswers({ now: (() => { let t = 0; return () => (t += 1000); })(), ask, retext: (text) => p.host({ kind: 'ask_text', text }), more: (n) => p.host({ kind: 'ask_more', n }), ...extra });
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await p.tick(0.5);
      for (const m of p.sent.splice(0)) {
        if (m.type !== 'answer') continue;
        p.answered.push(m.id);
        if (pending.has(m.id)) { const done = pending.get(m.id); pending.delete(m.id); done(m.text); }
      }
      await flush();
    }
  };
  p.answered = [];
  const text = () => p.agent.bubble?.input?.placeholder ?? '';
  const shown = () => (p.agent.bubble?.input?.choices ? text().split('\n')[0] : null);
  const click = async (i) => { p.agent.bubble.input.choices.onChoose(i); await settle(); };
  return { p, ask, answers, settle, shown, text, click };
}

const Q1 = 'Save "Order new pipettes"?', Q2 = 'Save "Book the seminar room"?', Q3 = 'Save "Email the cleaner"?';
const CHOICES = ['Save', "Don't save"];
const ONE_MORE = 'One more question is waiting.';

// ---- clicks: the first asked is on screen, the second waits and the bubble says so; each gets its own click
{
  const { answers, settle, shown, text, click } = await joined();
  const got = {};
  answers.ask({ placeholder: Q1, choices: CHOICES }).then((a) => { got[Q1] = a; });
  answers.ask({ placeholder: Q2, choices: CHOICES }).then((a) => { got[Q2] = a; });
  await settle();
  assert.deepEqual(got, {}, 'neither question is answered before the owner answers');
  assert.equal(shown(), Q1, 'the first asked is on screen');
  assert.ok(text().split('\n').includes(ONE_MORE), `the bubble says one more is waiting: ${JSON.stringify(text())}`);
  await click(0);
  assert.deepEqual(got, { [Q1]: FIRST }, 'Save answers the question it was clicked on, and only that one');
  assert.equal(shown(), Q2, 'then the second is on screen');
  assert.ok(!text().includes('more question'), 'nothing else waits');
  await click(1);
  assert.deepEqual(got, { [Q1]: FIRST, [Q2]: null }, "Don't save answers the second");
  assert.equal(answers.open(), false, 'nothing is left open');
}

// ---- three: the count, and they come in the order they were asked
{
  const { answers, settle, shown, text, click } = await joined();
  for (const q of [Q1, Q2, Q3]) answers.ask({ placeholder: q, choices: CHOICES });
  await settle();
  assert.equal(shown(), Q1);
  assert.ok(text().split('\n').includes('2 more questions are waiting.'), text());
  await click(0); assert.equal(shown(), Q2); assert.ok(text().split('\n').includes(ONE_MORE), text());
  await click(0); assert.equal(shown(), Q3);
  await click(0); assert.equal(answers.open(), false);
}

// ---- voice: a spoken yes answers the question on screen, the first asked
{
  const { answers, settle, shown } = await joined();
  const got = {};
  answers.ask({ placeholder: Q1, choices: CHOICES }).then((a) => { got[Q1] = a; });
  answers.ask({ placeholder: Q2, choices: CHOICES }).then((a) => { got[Q2] = a; });
  await settle();
  assert.ok(answers.heard('yes'), 'the yes is taken');
  await settle();
  assert.deepEqual(got, { [Q1]: FIRST }, 'the yes answers the question on screen, the first asked');
  assert.equal(shown(), Q2);
  assert.ok(answers.heard('no'));
  await settle();
  assert.deepEqual(got, { [Q1]: FIRST, [Q2]: null });
}

// ---- a spoken yes cannot reach a question that has not been shown
// (1) behind a question that isn't this file's (pi's Send bubble takes its turn in the same line)
{
  const { answers, settle, shown } = await joined();
  let release = null;
  answers.turn().then((r) => { release = r; });
  await flush();
  assert.equal(typeof release, 'function', 'the first in line gets its turn at once');
  const got = {};
  answers.ask({ placeholder: Q1, choices: CHOICES }).then((a) => { got[Q1] = a; });
  await settle();
  assert.equal(shown(), null, 'the question is not on screen while the other one is');
  assert.equal(answers.heard('yes'), false, 'a spoken yes does not go to it');
  assert.equal(answers.taken('yes'), false, 'nor a typed one');
  await settle();
  assert.deepEqual(got, {}, 'it is not answered');
  release();
  await settle();
  assert.equal(shown(), Q1, 'after the other one, it is shown');
  assert.ok(answers.heard('yes'));
  await settle();
  assert.deepEqual(got, { [Q1]: FIRST });
}
// (2) one asked after a yes that was already heard: the yes was for the first, never for the next
{
  const { answers, settle } = await joined();
  const got = {};
  answers.ask({ placeholder: Q1, choices: CHOICES }).then((a) => { got[Q1] = a; });
  await settle();
  answers.heard('yes');
  answers.ask({ placeholder: Q2, choices: CHOICES }).then((a) => { got[Q2] = a; });
  await settle();
  assert.deepEqual(got, { [Q1]: FIRST }, 'the second is waiting, not answered');
}
// (3) one on screen whose question is still being said: a spoken yes is not taken until it has been said
{
  let said = false;
  const { answers, settle } = await joined({ question: () => ({ windowed: true, ready: () => said, close() {}, unanswered() {} }) });
  const got = {};
  answers.ask({ placeholder: Q1, choices: CHOICES }).then((a) => { got[Q1] = a; });
  await settle();
  assert.ok(answers.heard('yes'), 'the words are for the bubble, not a new request');
  await settle();
  assert.deepEqual(got, {}, 'but a yes before the question was said answers nothing');
  said = true;
  assert.ok(answers.heard('yes'));
  await settle();
  assert.deepEqual(got, { [Q1]: FIRST });
}
// (4) taken off the screen by something he opened himself (the typing bar): it is put aside, not answered; a spoken
// yes doesn't reach it while it is off the screen; when the bar closes it is back, and the yes goes to it
{
  const { p, ask, answers, settle, shown } = await joined();
  const got = {};
  answers.ask({ placeholder: Q1, choices: CHOICES }).then((a) => { got[Q1] = a; });
  await settle();
  const ctl = new AbortController();
  ask({ placeholder: 'Ask me anything…', bar: true }, ctl.signal);
  await settle();
  assert.deepEqual(p.answered, [], 'the bar coming did not answer the question');
  assert.deepEqual(got, {});
  assert.equal(answers.heard('yes'), false, 'a spoken yes does not reach the question while it is off the screen');
  await settle();
  assert.deepEqual(got, {});
  answers.ask({ placeholder: Q2, choices: CHOICES }).then((a) => { got[Q2] = a; });
  await settle();
  ctl.abort();
  await settle();
  assert.equal(shown(), Q1, 'the question is back on screen, and the one asked meanwhile waits behind it');
  assert.ok(answers.heard('yes'));
  await settle();
  assert.deepEqual(got, { [Q1]: FIRST });
  assert.equal(shown(), Q2);
  const bar2 = new AbortController();
  ask({ placeholder: 'Ask me anything…', bar: true }, bar2.signal);
  answers.ask({ placeholder: Q3, choices: CHOICES }).then((a) => { got[Q3] = a; });
  await settle();
  assert.equal(answers.taken('yes'), true, 'typed while the bar had the page: the answer to the question on screen before it');
  await settle();
  bar2.abort();
  await settle();
  assert.equal(got[Q2], FIRST);
  assert.equal(shown(), Q3, 'a question asked while the bar was open is shown once it closes');
}

// ---- the page: a question is never answered by another arriving; the one put aside comes back, and a cancel reaches it
{
  const { p, settle, shown, click } = await joined();
  p.host({ kind: 'ask', id: 'q1', placeholder: Q1, choices: CHOICES });
  p.host({ kind: 'ask', id: 'q2', placeholder: Q2, choices: CHOICES });
  await settle();
  assert.deepEqual(p.answered, [], 'the second arriving answered nothing');
  assert.equal(shown(), Q2);
  await click(0);
  assert.deepEqual(p.answered, ['q2']);
  assert.equal(shown(), Q1, 'the first is back');
  p.host({ kind: 'ask', id: 'q3', placeholder: Q3, choices: CHOICES });
  p.host({ kind: 'cancel_ask', id: 'q1' });
  await settle();
  p.host({ kind: 'cancel_ask', id: 'q3' });
  await settle();
  assert.equal(shown(), null, 'a question taken down while put aside does not come back');
  assert.deepEqual(p.answered, ['q2']);
}

// ---- answers.mjs alone: the time limit counts from when it is shown; taken down while waiting; stand down
{
  const asks = [];
  let onTimeout = null;
  const kept = [];
  const a = createAnswers({ ask: (o) => new Promise((r) => { asks.push({ o, r }); }), limit: () => 0.05, question: (q) => { onTimeout = q.onTimeout; return { windowed: false, close() {}, unanswered() {} }; }, keep: (k) => { kept.push(k); return true; } });
  const first = a.ask({ placeholder: Q1, choices: CHOICES });
  const second = a.ask({ placeholder: Q2, choices: CHOICES, limit: true }).then((v) => ({ v }), (e) => ({ e }));
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(asks.length, 1, 'only the first is shown');
  asks[0].r('yes'); assert.equal(await first, FIRST);
  await flush();
  assert.equal(asks.length, 2, 'then the second');
  assert.match(asks[1].o.placeholder, /^Save "Book the seminar room"\?/);
  const r = await second;
  assert.equal(r.e?.timedOut, true, 'its time ran out after it was shown, not while it waited');

  const ctl = new AbortController();
  const onScreen = a.ask({ placeholder: Q1, choices: CHOICES }).then((v) => ({ v }), (e) => ({ e }));
  const gone = a.ask({ placeholder: Q2, choices: CHOICES }, ctl.signal);
  ctl.abort();
  assert.equal(await gone, null, 'taken down while it waited: closed, never shown');
  assert.equal(asks.length, 3);

  const third = a.ask({ placeholder: Q3, choices: CHOICES, pending: { kind: 'x', brief: Q3 } }).then((v) => ({ v }), (e) => ({ e }));
  let pi = null; a.turn(undefined, { kind: 'handoff', brief: 'For pi' }).then((x) => { pi = x; });
  assert.equal(a.standDown(), 2, 'stand down: the two waiting are kept');
  assert.deepEqual(kept.map((k) => k.kind), ['x', 'handoff']);
  assert.equal((await third).e?.name, 'Unanswered');
  await flush();
  assert.equal(pi, null, "pi's turn never comes: nothing is shown");
  onTimeout?.();
  assert.equal((await onScreen).e?.name, 'Unanswered');
  await flush();
  assert.equal(asks.length, 3, 'when the one on screen closes, nothing else is shown');
  assert.equal(a.open(), false);
}

// ---- sidekick.mjs joins them so
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /more: \(n\) => ui\(\{ kind: 'ask_more', n \}\)/, 'the count goes to the page');
  assert.match(side, /keep: \(k\) => flow\.keep\(k\)/, 'stand down keeps the questions still waiting');
  assert.match(side, /if \(!inLine && to === ui\) answers\.cover\(true\);/, 'something of his own on the page takes the question off the screen');
  assert.match(side, /const kept = answers\.standDown\(\) \+ flow\.standDown\(\);/, 'stand down: the waiting ones first');
  assert.match(side, /turn: \(signal, kept\) => answers\.turn\(signal, kept\), hidden: \(\) => answers\.covered\(\),/, "pi's Send bubble takes its turn, and hears nothing while off the screen");
  assert.match(side, /ask: \(opts, signal\) => ask\(\{ \.\.\.opts, inLine: true \}, signal\)/);
}

console.log('two questions at once, first come, first served (MINI-1, M2): passed');
