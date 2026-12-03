// Feature 21, part b: Mission Control's page (showcase/mission/mission.js) run without a screen, with a small stand-in
// for the document and the shell. It checks what reaches the sidecar: the page asked for on opening and on choosing
// one, the controls, Forget only after its yes, and Esc and the close button closing the window.
// Run: node test/mission-page.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { PAGES, buildPage } from '../mission.mjs';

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

assert.deepEqual(sent.shift(), { type: 'mission_open', page: 'overview' }, 'it asks for the Overview when it opens');
const now = new Date(2026, 10, 27, 14, 5).getTime();
const fx = { now, name: 'Jarvis', state: 'At rest', budget: { spoken: 0, perHour: 3 }, facts: [{ id: 'f1', text: 'Figures go out as PDF' }], openItems: [{ id: 'oi-1', text: 'Decide the loss', day: '2026-11-17' }], calendar: { dayStart: '09:00', dayEnd: '18:00' }, blocks: [], approval: { prompt: 'Tidy the imports', mode: 'edit', project: '~/p' } };
const show = (id) => ctx.window.__mission({ kind: 'page', page: buildPage(id, fx) });
for (const id of PAGES) { show(id); assert.match(ids.get('page').textContent, new RegExp(buildPage(id, fx).title)); }
show('overview');
const buttons = () => [...ids.values()].flatMap((n) => n.all((x) => x.tagName === 'button'));
const byText = (t) => buttons().find((b) => b.textContent === t);
// The navigation, in order, the current one marked
assert.deepEqual(ids.get('nav').all((x) => x.tagName === 'button').map((b) => b.textContent), ['Overview', 'Today', 'Privacy', 'Models and voice', 'Pi', 'Memory', 'Tools', 'Safeguards', 'Settings']);
assert.equal(ids.get('nav').all((x) => x.attrs['aria-current'] === 'page')[0].textContent, 'Overview');
byText('Memory').click();
assert.deepEqual(sent.shift(), { type: 'mission_page', page: 'memory' });
show('memory');
// Forget asks first: No sends nothing, Yes sends it with confirmed
byText('Forget').click();
assert.equal(ids.get('confirm').hidden, false); assert.match(ids.get('confirm-q').textContent, /Forget "Figures go out as PDF"\?/);
assert.equal(sent.length, 0, 'nothing sent before the answer');
ids.get('confirm-no').click(); assert.equal(ids.get('confirm').hidden, true); assert.equal(sent.length, 0);
byText('Forget').click(); ids.get('confirm-yes').click();
assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'fact_forget', id: 'f1', confirmed: true });
byText('Dealt with').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'item_dealt', id: 'oi-1' });
byText('Stand down').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'stand_down' });
show('pi'); byText('Send').click(); assert.deepEqual(sent.shift(), { type: 'mission_act', act: 'pi_send' });
// Esc with the question open closes the question only; then Esc closes the window, as does the close button
byText('Stand down'); show('memory'); byText('Forget').click();
for (const f of docListeners.keydown) f({ key: 'Escape' });
assert.equal(ids.get('confirm').hidden, true); assert.equal(invoked.length, 0);
for (const f of docListeners.keydown) f({ key: 'Escape' });
await flush();
assert.deepEqual(invoked.shift(), ['mission_close', { why: 'esc' }]);
ids.get('close').click(); await flush();
assert.deepEqual(invoked.shift(), ['mission_close', { why: 'button' }]);
// Text from the sidecar stays text
ctx.window.__mission({ kind: 'page', page: buildPage('memory', { ...fx, facts: [{ id: 'f2', text: '<img src=x onerror=alert(1)>' }] }) });
assert.ok(ids.get('page').all((x) => x.tagName === 'img').length === 0 && ids.get('page').textContent.includes('<img src=x'), 'shown as text');
console.log('Mission Control page tests: passed');
