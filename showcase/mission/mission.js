// Mission Control's page (feature 21, part b). It shows what the sidecar sends ({ kind: 'page', page }) and sends back
// which page is wanted and the controls pressed. Everything is built with text nodes; nothing here reaches the network
// (the page's Content-Security-Policy allows no connection). Still at rest: it draws only when a page arrives.
(() => {
  'use strict';
  const invoke = window.__TAURI__?.core?.invoke ?? (async () => {});
  const send = (msg) => invoke('sidecar_send', { msg }).catch(() => {});
  const $ = (id) => document.getElementById(id);
  let current = 'overview', last = null, pendingConfirm = null;

  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return e;
  };

  function press(a) {
    if (a.ask) { askFirst(a.ask, () => send({ type: 'mission_act', act: a.act, id: a.id, confirmed: true })); return; }
    send({ type: 'mission_act', act: a.act, ...(a.id ? { id: a.id } : {}) });
  }
  const button = (a) => el('button', { type: 'button', class: `btn${a.tone ? ` ${a.tone}` : ''}${a.small ? ' small' : ''}`, disabled: a.disabled, onclick: () => press(a) }, a.label);

  function askFirst(question, yes) {
    pendingConfirm = yes;
    $('confirm-q').textContent = question;
    $('confirm').hidden = false;
    $('confirm-no').focus();
  }
  const closeConfirm = () => { $('confirm').hidden = true; pendingConfirm = null; };
  $('confirm-yes').addEventListener('click', () => { const f = pendingConfirm; closeConfirm(); f?.(); });
  $('confirm-no').addEventListener('click', closeConfirm);

  function copyButton(text) {
    const note = el('span', { class: 'copied', 'aria-live': 'polite' });
    const b = el('button', { type: 'button', class: 'btn small', onclick: () => { navigator.clipboard?.writeText(text).then(() => { note.textContent = 'Copied'; }, () => { note.textContent = 'Not copied'; }); } }, 'Copy');
    return el('div', { class: 'row' }, b, note);
  }

  function drawDial(canvas, d) {
    const big = canvas.classList.contains('big'), size = big ? 320 : 220, px = window.devicePixelRatio || 1;
    canvas.width = size * px; canvas.height = size * px;
    const c = canvas.getContext('2d'); c.scale(px, px);
    const r = size / 2 - 14, cx = size / 2, cy = size / 2, span = Math.max(1, d.end - d.start);
    const ang = (m) => -Math.PI / 2 + ((m - d.start) / span) * Math.PI * 2;
    c.strokeStyle = '#2A333B'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    for (let h = Math.ceil(d.start / 60) * 60; h <= d.end; h += 60) {
      const a = ang(h); c.strokeStyle = '#6B7B88'; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke();
    }
    if (d.lunch?.[0] != null) { c.strokeStyle = '#39434C'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, r - 14, ang(d.lunch[0]), ang(d.lunch[1])); c.stroke(); }
    for (const b of d.blocks ?? []) {
      c.strokeStyle = b.done ? '#6B7B88' : '#62D5F8'; c.lineWidth = 6;
      c.beginPath(); c.arc(cx, cy, r - 14, ang(Math.max(b.from, d.start)), ang(Math.min(b.to, d.end))); c.stroke();
    }
    if (d.now != null) { const a = ang(d.now); c.strokeStyle = '#F2F7FB'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30)); c.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); c.stroke(); }
    const t = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    c.fillStyle = '#B4C2CE'; c.font = '12px ui-monospace, "SF Mono", monospace'; c.textAlign = 'center';
    c.fillText(`${t(d.start)} to ${t(d.end)}`, cx, cy + 4);
    canvas.setAttribute('aria-label', `The working day, ${t(d.start)} to ${t(d.end)}, ${(d.blocks ?? []).length} blocks${d.now != null ? `, now ${t(d.now)}` : ''}`);
  }

  function panel(p) {
    if (!p) return null;
    const box = el('section', { class: `panel${p.tone === 'amber' ? ' amber' : ''}` });
    box.append(el('h2', {}, p.title ?? '', p.chip ? el('span', { class: `chip${p.chip.tone ? ` ${p.chip.tone}` : ''}` }, p.chip.text) : null));
    if (p.big && typeof p.big === 'string') box.append(el('div', { class: 'stat' }, el('span', { class: 'big' }, p.big), el('span', { class: 'note' }, p.bigNote ?? '')));
    if (p.dial) { const cv = el('canvas', { class: `dial${p.big === true ? ' big' : ''}`, role: 'img' }); box.append(cv); requestAnimationFrame(() => drawDial(cv, p.dial)); }
    if (p.stats) box.append(el('div', { class: 'stats' }, p.stats.map((s) => el('div', { class: 'stat' }, el('span', { class: 'big' }, s.big), el('span', {}, s.text)))));
    if (p.rows?.length) box.append(el('dl', { class: 'rows' }, p.rows.flatMap((r) => [el('dt', {}, r.k), el('dd', { class: r.mono ? 'mono' : '' }, r.v)])));
    if (p.items?.length) box.append(el('ul', { class: 'items', role: 'list' }, p.items.map((i) => el('li', {},
      el('div', { class: 'item-text' }, el('span', { class: i.tone ? `tone-${i.tone}` : '' }, i.text), i.sub ? el('span', { class: 'item-sub' }, i.sub) : null),
      i.tag ? el('span', { class: `tag${i.tone ? ` tone-${i.tone}` : ''}` }, i.tag) : null,
      i.actions?.length ? el('div', { class: 'row' }, i.actions.map((a) => button({ ...a, small: true }))) : null))));
    if (p.groups?.length) box.append(el('div', { class: 'groups' }, p.groups.flatMap((g) => [el('h3', {}, g.title), ...g.lines.map((l) => el('p', {}, l))])));
    if (p.table) box.append(el('table', { class: 'ledger' }, el('thead', {}, el('tr', {}, p.table.head.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, p.table.rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, c)))))));
    if (p.list?.length) box.append(el('ol', { class: 'guar' }, p.list.map((g) => el('li', {}, el('span', { class: 'gn' }, g.n), el('div', {}, el('div', {}, g.text), g.sub ? el('span', { class: 'item-sub' }, g.sub) : null), g.state ? el('span', { class: `chip${g.state === 'on' ? ' accent' : ' amber'}` }, g.state) : el('span')))));
    if (p.bars?.length) { const most = Math.max(...p.bars.map(([, v]) => v), 0.1); box.append(el('div', { class: 'bars' }, p.bars.map(([k, v]) => el('div', { class: 'bar' }, el('span', {}, k), el('i', { style: `width:${Math.round((v / most) * 100)}%` }), el('span', { class: 'mono' }, String(v)))))); }
    if (p.words?.length) box.append(el('ul', { class: 'words', role: 'list' }, p.words.map((w) => el('li', {}, w))));
    if (p.code) box.append(el('pre', { class: 'code' }, p.code));
    if (p.copy) box.append(copyButton(p.copy));
    if (p.note) box.append(el('p', { class: 'note' }, p.note));
    if (p.actions?.length) box.append(el('div', { class: 'row' }, p.actions.map(button)));
    return box;
  }

  function render(page) {
    last = page; current = page.id;
    $('nav').replaceChildren(...page.nav.map((n) => el('li', {}, el('button', { type: 'button', 'aria-current': n.id === page.id ? 'page' : null, onclick: () => go(n.id) }, n.title))));
    const h = page.header;
    $('brand-sub').textContent = `${h.name} · this Mac`;
    $('top').replaceChildren(...[
      el('div', { class: 'who' }, el('span', { class: 'name' }, h.name), el('span', { class: `state tone-${h.tone}`, role: 'status' }, h.state)),
      el('p', { class: 'when' }, h.when), el('div', { class: 'spacer' }), h.unasked ? el('p', { class: 'unasked' }, h.unasked) : null,
      h.standDown ? button(h.standDown) : null].filter(Boolean)); // replaceChildren writes a null as the text "null"
    const cols = page.columns ?? [];
    const grid = el('div', { class: 'cols', style: `grid-template-columns: repeat(${Math.max(1, cols.length)}, minmax(0, 1fr))` }, cols.map((c) => el('div', { class: 'col' }, c.map(panel))));
    $('page').replaceChildren(...[el('h1', { class: 'title' }, page.title), page.lead ? el('p', { class: 'lead' }, page.lead) : null, grid].filter(Boolean));
    document.title = `Mission Control · ${page.title}`;
  }

  function go(id) {
    if (id === current && last) return;
    current = id;
    send({ type: 'mission_page', page: id });
    $('page').focus();
  }

  window.__mission = (m) => { if (m?.kind === 'page' && m.page) render(m.page); };
  const close = (why) => invoke('mission_close', { why }).catch(() => {});
  $('close').addEventListener('click', () => close('button'));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('confirm').hidden) { closeConfirm(); return; }
    close('esc');
  });
  send({ type: 'mission_open', page: current });
})();
