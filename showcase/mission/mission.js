// Mission Control's page (feature 21, part b). It shows what the sidecar sends ({ kind: 'page', page }) and sends back
// which page is wanted and the controls pressed. Everything is built with text nodes; nothing here reaches the network
// (the page's Content-Security-Policy allows no connection). Still at rest: it draws only when a page arrives.
// Round 3, item 5: five entries (⌘1 to ⌘5), tabs (the arrows move between them), fold-outs as <details>. Each entry's
// tab is remembered while the window is open, here in memory; the window is made anew when opened, so it opens on Now.
// The new look (the owner's yes, 2026-12-09): a top bar in place of the sidebar, the tabs under it, and Now side by side
// (his half, the ring, Jarvis's half; two tracks; three tiles). Each mark on Jarvis's track says what it is on hover and
// on keyboard focus (addition b); the arrows move between the marks while one has the focus.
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

  let askedAt = 0; // BROKEN M68: the second click of a double click never answers the question the first one opened
  const tooSoon = (e) => { const t = performance.now(), s = Number(e?.timeStamp); return (s > 0 && s < t ? s : t) - askedAt < 500; };
  function askFirst(question, yes) {
    pendingConfirm = yes; askedAt = performance.now();
    $('confirm-q').textContent = question;
    $('confirm').hidden = false;
    $('confirm-no').focus();
  }
  const closeConfirm = () => { $('confirm').hidden = true; pendingConfirm = null; };
  $('confirm-yes').addEventListener('click', (e) => { if (tooSoon(e)) return; const f = pendingConfirm; closeConfirm(); f?.(); });
  $('confirm-no').addEventListener('click', (e) => { if (!tooSoon(e)) closeConfirm(); });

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
    c.strokeStyle = '#14282c'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    for (let h = Math.ceil(d.start / 60) * 60; h <= d.end; h += 60) {
      const a = ang(h); c.strokeStyle = '#26424a'; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke();
    }
    if (d.lunch?.[0] != null) { c.strokeStyle = '#1b3138'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, r - 14, ang(d.lunch[0]), ang(d.lunch[1])); c.stroke(); }
    for (const b of d.blocks ?? []) {
      c.strokeStyle = b.done ? '#24424b' : '#5ef2c0'; c.lineWidth = 6;
      c.beginPath(); c.arc(cx, cy, r - 14, ang(Math.max(b.from, d.start)), ang(Math.min(b.to, d.end))); c.stroke();
    }
    if (d.now != null) { const a = ang(d.now); c.strokeStyle = '#ffbe55'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30)); c.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); c.stroke(); }
    const t = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    c.fillStyle = '#a9c0c5'; c.font = '12px "IBM Plex Mono", ui-monospace, monospace'; c.textAlign = 'center';
    c.fillText(`${t(d.start)} to ${t(d.end)}`, cx, cy + 4);
    canvas.setAttribute('aria-label', `The working day, ${t(d.start)} to ${t(d.end)}, ${(d.blocks ?? []).length} blocks${d.now != null ? `, now ${t(d.now)}` : ''}`);
  }

  function panel(p) {
    if (!p) return null;
    const box = el('section', { class: `panel${p.tone === 'amber' ? ' amber' : ''}${p.boxed ? ' boxed' : ''}${p.compact ? ' compact' : ''}` });
    box.append(el('h2', {}, p.title ?? '', p.chip ? el('span', { class: `chip${p.chip.tone ? ` ${p.chip.tone}` : ''}` }, p.chip.text) : null));
    const cl = (k) => (p.clamp?.[k] ? { style: `-webkit-line-clamp:${p.clamp[k]}` } : {}), ck = (k) => (p.clamp?.[k] ? ' clamp' : '');
    if (p.headline) box.append(el('p', { class: `headline${ck('headline')}`, ...cl('headline') }, p.headline));
    if (p.tags?.length) box.append(el('div', { class: 'tags' }, p.tags.map((t) => el('span', { class: `htag${t.tone ? ` ${t.tone}` : ''}` }, t.text))));
    if (p.sub) box.append(el('span', { class: `item-sub${ck('sub')}`, ...cl('sub') }, p.sub));
    if (Number.isFinite(p.bar)) box.append(el('div', { class: 'meter', role: 'img', 'aria-label': `${p.bar}% of the block done` }, el('i', { style: `width:${p.bar}%` })));
    if (p.big && typeof p.big === 'string') box.append(el('div', { class: 'stat' }, el('span', { class: 'big' }, p.big), el('span', { class: 'note' }, p.bigNote ?? '')));
    if (p.dial) { const cv = el('canvas', { class: `dial${p.big === true ? ' big' : ''}`, role: 'img' }); box.append(cv); requestAnimationFrame(() => drawDial(cv, p.dial)); }
    if (p.stats) box.append(el('div', { class: 'stats' }, p.stats.map((s) => el('div', { class: 'stat' }, el('span', { class: 'big' }, s.big), el('span', {}, s.text)))));
    body(box, p);
    if (p.groups?.length) box.append(el('div', { class: 'groups' }, p.groups.flatMap((g) => [el('h3', {}, g.title), ...g.lines.map((l) => el('p', {}, l))])));
    if (p.list?.length) box.append(el('div', { class: 'guar' }, p.list.map((g) => el('details', {}, el('summary', {}, el('span', { class: 'gn' }, g.n), el('span', { class: 'gt' }, g.text), g.state ? el('span', { class: `chip${g.state === 'on' ? ' accent' : ' amber'}` }, g.state) : null), g.sub ? el('p', { class: 'item-sub' }, g.sub) : null))));
    if (p.bars?.length) { const most = Math.max(...p.bars.map(([, v]) => v), 0.1); box.append(el('div', { class: 'bars' }, p.bars.map(([k, v]) => el('div', { class: 'bar-row' }, el('span', {}, k), el('i', { style: `width:${Math.round((v / most) * 100)}%` }), el('span', { class: 'mono' }, String(v)))))); }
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
  const linkButton = (l, cls = 'go') => el('button', { type: 'button', class: cls, onclick: () => go(l.page, l.tab ?? null) }, l.label);

  /** A line held to n lines on screen; its whole text stays in the page. */
  const clampAttrs = (n, base = '') => (n ? { class: `${base}${base ? ' ' : ''}clamp`, style: `-webkit-line-clamp:${n}` } : { class: base });
  const lastLine = (l) => el('p', { class: 'last clamp', style: '-webkit-line-clamp:3' }, l?.label ? el('b', {}, l.label) : null, l?.label ? ' ' : null, l?.text ?? '');

  /** The ring between the halves: how far through the block or the working day, drawn once per page (nothing moves). */
  function ringEl(r) {
    const cv = el('canvas', { 'aria-hidden': 'true' });
    { // drawn at once: a canvas needs no place on the page to be drawn
      const px = window.devicePixelRatio || 1; cv.width = 92 * px; cv.height = 92 * px;
      const c = cv.getContext('2d'); c.scale(px, px);
      c.lineWidth = 2; c.strokeStyle = '#17313a'; c.beginPath(); c.arc(46, 46, 40, 0, Math.PI * 2); c.stroke();
      if (r.pct) { c.strokeStyle = r.block ? '#5ef2c0' : '#93adb3'; c.beginPath(); c.arc(46, 46, 40, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * r.pct) / 100); c.stroke(); }
    }
    return el('div', { class: 'ring' },
      el('div', { class: 'dial-ring', role: 'img', 'aria-label': r.label }, cv, el('span', { class: 'pct', 'aria-hidden': 'true' }, r.pct == null ? '—' : `${r.pct}%`, !r.block && r.pct != null ? el('small', {}, 'DAY') : null)),
      el('span', { class: `word${r.tone === 'amber' ? ' amber' : ''}` }, r.word));
  }
  function youEl(y) {
    return el('div', { class: 'half you' },
      el('div', { class: 'head label' }, el('span', { class: 'who' }, 'You'), el('span', { class: 't' }, y.right)),
      el('h1', { ...clampAttrs(2, y.quiet ? 'quiet' : '') }, y.headline),
      el('p', { class: 'sub' }, y.sub),
      lastLine(y.last));
  }
  function jarvisEl(j) {
    const c = j.clamp ?? {};
    const box = el('div', { class: `half jarvis${j.tone ? ` ${j.tone}` : ''}`, 'aria-label': j.title ?? null, role: j.title ? 'region' : null },
      el('div', { class: 'head label' }, el('span', { class: 'who' }, j.who), el('span', { class: 't' }, j.right ?? '')));
    if (j.doing) box.append(el('p', { ...clampAttrs(2, 'doing') }, j.doing));
    if (j.titleLine) box.append(el('p', { ...clampAttrs(c.titleLine, 'title') }, j.titleLine));
    if (j.tags?.length) box.append(el('div', { class: 'tags' }, j.tags.map((t) => el('span', { class: t.tone === 'amber' ? 'amber' : '' }, t.text))));
    if (j.prompt) box.append(el('pre', { class: 'prompt', tabindex: '0', 'aria-label': 'The whole prompt' }, j.prompt));
    if (j.note) box.append(el('p', { ...clampAttrs(c.note, 'note') }, j.note));
    if (j.problems?.length) box.append(el('ul', { class: 'problems', role: 'list' }, j.problems.map((p) => el('li', { class: 'clamp', style: '-webkit-line-clamp:2' }, p))));
    if (j.lines?.length) box.append(el('ul', { class: 'holds', role: 'list' }, j.lines.map((l) => el('li', { title: l }, l))));
    if (j.actions?.length || j.link || j.more || j.hint) box.append(el('div', { class: 'row end' }, (j.actions ?? []).map(button), j.more ? el('span', { class: 'hint' }, j.more) : null, j.link ? linkButton(j.link, 'go') : null, j.hint ? el('span', { class: 'hint' }, j.hint) : null));
    if (j.said) box.append(lastLine(j.said));
    return box;
  }
  /** Addition (b): the marks are one stop for Tab; the arrows, Home and End move between them, each saying what it is. */
  function markKeys(e) {
    const marks = [...(e.currentTarget?.children ?? [])].filter((x) => x.classList?.contains('mark'));
    const i = marks.indexOf(e.target);
    if (i < 0) return;
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? marks.length - 1 : null;
    if (to == null) return;
    e.preventDefault?.(); e.stopPropagation?.();
    const m = marks[Math.max(0, Math.min(marks.length - 1, to))];
    for (const x of marks) x.setAttribute('tabindex', x === m ? '0' : '-1');
    m.focus();
  }
  function tracksEl(t) {
    const nowLine = () => (t.now == null ? null : el('div', { class: 'nowline', style: `left:${t.now}%`, 'aria-hidden': 'true' }));
    const blocks = t.blocks.map((b) => el('div', { class: `blk ${b.cls}`, style: `left:${b.left}%;width:calc(${b.width}% - 2px)`, title: b.tip }, b.name));
    const marks = t.marks.map((m, i) => el('span', { class: `mark${m.coming ? ' coming' : ''}${m.left < 12 ? ' l' : m.left > 88 ? ' r' : ''}`, style: `left:min(${m.left}%, calc(100% - 8px))`, role: 'img', tabindex: i === 0 ? '0' : '-1', 'aria-label': m.tip, 'data-tip': m.tip }));
    const jv = el('div', { class: 'lane jv', role: 'group', 'aria-label': t.jLabel, onkeydown: markKeys }, ...marks, nowLine());
    return el('section', { class: 'track', 'aria-label': 'Today, two tracks' },
      el('div', { class: 'top label' }, el('span', {}, 'Today · two tracks'), el('span', {}, `${t.from} — ${t.to}`)),
      el('div', { class: 'lanes' },
        el('span', { class: 'lane-name' }, 'You'), el('div', { class: 'lane you', role: 'img', 'aria-label': t.youLabel }, ...blocks, nowLine()),
        el('span', { class: 'lane-name j' }, last?.header?.name ?? 'Jarvis'), jv),
      el('div', { class: 'trackline', title: t.line }, t.line));
  }
  function tilesEl(tiles) {
    return el('section', { class: 'tiles' }, tiles.map((t) => el('div', { class: 'tile' },
      el('div', { class: 'label' }, t.title),
      el('div', { class: `big${t.tone === 'amber' ? ' amber' : ''}${t.mono ? ' mono' : ''}`, title: t.big }, t.big),
      el('div', { class: 'sub' }, el('span', { title: t.sub }, t.sub), t.link ? linkButton(t.link, 'go') : null))));
  }
  function nowEl(n) {
    return [
      el('section', { class: 'card', 'aria-label': 'This hour, side by side' }, youEl(n.you), ringEl(n.ring), jarvisEl(n.jarvis)),
      tracksEl(n.tracks), tilesEl(n.tiles),
      el('footer', { class: 'bottom' }, n.bottom.map((b) => el('span', { class: `left${b.tone === 'amber' ? ' amber' : ''}` }, el('span', {}, b.text), b.link ? linkButton(b.link, 'go') : null))),
    ];
  }

  function render(page) {
    last = page; current = page.id; currentTab = page.tab ?? null;
    if (currentTab) tabOf[current] = currentTab;
    $('nav').replaceChildren(...page.nav.map((n) => el('li', {}, el('button', { type: 'button', 'aria-current': n.id === page.id ? 'page' : null, 'aria-keyshortcuts': `Meta+${n.key.slice(1)}`, title: `${n.title} · ${n.key}`, onclick: () => go(n.id) },
      el('span', { class: 'nt' }, n.title), n.count ? el('span', { class: 'count', 'aria-label': `${n.count} need you` }, String(n.count)) : null))));
    const h = page.header;
    $('when').textContent = h.short ?? h.when;
    $('when').setAttribute('title', [h.when, h.unasked].filter(Boolean).join(' · '));
    $('stand').replaceChildren(...(h.standDown ? [button(h.standDown)] : h.state === 'Stood down' ? [el('span', { class: 'stood', role: 'status' }, 'Stood down')] : []));
    const tabs = page.tabs ?? [];
    $('tabs').hidden = !tabs.length;
    $('tabs').setAttribute('aria-label', page.title);
    $('tabs').replaceChildren(...tabs.map((t) => el('button', { type: 'button', role: 'tab', 'aria-selected': t.id === page.tab ? 'true' : 'false', tabindex: t.id === page.tab ? '0' : '-1', onclick: () => go(page.id, t.id) },
      t.title, t.badge ? el('span', { class: `badge${t.tone ? ` ${t.tone}` : ''}` }, t.badge) : null)));
    const parts = [];
    if (page.now) parts.push(...nowEl(page.now));
    else {
      if (page.lead) parts.push(el('p', { class: 'lead' }, page.lead));
      const cols = page.columns ?? [];
      if (cols.length) parts.push(el('div', { class: 'cols', style: `grid-template-columns: repeat(${Math.max(1, cols.length)}, minmax(0, 1fr))` }, cols.map((c) => el('div', { class: 'col' }, c.map(panel)))));
    }
    $('page').className = page.now ? 'now' : 'page';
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
      if (!$('confirm').hidden) { if (!tooSoon(e)) closeConfirm(); return; }
      close('esc');
      return;
    }
    if (!$('confirm').hidden || !last) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^[1-9]$/.test(e.key)) {
      const n = last.nav?.[Number(e.key) - 1];
      if (n) { e.preventDefault?.(); go(n.id); }
      return;
    }
    if (e.target?.classList?.contains?.('mark')) return; // the marks take the arrows themselves (markKeys)
    if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault?.(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  send({ type: 'mission_open', page: current });
})();
