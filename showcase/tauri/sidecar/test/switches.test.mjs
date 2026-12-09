// The owner's queue, item 5 (2026-11-29): the tray menu's switches that protect something, and the shortcuts, moved
// to the settings files (switches.mjs, pi.mjs, reference.mjs, sidekick.mjs, the setup guide, Mission Control).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const here = path.dirname(new URL(import.meta.url).pathname);
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'roamies-switches-'));
process.env.HOME = home;
const { MOVED, REFUSED_GUIDE, REFUSED_MENU, SHORTCUT_KEYS, STRICT, applied, appliedKeys, menuHad, movedLine, shortcutsLine, spokenFor, undecided } = await import('../switches.mjs');
const { PROTECTING, SHORTCUTS, SHOULD, codeReference, loadSettings, settingsDefaults } = await import('../pi.mjs');
const { isSettingsProblem } = await import('../settingsproblem.mjs');
const { removedNotice, settingsNotice } = await import('../reference.mjs');
const { buildPage } = await import('../mission.mjs');
const settingsPage = (s) => buildPage('settings', s, 'values'); // round 3, item 5: Settings → As they are now
const { writeChord } = await import('../platform.mjs');

const made = settingsDefaults(home);
const put = (o) => writeSettings(home, o);
const without = (...names) => Object.fromEntries(Object.entries(made).filter(([k]) => !names.includes(k)));

// ---- 1. the settings: defaults, protecting, their words
assert.deepEqual(MOVED, ['allowActions', 'autoListenQuestions', 'muteWhileTalking', 'talkKeys']);
assert.deepEqual(MOVED.map((n) => made[n]), [false, false, true, true], 'defaults: file edits off, Auto-Listen off (was on), mute on, talk keys on');
for (const n of MOVED) { assert.ok(PROTECTING.includes(n), `${n} protects something`); assert.equal(SHOULD[n], 'should be true or false'); }
assert.deepEqual(STRICT, { allowActions: false, autoListenQuestions: false, muteWhileTalking: true, talkKeys: false });
for (const n of MOVED) for (const bad of ['true', 1, null, [], {}]) {
  put({ ...made, [n]: bad });
  assert.throws(() => loadSettings(home), (e) => isSettingsProblem(e) && e.problem.kind === 'value' && e.problem.wrong.some((w) => w.name === n), `${n}: ${JSON.stringify(bad)} refuses the file`);
}
put(made); for (const n of MOVED) assert.equal(loadSettings(home)[n], made[n]);
assert.deepEqual(Object.keys(made.shortcuts), Object.keys(SHORTCUT_KEYS));
assert.deepEqual(made.shortcuts, process.platform === 'win32'
  ? { talk: ['control', 'option'], typeToAsk: ['control', 'shift'], show: 'Control+Shift+KeyS', askAboutArea: 'Control+Shift+KeyA', list: 'Control+Shift+KeyL' }
  : { talk: ['control', 'option'], typeToAsk: process.platform === 'darwin' ? ['option', 'command'] : ['control', 'shift'], show: 'Control+Alt+KeyS', askAboutArea: 'Control+Alt+KeyA', list: 'Control+Alt+KeyL' }, 'the defaults the setup guide had');
{ const ref = codeReference(); assert.deepEqual(ref.movedSwitches.settings, MOVED); assert.deepEqual(ref.movedSwitches.whenUnusable, STRICT); assert.match(ref.shortcutsRanges.rule, /none the same as standDown\.shortcut/); }

// ---- 2. the shortcuts: a wrong one takes its default with a plain reason; two the same: the later one
const withKeys = (k) => { put({ ...made, shortcuts: { ...made.shortcuts, ...k } }); return loadSettings(home); };
if (process.platform === 'darwin') {
  assert.deepEqual(withKeys({ talk: ['command', 'control'], show: 'Command+Shift+KeyJ' }).shortcuts.talk, ['command', 'control'], 'any order');
  assert.deepEqual(loadSettings(home).invalid, []);
  for (const [k, why] of [[{ talk: ['control', 'control'] }, /it should be one of the pairs/], [{ talk: ['fn', 'control'] }, /it should be one of the pairs/], [{ typeToAsk: 'option+command' }, /it should be one of the pairs/],
    [{ show: 'KeyS' }, /at least one of Control, Alt or Command/], [{ show: 'Shift+KeyS' }, /at least one of Control, Alt or Command/], [{ list: 'Option+KeyL' }, /at least one of Control, Alt or Command/], [{ askAboutArea: 7 }, /at least one of Control, Alt or Command/]]) {
    const s = withKeys(k), [name] = Object.keys(k);
    assert.deepEqual(s.shortcuts[name], made.shortcuts[name], `${JSON.stringify(k)}: its default`);
    assert.equal(s.invalid.length, 1); assert.equal(s.invalid[0].name, `shortcuts.${name}`); assert.match(s.invalid[0].why, why);
    assert.match(settingsNotice(home), new RegExp(`^settings/listening\\.json has a value I can't use for: shortcuts\\.${name} \\(`));
  }
  { const s = withKeys({ talk: ['control', 'shift'], typeToAsk: ['shift', 'control'] });
    assert.deepEqual(s.invalid, [{ name: 'shortcuts.typeToAsk', using: ['option', 'command'], why: 'it is the same pair as shortcuts.talk' }]);
    const t = withKeys({ talk: ['command', 'option'] });
    assert.deepEqual(t.invalid, [{ name: 'shortcuts.typeToAsk', using: ['control', 'command'], why: 'it is the same pair as shortcuts.talk' }], 'its default is the talk pair: the first pair on offer that isn\'t'); }
  { const s = withKeys({ show: 'Control+Alt+KeyL' });
    assert.deepEqual(s.invalid, [{ name: 'shortcuts.list', using: 'Control+Alt+KeyS', why: 'it is the same as shortcuts.show' }], 'the later one is named; its own default is taken, so the first default free');
    assert.equal(settingsNotice(home), 'settings/listening.json has a value I can\'t use for: shortcuts.list (it is the same as shortcuts.show). I\'m using "Control+Alt+KeyS".');
    const t = withKeys({ show: 'Control+Alt+KeyJ', list: 'Control+Alt+KeyJ' });
    assert.deepEqual([t.shortcuts.show, t.shortcuts.list], ['Control+Alt+KeyJ', 'Control+Alt+KeyL'], 'its own default when it is free');
    const u = withKeys({ show: 'Control+Alt+KeyA', askAboutArea: 'Control+Alt+KeyL', list: 'Control+Alt+KeyL' });
    put({ ...made, standDown: { ...made.standDown, shortcut: 'Control+Alt+KeyS' }, shortcuts: { ...made.shortcuts, show: 'Control+Alt+KeyA', askAboutArea: 'Control+Alt+KeyL', list: 'Control+Alt+KeyL' } });
    assert.equal(loadSettings(home).shortcuts.list, null, 'all three defaults taken: no shortcut');
    assert.deepEqual(loadSettings(home).invalid, [{ name: 'shortcuts.list', using: 'no shortcut', why: 'it is the same as shortcuts.askAboutArea' }]);
    assert.equal(u.shortcuts.list, 'Control+Alt+KeyS'); }
  { const s = withKeys({ askAboutArea: 'Control+Alt+Period' });
    assert.deepEqual(s.invalid, [{ name: 'shortcuts.askAboutArea', using: 'Control+Alt+KeyA', why: 'it is the same as standDown.shortcut' }]); }
  for (const t of ['shortcuts.show', 'shortcuts.askAboutArea', 'shortcuts.list']) assert.ok(!PROTECTING.includes(t) && !PROTECTING.includes('shortcuts'), 'shortcuts are convenience: a wrong one never refuses the file');
}

// ---- 3. not yet in the file: the stricter of the default and what the menu had
const s0 = (...lacking) => ({ ...made, missing: lacking });
const had = (o = {}) => ({ ...menuHad({}).switches, ...o });
assert.deepEqual(menuHad({}), { switches: { allowActions: false, autoListenQuestions: false, muteWhileTalking: true, talkKeys: true }, keys: null }, 'sidekick.json\'s old defaults');
assert.deepEqual(menuHad({ allowActions: true, autoListen: true, muteWhileTalking: false, voice: false, keys: { summon: 'Control+Alt+KeyJ' } }), { switches: { allowActions: true, autoListenQuestions: true, muteWhileTalking: false, talkKeys: false }, keys: { summon: 'Control+Alt+KeyJ' } });
assert.deepEqual(menuHad(null).switches, menuHad({}).switches); assert.deepEqual(menuHad([1]).switches, menuHad({}).switches);
assert.deepEqual(applied(null, had({ allowActions: true })), STRICT, 'the settings can\'t be used: the strict side');
{ const all = s0(...MOVED);
  assert.deepEqual(applied(all, had({ allowActions: true, autoListenQuestions: true, muteWhileTalking: false, talkKeys: true })), { allowActions: false, autoListenQuestions: false, muteWhileTalking: true, talkKeys: true }, 'on in the menu, off by default: off; mute off in the menu: on');
  assert.deepEqual(applied(all, had({ talkKeys: false })).talkKeys, false, 'talk keys off in the menu stays off');
  assert.equal(movedLine(all), 'Four switches moved to the settings files (settings/privacy.json and settings/listening.json), where only you change them: allowActions, autoListenQuestions, muteWhileTalking, talkKeys. Until you add them, the stricter value is used.'); }
{ // written: his value, whatever the menu had
  const s = { ...s0(), allowActions: true, muteWhileTalking: false, talkKeys: false, autoListenQuestions: true };
  assert.deepEqual(applied(s, had()), { allowActions: true, autoListenQuestions: true, muteWhileTalking: false, talkKeys: false }); assert.equal(movedLine(s), ''); assert.deepEqual(undecided(s), []); }
{ // the owner, 2026-11-30 (Q6): autoListenQuestions in the file decides alone; the menu's old Auto-Listen caps it no longer,
  // also while the other three are missing
  const s = { ...s0('allowActions', 'muteWhileTalking', 'talkKeys'), autoListenQuestions: true };
  assert.deepEqual(undecided(s), ['allowActions', 'muteWhileTalking', 'talkKeys']); assert.equal(applied(s, had({ autoListenQuestions: false })).autoListenQuestions, true, 'Auto-Listen was off in the menu: his value, on');
  assert.equal(applied({ ...s, autoListenQuestions: false }, had({ autoListenQuestions: true })).autoListenQuestions, false, 'it was on in the menu, off in the file: off');
  const t = { ...s0('talkKeys'), autoListenQuestions: true };
  assert.deepEqual(undecided(t), ['talkKeys']); assert.equal(applied(t, had()).autoListenQuestions, true);
  assert.equal(movedLine(t), 'Four switches moved to the settings files (settings/privacy.json and settings/listening.json), where only you change them: allowActions, autoListenQuestions, muteWhileTalking, talkKeys. Until you add talkKeys, the stricter value is used.');
  assert.equal(applied(s0('autoListenQuestions'), had({ autoListenQuestions: true })).autoListenQuestions, false, 'not in the file: its default, off');
  assert.equal(applied({ ...s0(), autoListenQuestions: true }, had()).autoListenQuestions, true, 'the other three written: his value alone'); }
{ // the shortcuts: one he set before stays until he writes his own
  const lacks = { ...made, missing: ['shortcuts'] }, opt = { ok: Object.fromEntries(Object.entries(SHORTCUTS).map(([n, t]) => [n, t.ok])), platform: 'darwin', stand: 'Control+Alt+Period' };
  const def = { talk: made.shortcuts.talk, write: writeChord('darwin', made.shortcuts.talk, made.shortcuts.typeToAsk), summon: made.shortcuts.show, snap: made.shortcuts.askAboutArea, list: made.shortcuts.list };
  if (process.platform === 'darwin') {
    assert.deepEqual(appliedKeys(lacks, null, opt), def, 'nothing set before: the defaults');
    assert.deepEqual(appliedKeys(lacks, { talk: ['control', 'command'], summon: 'Control+Alt+KeyJ' }, opt), { ...def, talk: ['control', 'command'], summon: 'Control+Alt+KeyJ' });
    assert.deepEqual(appliedKeys(lacks, { summon: 'KeyJ', talk: 'x' }, opt), def, 'one set before that no longer passes: the default');
    assert.deepEqual(appliedKeys(lacks, { snap: 'Control+Alt+Period' }, opt).snap, made.shortcuts.askAboutArea, 'one set before that is now the stand-down shortcut: the default');
    const part = { ...made, shortcuts: { ...made.shortcuts, show: 'Control+Alt+KeyJ' }, missing: ['shortcuts.list'] };
    assert.deepEqual(appliedKeys(part, { summon: 'Control+Alt+KeyQ', list: 'Control+Alt+KeyJ' }, opt), { ...def, summon: 'Control+Alt+KeyJ' }, 'written ones win; one set before that clashes with a written one: the default');
    assert.deepEqual(appliedKeys(lacks, { write: ['control', 'option'] }, opt).write, writeChord('darwin', ['control', 'option'], ['control', 'option']), 'type-to-ask never the talk pair');
  }
  assert.equal(shortcutsLine(lacks), 'Your shortcuts moved to settings/listening.json ("shortcuts"). Until you add them, the ones you set before are used.');
  assert.equal(shortcutsLine({ ...made, missing: ['shortcuts.list', 'shortcuts.show'] }), 'Your shortcuts moved to settings/listening.json ("shortcuts"). Until you add shortcuts.show and shortcuts.list, the ones you set before are used.');
  assert.equal(shortcutsLine({ ...made, missing: [] }), '');
  for (const n of [...MOVED, 'shortcuts', 'shortcuts.talk']) assert.ok(spokenFor(n)); assert.ok(!spokenFor('sandbox'));
}

// ---- 4. the start-up bubble, from a real file
put(without(...MOVED, 'shortcuts'));
assert.deepEqual(settingsNotice(home).split('\n'), [
  'Four switches moved to the settings files (settings/privacy.json and settings/listening.json), where only you change them: allowActions, autoListenQuestions, muteWhileTalking, talkKeys. Until you add them, the stricter value is used.',
  'Your shortcuts moved to settings/listening.json ("shortcuts"). Until you add them, the ones you set before are used.',
], 'one line each, and no "doesn\'t have" line for them');
put(made); assert.equal(settingsNotice(home), '', 'all in the file: nothing to say');
assert.equal(removedNotice(['talkKeys'], home), 'talkKeys was taken out of settings/listening.json, so the stricter of its default and what the menu had is used until you add it again.');

// ---- 5. Mission Control's Settings page: two boxes
{ const page = settingsPage({ settings: { rows: [] }, missing: [], switches: { undecided: ['allowActions', 'autoListenQuestions'], settings: [['allowActions', 'off'], ['talkKeys', 'on']], menu: [['Sound cues', 'on']] }, keys: [] });
  const boxes = page.columns.flat();
  const inFile = boxes.find((b) => b.title === 'In the settings files'), inMenu = boxes.find((b) => b.title === 'In the menu');
  assert.ok(inFile && inMenu && !boxes.some((b) => b.title === 'Switches'));
  assert.equal(inFile.note, 'Not in their files yet: allowActions, autoListenQuestions. The stricter value is used until you add them.');
  assert.deepEqual(inFile.rows.map((r) => [r.k, r.v]), [['allowActions', 'off'], ['talkKeys', 'on']]); assert.ok(!inFile.actions && !inMenu.actions, 'shown only');
  assert.match(settingsPage({ settings: { rows: [] }, missing: [], switches: { undecided: [], settings: [], menu: [] }, keys: [] }).columns.flat().find((b) => b.title === 'In the settings files').note, /^Changed only in the settings files/); }

// ---- 6. the code: nothing else reads or writes the old switches; the menu greys them; old messages change nothing
const side = fs.readFileSync(path.join(here, '..', 'sidekick.mjs'), 'utf8');
assert.ok(!/config\.(allowActions|voice|autoListen|muteWhileTalking|keys)\b/.test(side), 'sidekick.json\'s old switches and keys are read nowhere');
assert.match(side, /const DEFAULTS = \{\n  model: null, sound: true,\n  onboarded: false, onboardStep: 0, filesAsked: false, setupVersion: 0,\n  replies: 'text',[^\n]*\n  moved: null,\n\};/, 'and are not kept in it');
assert.match(side, /config\.moved = \{ \.\.\.menuHad\(saved\), keptAt: new Date\(\)\.toISOString\(\) \}/, 'what the menu had, kept once from the file as read');
assert.ok(!/config\.moved\.\w+ =|config\.moved\.switches\[/.test(side), 'and never changed');
assert.deepEqual(REFUSED_MENU, ['actions', 'autolisten', 'mutetalk', 'voice']); assert.deepEqual(REFUSED_GUIDE, ['set_actions', 'set_keys']);
assert.match(side, /else if \(REFUSED_MENU\.includes\(id\)\) logLine\('switch_refused', \{ id \}\);/);
assert.match(side, /else if \(REFUSED_GUIDE\.includes\(m\.type\)\) \{ logLine\('switch_refused', \{ id: m\.type \}\); obState\(\); \}/);
for (const id of ['voice', 'mutetalk', 'autolisten', 'actions']) assert.match(side, new RegExp(`check\\('${id}', [^\\n]*, \\{ enabled: false \\}\\)`), `${id}: greyed`);
assert.match(side, /\{ id: 'moved_head', label: 'Set in the settings files', enabled: false \}/);
assert.match(side, /const moved = \(\) => \{ if \(trouble\(\)\) return \{ \.\.\.STRICT \}; try \{ return applied\(settingsNow\(\), config\.moved\?\.switches\); \} catch \{ return \{ \.\.\.STRICT \}; \} \};/, 'the strict side while the file can\'t be used');
assert.match(side, /allowActions: \(\) => moved\(\)\.allowActions,/, 'the tools ask at each use');
assert.match(side, /enabled: VOICE_OK && m\.talkKeys && voiceReady\(\), mute: m\.muteWhileTalking,/, 'the voice helper is told both');
assert.match(side, /sendSharing\(\); followMoved\(\); \}, 30_000\)/, 'and again within 30 s of a change, with the sharing setting');
assert.match(side, /if \(now !== movedSent\) \{ movedSent = now; voiceConfig\(\); menu\(\); \}/);
assert.match(side, /^voiceConfig\(\); followMoved\(\);/m, 'the first reading is taken at start, so an edit in the first 30 s is seen (the owner, 2026-11-30)');
assert.match(side, /JSON\.stringify\(keys\(\)\) !== keysSent\)\) sendKeys\(\)/, 'shortcuts changed in the file reach the shell');
assert.match(side, /'Voice is off\. To switch it on, set "talkKeys": true in settings\/listening\.json\.'/);
assert.match(side, /switched OFF in settings\/privacy\.json \("allowActions"; tell the user they can switch it on there if they want it\)/);
assert.match(fs.readFileSync(path.join(here, '..', 'tools.mjs'), 'utf8'), /const actionsOff = 'File edits and commands are off in settings\/privacy\.json \("allowActions"\)\. Tell the user they can switch them on there if they want this\.';/);
assert.match(side, /Change "\$\{name\}" in \$\{settingFile\(name\)\}\./, 'a shortcut another app holds: the line names the setting');
// the setup guide: shows, sends nothing that would change them
const guide = fs.readFileSync(path.join(here, '..', '..', '..', 'onboarding', 'onboarding.js'), 'utf8');
assert.ok(!/set_actions|set_keys/.test(guide), 'the guide sends neither');
assert.match(guide, /'Off\. To allow them, set "allowActions": true in settings\/privacy\.json\.'/);
for (const n of ['shortcuts.talk', 'shortcuts.typeToAsk', 'shortcuts.show', 'shortcuts.askAboutArea']) assert.ok(guide.includes(`'${n}'`), `the guide names ${n}`);
assert.ok(!/addEventListener\('keydown'[^]*?keys\.recording/.test(guide), 'no key recorder');

fs.rmSync(home, { recursive: true, force: true });
console.log('tray switches in the settings files tests: passed');
