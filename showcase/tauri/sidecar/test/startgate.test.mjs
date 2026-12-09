// The sidecar's start (startgate.mjs, startcheck.mjs; the owner, 2026-12-08, after it was started in his real home by
// an import; LESSONS.md): importing sidekick.mjs starts nothing, and a run by hand in the real home starts nothing.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WHY_HOME, WHY_IMPORT, mayStart } from '../startgate.mjs';

const SIDECAR = path.resolve(fileURLToPath(new URL('..', import.meta.url))), ENTRY = path.join(SIDECAR, 'sidekick.mjs');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'startgate-')));

// ---- the rule
{
  const own = path.join(tmp, 'Users', 'office'), other = path.join(tmp, 'throwaway');
  for (const d of [own, other]) fs.mkdirSync(d, { recursive: true });
  const at = (o) => mayStart({ entry: ENTRY, own, tmp: path.join(tmp, 'T'), env: {}, ...o });
  assert.deepEqual(at({ argv1: undefined, home: own }), { why: WHY_IMPORT, imported: true }, 'node -e "import(...)"');
  assert.deepEqual(at({ argv1: path.join(SIDECAR, 'bench', 'both.mjs'), home: other }), { why: WHY_IMPORT, imported: true }, 'imported by another program, even in a throwaway home');
  assert.deepEqual(at({ argv1: undefined, home: own, env: { ROAMIES_SHELL: '1' } }), { why: WHY_IMPORT, imported: true }, 'an import is refused whatever the environment says');
  assert.equal(at({ argv1: ENTRY, home: own, env: { ROAMIES_SHELL: '1' } }), null, 'the shell runs it in his home');
  assert.deepEqual(at({ argv1: ENTRY, home: own }), { why: WHY_HOME, imported: false }, 'by hand in his home');
  assert.deepEqual(at({ argv1: ENTRY, home: path.dirname(own) }), { why: WHY_HOME, imported: false }, 'HOME a folder that holds his home');
  assert.equal(at({ argv1: ENTRY, home: other }), null, 'a test: HOME a throwaway folder');
  assert.equal(at({ argv1: ENTRY, home: path.join(own, 'AppData', 'Local', 'Temp', 'h1') }), null, 'a throwaway HOME inside his home folder (the temporary folder on Windows)');
  assert.equal(at({ argv1: ENTRY, home: other, env: { ROAMIES_ROOT: path.join(other, 'Roamies') } }), null, 'ROAMIES_ROOT in the throwaway home');
  assert.equal(at({ argv1: ENTRY, home: other, env: { ROAMIES_ROOT: path.join(tmp, 'T', 'root') } }), null, 'ROAMIES_ROOT in the temporary folder');
  assert.deepEqual(at({ argv1: ENTRY, home: other, env: { ROAMIES_ROOT: path.join(own, 'Roamies') } }), { why: WHY_HOME, imported: false }, 'ROAMIES_ROOT his real root');
  assert.deepEqual(at({ argv1: ENTRY, home: other, own: '' }), { why: WHY_HOME, imported: false }, 'no account home known: only the shell');
}

// ---- an import of sidekick.mjs in a home that looks real starts nothing and writes nothing
/** Every file and folder under dir: its kind, size, modification time and contents' hash. */
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name), st = fs.lstatSync(p), rel = path.relative(dir, p);
      if (e.isDirectory()) { out[rel] = `dir ${st.mtimeMs}`; walk(p); } else out[rel] = `file ${st.size} ${st.mtimeMs} ${crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')}`;
    }
  };
  walk(dir);
  return out;
}
const put = (home, rel, text) => { fs.mkdirSync(path.dirname(path.join(home, rel)), { recursive: true }); fs.writeFileSync(path.join(home, rel), text); };
const homes = {
  'before the move': {
    'Documents/roamies-pi/settings.json': JSON.stringify({ ownerName: 'Office', allowActions: false }),
    'Documents/roamies-pi/state.json': '{}', 'Documents/roamies-pi/workspace/notes.txt': 'x',
    'Documents/roamies-vault/Lab meeting.md': '# Lab meeting', '.gg/auth.json': JSON.stringify({ anthropic: { accessToken: 'not-a-key' } }), '.gg/auth.json.lock': '{"pid":1}',
    '.gg/sidekick/memory.json': JSON.stringify({ version: 1, facts: [], commitments: [] }), '.gg/sidekick.json': JSON.stringify({ onboarded: true }), '.gg/sidekick/logs/2026-12-08.log': 'start\n',
  },
  'after the move': {
    'Roamies/settings/models.json': '{}', 'Roamies/settings/privacy.json': JSON.stringify({ allowActions: false }), 'Roamies/state/app.json': JSON.stringify({ onboarded: true }),
    'Roamies/memory/memory.json': JSON.stringify({ version: 1, facts: [], commitments: [] }), 'Roamies/records/activity/2026-12-08.log': 'start\n',
    'Roamies/vault/Lab meeting.md': '# Lab meeting', '.gg/auth.json': JSON.stringify({ anthropic: { accessToken: 'not-a-key' } }), '.gg/auth.json.lock': '{"pid":1}',
  },
};
for (const [what, files] of Object.entries(homes)) {
  const home = path.join(tmp, what.replace(/ /g, '-'));
  for (const [rel, text] of Object.entries(files)) put(home, rel, text);
  const past = new Date(Date.now() - 3600_000);
  for (const rel of Object.keys(snapshot(home))) fs.utimesSync(path.join(home, rel), past, past);
  const before = snapshot(home);
  const env = { HOME: home, USERPROFILE: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SHELL: '1' };
  for (const [how, args] of [['node -e import()', ['--input-type=module', '-e', `await import(${JSON.stringify(ENTRY)});`]], ['imported by a script', [path.join(tmp, 'importer.mjs')]]]) {
    fs.writeFileSync(path.join(tmp, 'importer.mjs'), `await import(${JSON.stringify(ENTRY)});\n`);
    const r = spawnSync(process.execPath, args, { cwd: SIDECAR, env, encoding: 'utf8', timeout: 60_000 });
    assert.notEqual(r.status, 0, `${what}, ${how}: the import fails`);
    assert.ok(r.stderr.includes(WHY_IMPORT), `${what}, ${how}: it says why (${r.stderr.slice(0, 300)})`);
    assert.equal(r.stdout, '', `${what}, ${how}: nothing sent to a shell`);
    assert.deepEqual(snapshot(home), before, `${what}, ${how}: nothing written, made or touched in the home (auth.json.lock included)`);
  }
  assert.ok(!fs.existsSync(path.join(home, 'Roamies')) || what === 'after the move', 'no ~/Roamies made before the move');
}
fs.rmSync(tmp, { recursive: true, force: true });

// ---- the wiring: the check is the second import, before every module of the sidecar but the network guard
{
  const side = fs.readFileSync(ENTRY, 'utf8');
  const imports = side.match(/^import [^\n]*$/gm);
  assert.equal(imports[0], "import * as netguard from './netguard.mjs'; // first: the network guard is in place before anything else loads (the owner, 2026-11-28 17:53)");
  assert.match(imports[1], /^import '\.\/startcheck\.mjs';/);
  const check = fs.readFileSync(path.join(SIDECAR, 'startcheck.mjs'), 'utf8');
  assert.deepEqual(check.match(/^import [^\n]*$/gm), ["import path from 'node:path';", "import { fileURLToPath } from 'node:url';", "import { mayStart } from './startgate.mjs';"], 'it loads nothing of the sidecar but the rule');
  assert.match(fs.readFileSync(path.join(SIDECAR, '..', 'src-tauri', 'src', 'sidecar.rs'), 'utf8'), /\.env\("ROAMIES_SHELL", "1"\)/, 'the shell marks its own start');
}
console.log('the sidecar starts only as the app\'s program or in a throwaway home: passed');
