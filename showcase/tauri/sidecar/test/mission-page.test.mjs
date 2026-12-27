// Feature 21, part b: Mission Control's page (showcase/mission/mission.js) run without a screen, with a small stand-in
// for the document and the shell. It checks what reaches the sidecar: the page asked for on opening and on choosing
// one, the controls, Forget only after its yes, and Esc and the close button closing the window.
// Run: node test/mission-page.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { PAGES, TABS, buildPage } from '../mission.mjs';

class Node_ {
  constructor(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this.listeners = {}; this._text = ''; this.hidden = false; this.style = { cssText: '' }; this.classList = { contains: (c) => (this.className ?? '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'id') ids.set(v, this); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(t, f) { (this.listeners[t] ??= []).push(f); }
  append(...k) { for (const c of k) this.children.push(typeof c === 'string' ? Object.assign(new Node_('#text'), { _text: c }) : c); }
  replaceChildren(...k) { this.children = []; this.append(...k.filter((x) => x != null)); }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  focus() { focused = this; }
  click() { for (const f of this.listeners.click ?? []) f({}); }
  getContext() { return new Proxy({}, { get: (t, p) => (p in t ? t[p] : () => {}), set: (t, p, v) => { t[p] = v; return true; } }); }
  all(pred, out = []) { if (pred(this)) out.push(this); for (const c of this.children) c.all?.(pred, out); return out; }
}
const ids = new Map();
let focused = null;
const html = fs.readFileSync(new URL('../../../mission/index.html', import.meta.url), 'utf8');
for (const id of [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1])) { const n = new Node_('div'); n.attrs.id = id; if (id === 'confirm') n.hidden = true; ids.set(id, n); }
const docListeners = {};
const sent = [], invoked = [];
const document = {
  createElement: (t) => new Node_(t), createTextNode: (t) => Object.assign(new Node_('#text'), { _text: t }),
  getElementById: (id) => ids.get(id), addEventListener: (t, f) => { (docListeners[t] ??= []).push(f); }, title: '',
};
const invoke = async (cmd, args) => { if (cmd === 'sidecar_send') sent.push(JSON.parse(JSON.stringify(args.msg))); else invoked.push(JSON.parse(JSON.stringify([cmd, args]))); }; // across the VM's realm: plain copies
let clock = 0; // each look at it is a second later: nothing here is pressed too soon (test/early-press.test.mjs has that)
const ctx = { window: { __TAURI__: { core: { invoke } }, devicePixelRatio: 2 }, document, Node: Node_, navigator: {}, requestAnimationFrame: (f) => f(), performance: { now: () => (clock += 1000) }, console };
ctx.window.document = document;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../../../mission/mission.js', import.meta.url), 'utf8'), ctx);
const flush = () => new Promise((r) => setImmediate(r));
await flush();

assert.deepEqual(sent.shift(), { type: 'mission_open', page: 'now' }, 'it asks for Now when it opens (round 3, item 5)');
const now = new Date(2026, 10, 27, 14, 5).getTime();
const fx = { now, name: 'Jarvis', state: 'At rest', budget: { spoken: 0, perHour: 3 }, facts: Array.from({ length: 7 }, (_, i) => ({ id: `f${i + 1}`, text: i ? `Fact ${i + 1}` : 'Figures go out as PDF' })), openItems: [{ id: 'oi-1', text: 'Decide the loss', day: '2026-11-17' }], calendar: { dayStart: '09:00', dayEnd: '18:00' }, blocks: [], approval: { prompt: 'Tidy the imports', mode: 'edit', project: '~/p' }, pending: [{ brief: 'Shall I move it?', at: now }] };
const show = (id, tab = null) => ctx.window.__mission({ kind: 'page', page: buildPage(id, fx, tab) });
for (const id of PAGES) for (const t of TABS[id].length ? TABS[id] : [null]) {
  show(id, t);
  const pg = ids.get('page'), first = pg.children[0];
  if (id === 'now') { assert.equal(first.className, 'card'); assert.equal(first.attrs['aria-label'], 'This hour, side by side'); assert.equal(ids.get('tabs').hidden, true, 'Now has no tabs'); }
  else { const b = buildPage(id, fx, t); assert.equal(ids.get('tabs').hidden, false); assert.ok(first.className === (b.lead ? 'lead' : 'cols'), 'the page heading goes: the bar names the group'); }
}
show('now');
const buttons = () => [...ids.values()].flatMap((n) => n.all((x) => x.tagName === 'button'));
const byText = (t) => buttons().find((b) => b.textContent === t);
const tabButtons = () => ids.get('tabs').all((x) => x.attrs.role === 'tab');
const key = (k, o = {}) => { for (const f of docListeners.keydown) f({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault() {}, ...o }); };
// The top bar: five entries in order, each with its key; the current one marked; amber counts for what needs him
const nav = ids.get('nav').all((x) => x.tagName === 'button');
assert.deepEqual(nav.map((b) => b.children.find((c) => c.className === 'nt').textContent), ['Now', 'Day', 'Systems', 'Privacy', 'Settings'], 'the words stay "Systems": the capitals are style only');
assert.deepEqual(nav.map((b) => [b.attrs.title, b.attrs['aria-keyshortcuts']]), [['Now · ⌘1', 'Meta+1'], ['Day · ⌘2', 'Meta+2'], ['Systems · ⌘3', 'Meta+3'], ['Privacy · ⌘4', 'Meta+4'], ['Settings · ⌘5', 'Meta+5']]);
assert.equal(ids.get('when').textContent, 'Fri 27 Nov · 14:05 · unasked 0 of 3'); assert.equal(ids.get('when').attrs.title, 'Friday 27 November · 14:05 · Unasked 0 of 3 this hour');
assert.deepEqual(nav.map((b) => b.children.find((c) => c.className === 'count')?.textContent ?? ''), ['', '1', '1', '', ''], 'Day: a question; Systems: the hand-off');
assert.equal(ids.get('nav').all((x) => x.attrs['aria-current'] === 'page')[0].textContent.startsWith('Now'), true);
assert.equal(tabButtons().length, 0, 'Now has no tabs');
// Now: Jarvis's half holds the hand-off, with the same two buttons; a link goes to its tab
byText('Send').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'pi_send' });
byText('Choose →').click(); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'systems', tab: 'models' }, 'a link only asks for another page');
show('systems', 'models');
assert.deepEqual(tabButtons().map((b) => [b.textContent, b.attrs['aria-selected']]), [['Models', 'true'], ['Voice and hearing', 'false'], ['Pi1 waiting', 'false'], ['Tools', 'false'], ['This Mac', 'false']]);
// The arrows move between tabs; ⌘1 to ⌘5 between entries, each back on the tab it was left on while the window is open
key('ArrowRight'); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'systems', tab: 'voice' }); show('systems', 'voice');
key('ArrowLeft'); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'systems', tab: 'models' }); show('systems', 'models');
key('ArrowLeft'); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'systems', tab: 'mac' }, 'round the row'); show('systems', 'mac');
key('2', { metaKey: true }); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'day', tab: 'remembered' }, 'Day, on the tab last shown in it'); show('day', 'plan');
tabButtons().find((b) => b.textContent.startsWith('Remembered')).click(); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'day', tab: 'remembered' }); show('day', 'remembered');
key('3', { metaKey: true }); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'systems', tab: 'mac' }, 'Systems, on the tab it was left on'); show('systems', 'mac');
key('5', { metaKey: true }); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'settings', tab: 'about' }); show('settings', 'about');
key('2', { ctrlKey: true }); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'day', tab: 'remembered' }, 'and Day on its own');
show('day', 'remembered');
key('2', { metaKey: true }); assert.equal(sent.length, 0, 'the page shown is not asked for again');
key('9', { metaKey: true }); key('ArrowDown'); key('1', { metaKey: true, shiftKey: true }); assert.equal(sent.length, 0, 'other keys do nothing');
// A fold-out: the facts past the first five, each with its Forget
const more = ids.get('page').all((x) => x.tagName === 'details' && x.className === 'more');
assert.equal(more.length, 1); assert.match(more[0].textContent, /^2 more/); assert.equal(more[0].all((x) => x.tagName === 'button' && x.textContent === 'Forget').length, 2);
// Forget asks first: No sends nothing, Yes sends it with confirmed
byText('Forget').click();
assert.equal(ids.get('confirm').hidden, false); assert.match(ids.get('confirm-q').textContent, /Forget "Figures go out as PDF"\?/);
assert.equal(sent.length, 0, 'nothing sent before the answer');
key('ArrowRight'); key('3', { metaKey: true }); assert.equal(sent.length, 0, 'no page change while the question is open');
ids.get('confirm-no').click(); assert.equal(ids.get('confirm').hidden, true); assert.equal(sent.length, 0);
byText('Forget').click(); ids.get('confirm-yes').click();
assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'fact_forget', id: 'f1', confirmed: true });
show('day', 'items');
byText('Dealt with').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'item_dealt', id: 'oi-1' });
byText('Stand down').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'stand_down' });
show('systems', 'pi'); byText('Send').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'pi_send' });
// Esc with the question open closes the question only; then Esc closes the window, as does the close button
byText('Stand down'); show('day', 'remembered'); byText('Forget').click();
for (const f of docListeners.keydown) f({ key: 'Escape' });
assert.equal(ids.get('confirm').hidden, true); assert.equal(invoked.length, 0);
for (const f of docListeners.keydown) f({ key: 'Escape' });
await flush();
assert.deepEqual(invoked.shift(), ['mission_close', { why: 'esc' }]);
ids.get('close').click(); await flush();
assert.deepEqual(invoked.shift(), ['mission_close', { why: 'button' }]);
// Text from the sidecar stays text
ctx.window.__mission({ kind: 'page', page: buildPage('day', { ...fx, facts: [{ id: 'f2', text: '<img src=x onerror=alert(1)>' }] }, 'remembered') });
assert.ok(ids.get('page').all((x) => x.tagName === 'img').length === 0 && ids.get('page').textContent.includes('<img src=x'), 'shown as text');
// The new look: Jarvis's half with the hand-off's title line, tags and whole prompt; Now marked for its own layout; a
// clamped line keeps its whole text (shown in part only on screen); the tracks, each mark saying what it is (addition b)
{
  sent.length = 0;
  const T = (h, m) => new Date(2026, 10, 27, h, m).getTime();
  const track = { done: [{ at: T(9, 1), kind: 'handover', words: 'handover written' }, { at: T(13, 50), kind: 'answered', words: 'answered you' }], coming: [{ at: T(16, 55), kind: 'layingOut', text: 'laying out a private block', long: '' }], line: '09:01 handover written · 13:50 answered you · next 16:55 laying out a private block' };
  const blocks = [{ start: T(14, 0), end: T(15, 30), title: 'Retrain on plate 4' }, { start: T(17, 0), end: T(17, 30), title: '[private]' }];
  ctx.window.__mission({ kind: 'page', page: buildPage('now', { ...fx, blocks, track, approval: { ...fx.approval, sandboxed: true } }) });
  const pg = ids.get('page');
  assert.equal(pg.className, 'now');
  const jv = pg.all((x) => /^half jarvis/.test(x.className ?? ''))[0];
  assert.equal(jv.className, 'half jarvis amber'); assert.equal(jv.attrs['aria-label'], 'Waiting for your send');
  assert.deepEqual(jv.all((x) => x.className === 'tags')[0].children.map((t) => [t.textContent, t.className]), [['Can edit files and run commands', 'amber'], ['Sandboxed', ''], ['in ~/p', '']]);
  const head = jv.all((x) => x.className === 'title clamp')[0];
  assert.equal(head.textContent, 'Tidy the imports'); assert.equal(head.style.cssText, '-webkit-line-clamp:2');
  const prompt = jv.all((x) => x.tagName === 'pre')[0]; assert.equal(prompt.attrs.tabindex, '0', 'the prompt\'s box takes focus, so it scrolls by the keys'); assert.equal(prompt.textContent, 'Tidy the imports');
  assert.equal(jv.all((x) => x.className === 'hint')[0].textContent, 'or say “send”', 'the hint beside Send and Don\'t send');
  assert.equal(jv.all((x) => x.tagName === 'button' && x.textContent === 'Send')[0].className, 'btn fill');
  // the tracks: his blocks named (a private one as "Private"), the marks one Tab stop, the arrows between them
  const you = pg.all((x) => x.className === 'lane you')[0];
  assert.deepEqual(you.all((x) => /^blk /.test(x.className ?? '')).map((b) => [b.className, b.textContent, b.attrs.title]), [['blk cur', 'Retrain on plate 4', '14:00 to 15:30 Retrain on plate 4'], ['blk later', 'Private', '17:00 to 17:30 Private']]);
  const lane = pg.all((x) => x.className === 'lane jv')[0];
  const marks = lane.children.filter((x) => /^mark/.test(x.className ?? ''));
  assert.deepEqual(marks.map((m) => [m.className, m.attrs['data-tip'], m.attrs['aria-label'], m.attrs.role, m.attrs.tabindex]), [
    ['mark l', '09:01 handover written', '09:01 handover written', 'img', '0'],
    ['mark', '13:50 answered you', '13:50 answered you', 'img', '-1'],
    ['mark coming', '16:55 laying out a private block, planned', '16:55 laying out a private block, planned', 'img', '-1'],
  ], 'each mark says what it is, on hover (data-tip, drawn by the stylesheet) and to a screen reader; one Tab stop');
  const press = (k, target) => { const e = { key: k, target, currentTarget: lane, preventDefault() {}, stopPropagation() { this.stopped = true; } }; for (const f of lane.listeners.keydown) f(e); return e; };
  let e = press('ArrowRight', marks[0]); assert.equal(focused, marks[1]); assert.ok(e.stopped, 'the arrows stay with the marks'); assert.deepEqual(marks.map((m) => m.attrs.tabindex), ['-1', '0', '-1']);
  press('End', marks[1]); assert.equal(focused, marks[2]); press('ArrowRight', marks[2]); assert.equal(focused, marks[2], 'no further than the last');
  press('Home', marks[2]); assert.equal(focused, marks[0]); press('ArrowLeft', marks[0]); assert.equal(focused, marks[0]);
  for (const f of docListeners.keydown) f({ key: 'ArrowRight', target: marks[0], metaKey: false, ctrlKey: false, altKey: false, preventDefault() {} });
  assert.equal(sent.length, 0, 'an arrow on a mark changes no tab');
  assert.equal(pg.all((x) => x.className === 'trackline')[0].textContent, track.line);
  // the tiles' links only change the page; the hand-off waits under Systems → Pi
  pg.all((x) => x.tagName === 'button' && x.textContent === 'Pi →')[0]?.click() ?? pg.all((x) => x.tagName === 'button' && x.textContent === 'Day →')[0].click();
  assert.equal(sent.shift().type, 'mission_page');
  ctx.window.__mission({ kind: 'page', page: buildPage('day', fx, 'plan') });
  assert.equal(ids.get('page').className, 'page', 'only Now has its own layout');
  ctx.window.__mission({ kind: 'page', page: buildPage('now', { ...fx, approval: { ...fx.approval, mode: 'read' } }) });
  assert.ok(ids.get('page').all((x) => x.tagName === 'span' && x.textContent === 'Read-only' && x.className === '').length === 1, 'read-only in the quiet colour');
  // stood down: the words in the bar in place of the button
  ctx.window.__mission({ kind: 'page', page: buildPage('now', { ...fx, stood: true }) });
  assert.equal(ids.get('stand').textContent, 'Stood down'); assert.equal(ids.get('stand').all((x) => x.tagName === 'button').length, 0);
}
// Every control on every page is a real button (no links or clickable boxes)
for (const id of PAGES) for (const t of TABS[id].length ? TABS[id] : [null]) {
  show(id, t);
  const clickable = [...ids.values()].flatMap((n) => n.all((x) => (x.listeners.click ?? []).length > 0));
  assert.ok(clickable.every((x) => x.tagName === 'button' || new RegExp(`<button [^>]*id="${x.attrs.id}"`).test(html)), `${id}/${t}: every control a button`);
  assert.equal(ids.get('page').all((x) => x.tagName === 'a').length, 0);
}
console.log('Mission Control page tests: passed');
