// Feature 21, part b: pi's Send bubble in the artboard's layout (roamies-design/project/InstrumentSend.dc.html).
// The same question as before, with the same buttons, keys and spoken answers (host.js's ask): only how it looks
// changes. A header with "For pi" and the countdown as ten ticks; the question; what the hand-off may do (amber when
// it can edit) and whether pi is sandboxed; where it works; the prompt in monospace; Send and Don't send; how to
// answer, or what was just heard. Built from text nodes only. The overlay is click-through, so the host asks
// Roamie.sendCardHit(x, y) whether the cursor is over it.
// API: Roamie.sendCard.open(card, { labels, onChoose, timer, near }) → { close, focus, select, set, placeholder, waiting, closed }
(() => {
  const R = window.Roamie;
  const css = `
.sc { --bg: #06090F; --panel: #0B1118; --ink: #F2F7FB; --ink-2: #E3ECF3; --ink-3: #C9D6E0; --ink-4: #B4C2CE; --accent: #62D5F8;
  --amber: #F7C078; --grey: #6B7B88; --tick-off: #3A444D; --line: #39434C; --ease: cubic-bezier(.2, .8, .2, 1);
  --sans: -apple-system, system-ui, "Segoe UI", sans-serif; --mono: ui-monospace, "SF Mono", Menlo, monospace;
  position: fixed; z-index: 6; width: 540px; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 20px 22px 22px;
  display: flex; flex-direction: column; gap: 14px; background: var(--bg); border: 1px solid var(--line); color: var(--ink);
  font: 400 14px/1.5 var(--sans); box-shadow: 0 8px 22px rgba(0, 0, 0, .45); pointer-events: auto; cursor: default;
  opacity: 0; transform: translateY(6px); transition: opacity .16s var(--ease), transform .16s var(--ease); }
.sc.on { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { .sc { transition: none; transform: none; } }
.sc-c { position: absolute; width: 14px; height: 14px; border: 0 solid var(--accent); pointer-events: none; }
.sc-c.tl { top: -1px; left: -1px; border-top-width: 2px; border-left-width: 2px; }
.sc-c.tr { top: -1px; right: -1px; border-top-width: 2px; border-right-width: 2px; }
.sc-c.bl { bottom: -1px; left: -1px; border-bottom-width: 2px; border-left-width: 2px; }
.sc-c.br { bottom: -1px; right: -1px; border-bottom-width: 2px; border-right-width: 2px; }
.sc-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sc-for { font: 400 12px/1.3 var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--ink-3); }
.sc-time { display: flex; align-items: center; gap: 10px; }
.sc-ticks { display: flex; gap: 4px; }
.sc-ticks span { width: 3px; height: 12px; background: var(--accent); }
.sc-ticks span.off { background: var(--tick-off); }
.sc-left { font: 400 12px/1.3 var(--mono); color: var(--ink-3); font-variant-numeric: tabular-nums; }
.sc-q { margin: 0; font: 600 20px/1.3 var(--sans); }
.sc-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.sc-tag { font: 400 12px/1.3 var(--mono); letter-spacing: .04em; padding: 5px 9px; border: 1px solid var(--accent); color: var(--accent); }
.sc-tag.amber { border-color: var(--amber); color: var(--amber); }
.sc-where { margin: 0; font: 400 13px/1.4 var(--mono); color: var(--ink-4); overflow-wrap: anywhere; }
.sc-note { margin: 0; font: 400 13px/1.45 var(--sans); color: var(--ink-4); }
.sc-note.amber { color: var(--amber); }
.sc-prompt { margin: 0; padding: 12px 14px; background: var(--panel); border-left: 2px solid var(--accent); font: 400 14px/1.55 var(--mono);
  color: var(--ink-2); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 38vh; overflow-y: auto; scrollbar-width: thin; }
.sc-buttons { display: flex; gap: 10px; }
.sc-b { min-height: 44px; padding: 0 22px; border-radius: 2px; font: 600 15px var(--sans); cursor: pointer; border: 0; background: var(--accent); color: #04121C; }
.sc-b.no { padding: 0 18px; border: 1px solid var(--grey); background: transparent; color: var(--ink); font-weight: 500; }
.sc-b.sel, .sc-b:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.sc-hint { margin: 0; font-size: 13px; line-height: 1.5; color: var(--ink-4); }
.sc-hint.heard { font-family: var(--mono); color: var(--ink-3); }
.sc-wait { margin: 0; font-size: 13px; line-height: 1.5; color: var(--ink-4); }
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const TICKS = 10;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; };
  let card = null, timerId = 0;

  const bounds = () => { const S = R.safe ?? { top: 0, right: 0, bottom: 0, left: 0 }; return { l: S.left + 12, t: S.top + 12, r: innerWidth - S.right - 12, b: innerHeight - S.bottom - 12 }; };
  /** Above the orb when there is room (as on the artboard), else beside it; always fully on screen. */
  function place(node, near) {
    const B = bounds(), w = node.offsetWidth, h = node.offsetHeight;
    const o = near?.buddy ?? (near?.cursor ? { x: near.cursor[0], y: near.cursor[1], r: 0 } : { x: B.l + w / 2, y: B.b, r: 0 });
    let x = o.x - (o.r || 0), y = o.y - (o.r || 0) - 14 - h;
    if (y < B.t) { x = o.x + (o.r || 0) + 14; y = o.y - h / 2; if (x + w > B.r) x = o.x - (o.r || 0) - 14 - w; }
    node.style.left = `${Math.round(Math.max(B.l, Math.min(x, B.r - w)))}px`;
    node.style.top = `${Math.round(Math.max(B.t, Math.min(y, B.b - h)))}px`;
  }

  function close() {
    clearInterval(timerId); timerId = 0;
    if (!card) return;
    const node = card.node;
    card.done = true; card = null;
    node.classList.remove('on');
    setTimeout(() => node.remove(), 200);
  }

  function open(info = {}, { labels = ['Send', "Don't send"], onChoose = () => {}, timer = () => null, near = null } = {}) {
    close();
    const node = el('section', 'sc');
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-label', 'Send this to pi?');
    for (const c of ['tl', 'tr', 'bl', 'br']) { const s = el('span', `sc-c ${c}`); s.setAttribute('aria-hidden', 'true'); node.append(s); }
    const head = el('div', 'sc-head');
    head.append(el('span', 'sc-for', info.followUp ? 'For pi · continues the last task' : 'For pi'));
    const time = el('div', 'sc-time');
    const ticks = el('div', 'sc-ticks'); ticks.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < TICKS; i++) ticks.append(el('span'));
    const left = el('span', 'sc-left');
    left.setAttribute('aria-live', 'off');
    time.append(ticks, left);
    head.append(time);
    node.append(head, el('p', 'sc-q', 'Send this to pi?'));
    const tags = el('div', 'sc-tags');
    tags.append(info.canEdit ? el('span', 'sc-tag amber', 'Can edit files and run commands') : el('span', 'sc-tag', 'Read only'));
    if (info.sandboxed === true) tags.append(el('span', 'sc-tag', 'Sandboxed'));
    else if (info.sandboxed === false) tags.append(el('span', 'sc-tag amber', 'Not sandboxed'));
    node.append(tags);
    if (info.where) node.append(el('p', 'sc-where', `in ${info.where}`));
    for (const n of Array.isArray(info.notes) ? info.notes : []) {
      if (/^Sandboxed: /.test(n)) continue; // the tag says it
      node.append(el('p', `sc-note${/^⚠/.test(n) ? ' amber' : ''}`, n));
    }
    node.append(el('p', 'sc-prompt', info.prompt ?? ''));
    const row = el('div', 'sc-buttons');
    const buttons = labels.slice(0, 2).map((l, i) => {
      const b = el('button', `sc-b${i ? ' no' : ''}`, l);
      b.type = 'button';
      b.addEventListener('click', () => { if (card?.node === node) onChoose(i); });
      row.append(b);
      return b;
    });
    node.append(row);
    const hint = el('p', 'sc-hint', 'Say send or no, or click.');
    node.append(hint);
    const wait = el('p', 'sc-wait', ''); // MINI-1, M2: how many questions wait behind this one
    wait.hidden = true;
    node.append(wait);
    document.body.append(node);
    const me = { node, buttons, hint, done: false };
    card = me;
    place(node, near);
    requestAnimationFrame(() => node.classList.add('on'));

    // The countdown: the answer window's seconds (or the read-only countdown), as ten ticks and a number. None when
    // nothing is counting (a hand-off that can edit, with no answer window open, waits for a click).
    const paint = () => {
      const t = timer();
      const on = !!(t && t.total > 0 && t.left > 0);
      time.hidden = !on;
      if (!on) return;
      const lit = Math.max(0, Math.min(TICKS, Math.ceil((t.left / t.total) * TICKS)));
      [...ticks.children].forEach((s, i) => s.classList.toggle('off', i >= lit));
      const s = Math.ceil(t.left / 1000);
      left.textContent = t.auto ? `sends in ${s} s` : `${s} s to answer`;
    };
    paint();
    timerId = setInterval(paint, 250);

    return {
      close() { if (card === me) close(); },
      focus() { return this; },
      // The keyboard's highlighted button (host.js: Tab, arrows), -1 for none.
      select(i) { buttons.forEach((b, j) => b.classList.toggle('sel', j === i)); return this; },
      set() { return this; },
      // What was just heard, shown in place of how to answer (until the next thing said).
      placeholder(_text, heard) { if (heard) { hint.textContent = heard; hint.classList.add('heard'); } return this; },
      waiting(line) { wait.textContent = line; wait.hidden = !line; return this; },
      get closed() { return me.done; },
    };
  }

  R.sendCard = { open, close, get isOpen() { return !!card; } };
  R.sendCardHit = (x, y) => {
    if (!card) return false;
    const r = card.node.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  R.sendCardRect = () => {
    if (!card) return null;
    const r = card.node.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height];
  };
})();
