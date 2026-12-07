// Mission Control's page (feature 21, part b). It shows what the sidecar sends ({ kind: 'page', page }) and sends back
// which page is wanted and the controls pressed. Everything is built with text nodes; nothing here reaches the network
// (the page's Content-Security-Policy allows no connection). Still at rest: it draws only when a page arrives.
// Round 3, item 5: five entries (⌘1 to ⌘5), tabs (the arrows move between them), fold-outs as <details>. Each entry's
// tab is remembered while the window is open, here in memory; the window is made anew when opened, so it opens on Now.
(() => {
  'use strict';
  const invoke = window.__TAURI__?.core?.invoke ?? (async () => {});
  const send = (msg) => invoke('sidecar_send', { msg }).catch(() => {});
  const $ = (id) => document.getElementById(id);
  let current = 'now', currentTab = null, last = null, pendingConfirm = null;
  const tabOf = {}; // each entry's tab, while the window is open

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
    const box = el('section', { class: `panel${p.tone === 'amber' ? ' amber' : ''}${p.focus ? ' focus' : ''}${p.compact ? ' compact' : ''}` });
    box.append(el('h2', {}, p.title ?? '', p.chip ? el('span', { class: `chip${p.chip.tone ? ` ${p.chip.tone}` : ''}` }, p.chip.text) : null));
    const cl = (k) => (p.clamp?.[k] ? { style: `-webkit-line-clamp:${p.clamp[k]}` } : {}), ck = (k) => (p.clamp?.[k] ? ' clamp' : '');
    if (p.headline) box.append(el('p', { class: `headline${p.focus ? ' large' : ''}${ck('headline')}`, ...cl('headline') }, p.headline));
    if (p.tags?.length) box.append(el('div', { class: 'tags' }, p.tags.map((t) => el('span', { class: `htag${t.tone ? ` ${t.tone}` : ''}` }, t.text))));
    if (p.sub) box.append(el('span', { class: `item-sub${ck('sub')}`, ...cl('sub') }, p.sub));
    if (Number.isFinite(p.bar)) box.append(el('div', { class: 'meter', role: 'img', 'aria-label': `${p.bar}% of the block done` }, el('i', { style: `width:${p.bar}%` })));
    if (p.big && typeof p.big === 'string') box.append(el('div', { class: 'stat' }, el('span', { class: 'big' }, p.big), el('span', { class: 'note' }, p.bigNote ?? '')));
    if (p.dial) { const cv = el('canvas', { class: `dial${p.big === true ? ' big' : ''}`, role: 'img' }); box.append(cv); requestAnimationFrame(() => drawDial(cv, p.dial)); }
    if (p.stats) box.append(el('div', { class: 'stats' }, p.stats.map((s) => el('div', { class: 'stat' }, el('span', { class: 'big' }, s.big), el('span', {}, s.text)))));
    body(box, p);
    if (p.groups?.length) box.append(el('div', { class: 'groups' }, p.groups.flatMap((g) => [el('h3', {}, g.title), ...g.lines.map((l) => el('p', {}, l))])));
    if (p.list?.length) box.append(el('div', { class: 'guar' }, p.list.map((g) => el('details', {}, el('summary', {}, el('span', { class: 'gn' }, g.n), el('span', { class: 'gt' }, g.text), g.state ? el('span', { class: `chip${g.state === 'on' ? ' accent' : ' amber'}` }, g.state) : null), g.sub ? el('p', { class: 'item-sub' }, g.sub) : null))));
    if (p.bars?.length) { const most = Math.max(...p.bars.map(([, v]) => v), 0.1); box.append(el('div', { class: 'bars' }, p.bars.map(([k, v]) => el('div', { class: 'bar' }, el('span', {}, k), el('i', { style: `width:${Math.round((v / most) * 100)}%` }), el('span', { class: 'mono' }, String(v)))))); }
    if (p.more) box.append(el('details', { class: 'more' }, el('summary', {}, p.more.label), body(el('div', {}), p.more)));
    if (p.code) box.append(el('pre', { class: 'code' }, p.code));
    if (p.copy) box.append(copyButton(p.copy));
    if (p.links?.length) box.append(el('div', { class: 'links' }, p.links.map((l) => (l.page ? linkButton(l) : el('p', { class: `line${l.tone ? ` tone-${l.tone}` : ''}` }, l.label)))));
    if (p.note && !p.noteInRow) box.append(el('p', { class: `note${ck('note')}`, ...cl('note') }, p.note));
    if (p.actions?.length) box.append(el('div', { class: 'row' }, p.actions.map(button), p.noteInRow && p.note ? el('p', { class: 'note inrow' }, p.note) : null));
    if (p.link) box.append(el('div', { class: 'row' }, linkButton(p.link)));
    return box;
  }
  /** The parts a panel and its fold-out share: rows, items (an item with detail folds out), a table, words. */
  function body(box, p) {
    if (p.rows?.length) box.append(el('dl', { class: 'rows' }, p.rows.flatMap((r) => [el('dt', {}, r.k), el('dd', { class: r.mono ? 'mono' : '' }, r.v)])));
    if (p.items?.length) box.append(el('ul', { class: 'items', role: 'list' }, p.items.map((i) => {
      const text = el('div', { class: 'item-text' }, el('span', { class: i.tone ? `tone-${i.tone}` : '' }, i.text), i.sub ? el('span', { class: 'item-sub' }, i.sub) : null);
      return el('li', {}, i.detail ? el('details', { class: 'item-more' }, el('summary', {}, text), el('p', { class: 'item-sub' }, i.detail)) : text,
        i.tag ? el('span', { class: `tag${i.tone ? ` tone-${i.tone}` : ''}` }, i.tag) : null,
        i.link ? linkButton(i.link) : null,
        i.actions?.length ? el('div', { class: 'row' }, i.actions.map((a) => button({ ...a, small: true }))) : null);
    })));
    if (p.table) box.append(el('table', { class: 'ledger' }, el('thead', {}, el('tr', {}, p.table.head.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, p.table.rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, c)))))));
    if (p.words?.length) box.append(el('ul', { class: 'words', role: 'list' }, p.words.map((w) => el('li', {}, w))));
    return box;
  }
  /** A link to another entry or tab: it only changes what is on screen. */
  const linkButton = (l) => el('button', { type: 'button', class: 'link', onclick: () => go(l.page, l.tab ?? null) }, l.label);

  function render(page) {
    last = page; current = page.id; currentTab = page.tab ?? null;
    if (currentTab) tabOf[current] = currentTab;
    $('nav').replaceChildren(...page.nav.map((n) => el('li', {}, el('button', { type: 'button', 'aria-current': n.id === page.id ? 'page' : null, 'aria-keyshortcuts': `Meta+${n.key.slice(1)}`, onclick: () => go(n.id) },
      el('span', { class: 'nt' }, n.title), n.count ? el('span', { class: 'count' }, String(n.count)) : null, el('span', { class: 'key' }, n.key)))));
    const h = page.header;
    $('brand-sub').textContent = `${h.name} · this Mac`;
    $('top').replaceChildren(...[
      el('div', { class: 'who' }, el('span', { class: 'name' }, h.name), el('span', { class: `state tone-${h.tone}`, role: 'status' }, h.state)),
      el('p', { class: 'when' }, h.when), el('div', { class: 'spacer' }), h.unasked ? el('p', { class: 'unasked' }, h.unasked) : null,
      h.standDown ? button(h.standDown) : null].filter(Boolean)); // replaceChildren writes a null as the text "null"
    const parts = page.focus ? [] : [el('h1', { class: 'title' }, page.title)]; // Now: the sidebar names it, and the focus card comes first
    if (page.lead) parts.push(el('p', { class: 'lead' }, page.lead));
    if (page.tabs?.length) parts.push(el('div', { class: 'tabrow', role: 'tablist', 'aria-label': page.title }, page.tabs.map((t) => el('button', { type: 'button', role: 'tab', 'aria-selected': t.id === page.tab ? 'true' : 'false', tabindex: t.id === page.tab ? '0' : '-1', onclick: () => go(page.id, t.id) },
      t.title, t.badge ? el('span', { class: `badge${t.tone ? ` ${t.tone}` : ''}` }, t.badge) : null))));
    if (page.focus) parts.push(panel(page.focus));
    if (page.grid?.length) parts.push(el('div', { class: 'cols grid2', ...(page.gridCols ? { style: `grid-template-columns: repeat(${page.gridCols}, minmax(0, 1fr))` } : {}) }, page.grid.map(panel)));
    if (page.below?.length) parts.push(el('div', { class: 'cols grid2' }, page.below.map(panel)));
    if (page.foot?.length) parts.push(el('div', { class: 'foot' }, page.foot.map((f) => el('p', { class: 'note' }, f.text, f.link ? linkButton(f.link) : null))));
    const cols = page.columns ?? [];
    if (cols.length) parts.push(el('div', { class: 'cols', style: `grid-template-columns: repeat(${Math.max(1, cols.length)}, minmax(0, 1fr))` }, cols.map((c) => el('div', { class: 'col' }, c.map(panel)))));
    $('page').className = page.id === 'now' ? 'now' : '';
    $('page').replaceChildren(...parts);
    document.title = `Mission Control · ${page.title}${page.tab ? ` · ${page.tabs.find((t) => t.id === page.tab)?.title ?? ''}` : ''}`;
  }

  /** An entry, and a tab of it: the one asked for, else the one last shown in it while the window is open. */
  function go(id, tab = null) {
    const t = tab ?? tabOf[id] ?? null;
    if (id === current && (t ?? currentTab) === currentTab && last) return;
    current = id; currentTab = t;
    send({ type: 'mission_page', page: id, ...(t ? { tab: t } : {}) });
    $('page').focus();
  }
  /** The arrows: the tab before or after this one. */
  function step(by) {
    const tabs = last?.tabs ?? [];
    if (!tabs.length) return;
    const i = Math.max(0, tabs.findIndex((t) => t.id === last.tab));
    go(last.id, tabs[(i + by + tabs.length) % tabs.length].id);
  }

  window.__mission = (m) => { if (m?.kind === 'page' && m.page) render(m.page); };
  const close = (why) => invoke('mission_close', { why }).catch(() => {});
  $('close').addEventListener('click', () => close('button'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('confirm').hidden) { closeConfirm(); return; }
      close('esc');
      return;
    }
    if (!$('confirm').hidden || !last) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^[1-9]$/.test(e.key)) {
      const n = last.nav?.[Number(e.key) - 1];
      if (n) { e.preventDefault?.(); go(n.id); }
      return;
    }
    if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault?.(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  send({ type: 'mission_open', page: current });
})();
