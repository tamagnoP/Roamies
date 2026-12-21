// Round 5, T3, item 3: the move from ~/Roamies to ~/Ladoa (move-to-ladoa.mjs), rehearsed in a made-up home. The
// Keychain is played by two stand-in helpers that keep the key in a file of the made-up home: the real Keychain and
// the real /Applications are never touched. Run: npm run test:all (it makes tar archives).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readArchive } from '../move-to-root.mjs';
import { loadSettings } from '../pi.mjs';
import { KEY_AGAIN, carryKey, describe, move, planMove } from '../move-to-ladoa.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const KEY = 'made-up-venice-key-0123456789';
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ladoa-move-'));
let n = 0;

/** A made-up home with a copy from before the rename in ~/Roamies. */
function madeUpHome({ ladoaRecords = false } = {}) {
  const home = path.join(base, `home${++n}`), r = (...p) => path.join(home, 'Roamies', ...p);
  const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f, text, { mode: 0o600 }); };
  put(r('settings', 'day.json'), `${JSON.stringify({ vault: '~/Roamies/vault', dailyNote: true }, null, 2)}\n`);
  put(r('settings', 'pi.json'), `${JSON.stringify({ project: '~/Roamies/pi/workspace', projects: ['~/Documents/thesis', `${home}/Roamies/pi/workspace`] }, null, 2)}\n`);
  put(r('settings', 'models.json'), '{}\n');
  put(r('vault', 'Daily', '2026-12-20.md'), '# Sunday\n');
  put(r('vault', 'Notes', 'Café.md'), 'a name with an accent\n');
  put(r('memory', 'memory.json'), '{"version":1,"facts":[],"commitments":[]}\n');
  put(r('conversations', '20261220-101500-abc123.json'), '{"version":1,"messages":[]}\n');
  put(r('pi', 'records', '2026-12-20_101500_001_read.jsonl'), '{"type":"roamies_handoff"}\n');
  put(r('note-versions', 'Budget.md'), 'old\n');
  put(r('records', 'activity', '2026-12-20.log'), 'a line\n');
  fs.chmodSync(path.join(home, 'Roamies'), 0o700);
  if (ladoaRecords) put(path.join(home, 'Ladoa', 'records', 'sidecar.log'), 'a start refused before the move\n');
  return home;
}
/** Every file under a folder, with its bytes' hash: Map(relative → hash). */
const tree = (d) => {
  const out = new Map();
  const walk = (q) => { for (const e of fs.readdirSync(q, { withFileTypes: true })) { const p = path.join(q, e.name); if (e.isDirectory()) walk(p); else out.set(path.relative(d, p), createHash('sha256').update(fs.readFileSync(p)).digest('hex')); } };
  walk(d);
  return out;
};
/** Two stand-in helpers: the old app's and Ladoa's, each with its own entry, a file in the made-up home. Each call
 *  is logged by its arguments only. */
function helpers(home, { oldKey = KEY, newKey = null, failSet = false } = {}) {
  const dir = path.join(home, 'apps'); fs.mkdirSync(dir, { recursive: true });
  const make = (name, store, key, failing) => {
    if (key !== null) fs.writeFileSync(store, key);
    const f = path.join(dir, name);
    fs.writeFileSync(f, `#!${process.execPath}
const fs = require('node:fs'); const [cmd, name] = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(path.join(dir, 'calls.log'))}, ${JSON.stringify(name)} + ' ' + process.argv.slice(2).join(' ') + '\\n');
if (name !== 'venice') { console.log(JSON.stringify({ ok: false, error: 'bad secret name' })); process.exit(1); }
if (cmd === 'secret-get') console.log(JSON.stringify(fs.existsSync(${JSON.stringify(store)}) ? { ok: true, found: true, value: fs.readFileSync(${JSON.stringify(store)}, 'utf8') } : { ok: true, found: false }));
else if (cmd === 'secret-set') { ${failing ? "console.log(JSON.stringify({ ok: false, error: 'keychain save failed' })); process.exit(1);" : `fs.writeFileSync(${JSON.stringify(store)}, fs.readFileSync(0, 'utf8').trim()); console.log(JSON.stringify({ ok: true }));`} }
`, { mode: 0o755 });
    return f;
  };
  return { oldHands: make('roamies-hands', path.join(dir, 'old-entry'), oldKey, false), newHands: make('ladoa-hands', path.join(dir, 'new-entry'), newKey, failSet), dir };
}
const said = () => { const lines = []; return { lines, say: (...l) => lines.push(...l), text: () => lines.join('\n') }; };
const nobody = () => [];

// ---- the dry run: every change listed, nothing written, the Keychain not asked
{
  const home = madeUpHome({ ladoaRecords: true }), h = helpers(home), before = tree(home), s = said();
  assert.equal(await move({ home, dryRun: true, say: s.say, running: nobody, hands: h, ask: () => assert.fail('the dry run asks nothing') }), 0);
  const t = s.text();
  assert.match(t, /^The move from ~\/Roamies to ~\/Ladoa, as a dry run: nothing has been written, and the Keychain wasn't asked\./);
  assert.match(t, /~\/Roamies {2}→ {2}~\/Ladoa {3}\(10 files, /);
  assert.match(t, /~\/Ladoa is already there, with only the records of starts refused before the move: they go in the archive, and are replaced\./);
  assert.match(t, /The backup first: one archive, ~\/Ladoa-move-backup-<date>-<time>\.tar/);
  assert.match(t, /Venice's key: copied from the old app's Keychain entry to Ladoa's, if one is saved\. It is never shown, written to a file or put in a command line\./);
  assert.match(t, /settings\/day\.json: vault: ~\/Roamies\/vault {2}→ {2}~\/Ladoa\/vault/);
  assert.match(t, /settings\/pi\.json: project: ~\/Roamies\/pi\/workspace {2}→ {2}~\/Ladoa\/pi\/workspace/);
  assert.ok(t.includes(`settings/pi.json: projects[1]: ${home}/Roamies/pi/workspace  →  ~/Ladoa/pi/workspace`), 'a full path too');
  assert.ok(!/projects\[0\]/.test(t), 'a value that names somewhere else isn\'t listed');
  assert.match(t, /Left for you to take off when Ladoa works \(nothing here does it\):/);
  assert.match(t, /To move, run the same command without --dry-run, with Ladoa and the old app quit\. Quit Obsidian too if it has the vault open\.$/);
  assert.deepEqual(tree(home), before, 'nothing written');
  assert.ok(!fs.existsSync(path.join(h.dir, 'calls.log')), 'the Keychain isn\'t asked in a dry run');
}

// ---- refused while the app runs; anything but "move" changes nothing
{
  const home = madeUpHome(), before = tree(home), s = said();
  assert.equal(await move({ home, say: s.say, running: () => ['ladoa'], ask: () => assert.fail('not asked') }), 2);
  assert.match(s.text(), /^Quit Ladoa and the old Roamies app first\.$/);
  const s2 = said();
  assert.equal(await move({ home, say: s2.say, running: nobody, ask: async () => 'yes' }), 1);
  assert.match(s2.text(), /Nothing was changed\.$/);
  assert.deepEqual(tree(home), before);
}

// ---- the move: the archive first, ~/Roamies renamed, the settings unchanged, the key copied and never printed
{
  const home = madeUpHome({ ladoaRecords: true }), before = tree(path.join(home, 'Roamies')), h = helpers(home), s = said();
  assert.throws(() => loadSettings(home), (e) => e.problem?.kind === 'unmoved' && e.message.startsWith('Your Ladoa files are still in ~/Roamies.'), 'before the move: the app refuses, naming ~/Roamies');
  const asked = [];
  assert.equal(await move({ home, say: s.say, running: nobody, hands: h, ask: async (q) => { asked.push(q); return 'move'; } }), 0);
  assert.deepEqual(asked, ['Type "move" to move ~/Roamies to ~/Ladoa (a backup archive first), or anything else to stop: ']);
  assert.ok(!fs.existsSync(path.join(home, 'Roamies')), '~/Roamies is gone');
  const after = tree(path.join(home, 'Ladoa'));
  for (const [f, hash] of before) assert.equal(after.get(f), hash, `${f}: the same bytes`);
  assert.deepEqual([...after.keys()].filter((f) => !before.has(f)), ['records/move.log'], 'only the move\'s own line added');
  assert.ok(!after.has('records/sidecar.log'), 'the records of refused starts are replaced');
  assert.equal(fs.statSync(path.join(home, 'Ladoa')).mode & 0o777, 0o700);
  const archive = fs.readdirSync(home).filter((x) => /^Ladoa-move-backup-\d{4}-\d\d-\d\d-\d{6}\.tar$/.test(x));
  assert.equal(archive.length, 1);
  const file = path.join(home, archive[0]);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600, 'only he can open the archive');
  const held = readArchive(file);
  for (const f of before.keys()) assert.ok(held.has(`Roamies/${f}`) || held.has(`Roamies/${f}`.normalize('NFD')), `the archive holds Roamies/${f}`);
  assert.ok(held.has('Ladoa/records/sidecar.log'), 'and the records of refused starts');
  assert.equal(fs.readFileSync(path.join(h.dir, 'new-entry'), 'utf8'), KEY, 'the key is in Ladoa\'s entry');
  assert.equal(fs.readFileSync(path.join(h.dir, 'old-entry'), 'utf8'), KEY, 'the old entry is left');
  assert.ok(!s.text().includes(KEY), 'the key is never printed');
  assert.ok(!fs.readFileSync(path.join(h.dir, 'calls.log'), 'utf8').includes(KEY), 'and never in a command line');
  assert.ok(![...tree(home).keys()].some((f) => !f.startsWith('apps/') && fs.readFileSync(path.join(home, f)).includes(KEY)), 'nor in any file but the stand-in entries');
  assert.match(s.text(), /Venice's key is copied to Ladoa's Keychain entry, and read back the same; it wasn't shown anywhere\./);
  assert.match(s.text(), /Settings that name ~\/Roamies, to change yourself \(Ladoa refuses them until then\):\n {2}settings\/day\.json: vault: ~\/Roamies\/vault {2}→ {2}~\/Ladoa\/vault/);
  assert.match(s.text(), /Start Ladoa\. If the vault is open in Obsidian, open ~\/Ladoa\/vault there once\.$/);
  assert.equal(fs.readFileSync(path.join(home, 'Ladoa', 'settings', 'day.json'), 'utf8'), `${JSON.stringify({ vault: '~/Roamies/vault', dailyNote: true }, null, 2)}\n`, 'his settings\' values are not touched');
  // after it: the app reads ~/Ladoa; the value naming ~/Roamies is set aside for its default, with the line
  const set = loadSettings(home);
  assert.equal(set.vault, path.join(home, 'Ladoa', 'vault'));
  assert.deepEqual(set.invalid.find((x) => x.name === 'vault'), { name: 'vault', using: '~/Ladoa/vault', why: 'it names ~/Roamies/vault, from before the move; it is ~/Ladoa/vault now' });
  assert.equal(set.oldNotice ?? '', '', 'nothing from before the move is left');
  // a second run finds nothing to move
  const s2 = said();
  assert.equal(await move({ home, say: s2.say, running: nobody, hands: h, ask: () => assert.fail('not asked') }), 0);
  assert.equal(s2.text(), 'There is nothing to move: there is no ~/Roamies here.');
}

// ---- the Keychain, when the copy can't be made: one line, and the key added again by hand
{
  const home = madeUpHome();
  assert.equal(carryKey({ oldHands: path.join(home, 'nowhere'), newHands: path.join(home, 'nowhere') }), `The old app isn't in /Applications, so Venice's key couldn't be read from its Keychain entry. ${KEY_AGAIN}`);
  const none = helpers(path.join(home, 'a'), { oldKey: null });
  assert.equal(carryKey(none), 'No Venice key was saved by the old app, so there is none to copy.');
  const has = helpers(path.join(home, 'b'), { newKey: 'already-there' });
  assert.equal(carryKey(has), 'Ladoa already has a Venice key in the Keychain; it was left as it is.');
  assert.equal(fs.readFileSync(path.join(has.dir, 'new-entry'), 'utf8'), 'already-there', 'not overwritten');
  const fails = helpers(path.join(home, 'c'), { failSet: true });
  assert.equal(carryKey(fails), `Venice's key couldn't be saved in Ladoa's Keychain entry. ${KEY_AGAIN}`);
  const noNew = helpers(path.join(home, 'd'));
  assert.equal(carryKey({ oldHands: noNew.oldHands, newHands: path.join(home, 'nowhere') }), `Ladoa isn't in /Applications yet, so Venice's key couldn't be copied. ${KEY_AGAIN}`);
  assert.equal(KEY_AGAIN, 'If you use Venice, add its key again: menu → Add a Venice Key.');
}

// ---- in the way: a ~/Ladoa that holds more than records, or a ~/Roamies that is a link
{
  const home = madeUpHome(); fs.mkdirSync(path.join(home, 'Ladoa', 'settings'), { recursive: true });
  const before = tree(home), s = said();
  assert.equal(await move({ home, say: s.say, running: nobody, ask: () => assert.fail('not asked') }), 1);
  assert.match(s.text(), /^In the way: ~\/Ladoa is already there and holds more than the records of starts refused before the move \(~\/Ladoa\/settings\)\. Move it aside first\.\nNothing was changed\.$/);
  assert.deepEqual(tree(home), before);
  assert.match(describe(planMove(home)).join('\n'), /The move would stop here\.$/);
  const linked = path.join(base, 'linked'); fs.mkdirSync(path.join(linked, 'elsewhere'), { recursive: true }); fs.symlinkSync(path.join(linked, 'elsewhere'), path.join(linked, 'Roamies'));
  assert.match(planMove(linked).problems[0], /^~\/Roamies is a link/);
}

// ---- nothing to move
{
  const home = path.join(base, 'empty'); fs.mkdirSync(home);
  assert.equal(describe(planMove(home)).at(-1), 'There is nothing to move: there is no ~/Roamies here.');
}

// ---- the command itself, as he runs it, in a made-up home: the dry run
{
  const home = madeUpHome();
  const r = spawnSync(process.execPath, [path.join(SIDECAR, 'move-to-ladoa.mjs'), '--dry-run'], { env: { PATH: process.env.PATH, HOME: home }, encoding: 'utf8', timeout: 60_000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /The move from ~\/Roamies to ~\/Ladoa, as a dry run/);
  assert.match(r.stdout, /settings\/day\.json: vault: ~\/Roamies\/vault {2}→ {2}~\/Ladoa\/vault/);
  assert.ok(fs.existsSync(path.join(home, 'Roamies')) && !fs.existsSync(path.join(home, 'Ladoa')));
}

fs.rmSync(base, { recursive: true, force: true });
console.log('the move from ~/Roamies to ~/Ladoa, rehearsed in a made-up home: passed');
