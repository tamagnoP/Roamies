// Round 3, item 4 (the owner, 2026-12-07, answers 1 to 9): one root folder, ~/Ladoa, and the settings in 8 files.
// paths.mjs names every place; this test fails on a path to Ladoa's own files written anywhere else, on a line that
// still says "settings.json", and on a shell (src-tauri) that names other places than paths.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SETTINGS_FILES, FILE_ABOUT, ROOT_NAME, MOVE_COMMAND, RENAME_MOVE_COMMAND, moveCommandOf, blockedInRoot, bothLine, fileKeyOf, makeRoot, newPathOf, oldPathLine, oldPlaces, oldThere, placesOf, rootOf, settingAt, settingFile, spokenFiles, unmoved, unmovedLine } from '../paths.mjs';
import { settingsDefaults, PROTECTING, protects, loadSettings, projectProblem, blockedPaths } from '../pi.mjs';
import { SETTINGS_KEYS, OPENABLE } from '../mission.mjs';
import { writeSettings, writeSettingsText, placesIn } from './settingsfiles.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname, SHOWCASE = path.join(SIDECAR, '..', '..'), SHELL = path.join(SIDECAR, '..', 'src-tauri', 'src');
const read = (f) => fs.readFileSync(f, 'utf8');
const TMP = fs.realpathSync(os.tmpdir());
const fresh = (n) => fs.realpathSync(fs.mkdtempSync(path.join(TMP, `paths-${n}-`)));
delete process.env.LADOA_ROOT;

// ---- the 9 files hold every setting once (answer 3; round 4, E3 added apps.json)
{
  const all = Object.values(SETTINGS_FILES).flat(), defaults = Object.keys(settingsDefaults('/Users/x'));
  assert.equal(Object.keys(SETTINGS_FILES).length, 9);
  assert.deepEqual([...all].sort(), [...defaults].sort(), 'every setting in one file, and nothing that isn\'t a setting');
  assert.equal(new Set(all).size, all.length, 'none in two files');
  assert.deepEqual(Object.keys(SETTINGS_FILES), ['voice-and-persona', 'listening', 'day', 'privacy', 'pi', 'models', 'limits', 'measuring', 'apps'], 'the names as planned');
  assert.deepEqual([...SETTINGS_KEYS], Object.keys(SETTINGS_FILES), 'Mission Control knows the same files (it imports nothing)');
  assert.deepEqual(Object.keys(FILE_ABOUT), Object.keys(SETTINGS_FILES));
  assert.equal(fileKeyOf('venice.use'), 'models', 'Venice\'s settings are in models.json (the owner, 2026-12-08)');
  assert.equal(fileKeyOf('models.choices'), 'models'); assert.equal(fileKeyOf('limits.maskEntries'), 'limits'); assert.equal(fileKeyOf('nope'), null);
  assert.equal(settingFile('allowActions'), 'settings/privacy.json'); assert.equal(settingAt('models.choices'), 'models.choices in settings/models.json');
  for (const k of ['voice-and-persona', 'measuring']) assert.ok(!SETTINGS_FILES[k].some(protects), `${k}: no protecting setting (its faults are notices)`);
  for (const k of ['listening', 'day', 'privacy', 'pi', 'models', 'limits']) assert.ok(SETTINGS_FILES[k].some(protects), `${k}: holds a protecting setting`);
  for (const p of PROTECTING) assert.ok(fileKeyOf(p), `${p}: in a file`);
}

// ---- one root (answer 1), and every place in it
{
  assert.equal(ROOT_NAME, 'Ladoa');
  const p = placesOf('/Users/x');
  assert.equal(p.root, '/Users/x/Ladoa'); assert.equal(rootOf('/Users/x'), '/Users/x/Ladoa');
  const rel = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, path.relative(p.root, v)]));
  assert.deepEqual(rel, {
    root: '', settings: 'settings', reference: 'reference', vault: 'vault', versions: 'note-versions', state: 'state', stateFile: 'state/state.json', appFile: 'state/app.json', shapesFile: 'state/shapes.json', routinesFile: 'state/routines.json',
    memory: 'memory', memoryFile: 'memory/memory.json', conversations: 'conversations', records: 'records', activity: 'records/activity', ledger: 'records/ledger.jsonl', usage: 'records/usage.jsonl',
    sidecarLog: 'records/sidecar.log', voiceLog: 'records/voice.log', guideLog: 'records/guide.log', stuck: 'records/stuck', moveLog: 'records/move.log',
    pi: 'pi', piRecords: 'pi/records', pending: 'pi/pending.txt', workspace: 'pi/workspace', voiceModels: 'voice-models', reports: 'reports',
    signIn: 'sign-in', authFile: 'sign-in/auth.json', claudeCode: 'sign-in/claude-code', python: 'python', pythonBin: 'python/bin/python',
  }, 'the layout of the plan (section B; round 5, T4: sign-in and python)');
  process.env.LADOA_ROOT = '/tmp/elsewhere';
  assert.equal(rootOf('/Users/x'), '/tmp/elsewhere', 'LADOA_ROOT moves it (tests and benches)');
  assert.deepEqual(oldThere('/Users/x'), [], 'with LADOA_ROOT set the old places aren\'t looked at');
  delete process.env.LADOA_ROOT;
  const h = fresh('root'); makeRoot(h);
  assert.equal((fs.statSync(path.join(h, 'Ladoa')).mode & 0o777).toString(8), '700', 'only the owner can open it');
  assert.deepEqual(fs.readdirSync(path.join(h, 'Ladoa', 'settings')), [], 'never a settings file (answer 2)');
}

// ---- the sandbox blocks the root but pi's workspace and the vault; guarantee 7
{
  const p = placesOf('/Users/x'), blocked = blockedInRoot('/Users/x').map(([, b]) => b);
  for (const [k, v] of Object.entries(p)) {
    if (['root', 'workspace', 'vault', 'pi'].includes(k)) continue;
    assert.ok(blocked.some((b) => v === b || v.startsWith(`${b}/`)), `${k} is blocked`);
  }
  assert.ok(!blocked.some((b) => p.workspace.startsWith(b) || p.vault.startsWith(b)), 'the workspace and the vault are not');
  const h = fresh('g7'); makeRoot(h); fs.mkdirSync(path.join(h, 'Ladoa', 'pi', 'workspace', 'deep'), { recursive: true });
  assert.match(projectProblem(path.join(h, 'Ladoa'), h), /holds Ladoa's own files/, 'not the root');
  assert.match(projectProblem(h + '/Ladoa/state', h), /one of Ladoa's own folders/, 'not a folder inside it');
  assert.match(projectProblem(h + '/Ladoa/pi', h), /one of Ladoa's own folders/, 'not pi\'s folder');
  assert.equal(projectProblem(h + '/Ladoa/pi/workspace', h), '', 'but its workspace');
  assert.equal(projectProblem(h + '/Ladoa/pi/workspace/deep', h), '', 'and a folder in it');
  fs.mkdirSync(path.join(h, 'Ladoa', 'vault'));
  assert.match(projectProblem(h + '/Ladoa/vault', h), /one of Ladoa's own folders/, 'not the vault');
  assert.ok(blockedPaths(h).some(([k, b]) => k === 'subpath' && b === fs.realpathSync(path.join(h, 'Ladoa', 'state'))));
}

// ---- before the move (answer 8), both there, and old paths named with the new one
{
  const h = fresh('old');
  assert.equal(unmoved(h), false, 'a new Mac: nothing to move');
  fs.mkdirSync(path.join(h, 'Documents', 'roamies-pi'), { recursive: true }); fs.mkdirSync(path.join(h, '.gg', 'sidekick'), { recursive: true });
  assert.equal(unmoved(h), true);
  assert.equal(unmovedLine(h), 'Your Ladoa files are still in ~/Documents/roamies-pi and ~/.gg/sidekick. Quit Ladoa and run the move (Mission Control, Settings, shows the command). Nothing is read from there.', 'the line of the plan, word for word');
  assert.throws(() => loadSettings(h), (e) => e.message === unmovedLine(h) && e.problem.kind === 'unmoved', 'requests are refused with it');
  assert.ok(!fs.existsSync(path.join(h, 'Ladoa')), 'and nothing is made in the root');
  fs.mkdirSync(path.join(h, 'Ladoa', 'records'), { recursive: true });
  assert.equal(unmoved(h), true, 'the records of a refused start don\'t count as moved');
  fs.mkdirSync(path.join(h, 'Ladoa', 'settings'));
  assert.equal(unmoved(h), false, 'moved: the settings folder is there');
  assert.equal(bothLine(h), '~/Documents/roamies-pi and ~/.gg/sidekick are from before the move and aren\'t read; Ladoa\'s files are in ~/Ladoa.');
  assert.equal(loadSettings(h).oldNotice, bothLine(h), 'a notice, not a refusal');
  assert.equal(oldPathLine('~/Documents/roamies-pi/workspace', h, 'project'), 'project names ~/Documents/roamies-pi/workspace, from before the move; it is ~/Ladoa/pi/workspace now.', 'the plan\'s line');
  assert.equal(newPathOf(path.join(h, '.gg', 'sidekick', 'logs', 'a.log'), h), path.join(h, 'Ladoa', 'records', 'activity', 'a.log'));
  assert.equal(newPathOf(path.join(h, '.gg', 'auth.json'), h), null, '~/.gg/auth.json stays (answer 7)');
  assert.equal(newPathOf(path.join(h, '.gg', 'claude-code', 'x'), h), null, '~/.gg/claude-code stays (answer 7)');
  assert.equal(newPathOf(path.join(h, 'Documents', 'roamies-reports', 'x.md'), h), null, 'the reports folder isn\'t Ladoa\'s own (the owner, 2026-12-07)');
  for (const [p] of oldPlaces(h)) assert.ok(newPathOf(p, h), `${p}: has a new place`);
  assert.ok(MOVE_COMMAND.endsWith('move-to-root.mjs --dry-run'));
  assert.equal(moveCommandOf(h), MOVE_COMMAND, 'without ~/Roamies, round 3\'s move');
}

// ---- round 5, T3: ~/Roamies, the root before the rename, is a place from before the move
{
  const h = fresh('renamed');
  fs.mkdirSync(path.join(h, 'Roamies', 'settings'), { recursive: true }); fs.mkdirSync(path.join(h, 'Roamies', 'vault'));
  assert.equal(unmoved(h), true, 'its settings are in ~/Roamies, not in ~/Ladoa');
  assert.equal(unmovedLine(h), 'Your Ladoa files are still in ~/Roamies. Quit Ladoa and run the move (Mission Control, Settings, shows the command). Nothing is read from there.');
  assert.throws(() => loadSettings(h), (e) => e.problem.kind === 'unmoved', 'requests are refused');
  assert.equal(moveCommandOf(h), RENAME_MOVE_COMMAND);
  assert.equal(RENAME_MOVE_COMMAND, '/Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/move-to-ladoa.mjs --dry-run');
  assert.equal(newPathOf(path.join(h, 'Roamies', 'vault', 'Lab.md'), h), path.join(h, 'Ladoa', 'vault', 'Lab.md'));
  assert.equal(newPathOf(path.join(h, 'Roamies'), h), path.join(h, 'Ladoa'));
  assert.equal(newPathOf(path.join(h, 'RoamiesOther', 'x'), h), null, 'only ~/Roamies itself');
  assert.equal(oldPathLine('~/Roamies/vault', h, 'vault'), 'vault names ~/Roamies/vault, from before the move; it is ~/Ladoa/vault now.');
  fs.mkdirSync(path.join(h, 'Ladoa', 'settings'), { recursive: true });
  assert.equal(unmoved(h), false);
  assert.equal(bothLine(h), '~/Roamies is from before the move and isn\'t read; Ladoa\'s files are in ~/Ladoa.');
}

// ---- settings, file by file: misplaced, a fault in a file that protects nothing, a protecting one, a missing file
{
  const h = fresh('files'), d = settingsDefaults(h);
  writeSettings(h, d);
  const s = loadSettings(h);
  assert.deepEqual([s.missing, s.invalid, s.absent, s.fileNotices, s.misplaced], [[], [], [], [], []], 'the defaults, written out: nothing to say');
  writeSettings(h, { ...d, measureRequests: undefined }); fs.writeFileSync(path.join(h, 'Ladoa', 'settings', 'pi.json'), JSON.stringify({ project: d.project, persona: d.persona }));
  let t = loadSettings(h);
  assert.deepEqual(t.misplaced, [{ name: 'persona', in: 'pi', belongs: 'voice-and-persona' }], 'a setting in another file isn\'t used');
  fs.writeFileSync(path.join(h, 'Ladoa', 'settings', 'pi.json'), JSON.stringify({ allowActions: true }));
  assert.throws(() => loadSettings(h), /in ~\/Ladoa\/settings\/pi\.json: allowActions belongs in settings\/privacy\.json, so the one here isn't used\. I won't act on requests until it's fixed\./, 'a protecting one refuses requests until moved (answer 4)');
  fs.rmSync(path.join(h, 'Ladoa', 'settings', 'pi.json'));
  t = loadSettings(h);
  assert.deepEqual(t.absent, ['pi'], 'a missing file: its settings take their defaults');
  assert.equal(t.sandbox, true); assert.ok(t.lacking.includes('sandbox'), 'and they count as taken out, for the notice');
  writeSettingsText(h, 'measuring', '{ "measureRequests": tru');
  t = loadSettings(h);
  assert.match(t.fileNotices[0], /^Your settings file isn't valid JSON: line 1, column 2\d, in ~\/Ladoa\/settings\/measuring\.json\. .*Its settings take their defaults until it is fixed\.$/, 'no protecting setting in it: a notice');
  writeSettingsText(h, 'models', '{ "models": ');
  assert.throws(() => loadSettings(h), /isn't valid JSON: line 1, column \d+, in ~\/Ladoa\/settings\/models\.json\./, 'a protecting setting in it: refused, naming the file');
  writeSettings(h, { ...d, project: '~/Documents/roamies-pi/workspace' });
  t = loadSettings(h);
  assert.deepEqual(t.invalid.find((i) => i.name === 'project'), { name: 'project', using: '~/Ladoa/pi/workspace', why: 'it names ~/Documents/roamies-pi/workspace, from before the move; it is ~/Ladoa/pi/workspace now' });
  writeSettings(h, { ...d, readOnly: ['~/.gg/sidekick'] });
  assert.throws(() => loadSettings(h), /readOnly names ~\/\.gg\/sidekick, from before the move; it is ~\/Ladoa now/, 'in a protecting setting: refused');
  assert.equal(d.vault, '~/Ladoa/vault'); assert.equal(d.project, '~/Ladoa/pi/workspace');
  assert.equal(placesIn(h).settings, path.join(h, 'Ladoa', 'settings'));
}

// ---- no path to Ladoa's own files written anywhere but paths.mjs (and the move script), no "settings/privacy.json" left
{
  const own = ['paths.mjs', 'move-to-root.mjs'];
  const sources = [
    ...fs.readdirSync(SIDECAR).filter((f) => f.endsWith('.mjs') && !own.includes(f)).map((f) => path.join(SIDECAR, f)),
    ...fs.readdirSync(path.join(SHOWCASE, 'mission')).filter((f) => f.endsWith('.js')).map((f) => path.join(SHOWCASE, 'mission', f)),
    ...fs.readdirSync(path.join(SHOWCASE, 'ladoa')).filter((f) => f.endsWith('.js')).map((f) => path.join(SHOWCASE, 'ladoa', f)),
    ...fs.readdirSync(SHELL).filter((f) => f.endsWith('.rs')).map((f) => path.join(SHELL, f)),
    path.join(SHOWCASE, 'onboarding', 'onboarding.js'), path.join(SIDECAR, 'bundle.sh'), path.join(SIDECAR, 'kokoro_server.py'),
  ];
  const OLD = /roamies-pi|roamies-vault|\.gg[/\\]sidekick|'\.gg', 'sidekick'|join\("\.gg"\)|sidekick\.json|sidekick(?:-voice|-guide)?\.log/;
  const SETTINGS_JSON = /(?<![-\w])(?<!'\.pi', ')settings\.json(?!\.lock)|settings\.default\.json/; // pi's own, in a project's .pi folder, keeps its name (BROKEN M69)
  for (const f of sources) {
    read(f).split('\n').forEach((l, i) => {
      assert.ok(!OLD.test(l), `${path.relative(SHOWCASE, f)}:${i + 1}: a place from before the move: ${l.trim().slice(0, 120)}`);
      assert.ok(!SETTINGS_JSON.test(l), `${path.relative(SHOWCASE, f)}:${i + 1}: still says settings.json: ${l.trim().slice(0, 120)}`);
    });
  }
  assert.ok(OLD.test("path.join(home, '.gg', 'sidekick')") && OLD.test('~/Documents/roamies-pi') && SETTINGS_JSON.test('in settings.json') && !SETTINGS_JSON.test('managed-settings.json') && !SETTINGS_JSON.test('settings.json.lock'));
}

// ---- the shell names the same places
{
  const wd = read(path.join(SHELL, 'watchdog.rs')), main = read(path.join(SHELL, 'main.rs')), side = read(path.join(SHELL, 'sidecar.rs'));
  assert.match(wd, /pub\(crate\) const ROOT_NAME: &str = "Ladoa";/);
  assert.match(wd, /var_os\("LADOA_ROOT"\)/); assert.match(wd, /root\.join\("records"\)/); assert.match(wd, /data\.join\("stuck"\)/); assert.match(wd, /data\.join\("activity"\)/);
  const p = placesOf('/h');
  for (const [k, name] of [['sidecarLog', 'LOG_SIDECAR'], ['voiceLog', 'LOG_VOICE'], ['guideLog', 'LOG_GUIDE']]) assert.match(main, new RegExp(`const ${name}: &str = "${path.basename(p[k])}";`), `${k}: the same file`);
  assert.match(side, /RELEASE_CLEARS: &\[&str\] = &\["LADOA_ROOT"\]/, 'LADOA_ROOT is cleared in release builds');
  assert.ok(!/LADOA_DATA_DIR/.test(read(path.join(SIDECAR, 'sidekick.mjs')) + read(path.join(SIDECAR, 'store.mjs')) + wd + side));
}

// ---- Mission Control opens each file by name only
{
  const { OWN_FILES } = await import('../safety.mjs');
  for (const k of Object.keys(SETTINGS_FILES)) { assert.equal(OWN_FILES[`settings-${k}`], 'open'); assert.equal(OWN_FILES[`reference-${k}`], 'open'); assert.ok(OPENABLE.includes(`settings-${k}`)); }
  assert.equal(OWN_FILES.reference, 'reveal', 'the defaults folder is shown, not opened');
}
// ---- the owner, 2026-12-08: a settings file is said as "your models settings file"; the bubble and Mission Control
// show the path
{
  const said = { 'voice-and-persona': 'your voice and persona settings file', listening: 'your listening settings file', day: 'your day settings file', privacy: 'your privacy settings file', pi: 'your pi settings file', models: 'your models settings file', limits: 'your limits settings file', measuring: 'your measuring settings file', apps: 'your apps settings file' };
  for (const k of Object.keys(SETTINGS_FILES)) assert.equal(spokenFiles(`It is in settings/${k}.json.`), `It is in ${said[k]}.`, k);
  assert.equal(spokenFiles('Your settings file has a wrong value, in ~/Ladoa/settings/pi.json: allowActions belongs in settings/privacy.json, so the one here isn\'t used.'), 'Your settings file has a wrong value, in your pi settings file: allowActions belongs in your privacy settings file, so the one here isn\'t used.');
  assert.equal(spokenFiles('In /var/folders/x/T/home/Ladoa/settings/models.json, line 3.'), 'In your models settings file, line 3.', 'any root');
  assert.equal(spokenFiles('The settings/day.json file is there. settings/limits.json too.'), 'Your day settings file is there. Your limits settings file too.');
  assert.equal(spokenFiles('Open settings/pi.json.'), 'Open your pi settings file.');
  assert.equal(spokenFiles('reference/models.json and mysettings/pi.json'), 'reference/models.json and mysettings/pi.json', 'only the settings files');
  const { speakable } = await import('../speech.mjs');
  assert.equal(speakable('The model is set in settings/models.json.'), 'The model is set in your models settings file.', 'a reply said');
  const spk = read(path.join(SIDECAR, 'speaker.mjs')), side = read(path.join(SIDECAR, 'sidekick.mjs'));
  assert.match(spk, /const put = \(s0, [^\n]*const s = spokenFiles\(s0\); said\.push\(s\); v\.say\(s\)/, 'every line handed to a voice');
  assert.match(side, /function settingsSay\([^)]*\) \{\n  sayAsIs\(shown, mood\);\n  if \(!spoken \|\| !speech\.on\) return;\n  spoken = spokenFiles\(spoken\);/, 'settingsSay, before its sentences are split; the bubble shows the path');
  assert.match(side, /function voiceLine\([^\n]*\n[^\n]*\n  if \(!asIs\)[^\n]*\n  text = spokenFiles\(text\);/, 'voiceLine, before its sentences are split');
}
console.log('one root and the settings files (round 3, item 4): passed');
