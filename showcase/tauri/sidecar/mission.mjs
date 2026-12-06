// Local-only build (feature 21, part b): Mission Control. Its own window, opened from the tray icon, by reopening the
// app, or by "bring up Mission Control"; closed with Esc, its close button or "close Mission Control".
//
// Guarantee 11 (the owner, 2026-11-28): it shows only what Roamies already has on the Mac. Opening it, or any page of
// it, makes no request to any model, sends nothing anywhere, adds no line to the ledger and writes no setting. This
// module builds each page from a snapshot of what the sidecar already knows (`src`, gathered by sidekick.mjs) and
// imports nothing that can reach a model, the network or a file it would write (test/mission.test.mjs checks its
// imports: none). Every page is worded here, by code.
//
// Round 3, item 3, step 1 (feature 48, guarantee 11's third control of its own): the chooser, on the Models and voice
// page. It sets which of the models listed in settings.json (models.choices) answers, and the thinking level, as the
// menu does; what it writes is state.json only, it sends nothing and makes no request, and a model not listed there
// can't be chosen (sidekick.mjs chooseModel and chooseThinking check it again).

export const PAGES = Object.freeze(['overview', 'today', 'privacy', 'models', 'pi', 'memory', 'tools', 'safeguards', 'settings']);
export const TITLES = Object.freeze({ overview: 'Overview', today: 'Today', privacy: 'Privacy', models: 'Models and voice', pi: 'Pi', memory: 'Memory', tools: 'Tools', safeguards: 'Safeguards', settings: 'Settings' });
/** Pages with a value that changes with time alone (a clock, a now line, memory): refreshed every
 *  limits.missionRefreshSeconds while shown. The others are sent again only when something they show changes. */
export const TIMED = Object.freeze(new Set(['overview', 'today', 'models']));
export const TEST_LINE = 'This is how I sound. Mission Control asked for a test line.';
/** Controls that change something; everything else only shows, copies or opens. */
export const ACTS = Object.freeze(['stand_down', 'pi_send', 'pi_dont', 'pi_stop', 'item_dealt', 'item_go', 'fact_forget', 'fact_keep', 'wording_forget', 'test_line', 'show_private', 'hide_private', 'open', 'model_choose', 'thinking_set']);
/** What "Open …" may open: Roamies' own files and folders only, by name (the page never sends a path). */
export const OPENABLE = Object.freeze(['settings', 'reference', 'logs', 'records', 'local-only', 'daily']);

// ---- the phrases ("bring up Mission Control", "close Mission Control") are in phrases.mjs, with the small words every
// phrase answered by code shares.

// ---- wording helpers
const pad = (n) => String(n).padStart(2, '0');
export const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const num = (n) => Math.round(Number(n) || 0).toLocaleString('en-GB');
const plural = (n, w, ws = `${w}s`) => `${num(n)} ${n === 1 ? w : ws}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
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
/** Masking: on only when it is on in settings.json and its list has a word that is used. s.masking: { setting (true,
 *  false, or null when settings.json can't be read), groups: { people: n, … } (the usable entries, counted) }. */
export function maskingState(s) {
  const m = s.masking ?? {}, total = Object.values(m.groups ?? {}).reduce((a, n) => a + n, 0);
  if (m.setting == null) return { on: null, word: '', words: '', line: '' };
  if (m.setting === false) return { on: false, word: 'off', words: 'none used: masking is off in settings.json', line: 'off in settings.json' };
  return total ? { on: true, word: 'on', words: plural(total, 'word'), line: `on, ${plural(total, 'word')}` } : { on: false, word: 'off', words: 'none listed', line: 'off, no words listed' };
}
/** pi's sandbox: s.sandbox true, false, or null when settings.json can't be read. */
export const sandboxState = (s) => (s.sandbox == null ? { on: null, word: '' } : { on: !!s.sandbox, word: s.sandbox ? 'on' : 'off' });
/** The voice that speaks: s.voice { engine, kokoro (its voice name), mac (the Mac voice's name) }. */
export function voiceName(s) {
  const v = s.voice ?? {};
  if (v.engine === 'kokoro') return `Kokoro, ${v.kokoro ? v.kokoro.split(',').join(' and ') + (v.kokoro.includes(',') ? ', blended' : '') : 'its voice'}`;
  return `the Mac's voice${v.mac ? `, ${v.mac}` : ''}`;
}
/** The local model, from settings and the server Roamies starts, never by asking it (guarantee 11). s.local:
 *  { address (local.address, '' when off), own (Roamies starts the server at that address), running (that server is
 *  running), model (local.start.model when Roamies starts it, else local.model), last (ms of its last ledger line) }. */
export function localState(s) {
  const l = s.local ?? {};
  if (!l.address) return { word: 'off', model: 'none', where: 'not set', means: 'Off: local.address in settings.json is empty, so no local model is used.' };
  const model = l.model || "the server's first model";
  if (l.own) return l.running
    ? { word: 'running', model, where: l.address, means: 'Running: Roamies started its server, and it is up now.' }
    : { word: 'asleep', model, where: l.address, means: 'Asleep: Roamies starts its server at the next request that needs it.' };
  return { word: 'set up', model, where: l.address, means: "Set up: your own server at this address. Whether it is up isn't checked from here, since that would be a request to it." };
}
/** Every way the microphone can open, from the switches and settings that govern each (s.hearing). */
export function hearingRows(s) {
  const h = s.hearing ?? {}, secs = `${num(h.seconds ?? 10)} s`;
  if (!h.keys) return [row('The microphone opens', 'never: talkKeys is off in settings.json')];
  return [
    row('Talk keys', `while you hold ${h.keys}`),
    row('A question with buttons', `for ${secs} after it is said, when you asked by voice`),
    row(`${s.name || 'Jarvis'}'s own question`, h.questions ? `for ${secs} after it is said, when you asked by voice` : 'off: autoListenQuestions in settings.json'),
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
    unasked: s.budget ? `Unasked ${num(s.budget.spoken)} of ${num(s.budget.perHour)} this hour` : '',
    standDown: stood ? null : act('stand_down', 'Stand down', { tone: 'amber' }),
  };
}

// ---- pieces shared by several pages
function approvalPanel(s) {
  const a = s.approval;
  if (!a) return null;
  return {
    title: 'Waiting for your send', tone: 'amber',
    items: [{ text: a.auto ? `Asking pi in ${a.auto} s` : 'Send to pi?', sub: [a.mode === 'edit' ? 'can edit' : 'read only', a.project, a.followUp ? 'continues the last pi task' : ''].filter(Boolean).join(' · ') }],
    code: a.prompt,
    actions: [act('pi_send', a.auto ? 'Send now' : 'Send', { tone: 'accent' }), act('pi_dont', "Don't send")],
    note: a.mode === 'edit' ? 'It can edit, so it goes only when you send it.' : '',
  };
}
function todayLedger(s) { return (s.ledger ?? []).filter((l) => dayOf(l.t) === dayOf(s.now)); }
function ledgerTotals(s) {
  const today = todayLedger(s);
  const out = today.filter((l) => l.where === 'provider' && l.kind !== 'pi' && l.kind !== 'signInFailed' && l.kind !== 'download');
  const mac = today.filter((l) => l.where === 'mac' && l.kind !== 'pi' && l.kind !== 'warmup');
  const sent = out.reduce((a, l) => a + (l.tokens?.new ?? 0) + (l.tokens?.cacheRead ?? 0) + (l.tokens?.cacheWrite ?? 0), 0);
  const cached = out.reduce((a, l) => a + (l.tokens?.cacheRead ?? 0), 0);
  const caps = out.reduce((a, l) => a + (l.captures?.marked ?? 0) + (l.captures?.screenshots ?? 0) + (l.captures?.photos ?? 0), 0);
  return {
    out, mac, sent, cached, caps,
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
function processRows(s) {
  const m = s.memory ?? {};
  const roamies = [m.page ? `page ${mb(m.page)}` : '', m.shell ? `shell ${mb(m.shell)}` : '', m.sidecar ? `sidecar ${mb(m.sidecar)}` : ''].filter(Boolean).join(' · ');
  return roamies || 'reading…';
}

// ---- the pages
function overview(s) {
  const t = ledgerTotals(s);
  const now = (s.recent ?? []).filter((r) => r.kind === 'ask' || r.kind === 'said').slice(0, 2);
  const heard = now.find((r) => r.kind === 'ask'), said = now.find((r) => r.kind === 'said');
  const blocks = blockRows(s).filter((b) => b.tag === 'Now' || b.tag === 'Next').slice(0, 3);
  const done = (s.blocks ?? []).filter((b) => b.done).length;
  const queue = s.queue ?? [];
  return {
    columns: [
      [
        { title: 'Now', rows: [heard ? row(`Heard, ${hm(heard.at)}`, clip(heard.text, 160)) : row('Heard', 'nothing yet today'), said ? row('Said', clip(said.text, 200)) : null].filter(Boolean) },
        approvalPanel(s),
        { title: `Quiet queue · ${num(queue.length)}`, items: queue.slice(0, 6).map((q) => ({ text: clip(q.text ?? q.brief ?? q.kind, 140) })), note: queue.length ? 'Given when you next speak, or ask "anything waiting?"' : 'Nothing is waiting.' },
      ].filter(Boolean),
      [
        { title: 'Today', rows: [row('Blocks', `${num(done)} of ${num((s.blocks ?? []).length)} done`), row('Due', s.due ? `${num(s.due.today)} today · ${num(s.due.overdue)} overdue` : '')], items: blocks, dial: dial(s) },
        { title: `Open items · ${num((s.openItems ?? []).length)}`, items: openItemRows(s, false).slice(0, 4) },
        handoverPanel(s),
      ],
      [
        { title: 'Systems', rows: [row('Answering', s.answering ?? ''), row('Local model', localState(s).word), row('Voice', voiceName(s)), row('Pi', s.pi?.busy ? 'working' : 'idle'), row('Roamies itself', processRows(s), { mono: true })] },
        selfCheckPanel(s),
        { title: 'This Mac', rows: s.machine ? [row('Memory', `${gb(s.machine.used)} of ${gb(s.machine.total)}`, { mono: true }), row('Disk', s.machine.diskFree != null ? `${gb(s.machine.diskFree)} free` : '', { mono: true }), row('Swap', s.machine.swap ? gb(s.machine.swap) : 'none', { mono: true })] : [] },
        { title: 'Left this Mac today', big: num(t.out.length), bigNote: `requests to ${s.providerLabel ?? 'Anthropic'} · ${num(t.sent)} tokens${t.caps ? ` · ${plural(t.caps, 'screen capture')}` : ''}`, rows: t.out.slice(-3).reverse().map((l) => row(hm(l.t), `${tokensOf(l)} tokens${(l.captures?.screenshots ?? 0) + (l.captures?.marked ?? 0) ? ' · screen capture' : ''}`, { mono: true })), note: 'This list shows only the time and size of each request, never what was in it.' },
        { title: 'Authority', groups: [{ title: 'Does when told', lines: ['reads, reminders, the calendar'] }, { title: 'Asks first', lines: ['edits through pi, a named note'] }, { title: 'Never', lines: ['deletes, the network, an app you didn\'t name'] }] },
      ],
    ],
  };
}

/** Feature 42: the self-check's last result (s.selfCheck: { at, problems: [{ kind, text }] }), as it was: opening the page
 *  checks nothing. */
export function selfCheckPanel(s) {
  const c = s.selfCheck ?? {};
  if (!Number.isFinite(c.at)) return { title: 'Self-check', items: [], note: 'Not checked yet: the first check is a minute after Roamies starts.' };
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

function today(s) {
  const due = (s.dueItems ?? []).map((d) => ({ text: clip(d.title, 160), sub: d.when, tone: d.overdue ? 'amber' : '' }));
  const pending = (s.pending ?? []).map((p) => ({ text: clip(p.brief, 160), sub: p.at ? `asked ${hm(p.at)}` : '' }));
  return {
    lead: `${hm(s.now)} · ${num((s.blocks ?? []).filter((b) => b.done).length)} of ${num((s.blocks ?? []).length)} blocks done`,
    columns: [
      [{ title: 'The day', dial: dial(s), big: true }],
      [
        { title: 'Plan', items: blockRows(s) , note: (s.blocks ?? []).length ? '' : 'No blocks planned today.' },
        { title: 'Due', items: due, note: due.length ? '' : 'Nothing due today or overdue.' },
        { title: `Waiting for your answer · ${num(pending.length)}`, items: pending, note: pending.length ? 'Asked again when your next exchange ends.' : 'No question is waiting.' },
      ],
    ],
  };
}

function privacy(s) {
  const t = ledgerTotals(s), today = todayLedger(s).slice().reverse();
  const p = s.privateItems ?? { todos: 0, notes: 0 };
  const shown = s.privateShown ?? null;
  const masking = maskingState(s);
  const groups = Object.entries(s.masking?.groups ?? {}).filter(([, n]) => n > 0).map(([g, n]) => `${num(n)} ${g}`);
  return {
    lead: 'What left this Mac today, and what never does.',
    columns: [
      [
        { title: longDate(s.now), stats: [
          { big: num(t.out.length), text: `requests to ${s.providerLabel ?? 'Anthropic'} · ${num(t.sent)} tokens, ${num(t.cached)} of them read from its cache` },
          { big: num(t.caps), text: `screen capture${t.caps === 1 ? '' : 's'} · ${plural(t.windows, 'window text')} · ${plural(t.files, 'file text')}${t.fileChars ? ` (${num(t.fileChars)} characters)` : ''}` },
          { big: num(t.mac.length), text: `answered on this Mac · ${num(t.priv)} of them private · ${plural(t.pi, 'hand-off')} to pi` },
        ] },
        { title: 'The ledger', table: { head: ['Time', 'Kind', 'Went to', 'Tokens'], rows: today.slice(0, 60).map((l) => [hm(l.t), KIND_WORD[l.kind] ?? l.kind, ledgerWhere(l), tokensOf(l)]) },
          note: "Times, sizes and kinds only; never what was said. Not counted, because Roamies can't see them: what the claude program sends by itself, and pi's own requests." },
      ],
      [
        { title: 'Private mode', chip: { text: s.privateMode ? 'On' : 'Off', tone: s.privateMode ? 'accent' : '' },
          rows: [row('Phrases', '"keep this private" · "back to Claude"')],
          note: `${plural(p.todos, 'private to-do')}, ${plural(p.notes, 'private note')}. Claude gets the count, never a title.`,
          ...(shown ? { items: shown.map((x) => ({ text: x })), actions: [act('hide_private', 'Hide them')] } : s.company ? { items: p.todos + p.notes ? [{ text: 'Not while you have company.' }] : [] } : { actions: p.todos + p.notes ? [act('show_private', 'Show them here')] : [] }) },
        { title: 'Company', chip: { text: s.companyEnabled === false ? 'Switched off' : s.company ? 'On' : 'Off', tone: s.company ? 'accent' : '' },
          rows: [row('Phrases', '"we have company" · "we\'re alone again"')],
          note: 'While it is on, only neutral lines are spoken ("Something for you on screen"); everything else is shown. It ends only with the phrase.' },
        { title: 'Masking', chip: { text: masking.on ? 'On' : 'Off', tone: masking.on ? 'accent' : '' },
          rows: [row('Words', masking.on ? `${masking.words}: ${groups.join(', ')}` : masking.words)],
          note: `${t.swaps ? `Swapped for stand-ins ${plural(t.swaps, 'time')} in ${plural(t.masked, 'request')} today; ${num(t.back)} swapped back. ` : ''}Not masked: pictures, what pi sends, words not on your list, words misheard.` },
        { title: 'Files', note: "A file's contents go to a model only when you name it or say yes. Finding a file by name never asks a model." },
      ],
    ],
  };
}

/** The last request's wait, from timing.mjs's line kept in memory (ms): hearing, prompt reading, reply, voice. */
const secs = (ms) => (Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 100) / 10 : null);
const ROUTE = { claude: 'Claude', 'local': 'the local model', 'local-private': 'the local model, private' };
function lastRequest(tm) {
  const bars = [['hearing', secs(tm.hearing)], ['reading the prompt', secs(tm.reading)], ['the reply', secs(tm.reply)], ['voice', secs(tm.voice)]].filter(([, v]) => v != null);
  const total = secs(tm.toFirstSound);
  const where = `${ROUTE[tm.route] ?? 'Claude'}${tm.thinking ? `, thought (${tm.thinking})` : ''}`;
  return { title: 'The last request, in seconds', bars, note: `${where}${tm.at ? `, at ${hm(tm.at)}` : ''}. ${total != null ? `From the end of your words to the first spoken word: ${total} s.` : tm.hearing == null ? 'Typed, so there is no hearing time.' : 'Not spoken back.'} Kept in memory only, never written.` };
}
const LEVELS = Object.freeze(['off', 'low', 'medium', 'high']);
const LEVEL_LABELS = Object.freeze({ off: 'Off', low: 'Low', medium: 'Medium', high: 'High' });
/** Round 3, item 3, step 1: the chooser. Each model settings.json lists, where a request goes with it, and Use; the
 *  thinking levels up to the ceiling. */
function chooser(c) {
  if (!c) return { title: 'Choose the model', note: 'settings.json can\'t be used, so nothing can be chosen.' };
  const ceiling = LEVELS.indexOf(c.ceiling);
  return {
    title: 'Choose the model',
    items: c.entries.map((e) => ({ text: e.name, sub: `${e.where === 'this Mac' ? 'this Mac, nothing sent out' : `sent to ${e.where}`}${e.usable ? '' : e.where === 'this Mac' ? ' · off (local.address)' : ' · not signed in'}`, ...(e.entry === c.chosen ? { tag: 'chosen', tone: 'accent' } : {}),
      actions: [act('model_choose', 'Use', { id: e.entry, disabled: e.entry === c.chosen || !e.usable })] })),
    note: `Thinking: ${c.thinking}. Every day: ${c.everyday}, at most ${c.ceiling}; "think it through" asks for ${c.effort} once (models in settings.json). Only the models settings.json lists can be chosen; this writes state.json and sends nothing.`,
    actions: LEVELS.map((l, i) => act('thinking_set', LEVEL_LABELS[l], { id: l, ...(l === c.thinking ? { tone: 'accent' } : {}), disabled: i > ceiling || l === c.thinking })),
  };
}
function models(s) {
  const tm = s.timing;
  return {
    lead: 'Who answers, who speaks, and how long it takes.',
    columns: [
      [
        chooser(s.chooser),
        { title: s.answering ?? 'Claude', rows: [row('Model', s.model ?? 'not signed in'), row('Reached through', s.reach ?? ''), row('Conversation', s.conversation ?? '', { mono: true })] },
        ((l) => ({ title: `Local model · ${l.word}`, rows: [row('Model', l.model), row('Where', l.where, { mono: true }), row('Used when', 'chosen, Claude can\'t be reached, or private mode'), row('Last used', s.local?.last && dayOf(s.local.last) === dayOf(s.now) ? hm(s.local.last) : 'not today')], note: l.means }))(localState(s)),
        ...(tm ? [lastRequest(tm)] : []),
      ],
      [
        { title: 'Voice', rows: [row('Speaks with', voiceName(s)), row('Helper', s.voiceHelper ?? ''), row('If it fails', "the Mac's own voice")], actions: [act('test_line', 'Say a test line')] },
        { title: 'Hearing', rows: [row('Recognised by', 'this Mac, never sent out'), ...hearingRows(s), row('Right now', s.mic ? 'open' : 'closed')] },
        { title: 'Answered by code, no model', words: s.phrases ?? [] },
      ],
    ],
  };
}

function piPage(s) {
  const p = s.pi ?? {};
  return {
    lead: 'The hands. Pi works on files only after you have seen the task and said send.',
    columns: [
      [
        approvalPanel(s) ?? { title: 'Waiting for your send', note: 'No hand-off is waiting.' },
        { title: 'Earlier today', items: (p.today ?? []).map((h) => ({ text: clip(h.task, 160), sub: [hm(h.at), h.mode === 'edit' ? 'can edit' : 'read only', h.status].filter(Boolean).join(' · ') })),
          note: (p.today ?? []).length ? '' : 'No hand-off today.', actions: [act('open', 'Open the records folder', { id: 'records' })] },
        ...(p.undo ? [{ title: 'Undo the last changes', note: `The project as it was before the hand-off of ${p.undo.when}. Roamies doesn't run this; copy it into Terminal if you want the files back.`, code: p.undo.command, copy: p.undo.command }] : []),
      ],
      [
        { title: 'Where it works', rows: [row('Project', p.project ?? '', { mono: true }), row('Other projects', plural(p.projects ?? 0, 'listed', 'listed')), row('Read-only folders', plural(p.readOnly ?? 0, 'listed', 'listed')), row('Time limit', p.maxMinutes ? `${num(p.maxMinutes)} minutes` : ''), row('Docker here', p.docker ? 'allowed' : 'not allowed')] },
        { title: 'The sandbox', chip: { text: sandboxState(s).word, tone: sandboxState(s).on ? 'accent' : 'amber' },
          note: sandboxState(s).on === null ? "settings.json can't be read, so pi isn't started." : sandboxState(s).on ? "Pi may write only in the project. It can't read your keys, your settings or Roamies' own records. When pi stops, everything its commands started is ended. Not stopped by the sandbox: pi's commands can signal your other processes; Docker containers keep running." : 'The sandbox is off in settings.json: pi runs with your full access.' },
        { title: 'Stop', actions: [act('pi_stop', 'Stop pi now', { tone: 'amber', disabled: !p.busy })], note: p.busy ? 'Pi is working.' : 'Pi is idle.' },
      ],
    ],
  };
}

function memoryPage(s) {
  const facts = s.facts ?? [], old = s.oldFacts ?? { due: false, items: [] };
  return {
    lead: 'What Jarvis carries from one day to the next. All of it is on this Mac and yours to read.',
    columns: [
      [
        { title: `Open items · ${num((s.openItems ?? []).length)}`, items: openItemRows(s, true), note: (s.openItems ?? []).length ? '' : 'No open items.' },
        handoverPanel(s),
      ],
      [
        ...(old.due ? [{ title: `Old facts: keep or forget? · ${num(old.items.length)}`, items: old.items.map((f) => ({ text: clip(f.text, 200), sub: clip(f.why, 240), actions: [act('fact_keep', 'Keep', { id: f.id }), act('fact_forget', 'Forget', { id: f.id, ask: `Forget "${clip(f.text, 80)}" for good?` })] })), note: 'Set aside: not given to Jarvis, and never deleted unless you say Forget. Keep brings one back; a kept fact isn\'t listed again for 90 days.' }] : []), // the owner's second queue, item 3 (K6; guarantee 11)
        { title: `Facts it remembers · ${num(facts.length)}`, items: facts.map((f) => ({ text: clip(f.text, 200), actions: [act('fact_forget', 'Forget', { id: f.id, ask: `Forget "${clip(f.text, 80)}"?` })] })), note: facts.length ? '' : 'Nothing remembered yet.' },
        { title: 'In the vault', rows: [row('Vault', s.vault ?? 'none set', { mono: true }), row("Today's note", s.dailyNote ?? '', { mono: true })],
          note: 'Notes are only ever added to. A note you name is changed after you see the change and say save. Nothing is deleted.', actions: s.dailyNote ? [act('open', "Show today's note in Finder", { id: 'daily' })] : [] },
      ],
    ],
  };
}

/** The guarantees in plain words (CLAUDE.md), with a state only where code can check one. */
export function guarantees(s) {
  const g = s.guards ?? {};
  return [
    { n: 1, text: `Only your conversation with ${s.providerLabel ?? 'Anthropic'} leaves this Mac`, sub: 'No update checks, telemetry or cloud voices. Super Productivity is reached on this Mac only.' },
    { n: 2, text: 'Roamies runs no command for you', sub: 'Files are read when you ask. pi does the work, after you send it.' },
    { n: 3, text: 'A hand-off that can edit waits for your send', sub: 'By voice or click. Never on a timer.' },
    { n: 4, text: 'An undo snapshot is taken before every hand-off that can edit', sub: g.lastSnapshot ? `Last one: ${g.lastSnapshot}.` : 'None taken yet.' },
    { n: 5, text: `${g.neverLook != null ? `${num(g.neverLook)} apps are` : 'The apps on your list are'} never looked at`, sub: 'Never captured, read or worked in; the check fails closed.' },
    { n: 6, text: 'Apps are opened by name only', sub: 'Clicks and typing happen only in the app in front, and only when asked.' },
    { n: 7, text: "pi never starts in the folder that holds your settings", sub: '' },
    { n: 8, text: 'The microphone opens by itself only to hear an answer', sub: `For ${num(g.answerWindow ?? 10)} seconds after a question. Anything that is not an answer is discarded.` },
    { n: 9, text: 'Words on your masking list never go to the provider', sub: '', state: maskingState(s).word || null },
    { n: 10, text: "What Roamies says about pi's work never repeats a command", sub: 'And five events are always said: a package installed, a file deleted or moved, an unnamed file changed, the network reached, anything pushed.' },
    { n: 11, text: 'Mission Control only shows', sub: 'Opening it asks no model, sends nothing, adds no ledger line and writes no setting. Private titles stay in this window.' },
    { n: 12, text: `Roamies talks only to ${s.providerLabel ?? 'Anthropic'} and the local model`, sub: 'A sign-in, key or model for any other provider is refused before anything is stored. Below that, every connection Roamies opens is checked against Anthropic\'s API and this Mac; anything else is refused, logged and said once. The one exception: the claude program\'s download from registry.npmjs.org, at a sign-in, only after your yes.' },
  ];
}

function safeguards(s) {
  const g = s.guards ?? {};
  return {
    lead: 'Everything that protects this Mac, in plain words. A state is shown only where code can check it.',
    columns: [
      [{ title: 'The guarantees', list: guarantees(s).map((x) => ({ n: pad(x.n), text: x.text, sub: x.sub, state: x.state ?? null })) }],
      [
        { title: 'Never looked at', words: g.neverLookNames ?? [], note: 'Never captured, read or worked in, by name and by window.' },
        { title: 'Checked now', rows: [row('pi\'s sandbox', sandboxState(s).word), row('Masking', maskingState(s).line), row('settings.json', s.settingsProblem ? 'can\'t be used' : `${num((s.missing ?? []).length)} missing`)] },
        { title: 'Not covered', note: "pi and the claude program are separate programs with their own connections; Roamies can't see what they send. Nor are the browser it opens links in, the natural voice's helper, the local model's server, or the app's own window." },
      ],
    ],
  };
}

function settingsPage(s) {
  const st = s.settings ?? {};
  const missing = s.missing ?? [];
  return {
    lead: 'Yours alone. Jarvis reads settings.json and never writes it, so nothing here is a switch.',
    columns: [
      [
        ...(s.settingsProblem ? [{ title: "The file can't be used", tone: 'amber', note: s.settingsProblem }] : []),
        ...(missing.length ? [{ title: `${plural(missing.length, 'setting')} missing`, tone: 'amber', note: 'Missing from your file, so the defaults apply. Copy them from the reference when you want to change them.', words: missing }] : []),
        { title: 'Files', actions: [act('open', 'Open settings.json', { id: 'settings' }), act('open', 'Open the reference', { id: 'reference' })] },
        { title: 'As they are now', rows: (st.rows ?? []).map((r) => row(r[0], r[1], { mono: !!r[2] })) },
      ],
      [
        { title: 'In settings.json', note: s.switches?.undecided?.length ? `Not in settings.json yet: ${s.switches.undecided.join(', ')}. The stricter value is used until you add ${s.switches.undecided.length > 1 ? 'them' : 'it'}.` : 'Changed only in settings.json; shown here and, greyed, in the icon\'s menu.', rows: (s.switches?.settings ?? []).map((r) => row(r[0], r[1], { mono: true })) },
        { title: 'In the menu', note: 'Set in the icon\'s menu (right click); shown here only.', rows: (s.switches?.menu ?? []).map((r) => row(r[0], r[1])) },
        { title: 'Keys', rows: (s.keys ?? []).map((r) => row(r[0], r[1], { mono: true })) },
        wordingsPanel(s),
        { title: 'About', groups: [{ title: `${s.name || 'Jarvis'}, a local-only build of Roamies`, lines: ['Built for privacy, security and efficiency, running local.', 'Based on Roamies by Ken Kai, AGPL-3.0.'] }],
          rows: [row('This build', s.build ?? '', { mono: true })], actions: [act('open', 'Open LOCAL-ONLY.md', { id: 'local-only' }), act('open', 'Open the logs folder', { id: 'logs' })] },
      ],
    ],
  };
}

/** The owner's second queue, item 5 (39a): the wordings Jarvis has learned (state.json), each with Forget. */
export function wordingsPanel(s) {
  const l = s.wordings ?? [], name = s.name || 'Jarvis';
  const how = s.learn === 'off' ? 'Learning is off (understanding.learn in settings.json).' : s.learn === 'quiet' ? `When ${name} acts on a new wording through the model, he takes it from then on (understanding.learn "quiet").` : `When ${name} acts on a new wording through the model, he asks whether to take it from then on.`;
  return { title: `Your wordings · ${num(l.length)}`, items: l.map((w) => ({ text: `"${clip(w.words, 120)}"`, sub: [w.action, w.learned ? `learned ${longDate(w.learned)}` : '', `used ${plural(w.used ?? 0, 'time')}`].filter(Boolean).join(' · '), actions: [act('wording_forget', 'Forget', { id: w.id, ask: `Forget the wording "${clip(w.words, 80)}"?` })] })),
    note: l.length ? `Matched only when said or typed alone, word for word. ${how}` : `None learned yet. ${how}` };
}

/** Round 2, item 2 (the catalogue plan's step 2): every tool and every action answered by code, what each does, where
 *  it is sent, its size and its uses. Shows only: no control. Forget on a wording stays on the Settings page, and a line
 *  says so (the owner, 2026-12-03; guarantee 11 unchanged). */
export const FORGET_WHERE = 'Your wordings are listed with their tool; to forget one, go to Settings, under Your wordings.';
const BY_CODE = { alone: 'code does it alone', slots: 'code does it once what it needs is said', model: 'the model only' };
const KIND_WORDS = { tool: '', server: 'run by Anthropic', action: 'answered by code, no tool' };
/** Round 2, item 3: the core set's review: what code suggests, and the settings.json line that would do it. Roamies only
 *  proposes; tools.core is changed by him, in settings.json (the owner, 2026-12-01). */
function coreReview(v) {
  if (!v.ready) return { title: 'The core set', note: 'Reviewed once 30 days of Claude\'s requests are counted: a tool used in more than 1 call in 20 is suggested for the core, a core tool not used in that time is suggested out.' };
  if (!v.into.length && !v.out.length) return { title: 'The core set', note: 'Nothing to change, from the last 30 days.' };
  return { title: 'The core set', tone: 'amber', rows: [
    ...v.into.map((x) => row('Suggested for the core', `${x.name} (used ${plural(x.uses, 'time')} in 30 days)`, { mono: true })),
    ...v.out.map((n) => row('Suggested out of the core', `${n} (not used in 30 days)`, { mono: true })),
    row('The line in settings.json', `"tools": { "core": ${JSON.stringify(v.core)} }`, { mono: true }),
  ], note: 'Roamies only suggests; the change is yours to make in settings.json. It takes effect at the next fresh conversation.' };
}
function toolsPage(s) {
  const t = s.tools;
  if (!t) return { columns: [[{ title: 'Tools', note: 'Not known yet.' }], []] };
  const uses = (r) => r.model + r.code;
  const claudeWhere = (r) => (r.core || !t.core ? 'Claude' : 'Claude, through the look-up');
  const where = (r) => [r.claude ? `${claudeWhere(r)}${r.claudeTokens != null ? ` (about ${num(r.claudeTokens)} tokens)` : ''}` : '', r.local ? `the local model (about ${num(r.localTokens)} tokens)` : '', KIND_WORDS[r.kind] ?? ''].filter(Boolean).join(' · ');
  const item = (r) => ({
    text: r.name,
    sub: [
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
  const half = Math.ceil(rows.length / 2);
  const ok = !t.check.missing.length && !t.check.extra.length;
  return {
    lead: `Every tool, and every action answered by code: what it does, where it is sent and how often it was used. Shown only; nothing here changes what is sent. ${FORGET_WHERE}`,
    columns: [
      [
        { title: 'What is sent', rows: [row('To Claude, with every request', `${plural(t.claude.tools, 'tool')}, about ${num(t.claude.tokens)} tokens`), ...(t.rare?.tools ? [row('Through the look-up, when needed', `${plural(t.rare.tools, 'tool')}, about ${num(t.rare.tokens)} tokens`)] : []), row('To the local model', `${plural(t.local.tools, 'tool')}, about ${num(t.local.tokens)} tokens`)],
          note: `Tokens are characters ÷ 4, of each tool's name, description and arguments as sent.${t.core ? ' Claude gets the core set (tools.core in settings.json) and the look-up, which gives and runs the others; the list is the conversation\'s, and a change of tools.core takes effect at the next fresh conversation.' : ''}` },
        ...(t.review ? [coreReview(t.review)] : []),
        ok ? { title: 'The catalogue', note: `Every tool has a row, and every row a tool (${plural(t.rows.length, 'row')}).` }
          : { title: 'The catalogue', tone: 'amber', note: 'The catalogue and the tools disagree.', rows: [...(t.check.missing.length ? [row('Tools with no row', t.check.missing.join(', '), { mono: true })] : []), ...(t.check.extra.length ? [row('Rows with no tool', t.check.extra.join(', '), { mono: true })] : [])] },
        { title: `Tools · ${num(half)}`, items: rows.slice(0, half).map(item) },
      ],
      [
        { title: `Tools · ${num(rows.length - half)}`, items: rows.slice(half).map(item) },
      ],
    ],
  };
}

const GROUPS = ['people', 'organisations', 'projects', 'other'];
/** The masking list's words per group, counted: never the words (mask in settings.json: { people: [...], … }). */
export function maskGroups(mask) {
  const out = {};
  for (const g of GROUPS) { const l = mask && typeof mask === 'object' ? mask[g] : null; if (Array.isArray(l) && l.length) out[g] = l.length; }
  return out;
}

const BUILDERS = { overview, today, privacy, models, pi: piPage, memory: memoryPage, tools: toolsPage, safeguards, settings: settingsPage };

/** One page, from the snapshot `s`. Never throws: a part that fails says so on the page. */
export function buildPage(id, s) {
  const page = PAGES.includes(id) ? id : 'overview';
  let body;
  try { body = BUILDERS[page](s); } catch (e) { body = { columns: [[{ title: TITLES[page], note: `This page couldn't be built: ${clip(e?.message ?? e, 120)}` }]] }; }
  return { id: page, title: TITLES[page], nav: PAGES.map((p) => ({ id: p, title: TITLES[p] })), header: header(s), timed: TIMED.has(page), ...body };
}
