// Feature 21, part b: pi's Send bubble in the artboard's layout (showcase/roamies/send-card.js), run with a small
// stand-in document. What it shows (the parts, as text only), the countdown's ten ticks, the buttons and keys giving
// the same answers, what was heard, where it sits, and that it goes when closed. And the sidecar's side: pi's Send
// question carries the parts (pi.mjs), and the overlay uses the card only for that question. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class Node_ {
  constructor(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this.listeners = {}; this._text = ''; this.hidden = false; this.style = {}; this.className = ''; this.parent = null; this.removed = false; this.type = '';
    const self = this;
    this.classList = { add: (c) => { if (!self.has(c)) self.className = `${self.className} ${c}`.trim(); }, remove: (c) => { self.className = self.className.split(' ').filter((x) => x !== c).join(' '); }, toggle: (c, on) => (on ? self.classList.add(c) : self.classList.remove(c)), contains: (c) => self.has(c) }; }
  has(c) { return this.className.split(' ').includes(c); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addEventListener(t, f) { (this.listeners[t] ??= []).push(f); }
  append(...k) { for (const c of k) { c.parent = this; this.children.push(c); } }
  remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  get offsetWidth() { return 540; }
  get offsetHeight() { return 300; }
  getBoundingClientRect() { const l = parseFloat(this.style.left) || 0, t = parseFloat(this.style.top) || 0; return { left: l, top: t, right: l + 540, bottom: t + 300, width: 540, height: 300 }; }
  click() { for (const f of this.listeners.click ?? []) f({}); }
  all(pred, out = []) { if (pred(this)) out.push(this); for (const c of this.children) c.all(pred, out); return out; }
}
const body = new Node_('body'), head = new Node_('head');
const timers = new Map(); let tid = 0, clock = 1000;
const ctx = {
  document: { createElement: (t) => new Node_(t), body, head },
  innerWidth: 1440, innerHeight: 900,
  requestAnimationFrame: (f) => f(), setTimeout: (f) => { f(); return 0; }, setInterval: (f, ms) => { timers.set(++tid, f); return tid; }, clearInterval: (id) => timers.delete(id),
  performance: { now: () => clock }, console,
};
ctx.window = ctx; ctx.window.Roamie = { safe: { top: 33, left: 0, bottom: 80, right: 0 } };
vm.createContext(ctx);
const src = fs.readFileSync(new URL('../../../roamies/send-card.js', import.meta.url), 'utf8');
vm.runInContext(src, ctx);
const R = ctx.window.Roamie;
const tick = () => { for (const f of timers.values()) f(); };
const card = () => body.children.find((c) => c.has('sc') && !c.removed);
const byClass = (c) => card().all((n) => n.has(c));
const text = (c) => byClass(c).map((n) => n.textContent);

// ---- what it shows: an edit hand-off, sandboxed, with a warning; its countdown from the answer window
let chosen = [];
let left = 9000;
const info = { canEdit: true, sandboxed: true, where: '~/Documents/roamies-pi/workspace', prompt: 'Create a file called flow.txt containing the word hello. Do nothing else. <b>not bold</b>', followUp: false,
  notes: ['Undo snapshot taken.', 'Sandboxed: pi can read 3 folders and write only in this project.', '⚠ pi isn\'t masked: 1 word on your masking list is in this prompt.'], auto: 0 };
const h = R.sendCard.open(info, { labels: ['Send', "Don't send"], onChoose: (i) => chosen.push(i), timer: () => ({ total: 10_000, left }), near: { cursor: [300, 700], buddy: { x: 117.6, y: 726.9, r: 49 } } });
assert.ok(card() && card().has('on'), 'open');
assert.deepEqual(text('sc-for'), ['For pi']);
assert.deepEqual(text('sc-q'), ['Send this to pi?']);
assert.deepEqual(byClass('sc-tag').map((n) => [n.textContent, n.has('amber')]), [['Can edit files and run commands', true], ['Sandboxed', false]], 'can edit in amber; sandboxed in the accent');
assert.deepEqual(text('sc-where'), ['in ~/Documents/roamies-pi/workspace']);
assert.deepEqual(byClass('sc-note').map((n) => [n.textContent, n.has('amber')]), [['Undo snapshot taken.', false], ['⚠ pi isn\'t masked: 1 word on your masking list is in this prompt.', true]], 'the notes, warnings in amber; the sandbox line is the tag');
assert.equal(text('sc-prompt')[0], info.prompt, 'the prompt as text: markup stays as written');
assert.ok(!card().all((n) => n.tagName === 'b').length, 'no element made from the text');
assert.deepEqual(card().all((n) => n.tagName === 'button').map((b) => [b.textContent, b.has('no'), b.type]), [['Send', false, 'button'], ["Don't send", true, 'button']]);
assert.deepEqual(text('sc-hint'), ['Say send or no, or click.']);
assert.equal(byClass('sc-c').length, 4, 'the four corner marks');
// the countdown: ten ticks, lit for the time left, and the seconds
const lit = () => byClass('sc-ticks')[0].children.filter((s) => !s.has('off')).length;
assert.equal(byClass('sc-ticks')[0].children.length, 10);
assert.equal(lit(), 9); assert.deepEqual(text('sc-left'), ['9 s to answer']);
left = 4200; tick(); assert.equal(lit(), 5); assert.deepEqual(text('sc-left'), ['5 s to answer']);
left = 0; tick(); assert.equal(byClass('sc-time')[0].hidden, true, 'over: no countdown shown');
// where it sits: above the orb, its left edge at the orb's, whole on the screen
const r = card().getBoundingClientRect();
assert.deepEqual([r.left, r.top], [Math.round(117.6 - 49), Math.round(726.9 - 49 - 14 - 300)]);
assert.ok(R.sendCardHit(r.left + 10, r.top + 10) && !R.sendCardHit(r.left - 5, r.top), 'its own click area');
assert.deepEqual(JSON.parse(JSON.stringify(R.sendCardRect())), [r.left, r.top, 540, 300]);
// keys (host.js: Tab, arrows) highlight a button; what was heard replaces the hint
h.select(1); assert.deepEqual(card().all((n) => n.tagName === 'button').map((b) => b.has('sel')), [false, true]);
h.placeholder('Send to pi?…\nHeard "maybe later": say send or no.', 'Heard "maybe later": say send or no.');
assert.deepEqual(text('sc-hint'), ['Heard "maybe later": say send or no.']); assert.ok(byClass('sc-hint')[0].has('heard'));
// the buttons: the first sends, the other doesn't (judged by place, never by label)
card().all((n) => n.tagName === 'button')[1].click(); card().all((n) => n.tagName === 'button')[0].click();
assert.deepEqual(chosen, [1, 0]);
h.close();
assert.equal(card(), undefined, 'closed: gone'); assert.equal(R.sendCard.isOpen, false); assert.equal(R.sendCardHit(r.left + 10, r.top + 10), false); assert.equal(timers.size, 0, 'its timer stopped');
assert.equal(h.closed, true);

// ---- read only, not sandboxed, a follow-up, the read-only countdown; near the top of the screen: beside the orb
chosen = [];
R.sendCard.open({ canEdit: false, sandboxed: false, where: '~/x', prompt: 'Read notes.md', followUp: true, notes: ['⚠ Sandbox is off: pi is not confined.'], auto: 5 },
  { labels: ['Send now', "Don't send"], onChoose: (i) => chosen.push(i), timer: () => ({ auto: true, total: 5000, left: 3100 }), near: { buddy: { x: 117.6, y: 150.6, r: 49 } } });
assert.deepEqual(text('sc-for'), ['For pi · continues the last task']);
assert.deepEqual(byClass('sc-tag').map((n) => [n.textContent, n.has('amber')]), [['Read only', false], ['Not sandboxed', true]]);
assert.deepEqual(text('sc-left'), ['sends in 4 s']);
assert.deepEqual(card().all((n) => n.tagName === 'button').map((b) => b.textContent), ['Send now', "Don't send"]);
{ const q = card().getBoundingClientRect(); assert.ok(q.left >= 117.6 + 49 && q.top >= 33 + 12 && q.bottom <= 900 - 80 - 12, 'beside the orb, on the screen'); }
// a second card replaces the first; a click on a closed card does nothing
const old = card(); R.sendCard.open(info, { onChoose: (i) => chosen.push(`new ${i}`), timer: () => null });
assert.ok(old.removed); old.all((n) => n.tagName === 'button')[0].click(); assert.deepEqual(chosen, [], 'the old card\'s buttons do nothing');
assert.equal(byClass('sc-time')[0].hidden, true, 'nothing counting: no countdown');
R.sendCard.close();

// ---- the sidecar: pi's Send question carries the parts; the overlay uses the card only for it
{
  const pi = fs.readFileSync(new URL('../pi.mjs', import.meta.url), 'utf8'), host = fs.readFileSync(new URL('../../../roamies/host.js', import.meta.url), 'utf8');
  assert.match(pi, /const card = \{ canEdit: mode === 'edit', sandboxed: sandboxed === null \? null : !!sandboxed, where, prompt: body, followUp: !!followUp, notes: notes\.map\(String\), auto \};\n(?:\s*\/\/[^\n]*\n)*\s*let shown = [^\n]*\n\s*const drawn = [^\n]*\n\s*const clicked = ask\(\{ placeholder: `\$\{head\}\\n\\n\$\{body\}`, choices: buttons, send: card, \.\.\.\(editYes \? \{ onShown: \(\) => shown\(\) \} : \{\}\) \}, signals\)/, 'the same question and buttons, with its parts');
  assert.match(pi, /sandboxed: settings\.sandbox \? !!box : false, yesByVoice: settings\.editYesByVoice === true, listed \}/, 'sandboxed: only when the sandbox was applied');
  assert.match(host, /const sendCard = choices && m\.send && typeof m\.send === 'object' && Roamie\.sendCard \? m\.send : null;/);
  assert.match(host, /\? Roamie\.sendCard\.open\(sendCard, \{ labels: choices, onChoose: \(i\) => finishAsk\(pick\(i\)\), timer, near: near\(\) \}\)\n\s*: a\.prompt\(/, 'the same answers as the bubble\'s buttons');
  assert.match(host, /ask\.h\.placeholder\?\.\(m\.text, m\.heard\)/);
  assert.match(fs.readFileSync(new URL('../../../desktop.html', import.meta.url), 'utf8'), /<script src="roamies\/agent-panel\.js"><\/script>\n<script src="roamies\/send-card\.js"><\/script>/);
  const core = fs.readFileSync(new URL('../../../roamies/core.js', import.meta.url), 'utf8');
  assert.equal((core.match(/!!R\.sendCardHit\?\.\(x, y\)/g) ?? []).length, 2, 'clicks reach it through the click-through overlay');
  assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML/, 'text only');
}
console.log('Send card tests: passed');
