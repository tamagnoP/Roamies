// Local-only build (feature 21, part b): Mission Control. Its own window, opened from the tray icon, by reopening the
// app, or by "bring up Mission Control"; closed with Esc, its close button or "close Mission Control".
//
// Guarantee 11 (the owner, 2026-11-28): it shows only what Ladoa already has on the Mac. Opening it, or any page of
// it, makes no request to any model, sends nothing anywhere, adds no line to the ledger and writes no setting. This
// module builds each page from a snapshot of what the sidecar already knows (`src`, gathered by sidekick.mjs) and
// imports nothing that can reach a model, the network or a file it would write (test/mission.test.mjs checks its
// imports: none). Every page is worded here, by code.
//
// Round 3, item 3, step 1 (feature 48, guarantee 11's third control of its own): the chooser, under Systems → Models.
// It sets which of the models listed in settings/models.json (models.choices) answers, and the thinking level, as the menu
// does; what it writes is state.json only, it sends nothing and makes no request, and a model not listed there can't
// be chosen (sidekick.mjs chooseModel and chooseThinking check it again).
//
// Round 3, item 5 (the owner, 2026-12-07): five entries in the sidebar (⌘1 to ⌘5), the last four with tabs, and
// fold-outs for long lists. Now answers four questions (what am I doing, which model answers, what is waiting, what did
// I last hear) under one focus card: the single thing that needs him most (FOCUS), else the block he is in. Amber means
// one thing, something that needs him: the counts on the sidebar and the tabs (needsYou). Every panel of the nine pages
// before has one place (test/mission.test.mjs lists the 56); the hand-off card alone is shown twice, on Now and under
// Systems → Pi. Footprint: Jarvis's memory, as the shell reads it from macOS for its own processes and those it or the
// sidecar started (memory.rs), by part; no request, nothing sent, no control.
//
// The new look (the owner's choice of 2026-12-07, built after his yes of 2026-12-09): a top bar in place of the sidebar,
// and Now side by side: his half, the ring, Jarvis's half (what waits on him, in the same focus order, else his state,
// who answers by name and where it runs, what he does alongside), today on two tracks (Jarvis's marks from the
// activity log's kinds and from the settings and today's plan, track.mjs, handed in by sidekick.mjs), three tiles and
// the bottom line. Still built from a snapshot only: no request, nothing sent, nothing written.

/** The sidebar, in order (⌘1 to ⌘5). */
export const PAGES = Object.freeze(['now', 'day', 'systems', 'privacy', 'settings']);
export const TITLES = Object.freeze({ now: 'Now', day: 'Day', systems: 'Systems', privacy: 'Privacy', settings: 'Settings' });
/** Each entry's tabs, in order; Now has none. A tab's id is unique across the entries. */
export const TABS = Object.freeze({ now: Object.freeze([]), day: Object.freeze(['plan', 'items', 'handover', 'remembered']), systems: Object.freeze(['models', 'voice', 'pi', 'tools', 'mac']), privacy: Object.freeze(['today', 'modes', 'guarantees', 'places']), settings: Object.freeze(['files', 'values', 'keys', 'about']) });
export const TAB_TITLES = Object.freeze({ plan: 'Plan', items: 'Open items', handover: 'Handover', remembered: 'Remembered', models: 'Models', voice: 'Voice and hearing', pi: 'Pi', tools: 'Tools', mac: 'This Mac', today: 'Today', modes: 'Private, company, masking', guarantees: 'Guarantees', places: 'Places', files: 'Files', values: 'As they are now', keys: 'Keys and wordings', about: 'About' });
const LEADS = Object.freeze({ day: "What you're doing today, and what is carried from one day to the next.", systems: 'Who answers, who speaks, who does the work, and with what.', privacy: 'What left this Mac today, what never does, and the guarantees.', settings: 'Yours alone. Jarvis reads the settings files and never writes one, so nothing here is a switch.' });
/** The entry and tab a page is: "now", or "day/plan". */
export const pageKey = (id, tab) => (tab ? `${id}/${tab}` : id);
/** Pages with a value that changes with time alone (a clock, a now line, memory): refreshed every
 *  limits.missionRefreshSeconds while shown. The others are sent again only when something they show changes. */
export const TIMED = Object.freeze(new Set(['now', 'day/plan', 'systems/models', 'systems/mac']));
/** What the focus card on Now holds, first that applies (the owner, 2026-12-07, answer 4); else the block now. */
export const FOCUS = Object.freeze(['settings', 'handoff', 'question', 'selfcheck', 'stood']);
export const TEST_LINE = 'This is how I sound. Mission Control asked for a test line.';
/** Controls that change something; everything else only shows, copies or opens. */
export const ACTS = Object.freeze(['stand_down', 'pi_send', 'pi_dont', 'pi_stop', 'item_dealt', 'item_go', 'fact_forget', 'fact_keep', 'wording_forget', 'shape_forget', 'test_line', 'show_private', 'hide_private', 'open', 'model_choose', 'thinking_set']);
/** What "Open …" may open: Ladoa's own files and folders only, by name (the page never sends a path). */
// Round 3, item 4: one id per settings file (settings-<key>) and its defaults (reference-<key>), and the reference folder.
// The keys are paths.mjs's SETTINGS_FILES (test/paths.test.mjs holds them equal; this module imports nothing).
export const SETTINGS_KEYS = Object.freeze(['voice-and-persona', 'listening', 'day', 'privacy', 'pi', 'models', 'limits', 'measuring', 'apps']); // round 4, E3: apps.json, the apps Ladoa may open itself
export const OPENABLE = Object.freeze([...SETTINGS_KEYS.flatMap((k) => [`settings-${k}`, `reference-${k}`]), 'reference', 'logs', 'records', 'local-only', 'daily']);

// ---- the phrases ("bring up Mission Control", "close Mission Control") are in phrases.mjs, with the small words every
// phrase answered by code shares.

// ---- wording helpers
const pad = (n) => String(n).padStart(2, '0');
export const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const num = (n) => Math.round(Number(n) || 0).toLocaleString('en-GB');
const plural = (n, w, ws = `${w}s`) => `${num(n)} ${n === 1 ? w : ws}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const shortDate = (ms) => { const d = new Date(ms); return `${(DAYS[d.getDay()] ?? '').slice(0, 3)} ${d.getDate()} ${(MONTHS[d.getMonth()] ?? '').slice(0, 3)}`; };
export const longDate = (ms) => { const d = new Date(ms); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const shortDay = (key) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key ?? '')); if (!m) return ''; const d = new Date(+m[1], +m[2] - 1, +m[3]); return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
const mb = (bytes) => (bytes > 0 ? `${num(bytes / 2 ** 20)} MB` : '');
const gb = (bytes) => `${(Math.round((bytes / 2 ** 30) * 10) / 10).toLocaleString('en-GB')} GB`;
const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const clip = (s, n = 160) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const row = (k, v, o = {}) => ({ k, v: String(v ?? ''), ...o });
const act = (a, label, o = {}) => ({ act: a, label, ...o });
/** Minutes since midnight (as loadSettings keeps calendar times) or "HH:MM" → minutes, or null. */
const minutesOf = (v) => { if (Number.isFinite(v)) return v; const x = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '')); return x ? +x[1] * 60 + +x[2] : null; };
/** A calendar time as a clock time: 540 → "09:00". */
export const clock = (v) => { const m = minutesOf(v); return m == null ? '' : `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
/** Settings' working day in clock times: "09:00 to 18:00 · lunch 12:30 to 13:30". */
export const workingDay = (c) => (c ? `${clock(c.dayStart)} to ${clock(c.dayEnd)}${Array.isArray(c.lunch) && c.lunch.length === 2 ? ` · lunch ${clock(c.lunch[0])} to ${clock(c.lunch[1])}` : ''}` : '');

// ---- states more than one page shows: each worded once, here, so no two pages can disagree (the owner, 2026-11-29)
/** Masking: on only when it is on in settings/privacy.json and its list has a word that is used. s.masking: { setting (true,
 *  false, or null when the settings can't be read), groups: { people: n, … } (the usable entries, counted) }. */
export function maskingState(s) {
  const m = s.masking ?? {}, total = Object.values(m.groups ?? {}).reduce((a, n) => a + n, 0);
  if (m.setting == null) return { on: null, word: '', words: '', line: '' };
  if (m.setting === false) return { on: false, word: 'off', words: 'none used: masking is off in settings/privacy.json', line: 'off in settings/privacy.json' };
  return total ? { on: true, word: 'on', words: plural(total, 'word'), line: `on, ${plural(total, 'word')}` } : { on: false, word: 'off', words: 'none listed', line: 'off, no words listed' };
}
/** pi's sandbox: s.sandbox true, false, or null when settings/pi.json can't be read. */
export const sandboxState = (s) => (s.sandbox == null ? { on: null, word: '' } : { on: !!s.sandbox, word: s.sandbox ? 'on' : 'off' });
/** The voice that speaks: s.voice { engine, kokoro (its voice name), mac (the Mac voice's name) }. */
export function voiceName(s) {
  const v = s.voice ?? {};
  if (v.engine === 'kokoro') return `Kokoro, ${v.kokoro ? v.kokoro.split(',').join(' and ') + (v.kokoro.includes(',') ? ', blended' : '') : 'its voice'}`;
  return `the Mac's voice${v.mac ? `, ${v.mac}` : ''}`;
}
/** The local model, from settings and the server Ladoa starts, never by asking it (guarantee 11). s.local:
 *  { address (local.address, '' when off), own (Ladoa starts the server at that address), running (that server is
 *  running), model (local.start.model when Ladoa starts it, else local.model), last (ms of its last ledger line) }. */
export function localState(s) {
  const l = s.local ?? {};
  if (!l.address) return { word: 'off', model: 'none', where: 'not set', means: 'Off: local.address in settings/models.json is empty, so no local model is used.' };
  const model = l.model || "the server's first model";
  if (l.own) return l.running
    ? { word: 'running', model, where: l.address, means: 'Running: Ladoa started its server, and it is up now.' }
    : { word: 'asleep', model, where: l.address, means: 'Asleep: Ladoa starts its server at the next request that needs it.' };
  return { word: 'set up', model, where: l.address, means: "Set up: your own server at this address. Whether it is up isn't checked from here, since that would be a request to it." };
}
/** Every way the microphone can open, from the switches and settings that govern each (s.hearing). */
export function hearingRows(s) {
  const h = s.hearing ?? {}, secs = `${num(h.seconds ?? 10)} s`;
  if (!h.keys) return [row('The microphone opens', 'never: talkKeys is off in settings/listening.json')];
  return [
    row('Talk keys', `while you hold ${h.keys}`),
    row('A question with buttons', `for ${secs} after it is said, when you asked by voice`),
    row(`${s.name || 'Jarvis'}'s own question`, h.questions ? `for ${secs} after it is said, when you asked by voice` : 'off: autoListenQuestions in settings/listening.json'),
    ...(h.snap ? [row('Ask About an Area', `up to ${num(h.snapSeconds ?? 12)} s after ${h.snap}, for what goes with the picture`)] : []),
    row('A clap', 'no: hands-free wake is not built'),
  ];
}

/** The header every page shares: the name, the orb's state, the date and time, the speaking budget, Stand down. */
export function header(s) {
  const stood = !!s.stood;
  return {
    name: s.name || 'Jarvis', state: stood ? 'Stood down' : s.state || 'At rest', tone: stood ? 'grey' : s.state === 'Waiting on you' ? 'amber' : 'accent',
    when: `${longDate(s.now)} · ${hm(s.now)}`,
    short: `${shortDate(s.now)} · ${hm(s.now)}${s.budget ? ` · unasked ${num(s.budget.spoken)} of ${num(s.budget.perHour)}` : ''}`, // the new look's top bar
    unasked: s.budget ? `Unasked ${num(s.budget.spoken)} of ${num(s.budget.perHour)} this hour` : '',
    standDown: stood ? null : act('stand_down', 'Stand down', { tone: 'amber' }),
  };
}

// ---- pieces shared by several pages
/** The hand-off waiting for Send, on Now and under Systems → Pi: the same card and the same two buttons as the bubble.
 *  Its hint follows editYesByVoice (the owner, 2026-12-07): "yes, go ahead" only while it is on, otherwise "send". */
/** The prompt's first sentence (round 3, item 5, his correction 1): up to the first full stop, question or exclamation
 *  mark followed by a space, or the first line, clipped. */
export const firstSentence = (prompt) => { const t = String(prompt ?? '').trim().split('\n')[0]; const m = /^.*?[.?!](?=\s|$)/.exec(t); return clip(m ? m[0] : t, 140); };
/** The hand-off's tags: what it may do (amber when it can edit), the sandbox, the folder. "Not sandboxed" is amber, and
 *  nothing is said when the sandbox can't be known. */
export const handoffTags = (a) => [
  a.mode === 'edit' ? { text: 'Can edit files and run commands', tone: 'amber' } : { text: 'Read-only' },
  ...(a.sandboxed === true ? [{ text: 'Sandboxed' }] : a.sandboxed === false ? [{ text: 'Not sandboxed', tone: 'amber' }] : []),
  ...(a.project ? [{ text: `in ${a.project}` }] : []),
];
export function approvalPanel(s) {
  const a = s.approval;
  if (!a) return null;
  return {
    title: 'Waiting for your send', tone: 'amber', chip: { text: 'pi', tone: 'amber' },
    headline: firstSentence(a.prompt),
    tags: handoffTags(a),
    sub: [a.auto ? `Asking pi in ${a.auto} s` : 'Send to pi?', a.followUp ? 'continues the last pi task' : ''].filter(Boolean).join(' · '),
    code: a.prompt,
    actions: [act('pi_send', a.auto ? 'Send now' : 'Send', { tone: 'accent' }), act('pi_dont', "Don't send")],
    note: [a.mode === 'edit' ? 'It can edit, so it goes only when you send it.' : '', s.editYesByVoice === true ? 'Or say "yes, go ahead" while its bubble is open.' : 'Or say "send" while its bubble is open.'].filter(Boolean).join(' '),
  };
}
function todayLedger(s) { return (s.ledger ?? []).filter((l) => dayOf(l.t) === dayOf(s.now)); }
function ledgerTotals(s) {
  const today = todayLedger(s);
  const out = today.filter((l) => l.where === 'provider' && l.kind !== 'pi' && l.kind !== 'signInFailed' && l.kind !== 'download' && l.kind !== 'models');
  const mac = today.filter((l) => l.where === 'mac' && l.kind !== 'pi' && l.kind !== 'warmup');
  // Round 3, item 3, step 4: who the requests went to (Anthropic, Venice), and Venice's list of models read with the key.
  const names = [...new Set(out.map((l) => (l.provider === 'venice' ? 'Venice' : s.providerLabel ?? 'Anthropic')))];
  const lists = today.filter((l) => l.kind === 'models').length;
  const sent = out.reduce((a, l) => a + (l.tokens?.new ?? 0) + (l.tokens?.cacheRead ?? 0) + (l.tokens?.cacheWrite ?? 0), 0);
  const cached = out.reduce((a, l) => a + (l.tokens?.cacheRead ?? 0), 0);
  const caps = out.reduce((a, l) => a + (l.captures?.marked ?? 0) + (l.captures?.screenshots ?? 0) + (l.captures?.photos ?? 0), 0);
  return {
    out, mac, sent, cached, caps, lists, to: names.length ? names.join(' and ') : s.providerLabel ?? 'Anthropic',
    windows: out.reduce((a, l) => a + (l.windowTexts ?? 0), 0),
    files: out.reduce((a, l) => a + (l.fileTexts ?? 0), 0), fileChars: out.reduce((a, l) => a + (l.fileChars ?? 0), 0),
    priv: mac.filter((l) => l.private).length, pi: today.filter((l) => l.kind === 'pi').length,
    swaps: out.reduce((a, l) => a + (l.swaps ?? 0), 0), back: out.reduce((a, l) => a + (l.swapsBack ?? 0), 0), masked: out.filter((l) => (l.swaps ?? 0) > 0).length,
  };
}
const KIND_WORD = { request: 'request', briefing: 'briefing', piSummary: "pi's summary", piUpdate: "pi's update", fold: 'summary', memory: 'memory', handover: 'handover', warmup: 'warm-up', pi: 'hand-off', own: 'the claude program', signInFailed: 'failed at sign-in', download: 'the claude program\'s download' };
function ledgerWhere(l) {
  const bits = [];
  if (l.kind === 'pi') bits.push('pi');
  else if (l.kind === 'download') bits.push(l.provider || 'the npm registry');
  else if (l.where === 'mac') bits.push(`this Mac${l.model ? `, ${l.model}` : ''}`);
  else bits.push(l.provider ? l.provider.charAt(0).toUpperCase() + l.provider.slice(1) : 'the provider');
  const caps = (l.captures?.marked ?? 0) + (l.captures?.screenshots ?? 0) + (l.captures?.photos ?? 0);
  if (caps) bits.push(caps === 1 ? 'screen capture' : `${caps} screen captures`);
  if (l.windowTexts) bits.push(plural(l.windowTexts, 'window text'));
  if (l.fileTexts) bits.push(plural(l.fileTexts, 'file text'));
  if (l.noteTexts) bits.push(plural(l.noteTexts, 'note text'));
  if (l.swaps) bits.push(`${plural(l.swaps, 'word')} masked`);
  if (l.private) bits.push('private');
  return bits.join(' · ');
}
const tokensOf = (l) => (l.kind === 'pi' ? 'not seen' : l.kind === 'download' ? 'none' : num((l.tokens?.new ?? 0) + (l.tokens?.cacheRead ?? 0) + (l.tokens?.cacheWrite ?? 0) + (l.tokens?.out ?? 0)));
function blockRows(s, max = 99) {
  const now = s.now;
  return (s.blocks ?? []).slice().sort((a, b) => a.start - b.start).slice(0, max).map((b) => {
    const state = b.done ? 'Done' : b.start <= now && now < b.end ? 'Now' : b.start > now ? 'Next' : 'Past';
    return { text: b.title || 'Taken', sub: `${hm(b.start)} to ${hm(b.end)}`, tag: state, tone: state === 'Now' ? 'accent' : state === 'Done' || state === 'Past' ? 'quiet' : '' };
  });
}
function openItemRows(s, controls) {
  return (s.openItems ?? []).map((i) => ({
    text: clip(i.text, 200), sub: [`open since ${shortDay(i.day) || 'earlier'}`, i.notes ? plural(i.notes, 'note') : '', i.testing ? 'about testing: not handed over, asked about at the evening review' : ''].filter(Boolean).join(' · '),
    ...(controls ? { actions: [act('item_dealt', 'Dealt with', { id: i.id }), act('item_go', 'Let go', { id: i.id })] } : {}),
  }));
}
function handoverPanel(s) {
  const h = s.handover;
  if (!h || (!h.decided?.length && !h.remember?.length)) return { title: 'Handover', note: 'No handover yet: it is written at the first request of a new day.' };
  return {
    title: `Handover from ${h.day ? DAYS[new Date(`${h.day}T12:00:00`).getDay()] : 'the last day'}`,
    groups: [['Decided', h.decided ?? []], ['Worth remembering', h.remember ?? []]].filter(([, l]) => l.length).map(([t, l]) => ({ title: t, lines: l.map((x) => clip(x, 200)) })),
    note: h.day ? `Daily/${h.day} in the vault` : '',
  };
}
// ---- the tabs
/** Feature 42: the self-check's last result (s.selfCheck: { at, problems: [{ kind, text }] }), as it was: opening the page
 *  checks nothing. */
export function selfCheckPanel(s) {
  const c = s.selfCheck ?? {};
  if (!Number.isFinite(c.at)) return { title: 'Self-check', items: [], note: 'Not checked yet: the first check is a minute after Ladoa starts.' };
  const when = `checked ${hm(c.at)}`;
  const ps = c.problems ?? [];
  if (!ps.length) return { title: 'Self-check', chip: { text: 'All well', tone: 'accent' }, items: [{ text: 'All well', sub: when }] };
  return { title: 'Self-check', tone: 'amber', chip: { text: `${num(ps.length)} need${ps.length === 1 ? 's' : ''} you`, tone: 'amber' }, items: ps.map((p) => ({ text: clip(p.text, 300), sub: when, tone: 'amber' })) };
}

/** The dial: the working day from calendar.dayStart to dayEnd, its blocks and the now line (minutes since midnight). */
export function dial(s) {
  const c = s.calendar ?? {}, m = minutesOf;
  const start = m(c.dayStart) ?? 540, end = m(c.dayEnd) ?? 1080, mins = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
  const now = mins(s.now);
  return {
    start, end, now: now >= start && now <= end ? now : null,
    blocks: (s.blocks ?? []).map((b) => ({ from: mins(b.start), to: mins(b.end), done: !!b.done })).filter((b) => b.to > start && b.from < end),
    lunch: Array.isArray(c.lunch) && c.lunch.length === 2 ? [m(c.lunch[0]), m(c.lunch[1])] : null,
  };
}

// ---- Day
function dayPlan(s) {
  const due = (s.dueItems ?? []).map((d) => ({ text: clip(d.title, 160), sub: d.when, tone: d.overdue ? 'amber' : '' }));
  const pending = (s.pending ?? []).map((p) => ({ text: clip(p.brief, 160), sub: p.at ? `asked ${hm(p.at)}` : '' }));
  const queue = s.queue ?? [];
  return {
    lead: `${hm(s.now)} · ${num((s.blocks ?? []).filter((b) => b.done).length)} of ${num((s.blocks ?? []).length)} blocks done`,
    columns: [
      [
        { title: 'Plan', items: blockRows(s), note: (s.blocks ?? []).length ? '' : 'No blocks planned today.' },
        { title: 'Due', items: due, note: due.length ? '' : 'Nothing due today or overdue.' },
        { title: `Waiting for your answer · ${num(pending.length)}`, tone: pending.length ? 'amber' : '', items: pending, note: pending.length ? 'Asked again when your next exchange ends.' : 'No question is waiting.' },
        { title: `Quiet queue · ${num(queue.length)}`, items: queue.slice(0, 6).map((q) => ({ text: clip(q.text ?? q.brief ?? q.kind, 140) })), ...(queue.length > 6 ? { more: { label: `${num(queue.length - 6)} more`, items: queue.slice(6).map((q) => ({ text: clip(q.text ?? q.brief ?? q.kind, 140) })) } } : {}), note: queue.length ? 'Given when you next speak, or ask "anything waiting?"' : 'Nothing is waiting.' },
      ],
      [{ title: 'The day', dial: dial(s), big: true }],
    ],
  };
}
function dayItems(s) {
  return { columns: [[{ title: `Open items · ${num((s.openItems ?? []).length)}`, items: openItemRows(s, true), note: (s.openItems ?? []).length ? 'Your click closes it; no question is asked.' : 'No open items.' }]] };
}
function dayHandover(s) { return { columns: [[handoverPanel(s)]] }; }
const FIRST_FACTS = 5;
/** The map of the vault (vaultmap.mjs): each folder, whose it is, how many notes, their kinds and the newest day; never a note's title. */
const vaultRows = (m) => (!m?.at ? [row('Folders', 'Not made yet. Ask what is in your vault.')] : [...[...m.mine.map((f) => ['Ladoa writes here', f]), ...m.his.map((f) => ['Yours', f])].map(([whose, f]) => row(f.name, `${plural(f.n, 'note')}${f.kinds ? `: ${f.kinds}` : ''}${f.newest ? ` · last ${f.newest}` : ''} · ${whose}`)), row('As it was at', hm(m.at))]);
function dayRemembered(s) {
  const facts = s.facts ?? [], old = s.oldFacts ?? { due: false, items: [] };
  const fact = (f) => ({ text: clip(f.text, 200), actions: [act('fact_forget', 'Forget', { id: f.id, ask: `Forget "${clip(f.text, 80)}"?` })] });
  return {
    columns: [
      [
        ...(old.due ? [{ title: `Old facts: keep or forget? · ${num(old.items.length)}`, tone: 'amber', items: old.items.map((f) => ({ text: clip(f.text, 200), sub: clip(f.why, 240), actions: [act('fact_keep', 'Keep', { id: f.id }), act('fact_forget', 'Forget', { id: f.id, ask: `Forget "${clip(f.text, 80)}" for good?` })] })), note: 'Set aside: not given to Jarvis, and never deleted unless you say Forget. Keep brings one back; a kept fact isn\'t listed again for 90 days.' }] : []), // the owner's second queue, item 3 (K6; guarantee 11)
        { title: `Facts it remembers · ${num(facts.length)}`, items: facts.slice(0, FIRST_FACTS).map(fact), ...(facts.length > FIRST_FACTS ? { more: { label: `${num(facts.length - FIRST_FACTS)} more`, items: facts.slice(FIRST_FACTS).map(fact) } } : {}), note: facts.length ? '' : 'Nothing remembered yet.' },
      ],
      [
        { title: 'In the vault', rows: [row('Vault', s.vault ?? 'none set', { mono: true }), row("Today's note", s.dailyNote ?? '', { mono: true }), ...vaultRows(s.vaultMap)],
          note: 'Notes are only ever added to. A note you name is changed after you see the change and say save. Nothing is deleted.', actions: s.dailyNote ? [act('open', "Show today's note in Finder", { id: 'daily' })] : [] },
      ],
    ],
  };
}

// ---- Systems
/** The last request's wait, from timing.mjs's line kept in memory (ms): hearing, prompt reading, reply, voice. */
const secs = (ms) => (Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 100) / 10 : null);
const ROUTE = { claude: 'Claude', 'local': 'the local model', 'local-private': 'the local model, private', venice: 'Venice' }; // venice: round 3, item 3, step 4
function lastRequest(tm, s = {}) {
  const bars = [['hearing', secs(tm.hearing)], ['reading the prompt', secs(tm.reading)], ['the reply', secs(tm.reply)], ['voice', secs(tm.voice)]].filter(([, v]) => v != null);
  const total = secs(tm.toFirstSound);
  const local = s.localName ? `${s.localName} on this Mac` : null; // addition (a): by its name and where it runs
  const named = { claude: s.model ? `${s.model} at Anthropic` : null, local, 'local-private': local ? `${local}, private` : null, venice: s.veniceChosen ? `${s.veniceName || s.veniceChosen} at Venice` : null }[tm.route];
  const where = `${named ?? ROUTE[tm.route] ?? 'Claude'}${tm.thinking ? `, thought (${tm.thinking})` : ''}`;
  return { title: 'The last request, in seconds', bars, note: `${where}${tm.at ? `, at ${hm(tm.at)}` : ''}. ${total != null ? `From the end of your words to the first spoken word: ${total} s.` : tm.hearing == null ? 'Typed, so there is no hearing time.' : 'Not spoken back.'} Kept in memory only, never written.` };
}
const LEVELS = Object.freeze(['off', 'low', 'medium', 'high']);
const LEVEL_LABELS = Object.freeze({ off: 'Off', low: 'Low', medium: 'Medium', high: 'High' });
/** Round 3, item 3, step 1: the chooser. Each model the settings files list, where a request goes with it, and Use; the
 *  thinking levels up to the ceiling. */
function chooser(c) {
  if (!c) return { title: 'Choose the model', note: 'The settings can\'t be used, so nothing can be chosen.' };
  const ceiling = LEVELS.indexOf(c.ceiling);
  return {
    title: 'Choose the model',
    items: c.entries.map((e) => ({ text: e.name, sub: e.where === 'Venice' ? `${e.id && e.id !== e.name ? `${e.id} · ` : ''}sent to Venice · ${e.marks ?? ''}${e.usable ? '' : ' · can\'t be chosen now'}` : `${e.where === 'this Mac' ? 'this Mac, nothing sent out' : `sent to ${e.where}`}${e.usable ? '' : e.held ? ' · not rated yet' : e.where === 'this Mac' ? ' · off (local.address)' : ' · not signed in'}`, ...(e.entry === c.chosen ? { tag: 'chosen', tone: 'accent' } : {}),
      actions: [act('model_choose', 'Use', { id: e.entry, disabled: e.entry === c.chosen || !e.usable })] })),
    note: `Thinking: ${c.thinking}. Every day: ${c.everyday}, at most ${c.ceiling}; "think it through" asks for ${c.effort} once (models in settings/models.json). Only the models settings/models.json lists can be chosen; this writes state.json and sends nothing.`,
    actions: LEVELS.map((l, i) => act('thinking_set', LEVEL_LABELS[l], { id: l, ...(l === c.thinking ? { tone: 'accent' } : {}), disabled: i > ceiling || l === c.thinking })),
  };
}
/** Round 3, item 3, step 2: the local model's rating beside Gemma 4 E4B's (s.local.rated: { right, of } or null; gemma;
 *  rating: one is running; held: written out in full and not rated, so not used). */
export function ratedRow(l) {
  if (!l?.address) return null;
  const g = l.gemma ? ` (${l.gemma.label}: ${l.gemma.right} of ${l.gemma.of})` : '';
  if (l.rating) return row('Rated', `rating now, on this Mac${g}`);
  return row('Rated', l.rated ? `${l.rated.right} of ${l.rated.of}${g}` : `not yet${g}`);
}
const localPanel = (s) => ((l) => ({ title: `Local model · ${l.word}`, rows: [row('Model', l.model), row('Where', l.where, { mono: true }), row('Used when', 'chosen, Claude can\'t be reached, or private mode'), row('Last used', s.local?.last && dayOf(s.local.last) === dayOf(s.now) ? hm(s.local.last) : 'not today'), ...(ratedRow(s.local) ? [ratedRow(s.local)] : [])], note: s.local?.held ? `${l.means} Not used until it is rated: say "rate the local model".` : l.means }))(localState(s));
/** Round 3, item 3, step 4: Venice, while venice.use is on: where, the key, the list read with it. */
export function venicePanel(v) {
  return { title: 'Venice', rows: [row('Address', 'https://api.venice.ai', { mono: true }), row('Key', v.key === true ? 'in the Keychain' : v.key === false ? 'not saved: menu → Add a Venice Key' : 'not checked yet'), row('List of models', v.listAt ? `read ${dayOf(v.listAt) === dayOf(v.now) ? `today, ${hm(v.listAt)}` : longDate(v.listAt)} · ${num(v.usable ?? 0)} of ${num(v.models ?? 0)} private with tools` : 'not read yet')],
    note: 'Only a model Venice\'s own list marks private, that can use tools and isn\'t end-to-end encrypted, is used; checked before every request against a list read within the day. "Private" is Venice\'s word, which Ladoa reads but can\'t check.' };
}
function systemsModels(s) {
  const tm = s.timing;
  return {
    columns: [
      [chooser(s.chooser), { title: s.model ?? 'Claude', rows: [row('Model', s.model ?? 'not signed in'), row('Reached through', s.reach ?? ''), row('Conversation', s.conversation ?? '', { mono: true })] }],
      [localPanel(s), ...(s.venice?.on ? [venicePanel(s.venice)] : []), ...(tm ? [lastRequest(tm, s)] : [])],
    ],
  };
}
const FIRST_PHRASES = 8;
function systemsVoice(s) {
  const words = s.phrases ?? [];
  return {
    columns: [
      [
        { title: 'Voice', rows: [row('Speaks with', voiceName(s)), row('Helper', s.voiceHelper ?? ''), row('If it fails', "the Mac's own voice")], actions: [act('test_line', 'Say a test line')] },
        { title: 'Hearing', rows: [row('Recognised by', 'this Mac, never sent out'), ...hearingRows(s), row('Right now', s.mic ? 'open' : 'closed')] },
      ],
      [{ title: 'Answered by code, no model', words: words.slice(0, FIRST_PHRASES), ...(words.length > FIRST_PHRASES ? { more: { label: `${num(words.length - FIRST_PHRASES)} more`, words: words.slice(FIRST_PHRASES) } } : {}) }],
    ],
  };
}
function systemsPi(s) {
  const p = s.pi ?? {};
  return {
    lead: 'The hands. Pi works on files only after you have seen the task and said send.',
    columns: [
      [
        ((a) => (a ? { ...a, boxed: true, actions: a.actions.map((x) => (x.act === 'pi_send' ? { ...x, tone: 'fill' } : x)) } : { title: 'Waiting for your send', note: 'No hand-off is waiting.' }))(approvalPanel(s)), // the new look: boxed in amber, Send filled
        { title: 'Earlier today', items: (p.today ?? []).map((h) => ({ text: clip(h.task, 160), sub: [hm(h.at), h.mode === 'edit' ? 'can edit' : 'read only', h.status].filter(Boolean).join(' · ') })),
          note: p.unread ? `${plural(p.unread, 'record')} of pi's couldn't be read, so this may not be all.` : (p.today ?? []).length ? '' : 'No hand-off today.', actions: [act('open', 'Open the records folder', { id: 'records' })] },
        ...(p.undo ? [{ title: 'Undo the last changes', note: `The project as it was before the hand-off of ${p.undo.when}. Ladoa doesn't run this; copy it into Terminal if you want the files back.`, code: p.undo.command, copy: p.undo.command }] : []),
      ],
      [
        { title: 'Where it works', rows: [row('Project', p.project ?? '', { mono: true }), row('Other projects', plural(p.projects ?? 0, 'listed', 'listed')), row('Read-only folders', plural(p.readOnly ?? 0, 'listed', 'listed')), row('Time limit', p.maxMinutes ? `${num(p.maxMinutes)} minutes` : ''), row('Docker here', p.docker ? 'allowed' : 'not allowed')] },
        { title: 'The sandbox', chip: { text: sandboxState(s).word, tone: sandboxState(s).on ? 'accent' : 'amber' },
          note: sandboxState(s).on === null ? "The settings can't be read, so pi isn't started." : sandboxState(s).on ? "Pi may write only in the project. It can't read your keys, your settings or Ladoa's own records. When pi stops, everything its commands started is ended. Not stopped by the sandbox: pi's commands can signal your other processes; Docker containers keep running." : 'The sandbox is off in settings/pi.json: pi runs with your full access.' },
        { title: 'Stop', actions: [act('pi_stop', 'Stop pi now', { tone: 'amber', disabled: !p.busy })], note: p.busy ? 'Pi is working.' : 'Pi is idle.' },
      ],
    ],
  };
}
function systemsMac(s) {
  const f = footprint(s.reading, s.roles), l = localState(s);
  const loaded = s.local?.own && s.local?.running;
  return {
    columns: [
      [
        footprintPanel(f),
        ...(loaded ? [{ title: "The local model's server · loaded", note: loadedNote(s.local) }] : []),
      ],
      [
        selfCheckPanel(s),
        { title: 'This Mac', rows: s.machine ? [row('Memory', `${gb(s.machine.used)} of ${gb(s.machine.total)}`, { mono: true }), row('Disk', s.machine.diskFree != null ? `${gb(s.machine.diskFree)} free` : '', { mono: true }), row('Swap', s.machine.swap ? gb(s.machine.swap) : 'none', { mono: true })] : [] },
        ...(l.word === 'set up' ? [{ title: 'Not counted', note: `Your own server at ${l.where} isn't started by Ladoa, so its memory isn't counted here.` }] : []),
      ],
    ],
  };
}

// ---- Privacy
const FIRST_LEDGER = 8;
function privacyToday(s) {
  const t = ledgerTotals(s), today = todayLedger(s).slice().reverse();
  const lineRow = (l) => [hm(l.t), KIND_WORD[l.kind] ?? l.kind, ledgerWhere(l), tokensOf(l)];
  const head = ['Time', 'Kind', 'Went to', 'Tokens'], rows = today.slice(0, 60).map(lineRow);
  return {
    columns: [
      [
        ...(s.ledgerProblem ? [{ title: longDate(s.now), note: `The record of what left this Mac couldn't be read (${s.ledgerProblem}), so today's numbers aren't known.` }] : [{ title: longDate(s.now), stats: [
          { big: num(t.out.length), text: `requests to ${t.to} · ${num(t.sent)} tokens, ${num(t.cached)} of them read from its cache` },
          { big: num(t.caps), text: `screen capture${t.caps === 1 ? '' : 's'} · ${plural(t.windows, 'window text')} · ${plural(t.files, 'file text')}${t.fileChars ? ` (${num(t.fileChars)} characters)` : ''}` },
          { big: num(t.mac.length), text: `answered on this Mac · ${num(t.priv)} of them private · ${plural(t.pi, 'hand-off')} to pi` },
        ] }]),
        { title: 'The ledger', table: { head, rows: rows.slice(0, FIRST_LEDGER) }, ...(rows.length > FIRST_LEDGER ? { more: { label: `${plural(rows.length - FIRST_LEDGER, 'more line')} today`, table: { head, rows: rows.slice(FIRST_LEDGER) } } } : {}),
          note: "Times, sizes and kinds only; never what was said. Not counted, because Ladoa can't see them: what the claude program sends by itself, and pi's own requests." },
      ],
      [
        { title: 'Left this Mac today', big: s.ledgerProblem ? '?' : num(t.out.length), bigNote: s.ledgerProblem ? 'the record couldn\'t be read' : `requests to ${t.to} · ${num(t.sent)} tokens${t.caps ? ` · ${plural(t.caps, 'screen capture')}` : ''}`, rows: t.out.slice(-3).reverse().map((l) => row(hm(l.t), `${tokensOf(l)} tokens${(l.captures?.screenshots ?? 0) + (l.captures?.marked ?? 0) ? ' · screen capture' : ''}`, { mono: true })), note: `This list shows only the time and size of each request, never what was in it.${t.lists ? ` Venice's list of models was read with the key ${t.lists === 1 ? 'once' : `${num(t.lists)} times`}.` : ''}` },
      ],
    ],
  };
}
function privacyModes(s) {
  const t = ledgerTotals(s);
  const p = s.privateItems ?? { todos: 0, notes: 0 };
  const shown = s.privateShown ?? null;
  const masking = maskingState(s);
  const groups = Object.entries(s.masking?.groups ?? {}).filter(([, n]) => n > 0).map(([g, n]) => `${num(n)} ${g}`);
  return {
    columns: [
      [
        { title: 'Private mode', chip: { text: s.privateMode ? 'On' : 'Off', tone: s.privateMode ? 'accent' : '' },
          rows: [row('Phrases', '"keep this private" · "back to Claude"')],
          note: `${plural(p.todos, 'private to-do')}, ${plural(p.notes, 'private note')}. Claude gets the count, never a title.`,
          ...(shown ? { items: shown.map((x) => ({ text: x })), actions: [act('hide_private', 'Hide them')] } : s.company ? { items: p.todos + p.notes ? [{ text: 'Not while you have company.' }] : [] } : { actions: p.todos + p.notes ? [act('show_private', 'Show them here')] : [] }) },
        { title: 'Company', chip: { text: s.companyEnabled === false ? 'Switched off' : s.company ? 'On' : 'Off', tone: s.company ? 'accent' : '' },
          rows: [row('Phrases', '"we have company" · "we\'re alone again"')],
          note: 'While it is on, only neutral lines are spoken ("Something for you on screen"); everything else is shown. It ends only with the phrase.' },
      ],
      [
        { title: 'Masking', chip: { text: masking.on ? 'On' : 'Off', tone: masking.on ? 'accent' : '' },
          rows: [row('Words', masking.on ? `${masking.words}: ${groups.join(', ')}` : masking.words)],
          note: `${t.swaps ? `Swapped for stand-ins ${plural(t.swaps, 'time')} in ${plural(t.masked, 'request')} today; ${num(t.back)} swapped back. ` : ''}Not masked: pictures, what pi sends, words not on your list, words misheard.` },
        { title: 'Files', note: "A file's contents go to a model only when you name it or say yes. Finding a file by name never asks a model." },
      ],
    ],
  };
}

/** The guarantees in plain words (CLAUDE.md), with a state only where code can check one. */
export function guarantees(s) {
  const g = s.guards ?? {};
  return [
    { n: 1, text: 'Only your conversation with the provider answering leaves this Mac', sub: `No update checks, telemetry or cloud voices. Super Productivity is reached on this Mac only.${s.veniceOn ? ' While venice.use is on, Venice\'s list of models is read with the key, to check that the chosen model is private.' : ''}` },
    { n: 2, text: 'Ladoa runs no command for you', sub: 'Files are read when you ask. pi does the work, after you send it.' },
    { n: 3, text: 'A hand-off that can edit waits for your send', sub: 'By voice or click. Never on a timer.' },
    { n: 4, text: 'An undo snapshot is taken before every hand-off that can edit', sub: g.lastSnapshot ? `Last one: ${g.lastSnapshot}.` : 'None taken yet.' },
    { n: 5, text: `${g.neverLook != null ? `${num(g.neverLook)} apps are` : 'The apps on your list are'} never looked at`, sub: 'Never captured, read or worked in; the check fails closed.' },
    { n: 6, text: 'Apps are opened by name only', sub: 'Clicks and typing happen only in the app in front, and only when asked.' },
    { n: 7, text: "pi never starts in the folder that holds your settings", sub: '' },
    { n: 8, text: 'The microphone opens by itself only to hear an answer', sub: `For ${num(g.answerWindow ?? 10)} seconds after a question. Anything that is not an answer is discarded.` },
    { n: 9, text: 'Words on your masking list never go to the provider', sub: '', state: maskingState(s).word || null },
    { n: 10, text: "What Ladoa says about pi's work never repeats a command", sub: 'And five events are always said: a package installed, a file deleted or moved, an unnamed file changed, the network reached, anything pushed.' },
    { n: 11, text: 'Mission Control only shows', sub: 'Opening it asks no model, sends nothing, adds no ledger line and writes no setting. Private titles stay in this window.' },
    { n: 12, text: `Ladoa talks only to ${s.providerLabel ?? 'Anthropic'}${s.veniceOn ? ', Venice' : ''} and the local model`, sub: `A sign-in, key or model for any other provider is refused before anything is stored. Below that, every connection Ladoa opens is checked against Anthropic's API${s.veniceOn ? ', Venice\'s (only while venice.use is on)' : ''} and this Mac; anything else is refused, logged and said once. The one exception: the claude program's download from registry.npmjs.org, at a sign-in, only after your yes.` },
  ];
}

function privacyGuarantees(s) {
  const g = s.guards ?? {};
  return {
    lead: 'Everything that protects this Mac, in plain words. A state is shown only where code can check it.',
    columns: [
      [{ title: 'The guarantees', list: guarantees(s).map((x) => ({ n: pad(x.n), text: x.text, sub: x.sub, state: x.state ?? null })) }],
      [
        { title: 'Authority', groups: [{ title: 'Does when told', lines: ['reads, reminders, the calendar'] }, { title: 'Asks first', lines: ['edits through pi, a named note'] }, { title: 'Never', lines: ['deletes, the network, an app you didn\'t name'] }] },
        { title: 'Never looked at', words: g.neverLookNames ?? [], note: 'Never captured, read or worked in, by name and by window.' },
        { title: 'Checked now', rows: [row('pi\'s sandbox', sandboxState(s).word), row('Masking', maskingState(s).line), row('The settings files', s.settingsProblem ? 'can\'t be used' : `${num((s.missing ?? []).length)} missing`)] },
        { title: 'Not covered', note: "pi and the claude program are separate programs with their own connections; Ladoa can't see what they send. Nor are the browser it opens links in, the natural voice's helper, the local model's server, or the app's own window." },
      ],
    ],
  };
}

/** Round 5, T4 (Q17): every place Ladoa touches, inside its folder and outside it (paths.mjs: ROOT_PLACES and
 *  OUTSIDE, kept true by test/places.test.mjs), read-only. */
function privacyPlaces(s) {
  const p = s.places ?? {};
  return {
    lead: 'Every place Ladoa reads or writes, and nothing else. Shown only.',
    columns: [
      [{ title: `In ${p.root ?? '~/Ladoa'}`, note: 'Only you can open this folder.', items: (p.inside ?? []).map((x) => ({ text: x.place, sub: `${x.what} · ${x.how}` })) }],
      [{ title: 'Outside it', items: (p.outside ?? []).map((x) => ({ text: x.place, sub: `${x.what} · ${x.how}` })) }],
    ],
  };
}

// ---- Settings
function settingsFiles(s) {
  const missing = s.missing ?? [];
  return {
    columns: [[
      ...(s.unmoved ? [{ title: 'Before the move', tone: 'amber', note: `${s.settingsProblem} Quit Ladoa, then in Terminal: ${s.moveCommand}`, mono: true }] : s.settingsProblem ? [{ title: "A file can't be used", tone: 'amber', note: s.settingsProblem }] : []),
      // Round 3, item 4 (rule 7): one row per settings file, what it covers, its state, and Open; it writes nothing.
      { title: 'Your settings files', note: `In ${s.settingsDir ?? '~/Ladoa/settings'}. Ladoa reads them and never writes one; a file that isn't there means its settings take their defaults.`, items: (s.settingsFiles ?? []).map((f) => ({ text: `${f.key}.json`, sub: `${f.state} · ${f.about}`, ...(f.problem ? { tone: 'amber' } : {}), actions: [f.there ? act('open', 'Open', { id: `settings-${f.key}` }) : act('open', 'Open its defaults', { id: `reference-${f.key}` })] })) },
      { title: 'The defaults', actions: [act('open', 'Open the defaults', { id: 'reference' })], note: 'One file per settings file, written by Ladoa at each start and never read: copy a file to settings/ to change one.' },
      ...(missing.length ? [{ title: `${plural(missing.length, 'setting')} missing`, note: 'Missing from their files, so the defaults apply. Copy them from the defaults when you want to change them.', words: missing }] : []),
    ]],
  };
}
function settingsValues(s) {
  const st = s.settings ?? {};
  return {
    columns: [
      [{ title: 'As they are now', rows: (st.rows ?? []).map((r) => row(r[0], r[1], { mono: !!r[2] })) }],
      [
        { title: 'In the settings files', note: s.switches?.undecided?.length ? `Not in their files yet: ${(s.switches.undecidedAt ?? s.switches.undecided).join(', ')}. The stricter value is used until you add ${s.switches.undecided.length > 1 ? 'them' : 'it'}.` : 'Changed only in the settings files; shown here and, greyed, in the icon\'s menu.', rows: (s.switches?.settings ?? []).map((r) => row(r[0], r[1], { mono: true })) },
        { title: 'In the menu', note: 'Set in the icon\'s menu (right click); shown here only.', rows: (s.switches?.menu ?? []).map((r) => row(r[0], r[1])) },
      ],
    ],
  };
}
function settingsKeys(s) { return { columns: [[{ title: 'Keys', rows: (s.keys ?? []).map((r) => row(r[0], r[1], { mono: true })) }], [wordingsPanel(s), shapesPanel(s)]] }; }
function settingsAbout(s) {
  return { columns: [[{ title: 'About', groups: [{ title: `${s.name || 'Jarvis'}, a local-only build of Ladoa`, lines: ['Built for privacy, security and efficiency, running local.', 'Based on Roamies by Ken Kai, AGPL-3.0.'] }],
    rows: [row('This build', s.build ?? '', { mono: true })], actions: [act('open', 'Open LOCAL-ONLY.md', { id: 'local-only' }), act('open', 'Open the logs folder', { id: 'logs' })] }]] };
}

/** The owner's second queue, item 5 (39a): the wordings Jarvis has learned (state.json), each with Forget. */
export function wordingsPanel(s) {
  const l = s.wordings ?? [], name = s.name || 'Jarvis';
  const how = s.learn === 'off' ? 'Learning is off (understanding.learn in settings/privacy.json).' : s.learn === 'quiet' ? `When ${name} acts on a new wording through the model, he takes it from then on (understanding.learn "quiet").` : `When ${name} acts on a new wording through the model, he asks whether to take it from then on.`;
  return { title: `Your wordings · ${num(l.length)}`, items: l.map((w) => ({ text: `"${clip(w.words, 120)}"`, sub: [w.action, w.learned ? `learned ${longDate(w.learned)}` : '', `used ${plural(w.used ?? 0, 'time')}`].filter(Boolean).join(' · '), actions: [act('wording_forget', 'Forget', { id: w.id, ask: `Forget the wording "${clip(w.words, 80)}"?` })] })),
    note: l.length ? `Matched only when said or typed alone, word for word. ${how}` : `None learned yet. ${how}` };
}

/** Round 3, item 6: the sentence shapes Jarvis has learned (shapes.json), each with its action, its uses and Forget. s.shapes:
 *  [{ id, words ("…" for the words in it, "[when]" for a time), action, learned, used, yes, no }]; s.learnShapes: the
 *  setting. */
export function shapesPanel(s) {
  const l = s.shapes ?? [], name = s.name || 'Jarvis';
  const how = s.learnShapes === 'off' ? 'Shapes are off (understanding.learnShapes in settings/privacy.json): none is learned, and these aren\'t used.' : s.learnShapes === 'quiet' ? `After you say yes to a change the model chose, ${name} keeps the shape of your sentence (understanding.learnShapes "quiet").` : `After you say yes to a change the model chose, ${name} asks whether to keep the shape of your sentence.`;
  return { title: `Your sentence shapes · ${num(l.length)}`, items: l.map((x) => ({ text: `"${clip(x.words, 120)}"`, sub: [x.action, x.learned ? `learned ${longDate(x.learned)}` : '', `used ${plural(x.used ?? 0, 'time')}`, x.no ? `${plural(x.no, 'no')}` : ''].filter(Boolean).join(' · '), actions: [act('shape_forget', 'Forget', { id: x.id, ask: `Forget the shape "${clip(x.words, 80)}"?` })] })),
    note: `${l.length ? 'A sentence that fits one is done by code, with no model, and always shown for your yes; two noes to a shape forget it. ' : 'None learned yet. '}${how}` };
}

/** Round 2, item 2 (the catalogue plan's step 2): every tool and every action answered by code, what each does, where
 *  it is sent, its size and its uses. Shows only: no control. Forget on a wording stays under Settings → Keys and
 *  wordings, and a line says so (the owner, 2026-12-03; guarantee 11 unchanged). */
export const FORGET_WHERE = 'Your wordings are listed with their tool; to forget one, go to Settings → Keys and wordings.';
const BY_CODE = { alone: 'code does it alone', slots: 'code does it once what it needs is said', model: 'the model only' };
const KIND_WORDS = { tool: '', server: 'run by Anthropic', action: 'answered by code, no tool' };
/** Round 2, item 3: the core set's review: what code suggests, and the the settings files line that would do it. Ladoa only
 *  proposes; tools.core is changed by him, in settings/models.json (the owner, 2026-12-01). */
function coreReview(v) {
  if (!v.ready) return { title: 'The core set', note: 'Reviewed once 30 days of Claude\'s requests are counted: a tool used in more than 1 call in 20 is suggested for the core, a core tool not used in that time is suggested out.' };
  if (!v.into.length && !v.out.length) return { title: 'The core set', note: 'Nothing to change, from the last 30 days.' };
  return { title: 'The core set', tone: 'amber', rows: [
    ...v.into.map((x) => row('Suggested for the core', `${x.name} (used ${plural(x.uses, 'time')} in 30 days)`, { mono: true })),
    ...v.out.map((n) => row('Suggested out of the core', `${n} (not used in 30 days)`, { mono: true })),
    row('The line in settings/models.json', `"tools": { "core": ${JSON.stringify(v.core)} }`, { mono: true }),
  ], note: 'Ladoa only suggests; the change is yours to make in settings/models.json. It takes effect at the next fresh conversation.' };
}
function systemsTools(s) {
  const t = s.tools;
  if (!t) return { columns: [[{ title: 'Tools', note: 'Not known yet.' }]] };
  const uses = (r) => r.model + r.code;
  const claudeWhere = (r) => (r.core || !t.core ? 'Claude' : 'Claude, through the look-up');
  const where = (r) => [r.claude ? `${claudeWhere(r)}${r.claudeTokens != null ? ` (about ${num(r.claudeTokens)} tokens)` : ''}` : '', r.local ? `the local model (about ${num(r.localTokens)} tokens)` : '', KIND_WORDS[r.kind] ?? ''].filter(Boolean).join(' · ');
  const item = (r) => ({
    text: r.name,
    sub: uses(r) ? `used ${plural(uses(r), 'time')}` : 'not used yet',
    detail: [
      r.does,
      where(r),
      BY_CODE[r.byCode] ?? '',
      r.group ? `local group: ${r.group}` : '',
      r.oneCall ? 'its line worded by code' : '',
      uses(r) ? `used ${plural(uses(r), 'time')}${r.code ? ` (${num(r.code)} by code)` : ''}, last ${longDate(new Date(`${r.last}T12:00`).getTime())}` : 'not used yet',
      r.wordings.length ? `your wordings: ${r.wordings.map((w) => `"${clip(w, 60)}"`).join(', ')}` : '',
    ].filter(Boolean).join(' · '),
  });
  const rows = [...t.rows].sort((a, b) => uses(b) - uses(a) || a.name.localeCompare(b.name));
  const ok = !t.check.missing.length && !t.check.extra.length;
  return {
    lead: `Every tool, and every action answered by code: what it does, where it is sent and how often it was used. Shown only; nothing here changes what is sent. ${FORGET_WHERE}`,
    columns: [
      [
        { title: 'What is sent', rows: [row('To Claude, with every request', `${plural(t.claude.tools, 'tool')}, about ${num(t.claude.tokens)} tokens`), ...(t.rare?.tools ? [row('Through the look-up, when needed', `${plural(t.rare.tools, 'tool')}, about ${num(t.rare.tokens)} tokens`)] : []), row('To the local model', `${plural(t.local.tools, 'tool')}, about ${num(t.local.tokens)} tokens`)],
          note: `Tokens are characters ÷ 4, of each tool's name, description and arguments as sent.${t.core ? ' Claude gets the core set (tools.core in settings/models.json) and the look-up, which gives and runs the others; the list is the conversation\'s, and a change of tools.core takes effect at the next fresh conversation.' : ''}` },
        ...(t.review ? [coreReview(t.review)] : []),
        ok ? { title: 'The catalogue', note: `Every tool has a row, and every row a tool (${plural(t.rows.length, 'row')}).` }
          : { title: 'The catalogue', tone: 'amber', note: 'The catalogue and the tools disagree.', rows: [...(t.check.missing.length ? [row('Tools with no row', t.check.missing.join(', '), { mono: true })] : []), ...(t.check.extra.length ? [row('Rows with no tool', t.check.extra.join(', '), { mono: true })] : [])] },
      ],
      [{ title: `Tools · ${num(rows.length)}`, items: rows.map(item), note: 'Each opens to what it does, where it is sent, its uses and your wordings for it.' }],
    ],
  };
}

const GROUPS = ['people', 'organisations', 'projects', 'other'];
/** The masking list's words per group, counted: never the words (mask in settings/privacy.json: { people: [...], … }). */
export function maskGroups(mask) {
  const out = {};
  for (const g of GROUPS) { const l = mask && typeof mask === 'object' ? mask[g] : null; if (Array.isArray(l) && l.length) out[g] = l.length; }
  return out;
}

// ---- Footprint (the owner, 2026-12-07, answer 7): Jarvis's memory by part, from the shell's reading (memory.rs:
// { processes: [{ pid, parent, name, mb }] with the shell first, webkit: [...] }) and the pids the sidecar knows
// (roles: { sidecar, kokoro, modelServer }). A process is counted in the part of its nearest known parent.
export const PARTS = Object.freeze([['shell', 'Shell'], ['sidecar', 'Sidecar'], ['claude', 'The claude program'], ['hearing', 'Hearing helper'], ['voice', 'Voice helper'], ['model', "The local model's server"], ['web', "The pages' web content"], ['other', 'Other programs it started']]);
export const WEB_NOTE = "The pages' web content is all of Ladoa's windows together (the overlay and Mission Control): macOS holds the app responsible for it, but the shell can't tell one window's share from another's.";
export function footprint(r, roles = {}) {
  if (!r) return null;
  const procs = Array.isArray(r.processes) ? r.processes.filter((p) => p && Number.isFinite(p.pid)) : [];
  if (!procs.length) return { measured: false };
  const shell = procs[0], byPid = new Map(procs.map((p) => [p.pid, p])), R = roles ?? {};
  const own = (p) => (p === shell ? 'shell' : p.pid === R.sidecar ? 'sidecar' : p.pid === R.kokoro ? 'voice' : p.pid === R.modelServer ? 'model'
    : p.parent === shell.pid && /voice/i.test(p.name ?? '') ? 'hearing' : /^claude$/i.test(p.name ?? '') ? 'claude' : null);
  const partOf = (p) => {
    for (let x = p, i = 0; x && i < 64; x = byPid.get(x.parent), i++) { const o = own(x); if (o) return x === p || (o !== 'shell' && o !== 'sidecar') ? o : 'other'; }
    return 'other';
  };
  const mb = {};
  for (const p of procs) if (typeof p.mb === 'number') { const k = partOf(p); mb[k] = (mb[k] ?? 0) + p.mb; }
  const web = (Array.isArray(r.webkit) ? r.webkit : []).filter((p) => typeof p?.mb === 'number');
  if (web.length) mb.web = web.reduce((a, p) => a + p.mb, 0);
  const parts = PARTS.filter(([k]) => mb[k] > 0).map(([id, label]) => ({ id, label, mb: Math.round(mb[id]) }));
  return { measured: true, total: parts.reduce((a, p) => a + p.mb, 0), parts, web: web.length > 0 };
}
const MEASURED = 'Measured by the shell from macOS, for its own processes and those it or the sidecar started: each one\'s memory footprint, as Activity Monitor shows it. Nothing leaves this Mac.';
export function footprintLine(f) {
  if (!f) return 'reading…';
  if (!f.measured) return 'not measured: the shell reads memory on macOS only';
  return `${num(f.total)} MB`;
}
/** Now's line (round 3, item 5, his correction 3): the total, and while Ladoa's own local model server is loaded, the
 *  part of it that is the model's. */
export function nowFootprint(f, loaded) {
  const m = loaded && f?.measured ? f.parts.find((p) => p.id === 'model') : null;
  return m ? `${num(f.total)} MB, of which the local model ${num(m.mb)} MB` : footprintLine(f);
}
function footprintPanel(f) {
  if (!f || !f.measured) return { title: 'Footprint', note: `Jarvis's memory: ${footprintLine(f)}.` };
  return { title: `Footprint · ${num(f.total)} MB`, rows: f.parts.map((p) => row(p.label, `${num(p.mb)} MB`, { mono: true })), note: `${f.web ? `${WEB_NOTE} ` : ''}${MEASURED}` };
}
/** What the local model's server holds while Ladoa has it loaded (s.local: { model, draft, sleepAfter }). */
export function loadedNote(l = {}) {
  const sleep = Number(l.sleepAfter) > 0 ? `Ladoa stops it after ${plural(Number(l.sleepAfter), 'minute')} without a request (local.start.sleepAfterMinutes).` : 'It runs until Ladoa quits (local.start.sleepAfterMinutes is 0).';
  return `Loaded: its memory holds the model's weights (${l.model || 'the model'}${/^Gemma 4 E[24]B$/.test(l.model ?? '') ? ', 4-bit' : ''})${l.draft ? ', its drafter when the drafter\'s files are here,' : ''} and the cache of your recent prompts, in memory only, never on disk. ${sleep}`;
}

// ---- Last heard (the owner, 2026-12-07, answer 3): the last line said aloud, or shown only (company, text mode),
// marked so; his own last words under it. Kept by sidekick.mjs in memory only. spoken: { text, at, neutral (company's
// neutral line, said instead of the line shown) }; shown: { text, at }.
const wordsOf = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
const overlaps = (a, b) => { const x = wordsOf(a), y = wordsOf(b).slice(0, 4); if (!y.length) return false; const j = x.join(' '); return ` ${j} `.includes(` ${y.join(' ')} `); };
export function lastLineOf(spoken, shown, nearMs = 10_000) {
  const sp = spoken?.text ? spoken : null, sh = shown?.text ? shown : null;
  if (!sp && !sh) return null;
  const said = sp && { text: sp.text, at: sp.at, how: 'spoken' }, seen = sh && { text: sh.text, at: sh.at, how: 'shown' };
  if (!sh) return said;
  if (!sp) return seen;
  if (sp.neutral && Math.abs(sh.at - sp.at) <= nearMs) return seen;
  if (sp.at >= sh.at) return said;
  return sh.at - sp.at <= nearMs && (overlaps(sh.text, sp.text) || overlaps(sp.text, sh.text)) ? said : seen;
}

// ---- Now (Mission Control's new look, the owner's yes of 2026-12-09: "side by side"). One card in two halves with a
// ring between: his half (the block he is in, what follows, his last words) and Jarvis's (his state and the model
// answering, what he does alongside, up to three lines, his last line); when Jarvis waits on him, that half turns amber
// and holds what waits, in the agreed focus order. Under it, today on two tracks (his blocks, Jarvis's marks: done
// filled, coming hollow, each saying what it is on hover and keyboard focus), three tiles and the bottom line.
const dur = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);
const PRIVATE_TITLE = '[private]';
const privateBlock = (b) => b.title === PRIVATE_TITLE || !!b.private;
/** The block now, the ones after it (lunch among them), and whether today has any block. */
export function doingNow(s) {
  const now = s.now, bl = (s.blocks ?? []).slice().sort((a, b) => a.start - b.start);
  const cur = bl.find((b) => b.start <= now && now < b.end && !b.done) ?? null;
  const day = new Date(now), at = (m) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60).getTime();
  const l = Array.isArray(s.calendar?.lunch) && s.calendar.lunch.length === 2 ? [minutesOf(s.calendar.lunch[0]), minutesOf(s.calendar.lunch[1])] : null;
  const lunch = l && l[0] != null && l[1] != null ? [{ start: at(l[0]), end: at(l[1]), title: 'Lunch', lunch: true }] : [];
  const next = [...bl.filter((b) => b.start > now && !b.done), ...(bl.length ? lunch.filter((x) => x.start > now) : [])].sort((a, b) => a.start - b.start);
  return { cur, next, none: !bl.length, lunch: bl.length ? lunch[0] ?? null : null };
}
const link = (label, page, tab = null) => ({ label, page, ...(tab ? { tab } : {}) });
/** Which of FOCUS Jarvis's half holds, or 'calm'. */
export function focusOf(s) {
  if (s.settingsProblem) return 'settings';
  if (s.approval) return 'handoff';
  if ((s.pending ?? []).length) return 'question';
  if ((s.selfCheck?.problems ?? []).length) return 'selfcheck';
  if (s.stood) return 'stood';
  return 'calm';
}
/** What each part of Jarvis's half and the ring hold to, so Now fits 1180 × 820 in every state. */
export const NOW_PROBLEMS = 2, NOW_LINES = 3, LINE_MAX = 128;
const youTitle = (b) => (privateBlock(b) ? 'A private block' : clip(b.title, 90));
const follows = (b) => `${b.lunch ? 'Lunch' : privateBlock(b) ? 'A private block' : clip(b.title, 40)} follows at ${hm(b.start)}.`;
/** His half: the block he is in, else "No block now" or "No plan for today", and his last words. */
export function youHalf(s) {
  const d = doingNow(s), w = s.lastWords;
  const last = w?.text ? { label: `${w.typed ? 'typed' : 'heard'} ${hm(w.at)} ›`, text: clip(w.text, 150) } : { text: 'nothing heard from you yet today' };
  if (d.none) return { right: 'no plan', headline: 'No plan for today', quiet: true, sub: 'No blocks are planned today.', last };
  if (!d.cur) return { right: d.next.length ? `until ${hm(d.next[0].start)}` : 'the rest of the day', headline: 'No block now', quiet: true, sub: d.next.length ? follows(d.next[0]) : 'Nothing more is planned today.', last };
  const b = d.cur, left = Math.max(0, Math.round((b.end - s.now) / 60000));
  return { right: `${hm(b.start)} → ${hm(b.end)}`, headline: youTitle(b), quiet: false, sub: `${dur(left)} left in this block.${d.next.length ? ` ${follows(d.next[0])}` : ''}`, last };
}
/** The ring: how far through the block (live), else through the working day (grey, "DAY"), else "—"; and the word. */
export function ringOf(s, kind) {
  const d = doingNow(s), c = s.calendar ?? {}, start = minutesOf(c.dayStart) ?? 540, end = minutesOf(c.dayEnd) ?? 1080;
  const nd = new Date(s.now), m = nd.getHours() * 60 + nd.getMinutes() + nd.getSeconds() / 60;
  const pct = d.cur ? Math.round(((s.now - d.cur.start) / (d.cur.end - d.cur.start)) * 100) : m >= start && m <= end ? Math.round(((m - start) / Math.max(1, end - start)) * 100) : null;
  const word = kind === 'calm' ? 'In sync' : kind === 'stood' ? 'Stood down' : 'Your call';
  return { pct: pct == null ? null : Math.max(0, Math.min(100, pct)), block: !!d.cur, word, tone: kind === 'calm' || kind === 'stood' ? '' : 'amber',
    label: pct == null ? 'Outside the working day' : `${pct} percent ${d.cur ? 'of the block done' : 'of the working day gone'}` };
}
/** Who answers, by name and where it runs (addition a, the owner, 2026-12-09: never a bare "local"). */
export function answererOf(s) {
  const a = s.answerer ?? {}, local = s.localName || 'the local model';
  if (s.privateMode) return { name: local, where: 'on this Mac', note: 'private mode' };
  if (a.name) return { name: a.name, where: a.where === 'this Mac' ? 'on this Mac' : a.where ? `at ${a.where}` : '', note: '' };
  return { name: s.answering ?? 'Not signed in', where: '', note: '' };
}
const said = (s) => { const l = lastLineOf(s.lines?.spoken, s.lines?.shown); return l ? { label: `${l.how === 'spoken' ? 'said' : 'shown'} ${hm(l.at)} ›`, text: clip(l.text, 150) } : { text: 'nothing said yet today' }; };
const STATE_DOING = { Thinking: 'Working on your request', Speaking: 'Answering you', Listening: 'Listening' };
/** Jarvis's half when nothing waits on him: the "alongside" line and up to three lines under it, time first. */
function jarvisCalm(s, a) {
  const coming = s.track?.coming ?? [], p = s.pi ?? {}, lines = [];
  const running = p.busy ? (p.today ?? []).filter((h) => h.status === 'running').at(-1) : null;
  const doing = s.state === 'Thinking' && s.doingNow ? s.doingNow : STATE_DOING[s.state] ?? (p.busy ? 'pi is working on your hand-off' : coming.length ? `Next: ${coming[0].text} at ${hm(coming[0].at)}` : 'Nothing more planned today');
  const queue = (s.queue ?? []).length;
  if (queue) lines.push(`Holding ${plural(queue, 'line')} until you next speak`);
  if (running) lines.push(`${hm(running.at)} · pi: “${clip(running.task, 46)}”`);
  const nextShown = STATE_DOING[s.state] || p.busy ? 0 : 1; // at rest, the first coming mark is already the line above
  for (const c of coming.slice(nextShown)) { if (lines.length >= NOW_LINES - 1) break; lines.push(c.long); }
  if (!p.busy) lines.push(s.settingsProblem || p.project == null ? "pi can't start: the settings can't be used" : p.lastEnd ? `pi is idle; its last hand-off finished at ${hm(p.lastEnd)}` : 'pi is idle, ready for a hand-off');
  return { tone: '', who: `${s.name || 'Jarvis'} ● ${s.state || 'At rest'}`, right: [a.name, a.where.replace(/^(on|at) /, ''), s.chooser?.thinking ? s.chooser.thinking : ''].filter(Boolean).join(' · '), doing, lines: lines.slice(0, NOW_LINES), said: said(s) };
}
/** Jarvis's half: what waits on him first (the focus order agreed), else calm. */
export function jarvisHalf(s, kind) {
  const name = s.name || 'Jarvis', a = answererOf(s);
  if (kind === 'settings') return { tone: 'amber', title: "Requests are refused: the settings can't be used", who: `${name} ● Requests refused`, right: 'a settings file', titleLine: "Requests are refused: the settings can't be used", note: s.settingsProblem, clamp: { note: 4 }, link: link('All of it: Settings → Files', 'settings', 'files') };
  if (kind === 'handoff') {
    const p = approvalPanel(s), ap = s.approval;
    return { tone: 'amber', title: p.title, who: `${name} ● Waiting on you`, right: 'for pi', titleLine: p.headline, clamp: { titleLine: 2 }, tags: p.tags, prompt: p.code, actions: [act('pi_send', ap.auto ? 'Send now' : 'Send', { tone: 'fill' }), act('pi_dont', "Don't send")],
      hint: [ap.auto ? `asking pi in ${ap.auto} s` : '', s.editYesByVoice === true ? 'or say “yes, go ahead”' : 'or say “send”'].filter(Boolean).join(' · ') };
  }
  if (kind === 'question') { const q = s.pending; return { tone: 'amber', title: 'Waiting for your answer', who: `${name} ● Waiting on you`, right: 'a question', titleLine: clip(q[0].brief, 220), clamp: { titleLine: 3 }, note: [q[0].at ? `asked ${hm(q[0].at)}` : '', q.length > 1 ? `and ${plural(q.length - 1, 'more question')}` : '', 'asked again when your next exchange ends'].filter(Boolean).join(' · '), link: link('Day → Plan', 'day', 'plan'), said: said(s) }; }
  if (kind === 'selfcheck') {
    const c = s.selfCheck, ps = c.problems ?? [];
    return { tone: 'amber', title: 'Self-check', who: `${name} ● Self-check`, right: Number.isFinite(c.at) ? `checked ${hm(c.at)}` : '', titleLine: ps.length === 1 ? '1 thing needs you' : `${num(ps.length)} things need you`, problems: ps.slice(0, NOW_PROBLEMS).map((p) => clip(p.text, 300)), more: ps.length > NOW_PROBLEMS ? `and ${plural(ps.length - NOW_PROBLEMS, 'more problem')}` : '', link: link('Systems → This Mac', 'systems', 'mac') };
  }
  if (kind === 'stood') {
    const q = (s.queue ?? []).length;
    return { tone: 'grey', title: 'Stood down', who: `${name} ○ Stood down`, right: s.stoodAt ? `since ${hm(s.stoodAt)}` : '', doing: 'Nothing is said or shown unasked', lines: [q ? `Holding ${plural(q, 'line')} for when it ends` : 'Nothing is held yet', 'Reminders wait, and come when it ends', 'Your next request, spoken or typed, ends it'], said: said(s) };
  }
  return jarvisCalm(s, a);
}
/** Today on two tracks, the working day from settings: his blocks (lunch among them) and Jarvis's marks. Positions
 *  in percent of the working day; a mark outside it sits at the edge. Every block and mark carries what it is (tip). */
export function tracksOf(s) {
  const c = s.calendar ?? {}, from = minutesOf(c.dayStart) ?? 540, to = minutesOf(c.dayEnd) ?? 1080, span = Math.max(1, to - from);
  const mins = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const pos = (ms) => Math.round(((Math.max(from, Math.min(to, mins(ms))) - from) / span) * 1000) / 10;
  const d = doingNow(s), now = s.now;
  const all = [...(s.blocks ?? []), ...(d.lunch ? [d.lunch] : [])].filter((b) => mins(b.end) > from && mins(b.start) < to).sort((a, b) => a.start - b.start);
  const cls = (b) => (b.lunch ? 'lunch' : b.done || b.end <= now ? 'done' : b.start <= now ? 'cur' : 'later');
  const nameOf = (b) => (b.lunch ? 'Lunch' : privateBlock(b) ? 'Private' : clip(b.title, 60));
  const blocks = all.map((b) => ({ left: pos(b.start), width: Math.max(0.4, Math.round((pos(b.end) - pos(b.start)) * 10) / 10), cls: cls(b), name: cls(b) === 'done' ? '' : nameOf(b), tip: `${hm(b.start)} to ${hm(b.end)} ${nameOf(b)}${b.done ? ', done' : ''}` }));
  const t = s.track ?? { done: [], coming: [] };
  const marks = [
    ...(t.done ?? []).map((m) => ({ at: m.at, left: pos(m.at), coming: false, tip: `${hm(m.at)} ${m.words}` })),
    ...(t.coming ?? []).map((m) => ({ at: m.at, left: pos(m.at), coming: true, tip: `${hm(m.at)} ${m.text}, planned` })),
  ].sort((a, b) => a.at - b.at);
  const inDay = mins(now) >= from && mins(now) <= to;
  return { from: clock(from), to: clock(to), now: inDay ? pos(now) : null, blocks, marks, line: t.line ?? '',
    youLabel: all.length ? `Your blocks today: ${all.map((b) => `${hm(b.start)} to ${hm(b.end)} ${nameOf(b)}`).join(', ')}` : 'No blocks today',
    jLabel: `${s.name || 'Jarvis'}: ${plural((t.done ?? []).length, 'thing')} done, ${num((t.coming ?? []).length)} planned` };
}
function nowPage(s) {
  const kind = focusOf(s), t = ledgerTotals(s), f = footprint(s.reading, s.roles), a = answererOf(s);
  const pending = s.pending ?? [], queue = s.queue ?? [], open = s.openItems ?? [];
  const waits = [s.approval ? '1 hand-off for your send' : '', pending.length ? plural(pending.length, 'question') : ''].filter(Boolean);
  const loaded = !!(s.local?.own && s.local?.running), fpl = loaded && f?.measured ? f.parts.find((p) => p.id === 'model') : null;
  const tiles = [
    { title: 'Waiting on you', big: waits.length ? waits.join(' and ') : 'Nothing.', tone: waits.length ? 'amber' : '', sub: [queue.length ? `${num(queue.length)} in the quiet queue` : '', open.length ? plural(open.length, 'open item') : ''].filter(Boolean).join(' · ') || 'nothing in the queue', link: s.approval && !pending.length ? link('Pi →', 'systems', 'pi') : link('Day →', 'day', 'plan') },
    { title: 'Who is answering', big: a.name, sub: [a.where, a.note, s.chooser?.thinking ? `thinking ${s.chooser.thinking}` : '', `voice: ${voiceName(s)}`].filter(Boolean).join(' · '), link: link('Choose →', 'systems', 'models') },
    { title: 'Footprint', big: footprintLine(f), mono: true, sub: f?.measured ? [fpl ? `of which ${s.localName || 'the local model'} ${num(fpl.mb)} MB` : '', ...f.parts.filter((p) => p.id !== 'model' || !fpl).slice(0, 3).map((p) => `${p.label.toLowerCase()} ${num(p.mb)}`)].filter(Boolean).join(' · ') : "Jarvis's memory, all its parts together", link: link('By part →', 'systems', 'mac') },
  ];
  const sc = s.selfCheck ?? {}, scn = (sc.problems ?? []).length;
  const bottom = [
    { text: s.ledgerProblem ? 'left this Mac today: not known, the record couldn\'t be read' : `left this Mac today: ${plural(t.out.length, 'request')} to ${t.to} · ${t.caps ? plural(t.caps, 'screen capture') : 'no screen captures'} · ${num(t.mac.length)} answered here`, link: link('Privacy →', 'privacy', 'today') },
    !Number.isFinite(sc.at) ? { text: 'self-check: not run yet' } : scn ? { text: `self-check ${hm(sc.at)}: ${plural(scn, 'problem')}`, tone: 'amber' } : { text: `self-check ${hm(sc.at)} ok` },
  ];
  return { now: { kind, you: youHalf(s), ring: ringOf(s, kind), jarvis: jarvisHalf(s, kind), tracks: tracksOf(s), tiles, bottom } };
}

/** What needs him, counted: the sidebar's and the tabs' amber counts. */
export function needsYou(s) {
  const q = (s.pending ?? []).length, old = s.oldFacts?.due ? (s.oldFacts.items ?? []).length : 0, sc = (s.selfCheck?.problems ?? []).length, h = s.approval ? 1 : 0, set = s.settingsProblem ? 1 : 0;
  return { groups: { now: 0, day: q + old, systems: h + sc, privacy: 0, settings: set }, tabs: { plan: q, remembered: old, pi: h, mac: sc, files: set } };
}
const BADGE = { pi: (n) => `${num(n)} waiting`, files: () => '1 problem', mac: (n) => `${num(n)} to look at` };

const BUILDERS = { now: { '': nowPage }, day: { plan: dayPlan, items: dayItems, handover: dayHandover, remembered: dayRemembered }, systems: { models: systemsModels, voice: systemsVoice, pi: systemsPi, tools: systemsTools, mac: systemsMac }, privacy: { today: privacyToday, modes: privacyModes, guarantees: privacyGuarantees, places: privacyPlaces }, settings: { files: settingsFiles, values: settingsValues, keys: settingsKeys, about: settingsAbout } };

/** One page: an entry of the sidebar and one of its tabs (its first when none or an unknown one is asked), from the
 *  snapshot `s`. Never throws: a part that fails says so on the page. */
export function buildPage(id, s, tab = null) {
  const page = PAGES.includes(id) ? id : 'now';
  const tabs = TABS[page], t = tabs.includes(tab) ? tab : tabs[0] ?? null;
  let body;
  try { body = BUILDERS[page][t ?? ''](s); } catch (e) { body = { columns: [[{ title: t ? TAB_TITLES[t] : TITLES[page], note: `This page couldn't be built: ${clip(e?.message ?? e, 120)}` }]] }; }
  let need = { groups: {}, tabs: {} }; try { need = needsYou(s); } catch { /* the counts are left out */ }
  const items = (s.openItems ?? []).length;
  return {
    id: page, tab: t, title: TITLES[page], lead: LEADS[page] ?? '',
    nav: PAGES.map((p, i) => ({ id: p, title: TITLES[p], key: `⌘${i + 1}`, count: need.groups[p] || 0 })),
    tabs: tabs.map((x) => { const n = need.tabs[x] || 0; return { id: x, title: TAB_TITLES[x], badge: n ? (BADGE[x] ?? num)(n) : x === 'items' && items ? num(items) : '', tone: n ? 'amber' : '' }; }),
    header: header(s), timed: TIMED.has(pageKey(page, t)), ...body,
  };
}
