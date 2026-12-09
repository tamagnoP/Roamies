// Local-only build, feature 42 (queue item 8b): the self-check (selfcheck.mjs), the parts that need no app: the phrase
// and its must-nots, each problem's words, the lines said and shown, the answer's three forms, the policy file (only
// four values read, nothing else kept), once a day per kind across the day turn, what says itself, the permissions
// only once given, the folders only once seen, the switch, the settings, Mission Control's box, the log, and the
// wiring in sidekick.mjs and the shell. The real sidecar is in selfcheck-run.test.mjs (npm run test:all).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CHECK_PHRASES, GB, KINDS, POLICY_FILE, POLICY_KEYS, SAID_ELSEWHERE, START_SECONDS, answerLine, createSelfCheck, isCheckAsk, readPolicy, tellLine, words } from '../selfcheck.mjs';
import { PROTECTING, SELF_CHECK, STAND_RESERVED, codeReference, loadSettings, settingsDefaults } from '../pi.mjs';
import { buildPage, selfCheckPanel } from '../mission.mjs';
import { smallFill } from '../phrases.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const SRC = new URL('..', import.meta.url).pathname;
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');

// ---- the phrase, said or typed alone; the must-nots
{
  const fill = smallFill({ name: 'Jarvis', address: 'sir' });
  for (const yes of ['Jarvis, is everything all right?', 'is everything ok', 'Is everything okay, sir?', 'everything all right?', 'so, Jarvis, are we all right', 'all systems go?', 'is everything alright']) assert.ok(isCheckAsk(yes, fill), yes);
  for (const no of ['is everything all right with the report?', 'is everything all right at home', 'check everything is all right in segment.py', 'everything all right, I think', 'is everything all right with Dr Lee?', 'all right', 'everything', '']) assert.ok(!isCheckAsk(no, fill), no);
  for (const p of CHECK_PHRASES) assert.ok(STAND_RESERVED().includes(p), `not a stand-down phrase: ${p}`);
}

// ---- each problem's words: a problem, what it stops, the remedy; a path shown, never said
{
  const all = [
    { kind: 'settings' }, { kind: 'superProductivity' }, { kind: 'signIn' }, { kind: 'localModel' }, { kind: 'voiceHelper' },
    { kind: 'screen' }, { kind: 'accessibility' }, { kind: 'microphone' }, { kind: 'speech' },
    { kind: 'shortcut', which: 'summon', setting: 'shortcuts.show', keys: 'Control-Option-S' },
    { kind: 'vault', path: '/Users/me/Documents/roamies-vault' }, { kind: 'project', path: '/Users/me/Projects/grant' }, { kind: 'projects', paths: ['/a', '/b'] },
    { kind: 'disk', free: 3.25 * GB }, { kind: 'policy', address: true, bedrock: false, vertex: true, foundry: false },
  ];
  assert.deepEqual(all.map((p) => p.kind), [...KINDS], 'every kind, in order');
  for (const p of all) { const w = words(p); assert.ok(w.short && w.line && w.shown, p.kind); assert.ok(!/undefined|null|NaN/.test(w.shown), p.kind); }
  assert.equal(words({ kind: 'superProductivity' }).line, "Super Productivity isn't running, so the plan can't sync. Opening it puts that right.");
  assert.equal(words({ kind: 'signIn' }).line, "Claude's sign-in has expired, so Claude can't answer. Sign In… in the icon's menu renews it.");
  assert.equal(words({ kind: 'voiceHelper' }).line, "The voice helper has stopped, so I can't hear you. Quitting and reopening Roamies starts it again.");
  assert.equal(words({ kind: 'screen' }).line, "Screen Recording is no longer allowed for Roamies, so I can't see the screen. In System Settings, Privacy & Security, Screen Recording: switch Roamies off and on again.");
  assert.equal(words(all[9]).line, 'Another app holds Control-Option-S, so showing Roamies by key doesn\'t work. Change "shortcuts.show" in settings/listening.json.');
  const v = words(all[10]);
  assert.equal(v.line, "The vault isn't where it was, so notes can't be read or written there. Put it back, or change \"vault\" in settings/day.json.");
  assert.ok(!v.line.includes('/Users') && v.shown.endsWith('(/Users/me/Documents/roamies-vault)'), 'the path shown, not said');
  assert.equal(words(all[12]).line, 'Two folders in "projects" aren\'t there, so pi can\'t work in them. Create them, or change "projects" in settings/pi.json.');
  assert.equal(words(all[13]).line, "This Mac's disk has 3.2 GB free. Freeing some space avoids failed saves.");
  const pol = words(all[14]);
  assert.equal(pol.line, "The claude program's machine-wide policy file sets a different address and Vertex, so Claude requests could go elsewhere. Removing it from the policy file puts that right.");
  assert.ok(!pol.line.includes('/Library') && pol.shown.includes(POLICY_FILE));
}

// ---- the line said unasked; the answer to the question, in its three forms
{
  const one = tellLine([{ kind: 'superProductivity' }]);
  assert.deepEqual(one, { said: words({ kind: 'superProductivity' }).line, shown: words({ kind: 'superProductivity' }).line });
  const two = tellLine([{ kind: 'superProductivity' }, { kind: 'vault', path: '/v' }]);
  assert.equal(two.said, 'Two things need you: Super Productivity isn\'t running, and the vault isn\'t where it was. Ask "is everything all right?" for what to do.');
  assert.equal(two.shown.split('\n').length, 2); assert.ok(two.shown.includes('Opening it puts that right.') && two.shown.includes('(/v)'), 'each with its remedy');
  const three = tellLine([{ kind: 'signIn' }, { kind: 'voiceHelper' }, { kind: 'disk', free: GB }]);
  assert.match(three.said, /^Three things need you: Claude's sign-in has expired, the voice helper has stopped, and the disk has 1\.0 GB free\./);
  assert.equal(answerLine([]).said, 'All well. The settings, Super Productivity, Claude, voice, permissions, shortcuts, folders and the disk are fine.');
  assert.equal(answerLine([], { superProductivity: false, permissions: false, localModel: true }).said, 'All well. The settings, Claude, the local model, voice, shortcuts, folders and the disk are fine.', 'what is off or not set up is left out');
  assert.equal(answerLine([{ kind: 'disk', free: 2 * GB }]).said, "This Mac's disk has 2.0 GB free. Freeing some space avoids failed saves.");
  const more = answerLine([{ kind: 'superProductivity' }, { kind: 'vault', path: '/v' }, { kind: 'disk', free: GB }]);
  assert.equal(more.said, "Three things need you: Super Productivity isn't running, and more on screen.");
  assert.equal(more.shown.split('\n').length, 3);
}

// ---- the policy file: only the four values; only whether each is set; nothing else read into the check
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'policy-'));
  const f = path.join(tmp, 'managed-settings.json');
  const put = (o) => fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o));
  put({ env: { ANTHROPIC_BASE_URL: 'https://proxy.example.com/v1', CLAUDE_CODE_USE_BEDROCK: '1', SECRET_TOKEN: 'sk-hidden', OTHER: 'x' }, apiKeyHelper: '/usr/local/bin/key', permissions: { deny: ['Bash'] } });
  const r = readPolicy(f);
  assert.deepEqual(r, { address: true, bedrock: true, vertex: false, foundry: false });
  assert.ok(!/sk-hidden|proxy|apiKeyHelper|key|deny/.test(JSON.stringify(r)), 'nothing else of the file, and not the address itself');
  put({ env: { ANTHROPIC_BASE_URL: 'https://api.anthropic.com', CLAUDE_CODE_USE_VERTEX: '0', CLAUDE_CODE_USE_FOUNDRY: 'false' } });
  assert.equal(readPolicy(f), null, "Anthropic's own address, and switches set off: nothing");
  put({ env: { CLAUDE_CODE_USE_FOUNDRY: true } }); assert.deepEqual(readPolicy(f), { address: false, bedrock: false, vertex: false, foundry: true });
  put({ env: { ANTHROPIC_BASE_URL: 'not a url' } }); assert.equal(readPolicy(f).address, true, 'an address that is not Anthropic\'s');
  put('{ not json'); assert.equal(readPolicy(f), null);
  put({ apiKeyHelper: 'x' }); assert.equal(readPolicy(f), null);
  assert.equal(readPolicy(path.join(tmp, 'none.json')), null, 'no file: nothing');
  assert.deepEqual(POLICY_KEYS, ['ANTHROPIC_BASE_URL', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY']);
  assert.equal(POLICY_FILE, '/Library/Application Support/ClaudeCode/managed-settings.json');
  // read only in readPolicy, only the four keys picked from env
  const src = read('selfcheck.mjs');
  assert.equal((src.match(/POLICY_FILE/g) ?? []).length >= 2 && (src.match(/readFileSync/g) ?? []).length, 1, 'one read of a file');
  assert.match(src, /const pick = Object\.fromEntries\(POLICY_KEYS\.map\(\(k\) => \[k, Object\.hasOwn\(env, k\) \? env\[k\] : undefined\]\)\);\n\s*env = null;/);
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- the check: once a day per kind across the day turn; what says itself; the switch; folders once seen;
// the owner, 2026-11-30 (Q8): the vault folder itself gone, once seen; a folder never seen is not a problem
{
  const there = new Set(['/v']); let state, t = new Date(2026, 10, 29, 12, 0).getTime(), notes = ['2026-11-28.md'];
  const mk = (vault) => createSelfCheck({ now: () => t, settings: () => ({ vault, dailyFolder: 'Notes', projects: [], selfCheck: { on: true, everyMinutes: 15, diskFreeGB: 0 }, calendar: { dayTurnsAt: 240 } }),
    read: () => state, write: (v) => { state = v; }, fsx: { exists: (p) => there.has(p), free: () => Infinity, dated: (d) => (there.has(d) ? notes : []) }, policy: () => null });
  assert.deepEqual(mk('/never').check('timer'), [], 'never seen: brand-new, not gone');
  const c = mk('/v'); assert.deepEqual(c.check('timer'), []);
  there.delete('/v'); assert.deepEqual(c.check('timer').map((p) => p.kind), ['vault'], 'the folder gone');
  there.add('/v'); there.add('/v/Notes'); assert.deepEqual(c.check('timer'), []); assert.equal(state.seen.daily, '/v/Notes', 'the dailyFolder setting decides the folder');
  there.delete('/v/Notes'); assert.deepEqual(c.check('timer').map((p) => p.kind), ['vault'], 'the folder there, what Roamies wrote in it gone');
  there.add('/v/Notes'); notes = ['2026-11-29.md']; assert.deepEqual(c.check('timer').map((p) => p.kind), ['vault'], 'made anew with today\'s note only: gone');
  t += 864e5; notes = ['2026-11-29.md', '2026-11-30.md'];
  assert.deepEqual(c.check('timer'), [], 'known limit: the next day, the note Roamies wrote the day before in the folder made anew counts');
}

// permissions once given; the log has kinds and counts only
{
  let t = new Date(2026, 10, 29, 10, 0).getTime();
  const base = { vault: '/home/v', project: '/home/p', projects: ['/home/x'], selfCheck: { on: true, everyMinutes: 15, diskFreeGB: 10 }, calendar: { dayTurnsAt: 240 } }; // minutes, as loadSettings gives it
  let set = { ...base }, broken = null, state, free = 50 * GB, pol = null, cal = { linked: true, closed: false };
  const there = new Set(['/home/v', '/home/p', '/home/x']), notes = new Map(), asked = [];
  const offered = [], logs = [];
  const make = () => createSelfCheck({
    settings: () => { if (broken) throw new Error('broken'); return set; }, trouble: () => broken,
    read: () => state, write: (v) => { state = v; }, calendar: () => cal, offer: (i) => offered.push(i), log: (k, d) => logs.push([k, d]), now: () => t,
    fsx: { exists: (p) => { asked.push(p); return there.has(p); }, free: () => free, dated: (d) => (there.has(d) ? notes.get(d) ?? [] : []) }, policy: () => pol,
  });
  let c = make();
  assert.deepEqual(c.check('start'), [], 'all well');
  assert.deepEqual(state.seen, { vault: '/home/v', project: '/home/p' }, 'the folders seen, kept');
  assert.equal(offered.length, 0);
  // the owner, 2026-11-30 (Q8): a brand-new vault (no daily-note folder yet, no .obsidian) is well; .obsidian is never
  // looked at; the daily-note folder counts once a daily note was seen in it
  assert.ok(!asked.some((p) => p.includes('.obsidian')), '.obsidian is not looked at');
  there.add('/home/v/Daily'); assert.deepEqual(c.check('timer'), [], 'a daily-note folder with no note yet: well');
  notes.set('/home/v/Daily', ['2026-11-29.md', 'Ideas.md']); assert.deepEqual(c.check('timer'), []);
  assert.equal(state.seen.daily, undefined, 'today\'s note alone (and other notes) doesn\'t count');
  notes.set('/home/v/Daily', ['2026-11-28.md', '2026-11-29.md']); assert.deepEqual(c.check('timer'), []);
  assert.equal(state.seen.daily, '/home/v/Daily', 'a daily note from before today seen: the folder counts from now');
  // a folder gone that was there; the disk low; Super Productivity closed: one item, three kinds
  notes.set('/home/v/Daily', ['2026-11-29.md']); free = 3 * GB; // the vault renamed; Roamies made it again with today's note: the earlier notes are gone
  cal = { linked: true, closed: true };
  t += 15 * 60_000;
  assert.deepEqual(c.check('timer').map((p) => p.kind), ['superProductivity', 'vault', 'disk']);
  assert.equal(offered.length, 1);
  assert.deepEqual(offered[0].data, { kinds: ['superProductivity', 'vault', 'disk'] });
  assert.match(offered[0].say, /^Three things need you: Super Productivity isn't running, the vault isn't where it was, and the disk has 3\.0 GB free\./);
  assert.equal(offered[0].kind, 'selfCheck');
  // still there 15 minutes later: not said again; a new kind is
  t += 15 * 60_000; pol = { address: false, bedrock: true, vertex: false, foundry: false };
  c.check('timer');
  assert.equal(offered.length, 2); assert.deepEqual(offered[1].data.kinds, ['policy'], 'only what is new today');
  // a restart the same day: what was said is kept in state.json, by kind only
  assert.ok(!JSON.stringify(state).includes('GB') && !JSON.stringify(state.said).includes('/home'), 'no words kept');
  c = make(); t += 60_000; c.check('start');
  assert.equal(offered.length, 2, 'not again after a restart');
  // the day turns at 04:00 (not midnight): at 01:00 it is still the same day; at 04:01, said again
  t = new Date(2026, 10, 30, 1, 0).getTime(); c.check('timer'); assert.equal(offered.length, 2, 'before the day turn');
  t = new Date(2026, 10, 30, 4, 1).getTime(); notes.set('/home/v/Daily', ['2026-11-30.md']); // made anew again today
  c.check('timer'); assert.equal(offered.length, 3, 'after it');
  assert.deepEqual(offered[2].data.kinds, ['superProductivity', 'vault', 'disk', 'policy']);
  // give: worded again from what is still there; stale when none is
  notes.set('/home/v/Daily', ['2026-11-28.md', '2026-11-30.md']); free = 50 * GB;
  assert.deepEqual(c.give(['vault', 'disk']), null, 'both gone: nothing to give');
  assert.equal(c.give(['vault', 'superProductivity']).said, words({ kind: 'superProductivity' }).line);
  c.check('timer');
  assert.equal(c.stale(['vault', 'disk']), true); assert.equal(c.stale(['superProductivity']), false);
  // what says itself is listed, not said; a broken settings file is the settings problem alone
  cal = { linked: false, closed: true }; pol = null;
  c.note('localModel', { text: "The local model can't be started: no python." });
  c.note('shortcut', { which: 'list', setting: 'shortcuts.list', keys: '⌃⌥L' }, 'list');
  t = new Date(2026, 11, 1, 10, 0).getTime();
  const n = offered.length;
  assert.deepEqual(c.check('timer').map((p) => p.kind), ['localModel', 'shortcut'], 'Super Productivity never linked: not a problem');
  assert.equal(offered.length, n, 'said elsewhere: not said again');
  c.note('shortcut', null, 'list'); c.note('localModel', null);
  broken = 'settings.json has a stray letter';
  assert.deepEqual(c.check('timer').map((p) => p.kind), ['settings']); assert.equal(offered.length, n);
  broken = null;
  // the switch: off, nothing said unasked; the question still answered
  set = { ...base, selfCheck: { ...base.selfCheck, on: false } };
  c.note('voiceHelper', {});
  c.check('timer'); assert.equal(offered.length, n, 'selfCheck.on false: nothing said');
  assert.equal(c.answer().said, words({ kind: 'voiceHelper' }).line, 'asked: answered');
  set = { ...base };
  // permissions: a problem only once given; speech only when it is needed
  c.note('voiceHelper', null);
  c.perms({ type: 'perms', mic: 'denied', speech: 'unknown', speechNeeded: true, screen: 'unknown', accessibility: 'unknown' });
  assert.deepEqual(c.check('asked'), [], 'never given: nothing');
  c.perms({ type: 'perms', mic: 'granted', speech: 'granted', speechNeeded: true, screen: 'granted', accessibility: 'granted' });
  assert.deepEqual(state.granted, { screen: true, accessibility: true, microphone: true, speech: true });
  c.perms({ type: 'perms', mic: 'granted', speech: 'denied', speechNeeded: false, screen: 'unknown', accessibility: 'unknown' });
  assert.deepEqual(c.check('asked').map((p) => p.kind), ['screen', 'accessibility'], 'lost after a rebuild; speech not needed');
  c.perms({ type: 'perms', unsupported: true });
  assert.deepEqual(c.check('asked').map((p) => p.kind), ['screen', 'accessibility'], 'an unsupported reading changes nothing');
  c.perms({ type: 'perms', mic: 'granted', screen: 'granted', accessibility: 'granted' });
  assert.deepEqual(c.check('asked'), []);
  // sign-in: noted from a failed request, cleared by one that works
  c.note('signIn', {}); assert.deepEqual(c.answer(), { ...answerLine([{ kind: 'signIn' }]), n: 1 }); c.note('signIn', null);
  // a folder in "projects" is always checked; a project never seen is not
  there.delete('/home/x'); set = { ...base, project: '/home/new', projects: [{ name: 'x', dir: '/home/x' }, { name: 'new', dir: '/home/new' }] };
  assert.deepEqual(c.check('asked').map((p) => p.kind), ['projects']);
  // Mission Control's state: when, and each as shown
  const st = c.state();
  assert.equal(st.at, t); assert.deepEqual(st.problems, [{ kind: 'projects', text: words({ kind: 'projects', paths: ['/home/x'] }).shown }]);
  // the log: kinds and counts only
  for (const [k, d] of logs) {
    assert.ok(['self_check', 'self_check_said'].includes(k), k);
    for (const [f, v] of Object.entries(d)) assert.ok(f === 'n' ? Number.isInteger(v) : Array.isArray(v) && v.every((x) => KINDS.includes(x)), `${k}.${f}`);
  }
  assert.ok(logs.some(([k]) => k === 'self_check_said'));
  assert.deepEqual(SAID_ELSEWHERE, ['settings', 'localModel', 'shortcut']); assert.equal(START_SECONDS, 60);
}

// ---- the settings: not protecting; a wrong value gets a notice and its default; the reference
{
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'selfcheck-home-')));
  const made = settingsDefaults(home);
  assert.deepEqual(settingsDefaults(home).selfCheck, { on: true, everyMinutes: 15, diskFreeGB: 10 }, 'disk: 10 GB (the owner, answer 1)');
  assert.ok(!PROTECTING.includes('selfCheck'));
  for (const [name, v] of [['on', 'yes'], ['everyMinutes', 4], ['everyMinutes', 241], ['everyMinutes', 7.5], ['diskFreeGB', 0], ['diskFreeGB', '10']]) {
    writeSettings(home, { ...made, selfCheck: { ...made.selfCheck, [name]: v } });
    const s = loadSettings(home);
    assert.deepEqual(s.invalid, [{ name: `selfCheck.${name}`, using: SELF_CHECK[name].default }], `selfCheck.${name}: ${JSON.stringify(v)}`);
  }
  writeSettings(home, { ...made, selfCheck: { on: false, everyMinutes: 5, diskFreeGB: 2.5 } });
  assert.deepEqual(loadSettings(home).selfCheck, { on: false, everyMinutes: 5, diskFreeGB: 2.5 });
  const ref = codeReference().selfCheck;
  assert.deepEqual(ref.kinds, [...KINDS]); assert.deepEqual(ref.asked, [...CHECK_PHRASES]); assert.deepEqual(ref.policyFile.readOnly, [...POLICY_KEYS]);
  fs.rmSync(home, { recursive: true, force: true });
}

// ---- Mission Control: the box shows the last check, and opening it checks nothing
{
  assert.deepEqual(selfCheckPanel({}).items, []); assert.match(selfCheckPanel({}).note, /^Not checked yet/);
  const at = new Date(2026, 10, 29, 9, 5).getTime();
  assert.deepEqual(selfCheckPanel({ selfCheck: { at, problems: [] } }).items, [{ text: 'All well', sub: 'checked 09:05' }]);
  const p = selfCheckPanel({ selfCheck: { at, problems: [{ kind: 'disk', text: 'This Mac\'s disk has 3.0 GB free.' }] } });
  assert.equal(p.chip.text, '1 needs you'); assert.equal(p.items[0].sub, 'checked 09:05');
  const page = buildPage('systems', { now: at, selfCheck: { at, problems: [] } }, 'mac');
  assert.ok(page.columns.flat().some((b) => b.title === 'Self-check'), 'under Systems → This Mac (round 3, item 5)');
  assert.equal(buildPage('now', { now: at, selfCheck: { at, problems: [] } }).now.bottom[1].text, 'self-check 09:05 ok', 'and one line on Now (the new look\'s bottom line)');
  assert.ok(!/selfCheck\.check|selfCheckNow/.test(read('sidekick.mjs').slice(read('sidekick.mjs').indexOf('function missionState()'), read('sidekick.mjs').indexOf('function missionLocal('))), 'building the page checks nothing');
}

// ---- the wiring: sidekick.mjs and the shell
{
  const side = read('sidekick.mjs');
  assert.match(side, /if \(!area\?\.file && isCheckAsk\(text\)\) \{ ui\(\{ kind: 'heard' \}\); checkAsked\(true\); return; \}/, 'spoken: answered by code');
  assert.match(side, /else if \(isCheckAsk\(text\)\) checkAsked\(false\);/, 'typed');
  const asked = side.slice(side.indexOf('function checkAsked('), side.indexOf('function waitingAsked('));
  assert.ok(!/enqueue|oneShot|agent\./.test(asked), 'never sent to a model');
  assert.ok(!/enqueue|oneShot|fetch\(|node:https?|node:net|node:child_process|agent\./.test(read('selfcheck.mjs')), 'selfcheck.mjs makes no request and starts nothing');
  assert.match(side, /if \(err && signInFailed\(err\)\) selfCheck\.note\('signIn', \{\}\); else if \(!err\) selfCheck\.note\('signIn', null\);/);
  assert.match(side, /if \(kind === 'model_server_problem'\) selfCheck\.note\('localModel', \{ text: localNotice \}\); else if \(kind === 'model_server_failed'\) selfCheck\.note\('localModel', \{\}\); else if \(kind === 'model_server_ready'\) selfCheck\.note\('localModel', null\);/);
  assert.match(side, /else if \(m\.type === 'perms'\) \{ selfCheck\.perms\(m\); permsWait\?\.\(\); \}/);
  assert.match(side, /else if \(m\.type === 'voice_stopped'\) \{ logLine\('voice_stopped', \{\}\); selfCheck\.note\('voiceHelper', \{\}\); \}/);
  assert.ok(side.indexOf("m.type === 'voice_stopped'") < side.indexOf("m.type?.startsWith('voice')"), 'before the voice messages');
  assert.match(side, /else if \(m\.type === 'keybind_ok'\) selfCheck\.note\('shortcut', null, String\(m\.which \?\? ''\)\);/);
  assert.match(side, /item\.kind === 'selfCheck' \? selfCheck\.stale\(item\.data\?\.kinds \?\? \[\]\)/, 'out of date in the queue when its problems have gone');
  assert.match(side, /if \(item\.kind === 'selfCheck'\) \{[^]*?const t = selfCheck\.give\(item\.data\?\.kinds \?\? \[\]\);\n\s*if \(!t\) return;\n\s*say\(t\.shown, 'concerned'\);\n\s*await lineDone\(noticesOn\(\) \|\| flow\.spoken\(\) \? forVoice\(t\.said\) : null\);/);
  assert.match(side, /offer: \(item\) => unasked\(item\),/, 'through the speaking budget');
  const main = fs.readFileSync(path.join(SRC, '..', 'src-tauri', 'src', 'main.rs'), 'utf8'), voice = fs.readFileSync(path.join(SRC, '..', 'src-tauri', 'src', 'voice.rs'), 'utf8');
  assert.match(main, /Some\("perms_check"\) => \{\n\s*let app = app\.clone\(\);\n\s*thread::spawn\(move \|\| to_sidecar\(&app, &perm_reading\(\)\)\);/);
  assert.equal((main.match(/"type": "keybind_ok"/g) ?? []).length, 2, 'each shortcut set says so');
  assert.match(voice, /\} else if ours \{\n\s*\/\/ [^\n]*\n\s*to_sidecar\(&app, &json!\(\{ "type": "voice_stopped" \}\)\);/, 'after the three retries');
}

console.log('self-check tests: passed');
