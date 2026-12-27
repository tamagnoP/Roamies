// Round 5, T4 (the owner's Q1 to Q14, B1, and his 2026-12-21 additions): the setup script, in throwaway homes. It
// writes only where nothing is there (guarantee 2), its only downloads are the pinned files after a second yes
// (guarantee 1, by a stand-in here: nothing is downloaded), and it never moves a note.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASES, LOCK, PYTHONS, covered, downloadsFor, earlierNotes, planLines, planSetup, setup, settingsText } from '../setup.mjs';
import { SETTINGS_FILES, placesOf } from '../paths.mjs';
import { loadSettings, settingsDefaults } from '../pi.mjs';
import { TESTED } from '../localserver.mjs';
import { TESTED_VOICE } from '../kokorovoice.mjs';

delete process.env.LADOA_ROOT;
const TMP = fs.realpathSync(os.tmpdir());
const fresh = (n) => fs.realpathSync(fs.mkdtempSync(path.join(TMP, `setup-${n}-`)));
const quiet = () => { const lines = []; return { lines, say: (l) => lines.push(String(l)), text: () => lines.join('\n') }; };
const none = () => [];
const yes = async () => 'yes';
const noPy = (p) => ({ path: p, problem: 'not there' });
const mode = (p) => (fs.statSync(p).mode & 0o777).toString(8);
const snapshot = (dir) => { const out = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { out[path.relative(dir, p) + '/'] = mode(p); walk(p); } else out[path.relative(dir, p)] = fs.readFileSync(p, 'utf8'); } }; if (fs.existsSync(dir)) walk(dir); return out; };

// ---- the list of packages (B1 a): every package pinned with its hash, the versions tested, from the hosts named
{
  assert.equal(LOCK.platform, 'darwin-arm64');
  assert.deepEqual(Object.keys(LOCK.pythons), ['3.10', '3.12']);
  for (const [v, files] of Object.entries(LOCK.pythons)) {
    const by = Object.fromEntries(files.map((f) => [f.name.toLowerCase().replace(/_/g, '-'), f]));
    assert.equal(Object.keys(by).length, files.length, `${v}: each package once`);
    assert.equal(by['mlx-vlm'].version, TESTED.mlx_vlm); assert.equal(by.mlx.version, TESTED.mlx); assert.equal(by['mlx-audio'].version, TESTED_VOICE.mlx_audio);
    for (const f of files) {
      assert.match(f.sha256, /^[0-9a-f]{64}$/, f.name); assert.ok(f.size > 0, f.name); assert.match(f.url, /\.whl$/, `${f.name}: a wheel, never a build`);
      const host = new URL(f.url).hostname;
      assert.ok(host === 'files.pythonhosted.org' || (host === 'github.com' && f.name === 'en_core_web_sm'), `${f.name}: from PyPI (only the English language model from GitHub)`);
      assert.ok(new URL(f.url).protocol === 'https:', f.name);
    }
    assert.ok(!by.torch, `${v}: no torch`);
    const d = downloadsFor(v);
    assert.equal(d.requirements.split('\n').filter(Boolean).length, files.length);
    assert.ok(d.requirements.split('\n').filter(Boolean).every((l) => / @ https:\/\/\S+ --hash=sha256:[0-9a-f]{64}$/.test(l)), 'each line a file and its hash');
  }
  assert.ok(covered({ version: '3.12', platform: 'darwin', arch: 'arm64' }) && !covered({ version: '3.13', platform: 'darwin', arch: 'arm64' }) && !covered({ version: '3.12', platform: 'darwin', arch: 'x86_64' }));
  assert.ok(!PYTHONS.includes('/usr/bin/python3'), 'the Xcode tools\' Python is never run');
  assert.ok(!/MAKES_PYTHON|makesPython/.test(fs.readFileSync(new URL('../setup.mjs', import.meta.url), 'utf8')), 'the environment is made (guarantee 1 names its hosts, his yes of 2026-12-22): no switch left');
}

// ---- a new Mac: the dry run writes nothing; the run makes everything, only after yes
{
  const h = fresh('new'), P = placesOf(h), out = quiet();
  let r = await setup({ home: h, dryRun: true, say: out.say, running: none, noPython: true, findPython: noPy, ask: async () => { throw new Error('a dry run asks nothing'); } });
  assert.equal(r.done, false); assert.ok(!fs.existsSync(P.root), 'the dry run made nothing');
  assert.match(out.text(), /It makes \(only what isn't there\):\n {2}- ~\/Ladoa\/\n/); assert.match(out.text(), /A dry run: nothing was made\./);
  assert.match(out.text(), /hf download mlx-community\/gemma-4-e4b-it-4bit --revision 475b9088/, 'the model files: the command, no download (Q14)');
  assert.match(out.text(), /1\. Sign in to Claude: menu → Sign In…\. The claude program is downloaded then, into ~\/Ladoa\/sign-in, after your yes\./);
  r = await setup({ home: h, say: quiet().say, running: none, noPython: true, findPython: noPy, ask: async () => 'no' });
  assert.equal(r.done, false); assert.ok(!fs.existsSync(P.root), 'not yes: nothing');
  r = await setup({ home: h, say: out.say, running: none, noPython: true, findPython: noPy, ask: yes });
  assert.equal(r.done, true);
  assert.equal(mode(P.root), '700');
  for (const d of [P.settings, P.reference, P.state, P.memory, P.conversations, P.activity, P.piRecords, P.workspace, P.versions, P.reports, P.signIn]) assert.equal(mode(d), '700', d);
  assert.ok(!fs.existsSync(P.python), 'no environment (--no-python)');
  assert.deepEqual(fs.readdirSync(P.settings).sort(), Object.keys(SETTINGS_FILES).map((k) => `${k}.json`).sort(), 'each settings file');
  for (const k of Object.keys(SETTINGS_FILES)) { const f = path.join(P.settings, `${k}.json`); assert.equal(mode(f), '600'); assert.equal(fs.readFileSync(f, 'utf8'), settingsText(k, h)); }
  const s = loadSettings(h);
  assert.deepEqual([s.missing, s.invalid, s.absent, s.misplaced], [[], [], [], []], 'the defaults, as the app reads them');
  assert.equal(s.kokoro.python, ''); assert.equal(s.local.start.python, '');
  assert.deepEqual(JSON.parse(fs.readFileSync(P.memoryFile, 'utf8')), { version: 1, commitments: [], facts: [] });
  assert.deepEqual(fs.readdirSync(P.vault).sort(), ['Daily', 'Notes', 'Notes.base', 'Projects', 'Tasks', 'Tasks.base']);
  for (const [n, t] of Object.entries(BASES)) assert.equal(fs.readFileSync(path.join(P.vault, n), 'utf8'), t);
  assert.match(BASES['Tasks.base'], /file\.inFolder\("Tasks"\)/); assert.match(BASES['Notes.base'], /file\.inFolder\("Notes"\)/);
  // again: nothing to do, nothing changed
  const before = snapshot(P.root), again = quiet();
  r = await setup({ home: h, say: again.say, running: none, noPython: true, findPython: noPy, ask: async () => { throw new Error('nothing to ask'); } });
  assert.match(again.text(), /Nothing is missing: it makes nothing\./); assert.deepEqual(snapshot(P.root), before);
}

// ---- BROKEN 46: --no-python says what the settings name, and that something is off only when it is
{
  const h = fresh('named'), P = placesOf(h), py = path.join(h, 'venv', 'python'), other = path.join(h, 'venv', 'python3');
  await setup({ home: h, say: quiet().say, running: none, noPython: true, findPython: noPy, ask: yes });
  fs.mkdirSync(path.dirname(py)); for (const f of [py, other]) fs.writeFileSync(f, '');
  const name = (kokoro, local) => { for (const [key, set] of [['voice-and-persona', (d) => { d.kokoro.python = kokoro; }], ['models', (d) => { d.local.start.python = local; }]]) { const f = path.join(P.settings, `${key}.json`), d = JSON.parse(fs.readFileSync(f, 'utf8')); set(d); fs.writeFileSync(f, JSON.stringify(d)); } };
  const line = () => planLines(planSetup({ home: h, noPython: true, findPython: noPy })).filter((l) => /--no-python/.test(l));
  assert.deepEqual(line(), ['The Python environment is left out (--no-python): the local model and the natural voice stay off until kokoro.python and local.start.python name a Python.'], 'none named: off, as before');
  name(py, py); assert.deepEqual(line(), ['The Python environment is left out (--no-python). The local model and the natural voice keep the Python your settings name: ~/venv/python.']);
  name(py, other); assert.deepEqual(line(), ['The Python environment is left out (--no-python). The local model keeps the Python your settings name: ~/venv/python3. The natural voice keeps the Python your settings name: ~/venv/python.']);
  name('', py); assert.deepEqual(line(), ['The Python environment is left out (--no-python). The local model keeps the Python your settings name: ~/venv/python. The natural voice stays off until kokoro.python names a Python.']);
  name(py, ''); assert.deepEqual(line(), ['The Python environment is left out (--no-python). The local model stays off until local.start.python names a Python. The natural voice keeps the Python your settings name: ~/venv/python.']);
  name(path.join(h, 'gone'), py); assert.deepEqual(line(), ['The Python environment is left out (--no-python). The local model keeps the Python your settings name: ~/venv/python. The natural voice stays off: the Python kokoro.python names, ~/gone, isn\'t there.']);
}

// ---- a root already there (Q3 a): only the missing parts; his files never touched; ~/.gg never touched
{
  const h = fresh('there'), P = placesOf(h);
  fs.mkdirSync(P.settings, { recursive: true }); fs.writeFileSync(path.join(P.settings, 'models.json'), '{ "his": true }\n');
  fs.mkdirSync(path.join(P.vault, 'Lab'), { recursive: true }); fs.writeFileSync(path.join(P.vault, 'Lab', 'Mine.md'), 'mine\n');
  fs.writeFileSync(path.join(P.vault, 'Old idea.md'), '---\ncreated: 2026-11-20 10:00\nabout: an old idea\nsource: voice\n---\nIt was good.\n');
  fs.writeFileSync(path.join(P.vault, 'His.md'), 'Written in Obsidian.\n');
  fs.writeFileSync(path.join(P.vault, 'Tasks.base'), 'his own view\n');
  fs.mkdirSync(path.join(h, '.gg', 'claude-code'), { recursive: true }); fs.writeFileSync(path.join(h, '.gg', 'auth.json'), '{}');
  const gg = snapshot(path.join(h, '.gg'));
  assert.deepEqual(earlierNotes(P.vault), ['Old idea'], 'by its header: Ladoa\'s, not his');
  const out = quiet();
  await setup({ home: h, dryRun: true, say: out.say, running: none, noPython: true, findPython: noPy });
  assert.match(out.text(), /Notes Ladoa wrote before its folders, at the vault's top level \(1\): Old idea\.\n {2}They count as yours now: Ladoa no longer adds to them\. You can move them into Notes\/ yourself; the setup never moves one\./);
  assert.match(out.text(), /Already there, left as it is: [^\n]*~\/Ladoa\/settings\/models\.json/);
  const r = await setup({ home: h, say: quiet().say, running: none, noPython: true, findPython: noPy, ask: yes });
  assert.equal(r.done, true);
  assert.equal(fs.readFileSync(path.join(P.settings, 'models.json'), 'utf8'), '{ "his": true }\n', 'his settings file: untouched');
  assert.equal(fs.readFileSync(path.join(P.vault, 'Tasks.base'), 'utf8'), 'his own view\n', 'a Base there: untouched');
  assert.ok(fs.existsSync(path.join(P.vault, 'Notes.base')) && fs.existsSync(path.join(P.vault, 'Notes')));
  assert.ok(fs.existsSync(path.join(P.vault, 'Old idea.md')) && !fs.existsSync(path.join(P.vault, 'Notes', 'Old idea.md')), 'no note moved');
  assert.equal(fs.readFileSync(path.join(P.vault, 'Lab', 'Mine.md'), 'utf8'), 'mine\n');
  assert.ok(fs.existsSync(path.join(P.settings, 'day.json')), 'the missing ones made');
  assert.deepEqual(snapshot(path.join(h, '.gg')), gg, '~/.gg: untouched (Q9, Q10)');
}

// ---- it stops, writing nothing: before the move, a link, a vault outside home, Ladoa running
{
  const h = fresh('old'); fs.mkdirSync(path.join(h, 'Roamies', 'settings'), { recursive: true });
  const out = quiet();
  let r = await setup({ home: h, say: out.say, running: none, noPython: true, findPython: noPy, ask: yes });
  assert.equal(r.done, false); assert.ok(!fs.existsSync(path.join(h, 'Ladoa')));
  assert.match(out.text(), /Your Ladoa files are still in ~\/Roamies\. Run the move first \(nothing here is changed\): \/Applications\/Ladoa\.app\/Contents\/MacOS\/node \/Applications\/Ladoa\.app\/Contents\/Resources\/sidecar\/move-to-ladoa\.mjs --dry-run/);
  const l = fresh('link'), P = placesOf(l); fs.mkdirSync(P.root); fs.mkdirSync(path.join(l, 'elsewhere')); fs.symlinkSync(path.join(l, 'elsewhere'), P.settings);
  r = await setup({ home: l, say: quiet().say, running: none, noPython: true, findPython: noPy, ask: yes });
  assert.equal(r.done, false); assert.deepEqual(fs.readdirSync(P.root), ['settings']); assert.deepEqual(fs.readdirSync(path.join(l, 'elsewhere')), []);
  const v = fresh('vault'), Q = placesOf(v); fs.mkdirSync(Q.settings, { recursive: true }); fs.writeFileSync(path.join(Q.settings, 'day.json'), JSON.stringify({ vault: '/tmp/somewhere' }));
  assert.match(planSetup({ home: v, noPython: true, findPython: noPy }).problems.join(' '), /The vault \(\/tmp\/somewhere\) isn't inside your home folder/);
  const b = fresh('busy'), busy = quiet();
  r = await setup({ home: b, say: busy.say, running: () => ['ladoa'], noPython: true, findPython: noPy, ask: yes });
  assert.equal(r.done, false); assert.ok(!fs.existsSync(path.join(b, 'Ladoa'))); assert.match(busy.text(), /Quit Ladoa first\./);
}

// ---- the Python environment (Q8, Q11, B1), with a stand-in for venv and pip: a second yes, the files by their hashes
{
  const h = fresh('env'), P = placesOf(h), calls = [];
  const py = { path: '/opt/homebrew/bin/python3.12', version: '3.12', full: '3.12.9', platform: 'darwin', arch: 'arm64' };
  const findPython = (p) => (p === py.path ? py : noPy(p));
  const installed = (v) => { for (const [pkg, ver] of Object.entries(v)) { const d = path.join(P.python, 'lib', 'python3.12', 'site-packages', `${pkg}-${ver}.dist-info`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'METADATA'), `Name: ${pkg}\nVersion: ${ver}\n`); } };
  let pip = 'ok', reqSeen = '';
  const run = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (args.includes('venv')) { fs.mkdirSync(path.join(P.python, 'bin'), { recursive: true }); fs.writeFileSync(P.pythonBin, ''); return { status: 0 }; }
    if (args.includes('pip')) { reqSeen = fs.readFileSync(args.at(-1), 'utf8'); if (pip === 'fail') return { status: 1 }; installed(pip === 'wrong' ? { mlx_vlm: '0.9.0', mlx: TESTED.mlx, mlx_audio: TESTED_VOICE.mlx_audio } : { mlx_vlm: TESTED.mlx_vlm, mlx: TESTED.mlx, mlx_audio: TESTED_VOICE.mlx_audio }); return { status: 0 }; }
    return { status: 1 };
  };
  const out = quiet(), asked = [];
  await setup({ home: h, dryRun: true, say: out.say, running: none, findPython, run });
  assert.match(out.text(), /~\/Ladoa\/python\/: a Python environment made with \/opt\/homebrew\/bin\/python3\.12 \(Python 3\.12\.9\), after a second yes\.\n {4}It downloads 110 packages, \d+ MB, from files\.pythonhosted\.org, github\.com \(which hands the file over from release-assets\.githubusercontent\.com\): each file pinned with its hash, nothing else\./);
  assert.deepEqual(calls, [], 'the dry run runs neither venv nor pip');
  let r = await setup({ home: h, say: quiet().say, running: none, findPython, run, ask: async (q) => { asked.push(q); return asked.length === 1 ? 'yes' : 'no'; } });
  assert.equal(asked.length, 2); assert.match(asked[1], /^\nDownload 110 packages \(\d+ MB\) from files\.pythonhosted\.org, github\.com .* into ~\/Ladoa\/python\? Type yes: $/);
  assert.deepEqual(calls, [], 'no to the download: nothing run'); assert.ok(!fs.existsSync(P.python));
  assert.equal(loadSettings(h).kokoro.python, '', 'and the settings name no Python');
  fs.rmSync(P.root, { recursive: true });
  r = await setup({ home: h, say: quiet().say, running: none, findPython, run, ask: yes });
  assert.equal(r.envMade, true);
  assert.deepEqual(calls[0], [py.path, '-I', '-m', 'venv', P.python]);
  const pipCall = calls[1];
  assert.equal(pipCall[0], P.pythonBin, 'the environment\'s own pip');
  for (const a of ['--isolated', '--no-index', '--no-deps', '--require-hashes', '--only-binary', ':all:', '--no-cache-dir']) assert.ok(pipCall.includes(a), a);
  assert.equal(reqSeen, downloadsFor('3.12').requirements, 'exactly the list');
  assert.ok(!fs.existsSync(path.dirname(pipCall.at(-1))), 'its list, in a temporary folder, removed after');
  const s = loadSettings(h);
  assert.equal(s.kokoro.python, P.pythonBin); assert.equal(s.local.start.python, P.pythonBin, 'the settings it made name the environment (Q13)');
  // pip fails, or gives another version: the environment is taken out again, and the settings name none
  for (const how of ['fail', 'wrong']) {
    fs.rmSync(P.root, { recursive: true }); calls.length = 0; pip = how; const o = quiet();
    r = await setup({ home: h, say: o.say, running: none, findPython, run, ask: yes });
    assert.equal(r.envMade, false, how); assert.ok(!fs.existsSync(P.python), how); assert.equal(loadSettings(h).kokoro.python, '', how);
    assert.match(o.text(), /The Python environment wasn't made: .* The rest is made without it\./, how);
  }
  // his own settings files name another Python: never changed; he is told the full path to put in both (a "~" path
  // is no full path, and the voice refuses it)
  {
    fs.rmSync(P.root, { recursive: true }); calls.length = 0; pip = 'ok';
    fs.mkdirSync(P.settings, { recursive: true });
    const his = { 'voice-and-persona': '{ "kokoro": { "python": "/opt/made/up/python" } }\n', models: '{ "local": { "start": { "python": "/opt/made/up/python" } } }\n' };
    for (const [k, t] of Object.entries(his)) fs.writeFileSync(path.join(P.settings, `${k}.json`), t);
    const point = `To use ~/Ladoa/python, put "${P.pythonBin}" (the full path) in kokoro.python (settings/voice-and-persona.json) and local.start.python (settings/models.json) yourself: the setup never changes a settings file that is there.`;
    const first = quiet(); await setup({ home: h, dryRun: true, say: first.say, running: none, findPython, run });
    assert.ok(first.lines.includes(`Once the environment is made: ${point}`), 'said in the dry run too, before it is made');
    const o = quiet();
    r = await setup({ home: h, say: o.say, running: none, findPython, run, ask: yes });
    assert.equal(r.envMade, true);
    for (const [k, t] of Object.entries(his)) assert.equal(fs.readFileSync(path.join(P.settings, `${k}.json`), 'utf8'), t, `${k}: his, untouched`);
    assert.ok(o.lines.includes(point), 'after it is made');
    const d = quiet(); await setup({ home: h, dryRun: true, say: d.say, running: none, findPython, run });
    assert.ok(d.lines.includes(point), 'and while it is there');
    assert.ok(!d.text().includes('"~/Ladoa/python/bin/python"'));
  }
  // no Python the list covers: it stops and says so (B1 a)
  const n = fresh('nopy'), o = quiet();
  r = await setup({ home: n, say: o.say, running: none, findPython: (p) => (p === '/opt/homebrew/bin/python3' ? { path: p, version: '3.13', full: '3.13.1', platform: 'darwin', arch: 'arm64' } : noPy(p)), run, ask: yes });
  assert.equal(r.done, false); assert.ok(!fs.existsSync(path.join(n, 'Ladoa')));
  assert.match(o.text(), /No Python here is one the list covers \(Python 3\.10 or 3\.12 on a Mac with Apple silicon\): \/opt\/homebrew\/bin\/python3 is Python 3\.13\.1 \(darwin, arm64\)\. Install one/);
  const none2 = quiet();
  r = await setup({ home: n, say: none2.say, running: none, findPython: noPy, run, ask: yes });
  assert.equal(r.done, false); assert.ok(!fs.existsSync(path.join(n, 'Ladoa'))); assert.match(none2.text(), /No Python here is one the list covers \(Python 3\.10 or 3\.12 on a Mac with Apple silicon\)\. Install one/, 'no Python at all: it stops too');
  r = await setup({ home: n, noPython: true, say: quiet().say, running: none, findPython: noPy, run, ask: yes });
  assert.equal(r.done, true, '--no-python: the rest');
}
console.log('the setup: passed');
