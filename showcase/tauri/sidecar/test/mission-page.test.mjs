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
  focus() {}
  click() { for (const f of this.listeners.click ?? []) f({}); }
  getContext() { return new Proxy({}, { get: (t, p) => (p in t ? t[p] : () => {}), set: (t, p, v) => { t[p] = v; return true; } }); }
  all(pred, out = []) { if (pred(this)) out.push(this); for (const c of this.children) c.all?.(pred, out); return out; }
}
const ids = new Map();
const html = fs.readFileSync(new URL('../../../mission/index.html', import.meta.url), 'utf8');
for (const id of [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1])) { const n = new Node_('div'); n.attrs.id = id; if (id === 'confirm') n.hidden = true; ids.set(id, n); }
const docListeners = {};
const sent = [], invoked = [];
const document = {
  createElement: (t) => new Node_(t), createTextNode: (t) => Object.assign(new Node_('#text'), { _text: t }),
  getElementById: (id) => ids.get(id), addEventListener: (t, f) => { (docListeners[t] ??= []).push(f); }, title: '',
};
const invoke = async (cmd, args) => { if (cmd === 'sidecar_send') sent.push(JSON.parse(JSON.stringify(args.msg))); else invoked.push(JSON.parse(JSON.stringify([cmd, args]))); }; // across the VM's realm: plain copies
const ctx = { window: { __TAURI__: { core: { invoke } }, devicePixelRatio: 2 }, document, Node: Node_, navigator: {}, requestAnimationFrame: (f) => f(), console };
ctx.window.document = document;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../../../mission/mission.js', import.meta.url), 'utf8'), ctx);
const flush = () => new Promise((r) => setImmediate(r));
await flush();

assert.deepEqual(sent.shift(), { type: 'mission_open', page: 'now' }, 'it asks for Now when it opens (round 3, item 5)');
const now = new Date(2026, 10, 27, 14, 5).getTime();
const fx = { now, name: 'Jarvis', state: 'At rest', budget: { spoken: 0, perHour: 3 }, facts: Array.from({ length: 7 }, (_, i) => ({ id: `f${i + 1}`, text: i ? `Fact ${i + 1}` : 'Figures go out as PDF' })), openItems: [{ id: 'oi-1', text: 'Decide the loss', day: '2026-11-17' }], calendar: { dayStart: '09:00', dayEnd: '18:00' }, blocks: [], approval: { prompt: 'Tidy the imports', mode: 'edit', project: '~/p' }, pending: [{ brief: 'Shall I move it?', at: now }] };
const show = (id, tab = null) => ctx.window.__mission({ kind: 'page', page: buildPage(id, fx, tab) });
for (const id of PAGES) for (const t of TABS[id].length ? TABS[id] : [null]) { show(id, t); assert.match(ids.get('page').textContent, id === 'now' ? /^Waiting for your send/ : new RegExp(`^${buildPage(id, fx, t).title}`), 'Now opens on its focus card; the others on their title'); }
show('now');
const buttons = () => [...ids.values()].flatMap((n) => n.all((x) => x.tagName === 'button'));
const byText = (t) => buttons().find((b) => b.textContent === t);
const tabButtons = () => ids.get('page').all((x) => x.attrs.role === 'tab');
const key = (k, o = {}) => { for (const f of docListeners.keydown) f({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault() {}, ...o }); };
// The sidebar: five entries in order, each with its key; the current one marked; amber counts for what needs him
const nav = ids.get('nav').all((x) => x.tagName === 'button');
assert.deepEqual(nav.map((b) => b.children.find((c) => c.className === 'nt').textContent), ['Now', 'Day', 'Systems', 'Privacy', 'Settings']);
assert.deepEqual(nav.map((b) => b.children.find((c) => c.className === 'key').textContent), ['⌘1', '⌘2', '⌘3', '⌘4', '⌘5']);
assert.deepEqual(nav.map((b) => b.children.find((c) => c.className === 'count')?.textContent ?? ''), ['', '1', '1', '', ''], 'Day: a question; Systems: the hand-off');
assert.equal(ids.get('nav').all((x) => x.attrs['aria-current'] === 'page')[0].textContent.startsWith('Now'), true);
assert.equal(tabButtons().length, 0, 'Now has no tabs');
// Now: the focus card is the hand-off, with the same two buttons; a link goes to its tab
byText('Send').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'pi_send' });
byText('Choose the model →').click(); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'systems', tab: 'models' }, 'a link only asks for another page');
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
// Round 3, item 5, his corrections: the hand-off card's title line and tags; Waiting's counts as links; Now marked for its
// own layout; a clamped line keeps its whole text (shown in part only on screen)
{
  sent.length = 0;
  ctx.window.__mission({ kind: 'page', page: buildPage('now', { ...fx, approval: { ...fx.approval, sandboxed: true } }) });
  const pg = ids.get('page');
  assert.equal(pg.className, 'now');
  const tags = pg.all((x) => /^htag/.test(x.className ?? ''));
  assert.deepEqual(tags.map((t) => [t.textContent, t.className]), [['Can edit files and run commands', 'htag amber'], ['Sandboxed', 'htag'], ['in ~/p', 'htag']]);
  const head = pg.all((x) => /^headline large clamp$/.test(x.className ?? ''))[0];
  assert.equal(head.textContent, 'Tidy the imports'); assert.equal(head.style.cssText, '-webkit-line-clamp:2');
  assert.ok(pg.all((x) => x.className === 'note inrow').length === 1, 'the hint beside Send and Don\'t send');
  const q = pg.all((x) => x.tagName === 'button' && x.textContent === '1 question →')[0];
  q.click(); assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'day', tab: 'plan' });
  ctx.window.__mission({ kind: 'page', page: buildPage('day', fx, 'plan') });
  assert.equal(ids.get('page').className, '', 'only Now has its own layout');
  ctx.window.__mission({ kind: 'page', page: buildPage('now', { ...fx, approval: { ...fx.approval, mode: 'read' } }) });
  assert.deepEqual(ids.get('page').all((x) => /^htag/.test(x.className ?? '')).map((t) => [t.textContent, t.className])[0], ['Read-only', 'htag'], 'read-only in the quiet colour');
}
console.log('Mission Control page tests: passed');
