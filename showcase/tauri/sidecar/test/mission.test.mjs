// Feature 21, part b: Mission Control's pages (mission.mjs), its phrases, and how the sidecar wires it. Guarantee 11:
// opening it makes no request, sends nothing, adds no ledger line and writes no setting. Run: node test/mission.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ACTS, FOCUS, OPENABLE, PAGES, PARTS, TABS, TAB_TITLES, TIMED, TITLES, buildPage, clock, dial, doingNow, focusOf, footprint, guarantees, hearingRows, lastLineOf, loadedNote, localState, NOW_LINES, NOW_PROBLEMS, firstSentence, handoffTags, nowFootprint, maskGroups, maskingState, needsYou, pageKey, sandboxState, voiceName, workingDay } from '../mission.mjs';
import { toolsSnapshot } from '../catalogue.mjs';
import { isMissionClose, isMissionOpen } from '../phrases.mjs';
import { STAND_FILL, isStandDown } from '../standdown.mjs';

const sidecar = new URL('..', import.meta.url).pathname;
const src = fs.readFileSync(path.join(sidecar, 'mission.mjs'), 'utf8');
const side = fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8');

// ---- 1. it imports nothing: no model, network, file or process can be reached from it
assert.doesNotMatch(src, /^\s*import\b/m, 'mission.mjs imports nothing');
assert.doesNotMatch(src, /\brequire\(|\bimport\(|\bfetch\(|process\.|globalThis/, 'and loads nothing at run time');

// ---- 2. the phrases, by code: with the small words, typed or said; and the everyday sentences that must not open it
const fill = [...STAND_FILL, 'jarvis', 'sir'];
for (const t of ['bring up Mission Control', 'Jarvis, bring up the Mission Control, please', 'Jarvis, please bring up the Mission Control', 'Bring up mission control, sir.', 'okay jarvis bring up mission control now',
  'open Mission Control', 'open the mission control', 'show Mission Control', 'show me the Mission Control', 'Jarvis, show me mission control, please', 'can you bring up mission control',
  'Jarvis, could you open the Mission Control, please?', 'could you please show me mission control', 'can you show me the mission control sir'])
  assert.ok(isMissionOpen(t, fill), `opens: ${t}`);
for (const t of ['bring up the mission control slides', 'what is mission control?', 'bring up the mission', 'close the control panel', 'bring up Mission Control and the calendar',
  'bring up mission control bring up mission control', 'mission control', '', 'please', 'show me the mission control slides', 'open the mission control app', 'show the mission',
  'you bring up mission control', 'can bring up mission control', 'could open mission control', 'can you', 'show me', 'open mission control can you open mission control',
  'show me how mission control works', 'open a mission control', 'bring mission control up', 'up mission control', 'hide mission control', 'close mission control'])
  assert.ok(!isMissionOpen(t, fill), `doesn't open: ${t}`);
for (const t of ['close Mission Control', 'Jarvis, close the Mission Control, please', 'hide Mission Control', 'hide the mission control, sir', 'could you close mission control', 'Jarvis, can you hide the Mission Control please'])
  assert.ok(isMissionClose(t, fill), `closes: ${t}`);
for (const t of ['close the control panel', 'close mission control and the browser', 'close mission', 'bring up mission control', 'hide the mission', 'hide my mission control notes', 'you close mission control', 'open mission control'])
  assert.ok(!isMissionClose(t, fill), `doesn't close: ${t}`);
// the same matching as the stand-down phrase
for (const t of ['jarvis bring up mission control please', 'bring up mission control slides']) assert.equal(isMissionOpen(t, fill), isStandDown(t, ['bring', 'up', 'mission', 'control'], fill));

// ---- 3. every page from a fixture
const now = new Date(2026, 10, 27, 14, 5).getTime(), at = (h, m) => new Date(2026, 10, 27, h, m).getTime();
const fx = {
  now, name: 'Jarvis', state: 'Speaking', stood: false, budget: { spoken: 2, perHour: 4 }, providerLabel: 'Anthropic',
  recent: [{ kind: 'said', text: 'Epoch 40 of 60, sir.', at: at(14, 4) }, { kind: 'ask', text: 'How is the run going?', at: at(14, 4) }],
  approval: { prompt: 'Add a plot of Dice per epoch to report.md', mode: 'edit', project: '~/Projects/seg', followUp: false, auto: 0 },
  queue: [{ kind: 'checkin', text: 'Check-in: figure for panel 2' }],
  calendar: { dayStart: 540, dayEnd: 1080, lunch: [750, 810] }, // as loadSettings keeps it: minutes since midnight
  blocks: [{ start: at(14, 0), end: at(15, 30), title: 'Retrain on plate 4', done: false }, { start: at(16, 0), end: at(17, 30), title: '[private]', done: false }, { start: at(9, 0), end: at(10, 30), title: 'State of the art', done: true }],
  dueItems: [{ title: 'Finish the state of the art', when: 'today 20:00', overdue: false }], due: { today: 1, overdue: 0 },
  pending: [{ brief: 'Send to pi: create flow.txt', at: at(13, 42) }],
  openItems: [{ id: 'oi-1', text: 'Decide the loss for the boundary class', day: '2026-11-17' }],
  handover: { day: '2026-11-26', decided: ['train on plates 1 to 4'], remember: ['the grant office wants PDFs'] },
  ledger: [ // as the file has them, oldest first
    { t: now - 864e5, kind: 'request', where: 'provider', provider: 'anthropic', tokens: { new: 5 }, captures: {} },
    { t: at(13, 20), kind: 'pi', where: 'provider', provider: '', tokens: {}, captures: {} },
    { t: at(13, 41), kind: 'request', where: 'mac', provider: '', model: 'e4b', tokens: { new: 1200, cacheRead: 0, cacheWrite: 0, out: 110 }, captures: { marked: 0, screenshots: 0, photos: 0 }, private: true },
    { t: at(14, 4), kind: 'request', where: 'provider', provider: 'anthropic', model: 'claude-haiku-5-5', tokens: { new: 1000, cacheRead: 30000, cacheWrite: 0, out: 204 }, captures: { marked: 0, screenshots: 0, photos: 0 }, windowTexts: 0, fileTexts: 0, fileChars: 0, swaps: 2, swapsBack: 1, private: false },
  ],
  answering: 'Claude Haiku 5.5', model: 'Claude Haiku 5.5', reach: 'your Claude subscription', conversation: 'since 09:02 · 12,400 of 40,000 tokens',
  local: { address: 'http://127.0.0.1:8080/v1', own: true, running: false, model: 'Gemma 4 E4B', last: null }, voice: { engine: 'kokoro', kokoro: 'bm_george', mac: 'Daniel' }, voiceHelper: 'ready · 675 MB',
  hearing: { keys: '⌃⌥', seconds: 10, questions: false, snap: 'Control+Option+A', snapSeconds: 12 }, mic: false, phrases: ['stand down', 'bring up Mission Control'], timing: null,
  memory: { page: 86 * 2 ** 20, shell: 25 * 2 ** 20, sidecar: 62 * 2 ** 20 }, machine: { total: 16 * 2 ** 30, used: 11.2 * 2 ** 30, diskFree: 212 * 2 ** 30, swap: 0 },
  privateMode: false, privateItems: { todos: 1, notes: 0 }, privateShown: null,
  masking: { setting: true, groups: maskGroups({ people: ['Alice Example', 'Bob Example'], organisations: ['Acme Example'], projects: [] }) }, sandbox: true,
  facts: [{ id: 'f1', text: 'Figures go out as PDF' }], vault: '~/Documents/vault', dailyNote: 'Daily/2026-11-27',
  pi: { busy: false, today: [{ at: at(13, 20), task: 'Tidy the imports', mode: 'edit', status: 'done · 41 s' }], undo: { when: '13:20', command: 'git -C "/Users/x/p" restore --source=refs/ladoa/2026-11-27_132000 --worktree -- .' }, project: '~/Projects/seg', projects: 3, readOnly: 2, maxMinutes: 60, docker: false, sandbox: true },
  guards: { lastSnapshot: 'today, 13:20', neverLook: 6, neverLookNames: ['1Password', 'Messages'], answerWindow: 10 },
  tools: toolsSnapshot({ sizes: new Map([['open', 400], ['show_day', 800]]), toolUse: { open: { model: 2, code: 0, last: '2026-11-27' } }, wordings: [] }),
  settingsProblem: null, missing: ['mask', 'limits.findMatches'], settings: { rows: [['Working day', '09:00 to 18:00', true]] }, keys: [['Talk', 'hold ⌃⌥']], build: '0.1.34',
};
const ALL = PAGES.flatMap((id) => (TABS[id].length ? TABS[id].map((t) => [id, t]) : [[id, null]]));
assert.deepEqual(PAGES, ['now', 'day', 'systems', 'privacy', 'settings'], 'round 3, item 5: five entries, ⌘1 to ⌘5 (the owner, 2026-12-07: "Systems", not "Helpers")');
assert.deepEqual(TABS, { now: [], day: ['plan', 'items', 'handover', 'remembered'], systems: ['models', 'voice', 'pi', 'tools', 'mac'], privacy: ['today', 'modes', 'guarantees', 'places'], settings: ['files', 'values', 'keys', 'about'] });
assert.equal(new Set(Object.values(TABS).flat()).size, Object.values(TABS).flat().length, 'a tab\'s id is unique');
assert.deepEqual(Object.values(TABS).flat().map((t) => TAB_TITLES[t]), ['Plan', 'Open items', 'Handover', 'Remembered', 'Models', 'Voice and hearing', 'Pi', 'Tools', 'This Mac', 'Today', 'Private, company, masking', 'Guarantees', 'Places', 'Files', 'As they are now', 'Keys and wordings', 'About']);
for (const [id, tab] of ALL) {
  const p = buildPage(id, fx, tab), k = pageKey(id, tab);
  assert.equal(p.id, id); assert.equal(p.tab, tab); assert.equal(p.title, TITLES[id]);
  assert.ok(id === 'now' ? p.now && p.now.you && p.now.jarvis && p.now.tracks && p.now.tiles.length === 3 && p.now.bottom.length === 2 : Array.isArray(p.columns) && p.columns.length >= 1, `${k}: built`);
  assert.deepEqual(p.nav.map((n) => [n.id, n.key]), PAGES.map((x, i) => [x, `⌘${i + 1}`]));
  assert.deepEqual(p.tabs.map((t) => t.id), TABS[id]);
  assert.equal(p.header.name, 'Jarvis'); assert.equal(p.header.when, 'Friday 27 November · 14:05'); assert.equal(p.header.unasked, 'Unasked 2 of 4 this hour');
  assert.equal(p.header.short, 'Fri 27 Nov · 14:05 · unasked 2 of 4', 'the new look\'s top bar');
  assert.equal(p.header.standDown.act, 'stand_down');
  assert.equal(p.timed, TIMED.has(k));
  const text = JSON.stringify(p);
  assert.doesNotMatch(text, /couldn't be built/, `${k} builds`);
  for (const w of ['Alice Example', 'Bob Example', 'Acme Example']) assert.ok(!text.includes(w), `${k}: never a masked word`);
  for (const a of text.matchAll(/"act":"([a-z_]+)"/g)) assert.ok(ACTS.includes(a[1]), `${k}: ${a[1]} is a known control`);
  for (const o of text.matchAll(/"act":"open"[^}]*"id":"([^"]+)"/g)) assert.ok(OPENABLE.includes(o[1]), `${k}: opens ${o[1]} by name`);
  for (const l of text.matchAll(/"link":\{"label":"[^"]*","page":"([a-z]+)"(?:,"tab":"([a-z]+)")?\}/g)) assert.ok(PAGES.includes(l[1]) && (!l[2] || TABS[l[1]].includes(l[2])), `${k}: a link to ${l[1]}/${l[2]} goes somewhere`);
}
assert.deepEqual([...TIMED].sort(), ['day/plan', 'now', 'systems/mac', 'systems/models'], 'the pages with a time-driven value');
assert.deepEqual(ACTS, ['stand_down', 'pi_send', 'pi_dont', 'pi_stop', 'item_dealt', 'item_go', 'fact_forget', 'fact_keep', 'wording_forget', 'shape_forget', 'test_line', 'show_private', 'hide_private', 'open', 'model_choose', 'thinking_set'], 'round 3, item 5: the tabs, links and fold-outs only change what is on screen; round 3, item 6: Forget on a shape, guarantee 11\'s fourth control');
// An unknown entry or tab: Now, or the entry's first tab.
assert.equal(buildPage('nonsense', fx).id, 'now'); assert.equal(buildPage('overview', fx).id, 'now', 'the old names are gone');
assert.equal(buildPage('day', fx, 'nonsense').tab, 'plan'); assert.equal(buildPage('day', fx, 'models').tab, 'plan', 'a tab of another entry');
// Stood down: the state, no Stand down button.
const sd = buildPage('now', { ...fx, stood: true });
assert.equal(sd.header.state, 'Stood down'); assert.equal(sd.header.standDown, null); assert.equal(sd.header.tone, 'grey');
// A part that fails says so; the page still comes.
assert.match(JSON.stringify(buildPage('privacy', { ...fx, ledger: 7 }, 'today')), /couldn't be built/);

// ---- round 3, item 5: every panel of the nine pages before has one place (the plan's 56), found by its title
{
  const PLACES = [
    // Overview (11)
    ['overview', 'Now (heard, said): said', 'now', null, 'Said'], ['overview', 'the hand-off waiting', 'now', null, 'Waiting for your send'], ['overview', 'the quiet queue', 'day', 'plan', /^Quiet queue/],
    ['overview', 'Today with the dial', 'day', 'plan', 'The day'], ['overview', 'open items', 'day', 'items', /^Open items/], ['overview', 'the handover', 'day', 'handover', /^Handover/],
    ['overview', 'Systems', 'now', null, 'Who is answering'], ['overview', 'self-check', 'systems', 'mac', 'Self-check'], ['overview', 'This Mac', 'systems', 'mac', 'This Mac'],
    ['overview', 'left this Mac today', 'privacy', 'today', 'Left this Mac today'], ['overview', 'Authority', 'privacy', 'guarantees', 'Authority'],
    // Today (4)
    ['today', 'the dial', 'day', 'plan', 'The day'], ['today', 'the plan', 'day', 'plan', 'Plan'], ['today', 'due', 'day', 'plan', 'Due'], ['today', 'waiting for your answer', 'day', 'plan', /^Waiting for your answer/],
    // Privacy (6)
    ['privacy', "today's totals", 'privacy', 'today', 'Friday 27 November'], ['privacy', 'the ledger', 'privacy', 'today', 'The ledger'], ['privacy', 'private mode', 'privacy', 'modes', 'Private mode'],
    ['privacy', 'company', 'privacy', 'modes', 'Company'], ['privacy', 'masking', 'privacy', 'modes', 'Masking'], ['privacy', 'files', 'privacy', 'modes', 'Files'],
    // Models and voice (7)
    ['models', 'the chooser', 'systems', 'models', 'Choose the model'], ['models', 'Claude', 'systems', 'models', 'Claude Haiku 5.5'], ['models', 'the local model', 'systems', 'models', /^Local model/],
    ['models', 'the last request', 'systems', 'models', 'The last request, in seconds'], ['models', 'voice', 'systems', 'voice', 'Voice'], ['models', 'hearing', 'systems', 'voice', 'Hearing'], ['models', 'answered by code', 'systems', 'voice', 'Answered by code, no model'],
    // Pi (6)
    ['pi', 'the hand-off waiting', 'systems', 'pi', 'Waiting for your send'], ['pi', 'earlier today', 'systems', 'pi', 'Earlier today'], ['pi', 'undo', 'systems', 'pi', 'Undo the last changes'],
    ['pi', 'where it works', 'systems', 'pi', 'Where it works'], ['pi', 'the sandbox', 'systems', 'pi', 'The sandbox'], ['pi', 'Stop', 'systems', 'pi', 'Stop'],
    // Memory (5)
    ['memory', 'open items', 'day', 'items', /^Open items/], ['memory', 'the handover', 'day', 'handover', /^Handover/], ['memory', 'old facts', 'day', 'remembered', /^Old facts/],
    ['memory', 'facts', 'day', 'remembered', /^Facts it remembers/], ['memory', 'the vault', 'day', 'remembered', 'In the vault'],
    // Tools (4)
    ['tools', 'what is sent', 'systems', 'tools', 'What is sent'], ['tools', 'the core set', 'systems', 'tools', 'The core set'], ['tools', 'the catalogue', 'systems', 'tools', 'The catalogue'], ['tools', 'the tools (two lists)', 'systems', 'tools', /^Tools · /],
    // Safeguards (4)
    ['safeguards', 'the guarantees', 'privacy', 'guarantees', 'The guarantees'], ['safeguards', 'never looked at', 'privacy', 'guarantees', 'Never looked at'], ['safeguards', 'checked now', 'privacy', 'guarantees', 'Checked now'], ['safeguards', 'not covered', 'privacy', 'guarantees', 'Not covered'],
    // Settings (11; round 3, item 4: one row per settings file, the defaults, and the line before the move)
    ['settings', 'a file problem', 'settings', 'files', "A file can't be used"], ['settings', 'missing settings', 'settings', 'files', /settings? missing$/], ['settings', 'files', 'settings', 'files', 'Your settings files'],
    ['settings', 'the defaults', 'settings', 'files', 'The defaults'], ['settings', 'before the move', 'settings', 'files', 'Before the move'],
    ['settings', 'as they are now', 'settings', 'values', 'As they are now'], ['settings', 'in the settings files', 'settings', 'values', 'In the settings files'], ['settings', 'in the menu', 'settings', 'values', 'In the menu'],
    ['settings', 'keys', 'settings', 'keys', 'Keys'], ['settings', 'your wordings', 'settings', 'keys', /^Your wordings/], ['settings', 'About', 'settings', 'about', 'About'],
  ];
  assert.equal(PLACES.length, 58, 'the 56 panels of the plan (11 + 4 + 6 + 7 + 6 + 5 + 4 + 4 + 9), and two of round 3, item 4 (the defaults, before the move)');
  const full = { ...fx, oldFacts: { due: true, items: [{ id: 'o1', text: 'Old', why: 'not used' }] }, settingsProblem: 'settings/models.json has a mistake on line 3, column 7.', timing: { route: 'claude', hearing: 400, reading: 900, reply: 1200, voice: 500, toFirstSound: 2400, tools: [], at: now },
    tools: { ...fx.tools, review: { ready: false } } };
  // Now in the new look: Jarvis's half (titled by what waits), the tiles, and the two last lines: "said" (his) and "heard" (yours)
  const nowParts = (p) => (p.now ? [p.now.jarvis, ...p.now.tiles, { ...p.now.jarvis.said, title: 'Said' }, { ...p.now.you.last, title: 'Heard' }] : []);
  const boxes = (id, tab) => [full, { ...full, settingsProblem: null }, { ...full, unmoved: true, moveCommand: 'node move-to-root.mjs --dry-run' }].flatMap((v) => { const p = buildPage(id, v, tab); return [...nowParts(p), ...(p.columns ?? []).flat()].filter(Boolean); }); // the problem takes Jarvis's half
  assert.ok(boxes('now', null).some((b) => b.title === 'Heard'), 'overview: Now (heard, said): heard, the other of the two lines');
  for (const [from, what, id, tab, title] of PLACES) {
    const found = boxes(id, tab).some((b) => (typeof title === 'string' ? b.title === title : title.test(b.title ?? '')));
    assert.ok(found, `${from}: ${what} has its place under ${id}${tab ? ` → ${tab}` : ''}`);
  }
  // The hand-off alone is shown twice: the same title line, tags, whole prompt and the same two controls, on Now (Jarvis's
  // half) and under Systems → Pi (boxed in amber).
  const onNow = buildPage('now', fx).now.jarvis, onPi = buildPage('systems', fx, 'pi').columns[0][0];
  assert.deepEqual([onNow.titleLine, onNow.tags, onNow.prompt, onNow.actions.map((a) => [a.act, a.label])], [onPi.headline, onPi.tags, onPi.code, onPi.actions.map((a) => [a.act, a.label])]);
  assert.equal(onPi.boxed, true); assert.equal(onPi.actions[0].tone, 'fill'); assert.equal(onNow.actions[0].tone, 'fill');
}

// ---- Mission Control's new look (the owner's yes, 2026-12-09): Now, side by side
const ov = buildPage('now', fx), ovt = JSON.stringify(ov), N = ov.now;
assert.deepEqual(Object.keys(N), ['kind', 'you', 'ring', 'jarvis', 'tracks', 'tiles', 'bottom'], 'one card in two halves with the ring, two tracks, three tiles, the bottom line');
assert.equal(ov.focus, undefined, 'no focus card or grid any more'); assert.equal(ov.grid, undefined);
assert.match(ovt, /"act":"pi_send"/); assert.equal(N.kind, 'handoff'); assert.equal(N.jarvis.title, 'Waiting for your send');
// his half: the block now, its times, the time left and what follows; his last words
assert.deepEqual([N.you.right, N.you.headline, N.you.quiet, N.you.sub], ['14:00 → 15:30', 'Retrain on plate 4', false, '1 h 25 min left in this block. A private block follows at 16:00.']);
assert.deepEqual(N.you.last, { text: 'nothing heard from you yet today' });
// the ring: how far through the block, and the word
assert.deepEqual([N.ring.pct, N.ring.block, N.ring.word, N.ring.tone], [6, true, 'Your call', 'amber']);
// the tiles
assert.deepEqual(N.tiles.map((t) => t.title), ['Waiting on you', 'Who is answering', 'Footprint']);
assert.deepEqual([N.tiles[0].big, N.tiles[0].tone, N.tiles[0].sub], ['1 hand-off for your send and 1 question', 'amber', '1 in the quiet queue · 1 open item']);
assert.deepEqual(N.tiles[1].link, { label: 'Choose →', page: 'systems', tab: 'models' }); assert.deepEqual(N.tiles[2].link, { label: 'By part →', page: 'systems', tab: 'mac' });
assert.equal(N.bottom[0].text, 'left this Mac today: 1 request to Anthropic · no screen captures · 1 answered here', "today's requests only");
assert.deepEqual(N.bottom[0].link, { label: 'Privacy →', page: 'privacy', tab: 'today' });
assert.equal(N.tiles[2].big, 'reading…', 'the Footprint, before the shell\'s first reading');
// The focus order (the owner, 2026-12-07, answer 4), now in Jarvis's half
assert.deepEqual(FOCUS, ['settings', 'handoff', 'question', 'selfcheck', 'stood']);
const quiet = { ...fx, approval: null, pending: [], selfCheck: { at: now, problems: [] }, stood: false, settingsProblem: null, state: 'At rest' };
{
  const all = { settingsProblem: 'settings/day.json has a mistake on line 3.', approval: fx.approval, pending: fx.pending, selfCheck: { at: now, problems: [{ kind: 'voice', text: 'The voice helper stopped.' }] }, stood: true };
  const order = [];
  for (let k = 0; k <= FOCUS.length; k++) { const v = { ...quiet, ...Object.fromEntries(Object.entries(all).filter(([key]) => ['settingsProblem', 'approval', 'pending', 'selfCheck', 'stood'].indexOf(key) >= k)) }; order.push(focusOf(v)); }
  assert.deepEqual(order, [...FOCUS, 'calm'], 'each comes before the ones after it');
  const half = (v) => buildPage('now', { ...quiet, ...v }).now;
  const set = half({ settingsProblem: all.settingsProblem });
  assert.deepEqual([set.jarvis.tone, set.jarvis.titleLine, set.jarvis.note, set.ring.word], ['amber', "Requests are refused: the settings can't be used", all.settingsProblem, 'Your call']);
  assert.deepEqual(set.jarvis.link, { label: 'All of it: Settings → Files', page: 'settings', tab: 'files' }); assert.deepEqual(set.jarvis.clamp, { note: 4 });
  const q = half({ pending: [...fx.pending, { brief: 'Another', at: now }] }).jarvis;
  assert.deepEqual([q.tone, q.titleLine, q.note], ['amber', 'Send to pi: create flow.txt', 'asked 13:42 · and 1 more question · asked again when your next exchange ends']); assert.deepEqual(q.link, { label: 'Day → Plan', page: 'day', tab: 'plan' });
  const sc = half({ selfCheck: { at: now, problems: Array.from({ length: 4 }, (_, i) => ({ kind: 'voice', text: `Problem ${i}` })) } }).jarvis;
  assert.deepEqual([sc.titleLine, sc.problems.length, sc.more, sc.right], ['4 things need you', NOW_PROBLEMS, 'and 2 more problems', 'checked 14:05']); assert.deepEqual(sc.link, { label: 'Systems → This Mac', page: 'systems', tab: 'mac' });
  const sd = half({ stood: true, stoodAt: at(13, 30), queue: [1, 2] });
  assert.deepEqual([sd.jarvis.tone, sd.jarvis.doing, sd.jarvis.right, sd.ring.word, sd.ring.tone], ['grey', 'Nothing is said or shown unasked', 'since 13:30', 'Stood down', '']);
  assert.deepEqual(sd.jarvis.lines, ['Holding 2 lines for when it ends', 'Reminders wait, and come when it ends', 'Your next request, spoken or typed, ends it']);
  // the read-only hand-off that sends itself
  const ro = half({ approval: { ...fx.approval, mode: 'read', auto: 4 }, editYesByVoice: false }).jarvis;
  assert.deepEqual([ro.actions[0].label, ro.hint], ['Send now', 'asking pi in 4 s · or say “send”']);
  assert.equal(half({ approval: fx.approval, editYesByVoice: true }).jarvis.hint, 'or say “yes, go ahead”', 'the hint follows editYesByVoice');
}
// Calm: his half, IN SYNC, and Jarvis's state, the model answering, the alongside line and up to three lines
{
  const track = { done: [{ at: at(9, 1), kind: 'handover', words: 'handover written' }, { at: at(13, 50), kind: 'answered', words: 'answered you' }],
    coming: [{ at: at(15, 25), kind: 'layingOut', text: 'laying out a private block', long: '15:25 · Laying out a private block' }, { at: at(15, 30), kind: 'checkIn', text: 'check-in', long: '15:30 · A check-in as “Retrain on plate 4” ends' }, { at: at(18, 0), kind: 'review', text: "the day's review", long: "18:00 · The day's review" }], line: '09:01 handover written · 13:50 answered you · next 15:25 laying out a private block · 15:30 check-in' };
  const c = buildPage('now', { ...quiet, track, chooser: { thinking: 'low' }, answerer: { name: 'Claude Haiku 5.5', where: 'Anthropic' }, pi: { ...fx.pi, lastEnd: at(13, 21) } }).now;
  assert.deepEqual([c.kind, c.ring.word, c.ring.tone, c.jarvis.tone], ['calm', 'In sync', '', '']);
  assert.deepEqual([c.jarvis.who, c.jarvis.right, c.jarvis.doing], ['Jarvis ● At rest', 'Claude Haiku 5.5 · Anthropic · low', 'Next: laying out a private block at 15:25']);
  assert.deepEqual(c.jarvis.lines, ['Holding 1 line until you next speak', '15:30 · A check-in as “Retrain on plate 4” ends', 'pi is idle; its last hand-off finished at 13:21']);
  assert.ok(c.jarvis.lines.length <= NOW_LINES);
  const speaking = buildPage('now', { ...quiet, state: 'Speaking', track }).now.jarvis;
  assert.equal(speaking.doing, 'Answering you'); assert.equal(speaking.lines[1], '15:25 · Laying out a private block', 'the first coming mark, when the alongside line is the state');
  assert.equal(buildPage('now', { ...quiet, state: 'Thinking', doingNow: 'Reading new-sources.md' }).now.jarvis.doing, 'Reading new-sources.md', "the activity panel's own words");
  assert.equal(buildPage('now', { ...quiet, state: 'Thinking' }).now.jarvis.doing, 'Working on your request');
  const busy = buildPage('now', { ...quiet, state: 'Pi working', pi: { ...fx.pi, busy: true, today: [{ at: at(14, 0), task: 'Tidy the imports', status: 'running' }] } }).now.jarvis;
  assert.deepEqual([busy.doing, busy.lines.at(-1)], ['pi is working on your hand-off', '14:00 · pi: “Tidy the imports”']);
  assert.equal(buildPage('now', { ...quiet, track: { done: [], coming: [] }, pi: { busy: false } }).now.jarvis.lines.at(-1), "pi can't start: the settings can't be used");
  assert.equal(buildPage('now', { ...quiet, track: { done: [], coming: [] } }).now.jarvis.doing, 'Nothing more planned today');
  // the tracks: positions in the working day, his blocks (lunch among them), each mark saying what it is (addition b)
  const tr = c.tracks;
  assert.deepEqual([tr.from, tr.to, tr.now], ['09:00', '18:00', 56.5]);
  assert.deepEqual(tr.blocks.map((b) => [b.cls, b.name, b.tip]), [['done', '', '09:00 to 10:30 State of the art, done'], ['lunch', 'Lunch', '12:30 to 13:30 Lunch'], ['cur', 'Retrain on plate 4', '14:00 to 15:30 Retrain on plate 4'], ['later', 'Private', '16:00 to 17:30 Private']]);
  assert.deepEqual(tr.marks.map((m) => [m.coming, m.tip]), [[false, '09:01 handover written'], [false, '13:50 answered you'], [true, '15:25 laying out a private block, planned'], [true, '15:30 check-in, planned'], [true, "18:00 the day's review, planned"]]);
  assert.deepEqual(tr.marks.map((m) => m.left), [0.2, 53.7, 71.3, 72.2, 100]);
  assert.equal(tr.line, track.line); assert.equal(tr.jLabel, 'Jarvis: 2 things done, 3 planned');
  assert.equal(tracksOfAfterDay(), null, 'after the working day: no now line');
  function tracksOfAfterDay() { return buildPage('now', { ...quiet, now: at(20, 0) }).now.tracks.now; }
}
// his half's other states, and the ring outside a block
{
  const nb = buildPage('now', { ...quiet, now: at(15, 45) }).now;
  assert.deepEqual([nb.you.headline, nb.you.quiet, nb.you.right, nb.you.sub], ['No block now', true, 'until 16:00', 'A private block follows at 16:00.']);
  assert.deepEqual([nb.ring.pct, nb.ring.block], [75, false], 'how far through the working day');
  const np = buildPage('now', { ...quiet, blocks: [] }).now;
  assert.deepEqual([np.you.headline, np.you.right, np.you.sub], ['No plan for today', 'no plan', 'No blocks are planned today.']);
  assert.equal(buildPage('now', { ...quiet, now: at(20, 0) }).now.ring.pct, null, 'outside the working day: "—"');
  assert.deepEqual(doingNow({ ...quiet, now: at(11, 0) }).next.map((b) => b.title), ['Lunch', 'Retrain on plate 4', '[private]'], 'lunch is one of the next blocks');
  const priv = buildPage('now', { ...quiet, now: at(16, 10) }).now;
  assert.equal(priv.you.headline, 'A private block', 'a private block is never named on his half');
}
// No private title anywhere on Now (the [private] mark, a private reminder or block in the coming marks)
{
  const t2 = { done: [{ at: at(9, 0), kind: 'layingOut', words: 'laid out a private block' }], coming: [{ at: at(15, 55), kind: 'layingOut', text: 'laying out a private block', long: '15:55 · Laying out a private block' }, { at: at(16, 0), kind: 'reminder', text: 'a private reminder', long: '16:00 · A private reminder' }], line: '' };
  for (const v of [quiet, { ...quiet, now: at(16, 10) }, { ...quiet, now: at(15, 45) }, fx]) { const j = JSON.stringify(buildPage('now', { ...v, track: t2 }).now); assert.ok(!j.includes('[private]'), 'never the [private] mark'); assert.ok(!j.includes('Call the clinic')); }
}
// Addition (a): who answers, by name and where it runs, never a bare "local"
{
  const a = (v) => buildPage('now', { ...quiet, ...v }).now;
  assert.deepEqual([a({ answerer: { name: 'Gemma 4 E4B', where: 'this Mac' } }).tiles[1].big, a({ answerer: { name: 'Gemma 4 E4B', where: 'this Mac' } }).tiles[1].sub], ['Gemma 4 E4B', 'on this Mac · voice: Kokoro, bm_george']);
  assert.equal(a({ answerer: { name: 'qwen-4-35b-a3b', where: 'Venice' }, chooser: { thinking: 'low' } }).tiles[1].sub, 'at Venice · thinking low · voice: Kokoro, bm_george');
  assert.equal(a({ answerer: { name: 'Claude Haiku 5.5', where: 'Anthropic' }, privateMode: true, localName: 'Gemma 4 E4B' }).tiles[1].big, 'Gemma 4 E4B', 'private mode: the local model, by its name');
  assert.equal(a({ answerer: { name: 'Gemma 4 E4B', where: 'this Mac' } }).jarvis.right, 'Gemma 4 E4B · this Mac');
  const tm = { route: 'local', hearing: null, reading: 900, reply: 1200, voice: null, toFirstSound: null, tools: [], at: now };
  assert.match(buildPage('systems', { ...fx, timing: tm, localName: 'Gemma 4 E4B' }, 'models').columns.flat().find((b) => b.title === 'The last request, in seconds').note, /^Gemma 4 E4B on this Mac, at 14:05\./);
  assert.match(buildPage('systems', { ...fx, timing: { ...tm, route: 'claude' } }, 'models').columns.flat().find((b) => b.title === 'The last request, in seconds').note, /^Claude Haiku 5\.5 at Anthropic, at 14:05\./);
}
// Now fits 1180 × 820: what can grow is held (measured in WebKit on the live page, outside the repository)
{
  const p = buildPage('now', fx).now;
  assert.deepEqual(p.jarvis.clamp, { titleLine: 2 });
  const css = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'mission.css'), 'utf8'), page = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'mission.js'), 'utf8');
  assert.match(css, /\.prompt \{[^}]*max-height: 128px; overflow: auto; \}/, "the prompt's box: the whole prompt scrolls inside it");
  assert.match(css, /\.jarvis ul\.holds li \{ white-space: nowrap; overflow: hidden; text-overflow: ellipsis; \}/, "Jarvis's lines, one line each");
  assert.match(css, /\.trackline \{[^}]*white-space: nowrap; overflow: hidden; text-overflow: ellipsis; \}/);
  assert.match(page, /\$\('page'\)\.className = page\.now \? 'now' : 'page';/);
  assert.match(css, /@font-face \{ font-family: "Space Grotesk"; src: url\("fonts\/space-grotesk\/SpaceGrotesk-wght\.woff2"\)/, 'the bundled fonts');
  assert.match(css, /\.mark:hover::after, \.mark:focus::after \{ display: block; \}/, 'addition (b): a mark says what it is on hover and keyboard focus');
  assert.doesNotMatch(css, /@import|url\(["']?(?:https?:)?\/\//, 'nothing from the network');
}
// Last heard: said aloud, or only shown (marked), and his own last words
{
  const T = at(14, 4);
  assert.equal(lastLineOf(null, null), null);
  assert.deepEqual(lastLineOf({ text: 'Epoch 40 of 60, sir.', at: T }, null), { text: 'Epoch 40 of 60, sir.', at: T, how: 'spoken' });
  assert.deepEqual(lastLineOf(null, { text: 'Saved.', at: T }), { text: 'Saved.', at: T, how: 'shown' });
  assert.equal(lastLineOf({ text: 'Epoch 40 of 60, sir.', at: T + 300 }, { text: 'Epoch 40 of 60, sir. The loss is falling.', at: T }).how, 'spoken', 'a reply shown, then said');
  assert.equal(lastLineOf({ text: 'Epoch 40 of 60.', at: T }, { text: 'Epoch 40 of 60. The loss is falling.', at: T + 900 }).how, 'spoken', 'the shown reply ends after the voice was handed its first sentence');
  assert.equal(lastLineOf({ text: 'Epoch 40 of 60.', at: T }, { text: 'Saved the note "Methods".', at: T + 900 }).how, 'shown', 'a later line, not said');
  assert.equal(lastLineOf({ text: 'Epoch 40 of 60.', at: T }, { text: 'Epoch 40 of 60. More.', at: T + 60_000 }).how, 'shown', 'too long after to be the same');
  assert.equal(lastLineOf({ text: 'Something for you on screen.', at: T + 200, neutral: true }, { text: 'The grant report is due Friday.', at: T }).how, 'shown', 'company: the line was only shown');
  const lh = (v) => buildPage('now', { ...quiet, ...v }).now;
  assert.deepEqual(lh({ lines: { spoken: { text: 'Epoch 40 of 60, sir.', at: T } } }).jarvis.said, { label: 'said 14:04 ›', text: 'Epoch 40 of 60, sir.' });
  assert.deepEqual(lh({ lines: { shown: { text: 'Saved.', at: T } } }).jarvis.said, { label: 'shown 14:04 ›', text: 'Saved.' });
  assert.deepEqual(lh({ lastWords: { text: 'How is the run going?', at: T } }).you.last, { label: 'heard 14:04 ›', text: 'How is the run going?' });
  assert.deepEqual(lh({ lastWords: { text: 'how is the run going', at: T, typed: true } }).you.last, { label: 'typed 14:04 ›', text: 'how is the run going' });
  assert.deepEqual(lh({}).jarvis.said, { text: 'nothing said yet today' });
}
// Footprint: Jarvis's memory by part, from the shell's reading; the reference figures at rest (the owner, 2026-12-07)
{
  const reading = { processes: [{ pid: 10, parent: 1, name: 'ladoa', mb: 91 }, { pid: 11, parent: 10, name: 'node', mb: 135 }, { pid: 12, parent: 11, name: 'claude', mb: 127 }, { pid: 13, parent: 12, name: 'node', mb: 3 },
    { pid: 14, parent: 10, name: 'ladoa-voice', mb: 34 }, { pid: 15, parent: 11, name: 'Python', mb: 375 }, { pid: 16, parent: 11, name: 'Python', mb: 2900 }, { pid: 17, parent: 11, name: 'sh', mb: 1 }, { pid: 18, parent: 17, name: 'pi', mb: 60 }, { pid: 19, parent: 10, name: 'ladoa-hands', mb: 12 }],
    webkit: [{ pid: 30, name: 'com.apple.WebKit.WebContent', mb: 70 }, { pid: 31, name: 'com.apple.WebKit.Networking', mb: 9 }] };
  const f = footprint(reading, { sidecar: 11, kokoro: 15, modelServer: 16 });
  assert.deepEqual(f.parts.map((p) => [p.id, p.mb]), [['shell', 91], ['sidecar', 135], ['claude', 130], ['hearing', 34], ['voice', 375], ['model', 2900], ['web', 79], ['other', 73]], 'each process in the part of its nearest known parent');
  assert.equal(f.total, 3817); assert.deepEqual(PARTS.map(([k]) => k), ['shell', 'sidecar', 'claude', 'hearing', 'voice', 'model', 'web', 'other']);
  assert.equal(footprint(null), null); assert.deepEqual(footprint({ processes: [], webkit: [] }), { measured: false }, 'elsewhere than macOS the reading is empty');
  const atRest = footprint({ processes: reading.processes.slice(0, 5).concat([{ pid: 15, parent: 11, name: 'Python', mb: 375 }]), webkit: [] }, { sidecar: 11, kokoro: 15 });
  assert.deepEqual(atRest.parts.map((p) => p.mb), [91, 135, 130, 34, 375], 'no model server part while it isn\'t loaded');
  const now2 = buildPage('now', { ...fx, reading, roles: { sidecar: 11, kokoro: 15, modelServer: 16 } });
  assert.deepEqual([now2.now.tiles[2].big, now2.now.tiles[2].sub], ['3,817 MB', 'shell 91 · sidecar 135 · the claude program 130'], 'the local model not loaded: the total and the largest parts');
  // His correction 3 (round 3, item 5): while the server is loaded, Now says the model's part, by its name (addition a)
  const loadedNow = { ...fx, reading, roles: { sidecar: 11, kokoro: 15, modelServer: 16 }, local: { ...fx.local, own: true, running: true }, localName: 'Gemma 4 E4B' };
  assert.equal(buildPage('now', loadedNow).now.tiles[2].sub, 'of which Gemma 4 E4B 2,900 MB · shell 91 · sidecar 135 · the claude program 130');
  assert.equal(nowFootprint(footprint(reading, { sidecar: 11 }), true), '3,817 MB', 'no part known for the server: the total alone');
  assert.doesNotMatch(buildPage('now', { ...loadedNow, local: { ...fx.local, own: false, running: true } }).now.tiles[2].sub, /of which/, 'a server Ladoa didn\'t start isn\'t its part'); assert.deepEqual(now2.now.tiles[2].link, { label: 'By part →', page: 'systems', tab: 'mac' });
  const mac = buildPage('systems', { ...fx, reading, roles: { sidecar: 11, kokoro: 15, modelServer: 16 }, local: { ...fx.local, running: true, draft: true, sleepAfter: 10 } }, 'mac');
  const fp = mac.columns[0][0];
  assert.equal(fp.title, 'Footprint · 3,817 MB'); assert.deepEqual(fp.rows.map((r) => r.k), ['Shell', 'Sidecar', 'The claude program', 'Hearing helper', 'Voice helper', "The local model's server", "The pages' web content", 'Other programs it started']);
  assert.match(fp.note, /can't tell one window's share from another's/, 'said so: the web content is the app\'s, not one page\'s');
  assert.match(fp.note, /Measured by the shell from macOS.*Nothing leaves this Mac\.$/);
  assert.equal(mac.columns[0][1].title, "The local model's server · loaded"); assert.match(mac.columns[0][1].note, /^Loaded: its memory holds the model's weights \(Gemma 4 E4B, 4-bit\), its drafter when the drafter's files are here, and the cache of your recent prompts, in memory only, never on disk\. Ladoa stops it after 10 minutes without a request/);
  assert.equal(buildPage('systems', fx, 'mac').columns[0].length, 1, 'no note while it isn\'t loaded');
  assert.match(loadedNote({ model: 'e4b', sleepAfter: 0 }), /It runs until Ladoa quits/);
  assert.match(JSON.stringify(buildPage('systems', { ...fx, reading: { processes: [], webkit: [] } }, 'mac')), /not measured: the shell reads memory on macOS only/);
  for (const bad of ['measure_memory', 'send(']) assert.ok(!src.includes(bad), 'Footprint asks for nothing: it reads what the sidecar was given');
}
// The counts: amber only for what needs him
{
  const n = needsYou({ ...fx, oldFacts: { due: true, items: [1, 2] }, selfCheck: { at: now, problems: [{ text: 'x' }] }, settingsProblem: 'bad' });
  assert.deepEqual(n.groups, { now: 0, day: 3, systems: 2, privacy: 0, settings: 1 }); assert.deepEqual(n.tabs, { plan: 1, remembered: 2, pi: 1, mac: 1, files: 1 });
  const p = buildPage('systems', fx, 'models');
  assert.deepEqual(p.nav.map((x) => x.count), [0, 1, 1, 0, 0]);
  assert.deepEqual(p.tabs.map((t) => [t.id, t.badge, t.tone]), [['models', '', ''], ['voice', '', ''], ['pi', '1 waiting', 'amber'], ['tools', '', ''], ['mac', '', '']]);
  assert.deepEqual(buildPage('day', fx).tabs.map((t) => [t.badge, t.tone]), [['1', 'amber'], ['1', ''], ['', ''], ['', '']], 'the open items\' count is not amber');
  assert.equal(buildPage('day', { ...fx, pending: [] }).nav[1].count, 0);
}
// Day → Plan: the dial is the working day
const d = dial(fx);
assert.deepEqual([d.start, d.end, d.now], [540, 1080, 845]); assert.deepEqual(d.lunch, [750, 810]); assert.equal(d.blocks.length, 3);
assert.equal(dial({ ...fx, now: at(20, 0) }).now, null, 'after the working day: no now line');
const tt = JSON.stringify(buildPage('day', fx, 'plan'));
assert.match(tt, /"text":"Retrain on plate 4","sub":"14:00 to 15:30","tag":"Now"/); assert.match(tt, /"\[private\]"/); assert.match(tt, /"tag":"Done"/);
// Privacy → Today: the ledger, today's lines only, never content; the first lines, the rest folded out
const pv = buildPage('privacy', fx, 'today'), pvt = JSON.stringify(pv);
const table = pv.columns[0][1].table;
assert.deepEqual(table.head, ['Time', 'Kind', 'Went to', 'Tokens']); assert.equal(table.rows.length, 3, 'yesterday\'s line isn\'t shown');
assert.deepEqual(table.rows[0], ['14:04', 'request', 'Anthropic · 2 words masked', '31,204']);
assert.deepEqual(table.rows[1], ['13:41', 'request', 'this Mac, e4b · private', '1,310']);
assert.deepEqual(table.rows[2], ['13:20', 'hand-off', 'pi', 'not seen']);
{ const many = Array.from({ length: 12 }, (_, i) => ({ ...fx.ledger[3], t: at(9, i) })); const lg = buildPage('privacy', { ...fx, ledger: many }, 'today').columns[0][1];
  assert.equal(lg.table.rows.length, 8); assert.equal(lg.more.label, '4 more lines today'); assert.equal(lg.more.table.rows.length, 4); assert.deepEqual(lg.more.table.head, lg.table.head); }
const pm = JSON.stringify(buildPage('privacy', fx, 'modes'));
assert.match(pm, /2 people, 1 organisations/); assert.match(pm, /"act":"show_private"/); assert.doesNotMatch(pm, /"act":"hide_private"/);
{ // the claude program's download (the owner, 2026-11-28 19:24): its own row, never in the tokens sent
  const dl = { t: new Date(2026, 10, 27, 14, 1).getTime(), kind: 'download', where: 'provider', provider: 'registry.npmjs.org', model: 'claude program', tokens: { new: 0, cacheRead: 0, cacheWrite: 0, out: 0 }, captures: {} };
  const p2 = buildPage('privacy', { ...fx, ledger: [...fx.ledger, dl] }, 'today');
  assert.deepEqual(p2.columns[0][1].table.rows[0], ['14:01', "the claude program's download", 'registry.npmjs.org', 'none']);
  assert.equal(JSON.stringify(p2.columns[0][0]), JSON.stringify(pv.columns[0][0]), 'the totals are the same as without it');
}
const shown = JSON.stringify(buildPage('privacy', { ...fx, privateShown: ['Call the clinic'] }, 'modes'));
assert.match(shown, /Call the clinic/); assert.match(shown, /"act":"hide_private"/);
for (const [id, tab] of ALL) assert.ok(!JSON.stringify(buildPage(id, fx, tab)).includes('Call the clinic'), `${pageKey(id, tab)}: a private title only when asked`);
// Systems → Pi: the same Send and Don't send; the undo command to copy, never run
const pp = JSON.stringify(buildPage('systems', fx, 'pi'));
assert.match(pp, /"act":"pi_send","label":"Send"/); assert.match(pp, /"act":"pi_dont","label":"Don't send"/); assert.match(pp, /"copy":"git -C/); assert.match(pp, /"act":"pi_stop","label":"Stop pi now","tone":"amber","disabled":true/);
assert.match(JSON.stringify(buildPage('systems', { ...fx, approval: { ...fx.approval, mode: 'read', auto: 10 } }, 'pi')), /"Asking pi in 10 s".*"Send now"/);
assert.match(JSON.stringify(buildPage('systems', { ...fx, approval: null }, 'pi')), /No hand-off is waiting/);
// Day: Forget asks first; Dealt with and Let go; the facts past the first five fold out
const mm = JSON.stringify(buildPage('day', fx, 'remembered')) + JSON.stringify(buildPage('day', fx, 'items'));
assert.match(mm, /"act":"fact_forget","label":"Forget","id":"f1","ask":"Forget \\"Figures go out as PDF\\"\?"/); assert.match(mm, /"act":"item_dealt","label":"Dealt with","id":"oi-1"/); assert.match(mm, /"act":"item_go","label":"Let go","id":"oi-1"/);
{ const facts = Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, text: `Fact ${i}` })); const box = buildPage('day', { ...fx, facts }, 'remembered').columns[0][0];
  assert.equal(box.title, 'Facts it remembers · 8'); assert.equal(box.items.length, 5); assert.deepEqual(box.more.items.map((x) => x.actions[0].id), ['f5', 'f6', 'f7'], 'each folded fact keeps its Forget'); }
{ const words = Array.from({ length: 11 }, (_, i) => `phrase ${i}`); const box = buildPage('systems', { ...fx, phrases: words }, 'voice').columns[1][0]; assert.equal(box.words.length, 8); assert.deepEqual(box.more, { label: '3 more', words: words.slice(8) }); }
{ const tl = buildPage('systems', fx, 'tools').columns[1][0]; assert.ok(tl.items.every((i) => i.detail), 'each tool folds out'); }
// Safeguards: every guarantee, a state only where code checks one
const g = guarantees(fx);
assert.deepEqual(g.map((x) => x.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
assert.deepEqual(g.filter((x) => x.state).map((x) => x.n), [9]);
assert.match(JSON.stringify(g), /6 apps are never looked at/); assert.match(JSON.stringify(g), /Last one: today, 13:20/);
// Settings: read only, the missing settings, and the problem line first when the file can't be used
const st = TABS.settings.map((t) => JSON.stringify(buildPage('settings', fx, t))).join('');
assert.match(st, /2 settings missing/); assert.match(st, /Based on Roamies by Ken Kai, AGPL-3\.0\./);
for (const t of TABS.settings) assert.doesNotMatch(JSON.stringify(buildPage('settings', fx, t).columns), /"act":"(?!open"|wording_forget")/, `nothing but Open and Forget on a wording under Settings (Stand down is in the header): ${t}`);
{ const f = buildPage('settings', { ...fx, settingsProblem: 'settings/privacy.json has a mistake on line 3, column 7.' }, 'files'); assert.equal(f.columns[0][0].title, "A file can't be used"); assert.match(f.columns[0][0].note, /line 3, column 7/); assert.deepEqual([f.tabs[0].badge, f.tabs[0].tone, f.nav[4].count], ['1 problem', 'amber', 1]); }
// Round 3, item 4 (rule 7): one row per settings file, with Open (or its defaults when it isn't there); before the move, the command.
{ const files = ['voice-and-persona', 'listening', 'day', 'privacy', 'pi', 'models', 'limits', 'measuring'].map((key, i) => ({ key, about: 'what it covers', state: i ? 'in use' : 'not there: its settings take their defaults', there: i > 0, problem: false }));
  const f = buildPage('settings', { ...fx, settingsFiles: files, settingsDir: '~/Ladoa/settings' }, 'files'), box = f.columns[0].find((b) => b.title === 'Your settings files');
  assert.equal(box.items.length, 8); assert.deepEqual(box.items[0].actions[0], { act: 'open', label: 'Open its defaults', id: 'reference-voice-and-persona' }); assert.deepEqual(box.items[5].actions[0], { act: 'open', label: 'Open', id: 'settings-models' });
  assert.equal(box.items[5].text, 'models.json'); assert.match(box.note, /never writes one/);
  assert.deepEqual(f.columns[0].find((b) => b.title === 'The defaults').actions, [{ act: 'open', label: 'Open the defaults', id: 'reference' }]);
  const u = buildPage('settings', { ...fx, unmoved: true, settingsProblem: 'Your Ladoa files are still in ~/Documents/roamies-pi.', moveCommand: 'node move-to-root.mjs --dry-run' }, 'files').columns[0][0];
  assert.equal(u.title, 'Before the move'); assert.match(u.note, /Quit Ladoa, then in Terminal: node move-to-root\.mjs --dry-run$/); }
{ const { OWN_FILES } = await import('../safety.mjs'); assert.deepEqual([...OPENABLE].sort(), Object.keys(OWN_FILES).sort(), 'the page offers what safety.mjs allows, no more'); }
assert.deepEqual(maskGroups({ people: ['a'], organisations: [], other: ['b', 'c'], junk: ['x'] }), { people: 1, other: 2 }); assert.deepEqual(maskGroups(null), {});

// ---- 4. the sidecar's side
assert.match(side, /else if \(m\.type === 'mission_act'\) \{ if \(missionOn\) missionAct\(m\)/, 'controls only while it is open');
assert.match(side, /if \(!ACTS\.includes\(a\)\) return;/, 'only the known controls');
assert.match(side, /else if \(a === 'open' && OPENABLE\.includes\(id\)\) missionOpenFile\(id\);/, 'opens Ladoa\'s own files, by name');
assert.match(side, /else if \(a === 'fact_forget'\) \{ if \(m\.confirmed === true && id\) \{ const was = oldDue\(\); await forgetFact\(id\);/, 'Forget after the yes');
assert.match(side, /if \(a === 'stand_down'\) standDownNow\('mission'\);/, 'the same as the phrase');
assert.match(side, /else if \(a === 'pi_stop'\) \{ if \(pi\.busy\(\)\) pi\.stop\(\); \}/);
assert.match(side, /if \(text\?\.trim\(\) && missionPhrase\(text, 'typed'\)\) return; \/\/ [^\n]*\n  if \(text\?\.trim\(\) && companyPhrase\(text, 'typed'\)\) return; \/\/ [^\n]*\n  if \(text\?\.trim\(\) && settingsGate\(false\)\) return;/, 'typed: before the settings gate and before stand down ends');
assert.match(side, /if \(isStandDown\(text, \.\.\.standPhrase\(\)\)\) \{ ui\(\{ kind: 'heard' \}\); standDownNow\('phrase'\); return; \}\n  if \(missionPhrase\(text, 'voice'\)\) \{ ui\(\{ kind: 'heard' \}\); return; \}/, 'said: the same');
const ms = side.slice(side.indexOf('function missionSource('), side.indexOf('const tildeOf'));
for (const bad of ['oneShot', 'enqueue(', 'ledger.record', 'saveConfig', 'writeState', 'writeFile', 'agent.', 'localRoute', 'send(']) assert.ok(!ms.includes(bad), `building a page never calls ${bad}`);
assert.match(side, /groups: set && set\.masking !== false \? tryv\(\(\) => maskGroups\(Object\.groupBy\(cleanMask\(set\.mask, \{ maxEntries: set\.limits\.maskEntries \}\)\.entries, \(e\) => e\.group\)\), \{\}\) : \{\}/, 'masking: the usable entries, counted, never the words');
assert.match(side, /const titleOf = \(id\) => \(privIds\.has\(id\) \? PRIVATE_WORD :/, 'a private to-do\'s block is shown as [private]');
// Round 3, item 5: Last heard is kept in memory only (never written or logged), from the voice, the page and his words
{ const hl = side.slice(side.indexOf('const heardLines = '), side.indexOf('const heardWords = ')); assert.ok(hl.length > 100 && !/writeState|writeFile|logLine|ledger\./.test(hl), 'memory only');
  assert.match(side, /onSaid: \(id, text, neutral\) => saidLine\(id, text, neutral\)/); assert.match(side, /  if \(standCatch\(msg\)\) return;\n[\s\S]{0,900}? shownLine\(msg\); \/\/ Local-only build \(the watchdog, B\); shownLine: round 3, item 5, Last heard\n/, 'after stand down has caught what it holds');
  assert.match(side, /heardWords\(text, true\)/); assert.match(side, /heardWords\(text, false\); \/\/ round 3, item 5/);
  assert.match(side, /roles: \{ sidecar: process\.pid, kokoro: kokoro\.pid \?\? null, modelServer: modelServer\.pid \?\? null \}/, 'Footprint: the pids the sidecar knows'); }
// The page: no network and no HTML from data
const page = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'mission.js'), 'utf8'), html = fs.readFileSync(path.join(sidecar, '..', '..', 'mission', 'index.html'), 'utf8');
assert.doesNotMatch(page, /innerHTML|outerHTML|insertAdjacentHTML|fetch\(|XMLHttpRequest|WebSocket|eval\(/);
assert.match(html, /connect-src ipc: http:\/\/ipc\.localhost; font-src 'self'">/, 'the page may reach only the shell; its fonts are its own files (the new look)');
assert.doesNotMatch(html, /https?:\/\/(?!ipc\.localhost)/, 'no web address in the page');
// ---- 5. Ladoa's own screenshots leave the Mission Control window out (the owner, 2026-11-28 12:06)
{
  const shell = path.join(sidecar, '..', 'src-tauri');
  const shot = fs.readFileSync(path.join(shell, 'shared', 'shot.swift'), 'utf8'), ink = fs.readFileSync(path.join(shell, 'voice', 'ink.swift'), 'utf8'), hands = fs.readFileSync(path.join(shell, 'hands', 'main.swift'), 'utf8');
  assert.match(shot, /NSRunningApplication\(processIdentifier: pid\)\?\.bundleIdentifier == "io\.github\.tamagnop\.ladoa"/, 'the app\'s own windows count as Ladoa\'s');
  assert.match(shot, /excludingApplications: content\.applications\.filter \{ isOurs\(\$0\.processID\) \}/, 'and every one of them is left out');
  // The keep list (windows shown in spite of that): only the pen's own panel, in one place.
  const keeps = [shot, ink, hands].flatMap((t) => [...t.matchAll(/keep: \[([^\]]*)\]/g)].map((m) => m[1]));
  assert.deepEqual(keeps, ['CGWindowID', 'CGWindowID', 'pen'], 'two parameter types (empty by default), and one keep list filled: [pen]');
  assert.equal((shot.match(/keep: \[CGWindowID\] = \[\]/g) ?? []).length, 2, 'empty unless a caller fills it');
  assert.match(ink, /let pen = CGWindowID\(panel\.windowNumber\)/, 'pen is the ink panel itself'); assert.equal((ink.match(/\blet pen\b/g) ?? []).length, 1);
  assert.match(hands, /NSRunningApplication\(processIdentifier: pid\)\?\.bundleIdentifier == "io\.github\.tamagnop\.ladoa"/, 'the hands helper\'s window list leaves Ladoa\'s windows out');
  assert.match(fs.readFileSync(path.join(shell, 'src', 'mission.rs'), 'utf8'), /pub\(crate\) const LABEL: &str = "mission";/);
}
// ---- 6. missionControl.hideFromSharing (the owner, 17:53): on by default, protecting, and claimed nowhere yet
{
  const { settingsDefaults, protects, SHOULD, MISSION_CONTROL } = await import('../pi.mjs');
  assert.deepEqual(settingsDefaults('/Users/x').missionControl, { hideFromSharing: true });
  assert.ok(protects('missionControl') && protects('missionControl.hideFromSharing'), 'a wrong value refuses requests, like the other protecting settings');
  assert.equal(SHOULD['missionControl.hideFromSharing'], 'should be true or false');
  for (const v of [true, false]) assert.ok(MISSION_CONTROL.hideFromSharing.ok(v)); for (const v of ['false', 0, null]) assert.ok(!MISSION_CONTROL.hideFromSharing.ok(v));
  assert.doesNotMatch(src, /screen shar|sharing|hideFromSharing|content.protect/i, 'not claimed on any page (Safeguards included) until the owner has checked it in a call');
  assert.doesNotMatch(JSON.stringify(guarantees({})), /shar(e|ing)|content.protect/i);
  const claude = fs.readFileSync(path.join(sidecar, '..', '..', '..', 'CLAUDE.md'), 'utf8');
  assert.doesNotMatch(claude.slice(claude.indexOf('## What this build must guarantee'), claude.indexOf('## Layout')), /screen shar|hideFromSharing/i, 'nor in a guarantee');
}
// ---- 7. the last request's timing (kept in memory by timing.mjs): seconds, the route, typed or spoken
{
  const at = new Date(2026, 10, 28, 14, 5).getTime();
  const box = (tm) => buildPage('systems', { timing: tm }, 'models').columns.flat().find((b) => b.title === 'The last request, in seconds');
  assert.equal(box(null), undefined, 'nothing before a first request');
  const sp = box({ route: 'claude', hearing: 420, ready: 30, reading: 1830, voice: 610, toFirstSound: 2890, reply: 2400, tools: [], at });
  assert.deepEqual(sp.bars, [['hearing', 0.4], ['reading the prompt', 1.8], ['the reply', 2.4], ['voice', 0.6]]);
  assert.match(sp.note, /^Claude, at 14:05\. From the end of your words to the first spoken word: 2\.9 s\. Kept in memory only, never written\.$/);
  const ty = box({ route: 'local-private', hearing: null, ready: 20, reading: 900, voice: null, toFirstSound: null, reply: 1200, tools: [], at });
  assert.deepEqual(ty.bars.map(([k]) => k), ['reading the prompt', 'the reply']); assert.match(ty.note, /^the local model, private, at 14:05\. Typed, so there is no hearing time\./);
  assert.doesNotMatch(src, /measureRequests/, 'shown whether or not measuring is on');
  assert.match(fs.readFileSync(path.join(sidecar, 'sidekick.mjs'), 'utf8'), /^    timing: timing\.last\(\),$/m);
}
// ---- 8. the owner's screenshots of 2026-11-28 20:40
{
  // A: the pages can never disagree on a state they both show. Every state two pages show is worded once
  // (maskingState, sandboxState, localState, voiceName), and every combination is checked here on every page.
  const textOf = (page, title) => [...(page.grid ?? []), ...(page.columns ?? []).flat()].filter(Boolean).find((b) => b.title === title || b.title?.startsWith(`${title} ·`));
  const rowOf = (box, k) => box?.rows?.find((r) => r.k === k)?.v;
  const variants = [];
  for (const setting of [true, false, null]) for (const groups of [{}, { people: 2 }, { other: 1, projects: 3 }]) for (const sandbox of [true, false, null])
    for (const local of [{ address: '' }, { address: 'http://127.0.0.1:8080/v1', own: true, running: true, model: 'e4b' }, { address: 'http://127.0.0.1:8080/v1', own: true, running: false, model: 'e2b' }, { address: 'http://127.0.0.1:9000/v1', own: false, model: '' }])
      for (const voice of [{ engine: 'kokoro', kokoro: 'bm_george' }, { engine: 'mac', mac: 'Daniel' }, { engine: 'kokoro', kokoro: '' }]) variants.push({ ...fx, masking: { setting, groups }, sandbox, local, voice });
  for (const v of variants) {
    const P = { now: buildPage('now', v), privacy: buildPage('privacy', v, 'modes'), safeguards: buildPage('privacy', v, 'guarantees'), pi: buildPage('systems', v, 'pi'), models: buildPage('systems', v, 'models'), voice: buildPage('systems', v, 'voice') };
    const m = maskingState(v), chip = textOf(P.privacy, 'Masking').chip.text.toLowerCase(), g9 = guarantees(v).find((x) => x.n === 9).state, checked = rowOf(textOf(P.safeguards, 'Checked now'), 'Masking');
    if (m.on === null) { assert.equal(g9, null); assert.equal(checked, ''); }
    else { assert.equal(g9, chip, `masking: Safeguards and Privacy agree (${JSON.stringify(v.masking)})`); assert.ok(checked.startsWith(chip), `masking: Checked now says ${chip} too`); }
    assert.equal(P.safeguards.columns[0][0].list.find((x) => x.n === '09').state ?? null, g9);
    if (m.on) assert.match(rowOf(textOf(P.privacy, 'Masking'), 'Words'), new RegExp(`^${m.words}: `)); else if (m.on === false) assert.ok(!/^\d/.test(rowOf(textOf(P.privacy, 'Masking'), 'Words')), 'off: no count of words in use');
    const sb = textOf(P.pi, 'The sandbox').chip.text, sbRow = rowOf(textOf(P.safeguards, 'Checked now'), "pi's sandbox");
    assert.equal(sb, sbRow, `sandbox: Pi and Safeguards agree (${v.sandbox})`); assert.equal(sb, sandboxState(v).word);
    const lm = localState(v), modelsBox = textOf(P.models, 'Local model');
    assert.equal(modelsBox.title, `Local model · ${lm.word}`, 'local model: Systems → Models says its state');
    assert.ok(rowOf(modelsBox, 'Model') && rowOf(modelsBox, 'Where'), 'Model and Where are never blank');
    assert.ok(P.now.now.tiles[1].sub.endsWith(`voice: ${rowOf(textOf(P.voice, 'Voice'), 'Speaks with')}`), 'voice: Now and Systems → Voice agree');
  }
  assert.ok(variants.length >= 300, 'every combination');
  assert.doesNotMatch(src, /g\.masking|g\.sandbox|p\.sandbox|guards\.masking|s\.local\?\.state|row\('Speaks with', s\.voice|row\('Voice', s\.voice|masking\.on \?\? |s\.masking\?\.on/, 'no page words one of these states by itself');
  assert.equal(maskingState({ masking: { setting: true, groups: {} } }).line, 'off, no words listed', 'the screenshot\'s case: on in settings, nothing listed, so nothing is masked');
  assert.equal(maskingState({ masking: { setting: false, groups: { people: 2 } } }).line, 'off in settings/privacy.json');
  assert.equal(maskingState({ masking: { setting: true, groups: { people: 2, other: 1 } } }).line, 'on, 3 words');
  // B: the voice's name, never source text
  assert.equal(voiceName({ voice: { engine: 'kokoro', kokoro: 'bm_george' } }), 'Kokoro, bm_george');
  assert.equal(voiceName({ voice: { engine: 'mac', mac: 'Daniel' } }), "the Mac's voice, Daniel");
  assert.equal(voiceName({ voice: { engine: 'kokoro', kokoro: 'bm_george,bm_daniel' } }), 'Kokoro, bm_george and bm_daniel, blended', 'the owner, 2026-11-29: a blend');
  for (const [id, tab] of [['now', null], ['systems', 'models'], ['systems', 'voice']]) assert.doesNotMatch(JSON.stringify(buildPage(id, fx, tab)), /class extends|constructor\(|=>/, `${id}: no source text`);
  assert.match(side, /^    voice: \{ engine: set\?\.voiceEngine \?\? '', kokoro: set\?\.kokoro\?\.voice \?\? '', mac: set\?\.voice \?\? '' \},$/m, 'the voice from the settings, not from voiceFor (a class)');
  const msrc = side.slice(side.indexOf('function missionSource('), side.indexOf('const tildeOf'));
  assert.ok(!msrc.includes('kokoroVoiceFor'), 'voiceFor is never shown');
  // C: what the local model's word means, Model and Where filled, from the settings and the server alone
  assert.deepEqual(localState({ local: { address: '' } }), { word: 'off', model: 'none', where: 'not set', means: 'Off: local.address in settings/models.json is empty, so no local model is used.' });
  assert.equal(localState({ local: { address: 'http://127.0.0.1:8080/v1', own: true, running: true, model: 'e4b' } }).word, 'running');
  assert.equal(localState({ local: { address: 'http://127.0.0.1:8080/v1', own: true, running: false, model: 'e4b' } }).word, 'asleep');
  assert.match(localState({ local: { address: 'http://127.0.0.1:9000/v1', own: false, model: '' } }).means, /isn't checked from here/);
  assert.equal(localState({ local: { address: 'http://127.0.0.1:9000/v1', own: false, model: '' } }).model, "the server's first model");
  assert.doesNotMatch(JSON.stringify(variants.map((v) => localState(v))), /ready/, 'no "ready" that means nothing');
  assert.ok(!msrc.includes('modelServer.state') && !/probe\(|ensure\(/.test(msrc), 'never by asking the server');
  { const box = buildPage('systems', { ...fx, now: new Date(2026, 10, 27, 14, 5).getTime(), local: { ...fx.local, last: new Date(2026, 10, 27, 13, 41).getTime() } }, 'models').columns.flat().find((b) => b.title?.startsWith('Local model'));
    assert.equal(box.rows.find((r) => r.k === 'Last used').v, '13:41'); assert.ok(box.note); }
  // D: clock times
  assert.equal(workingDay({ dayStart: 540, dayEnd: 1080, lunch: [750, 810] }), '09:00 to 18:00 · lunch 12:30 to 13:30');
  assert.equal(workingDay({ dayStart: 480, dayEnd: 1020, lunch: null }), '08:00 to 17:00');
  assert.equal(clock(5), '00:05'); assert.equal(clock('9:30'), '09:30');
  assert.match(side, /\['Working day', workingDay\(set\.calendar\), true\]/);
  { const dd = dial({ ...fx, calendar: { dayStart: 480, dayEnd: 1020, lunch: [720, 780] } }); assert.deepEqual([dd.start, dd.end, dd.lunch], [480, 1020, [720, 780]], 'the dial reads the minutes loadSettings keeps (it fell back to 09:00 to 18:00 and lost lunch)'); }
  assert.deepEqual(dial({ ...fx, calendar: { dayStart: '08:00', dayEnd: '17:00', lunch: ['12:00', '13:00'] } }).lunch, [720, 780], 'and "HH:MM" still');
  // E: every way the microphone opens
  const hr = (h) => Object.fromEntries(hearingRows({ hearing: h }).map((r) => [r.k, r.v]));
  assert.deepEqual(hr({ keys: '⌃⌥', seconds: 10, questions: true, snap: 'Control+Option+A', snapSeconds: 12 }), {
    'Talk keys': 'while you hold ⌃⌥', 'A question with buttons': 'for 10 s after it is said, when you asked by voice', "Jarvis's own question": 'for 10 s after it is said, when you asked by voice',
    'Ask About an Area': 'up to 12 s after Control+Option+A, for what goes with the picture', 'A clap': 'no: hands-free wake is not built' });
  // queue item 5: autoListenQuestions alone, and talkKeys, both in settings/listening.json
  assert.equal(hr({ keys: '⌃⌥', seconds: 10, questions: false })["Jarvis's own question"], 'off: autoListenQuestions in settings/listening.json');
  assert.deepEqual(hr({ keys: null }), { 'The microphone opens': 'never: talkKeys is off in settings/listening.json' });
  assert.match(side, /snap: SNAP_OK \? keyWords\(keys\(\)\.snap\) : null, snapSeconds: SNAP_LISTEN_SECONDS/); assert.match(side, /Date\.now\(\) - t0 < SNAP_LISTEN_SECONDS \* 1000/, 'the seconds shown are the ones it waits');
  // F: the list shows times and sizes; captures counted as captures
  const ovf = textOf(buildPage('privacy', fx, 'today'), 'Left this Mac today');
  assert.equal(ovf.note, 'This list shows only the time and size of each request, never what was in it.');
  { const shot = { ...fx.ledger[3], captures: { marked: 1, screenshots: 2, photos: 0 } }; assert.match(textOf(buildPage('privacy', { ...fx, ledger: [...fx.ledger, shot] }, 'today'), 'Left this Mac today').bigNote, / · 3 screen captures$/);
    assert.match(buildPage('now', { ...fx, ledger: [...fx.ledger, shot] }).now.bottom[0].text, / · 3 screen captures · /); }
}
// H: the listening pill in the instrument colours (the orb's and Mission Control's), square and flat
{ const wave = fs.readFileSync(path.join(sidecar, '..', 'src-tauri', 'voice', 'wave.swift'), 'utf8');
  assert.match(wave, /private let ground = CGColor\(srgbRed: 0x06 \/ 255, green: 0x09 \/ 255, blue: 0x0F \/ 255, alpha: 0\.94\)/);
  assert.match(wave, /private let instrumentAccent = CGColor\(srgbRed: 0x62 \/ 255, green: 0xD5 \/ 255, blue: 0xF8 \/ 255, alpha: 1\)/);
  assert.match(wave, /pill\.fillColor = ground\n\s+pill\.strokeColor = instrumentAccent/); assert.match(wave, /b\.backgroundColor = instrumentAccent/);
  assert.doesNotMatch(wave, /0x78 \/ 255|0x4f \/ 255|shadowOpacity|pixelPill/, 'the old green, its glow and the pixel corners are gone');
  // Mission Control's new look (2026-12-09) has its own colours; the pill keeps the orb's (showcase/ladoa).
}
// The page: a null is never written into it as the word "null" (C: the Overview showed "null" under its heading)
assert.doesNotMatch(page, /replaceChildren\((?!\.\.\.\[[^;]*\]\.filter\(Boolean\)\)|\.\.\.page\.nav|\.\.\.parts\)|\.\.\.tabs\.map|\.\.\.\(h\.standDown \? \[)/, 'replaceChildren is given no null');
// Round 5, T4 (Q17): Privacy, Places: both lists of paths.mjs, as the snapshot gives them, shown only
{
  const { OUTSIDE, ROOT_PLACES } = await import('../paths.mjs');
  const places = { root: '~/Ladoa', inside: ROOT_PLACES.map(([k, what, how]) => ({ place: `${k}/`, what, how })), outside: OUTSIDE.map(({ place, what, how }) => ({ place, what, how })) };
  const p = buildPage('privacy', { ...fx, places }, 'places');
  assert.equal(p.tabs.find((t) => t.id === 'places').title, 'Places');
  assert.equal(p.columns[0][0].title, 'In ~/Ladoa'); assert.equal(p.columns[0][0].items.length, ROOT_PLACES.length);
  assert.equal(p.columns[1][0].title, 'Outside it'); assert.equal(p.columns[1][0].items.length, OUTSIDE.length);
  assert.ok(p.columns[1][0].items.some((i) => i.text === '~/.gg' && /never read, copied or removed/.test(i.sub)));
  assert.ok(!JSON.stringify(p.columns).includes('"actions"'), 'nothing to press');
}
console.log('Mission Control tests: passed');
