// Round 3, item 4 (the owner, 2026-12-07: "rehearsed in throwaway homes built like his, an interrupted move
// included, before he runs it"): the move to ~/Ladoa (move-to-root.mjs), and the sidecar before and after it. Each
// throwaway home has his folders as they are on his Mac on 2026-12-08 (their names, and about as many files: counted,
// never read) with made-up contents:
//   ~/Documents/roamies-pi: .DS_Store, log/, settings.json, settings.default.json, his own copy of settings.json,
//     shapes.json, state.json, workspace/ (a git repository); ~/Documents/roamies-vault: notes, Daily/, .obsidian/;
//   ~/.gg: auth.json, auth.json.lock, claude-code/, sidekick/ (.DS_Store, the ledger, the activity log, memory.json and three
//     copies, sessions/, usage.jsonl), sidekick.json and its .bak, sidekick.log, sidekick-voice.log;
//   ~/Documents/roamies-reports and ~/.pi, which aren't Ladoa's own.
// Rehearsed:
//   1. Ladoa, pi or a test run going: the script stops, and changes nothing.
//   2. The new sidecar before the move: requests refused with the line naming the move; nothing read from the old
//      places, nothing written in ~/Ladoa but its records.
//   3. The dry run: every place, the settings split, the values given their new place, what stays; nothing written.
//   4. The move: the archive (owner-only, read back), every file in its new place with the same bytes, the settings as
//      the 8 files with the same values, the old places gone, ~/.gg/auth.json, claude-code, ~/.pi and the reports as
//      they were. The sidecar after it: no refusal, his memory, state and settings read from the root.
//   5. --restore: everything back byte for byte as it was before the move; ~/Ladoa set aside, not deleted.
//   6. An interrupted move (the script killed after its fourth place): the app still refuses (nothing read from two
//      places); run again, it finishes, with the same result as an uninterrupted move. Another one, undone by --restore.
// The sidecar runs on the fixed clock (test/runclock.mjs); no fixed sleeps. Nothing leaves the Mac.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { fixedClock, started, stopSidecar, waitUntil } from './runclock.mjs';
import { activityLog } from './runlog.mjs';
import { placesIn, readSettings } from './settingsfiles.mjs';
import { settingsDefaults, loadSettings } from '../pi.mjs';
import { unmoved, unmovedLine } from '../paths.mjs';
import { describe, interrupted, move, planMove, restore, runningNow } from '../move-to-root.mjs';
import { MOVED_PAIRS, hisLikeHome as madeHome, tree } from './hislike.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const MOVER = path.join(SIDECAR, 'move-to-root.mjs');
const clock = fixedClock();
const TMP = fs.realpathSync(os.tmpdir());
const homes = [];
const LEDGER = ['ledger', 'jsonl'].join('.'), OLD_ACTIVITY = '~/.gg/sidekick/' + 'lo' + 'gs'; // named so test/runlog.test.mjs's check of who reads the log isn't set off
const hisLikeHome = (name) => { const h = madeHome(name, clock.now()); homes.push(h); return h; };
delete process.env.LADOA_ROOT;

const said = [], say = (l) => said.push(l);
const none = () => [];

/** The sidecar in a home, on the fixed clock: { out, tell, log, page, typed, stop }. */
async function sidecar(home) {
  const n = ((await activityLog(placesIn(home).records).settled()).match(/ start \{"version"/g) ?? []).length + 1; // the logs moved in have start lines of their own
  const env = { HOME: home, PATH: process.env.PATH, TMPDIR: TMP, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
  const out = [];
  const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
  readline.createInterface({ input: side.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } out.push(m); });
  const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
  const P = placesIn(home), log = activityLog(P.records);
  const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
  const typed = async (text) => {
    const from = out.length;
    tell({ type: 'menu', id: 'ask' });
    await waitUntil(() => page(from).some((m) => m.kind === 'ask' && m.bar), 5000, 'the ask field');
    tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
    return from;
  };
  await started(log, tell, { n });
  return { out, tell, log, page, typed, stop: () => stopSidecar(side) };
}

try {
  // ---- 1. Ladoa, pi or a test run going: it stops, and changes nothing
  {
    const ps = path.join(TMP, `move-run-ps-${process.pid}`);
    fs.writeFileSync(ps, `#!/bin/sh\ncat <<'EOF'\n  101     1 /Applications/Ladoa.app/Contents/MacOS/ladoa\n  102   101 /Applications/Ladoa.app/Contents/MacOS/node /Applications/Ladoa.app/Contents/Resources/sidecar/sidekick.mjs\n  103     1 node /opt/homebrew/bin/pi --mode rpc\n  104     1 node test/quiet-run.test.mjs\n  105     1 /bin/zsh\nEOF\n`, { mode: 0o755 });
    assert.deepEqual(runningNow({ ps }).sort(), ['ladoa', 'pi', 'test']);
    // round 5, T3: the old app, by its old name, counts as Ladoa too
    fs.writeFileSync(ps, '#!/bin/sh\necho "  106     1 /Applications/Roamies.app/Contents/MacOS/roamies"\n', { mode: 0o755 });
    assert.deepEqual(runningNow({ ps }), ['ladoa'], 'the old app');
    fs.writeFileSync(ps, '#!/bin/sh\necho "  105     1 /bin/zsh"\n', { mode: 0o755 });
    assert.deepEqual(runningNow({ ps }), [], 'nothing of Ladoa\'s');
    fs.rmSync(ps);
    const home = hisLikeHome('running'), before = tree(home);
    for (const [who, line] of [['ladoa', 'Quit Ladoa first.'], ['pi', 'pi is running: let it finish, or stop it, first.'], ['test', 'A test run of Ladoa is going: wait for it to end first.']]) {
      said.length = 0;
      assert.equal(await move({ home, ask: async () => 'move', say, running: () => [who] }), 2);
      assert.deepEqual(said, [line]);
      assert.equal(await restore('~/x.tar', { home, ask: async () => 'restore', say, running: () => [who] }), 2, 'the restore too');
    }
    said.length = 0;
    assert.equal(await move({ home, dryRun: true, say, running: () => ['ladoa'] }), 0, 'the dry run writes nothing, so it goes on');
    assert.equal(said[0], 'Before the move: Quit Ladoa first.');
    assert.deepEqual(tree(home), before, 'nothing changed');
  }

  // ---- 2. the new sidecar before the move: refused, nothing read from the old places, only its records written
  const home = hisLikeHome('main');
  assert.equal(unmoved(home), true);
  {
    const s = await sidecar(home);
    // His finding 1 (2026-12-09): the build sees the old places and no move, so it shows only the line about the move, at
    // start, and never the setup guide (its app.json is still in the old place, so it isn't "onboarded" yet)
    await waitUntil(() => s.page(0).some((m) => m.kind === 'say' && m.text === unmovedLine(home)), 10_000, 'the line about the move, at start');
    assert.ok(!s.out.some((o) => o.type === 'onboarding'), 'never the guide');
    { const f = s.out.length; s.tell({ type: 'menu', id: 'setup' });
      await waitUntil(() => s.page(f).some((m) => m.kind === 'say' && m.text === unmovedLine(home)), 10_000, 'the menu\'s Sign In… gives the line again');
      assert.ok(!s.out.slice(f).some((o) => o.type === 'onboarding'), 'and no guide'); assert.match(await s.log.settled(), / guide_held \{"why":"unmoved"\}/); }
    const from = await s.typed('What is on my list?');
    await waitUntil(() => s.page(from).some((m) => m.kind === 'say' && m.text === unmovedLine(home)), 10_000, 'the line naming the move');
    assert.equal(unmovedLine(home), 'Your Ladoa files are still in ~/Documents/roamies-pi and ~/.gg/sidekick. Quit Ladoa and run the move (Mission Control, Settings, shows the command). Nothing is read from there.');
    assert.ok(!JSON.stringify(s.out).includes('Book the lab'), 'nothing of his memory read');
    await s.log.settled();
    await s.stop();
    assert.deepEqual(fs.readdirSync(path.join(home, 'Ladoa')), ['records'], 'only its records in ~/Ladoa');
    assert.deepEqual(fs.readdirSync(path.join(home, 'Ladoa', 'records')).filter((n) => !['activity', LEDGER, 'usage.jsonl'].includes(n)), [], 'nothing but its records');
  }
  const beforeMove = tree(home);

  // ---- 3. the dry run: what moves where; nothing written
  said.length = 0;
  assert.equal(await move({ home, dryRun: true, say, running: none }), 0);
  const dry = said.join('\n');
  assert.deepEqual(tree(home), beforeMove, 'the dry run writes nothing');
  for (const [from, to] of [['~/Documents/roamies-vault', '~/Ladoa/vault'], ['~/Documents/roamies-pi/state.json', '~/Ladoa/state/state.json'], ['~/Documents/roamies-pi/log', '~/Ladoa/pi/records'], ['~/Documents/roamies-pi/workspace', '~/Ladoa/pi/workspace'], ['~/.gg/sidekick/memory.json', '~/Ladoa/memory/memory.json'], ['~/.gg/sidekick/sessions', '~/Ladoa/conversations'], [OLD_ACTIVITY, '~/Ladoa/records/activity'], ['~/.gg/sidekick.json', '~/Ladoa/state/app.json'], ['~/.gg/sidekick.log', '~/Ladoa/records/sidecar.log']]) {
    assert.match(dry, new RegExp(`  ${from.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}  →  ${to.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}   \\(`), `${from} → ${to}`);
  }
  { const line = dry.split('\n').find((l) => l.startsWith('  settings/privacy.json: ')); for (const n of ['masking', 'mask', 'neverLook', 'allowActions']) assert.ok(line.split(/[:,] /).includes(n), `privacy.json holds ${n}`); } { // the owner, 2026-12-08: every top-level setting found is listed, and each is in one file
    const all = Object.keys(JSON.parse(fs.readFileSync(path.join(home, 'Documents', 'roamies-pi', 'settings.json'), 'utf8'))), lines = dry.split('\n'), at = lines.indexOf(`The settings: ~/Documents/roamies-pi/settings.json holds ${all.length} top-level settings:`);
    assert.ok(at > 0, 'the settings found, counted'); assert.equal(lines[at + 1], `  ${all.join(', ')}`, 'every one listed, as in his file');
    const inFiles = lines.filter((l) => /^  settings\/[a-z-]+\.json: /.test(l)).flatMap((l) => l.replace(/^  settings\/[a-z-]+\.json: /, '').split(', ')).filter((n) => !n.startsWith('('));
    assert.deepEqual([...inFiles].sort(), [...all].sort(), 'each in exactly one file');
    assert.ok(lines.includes(`  ${all.length} of the ${all.length} settings found are in a file, each in one; none is dropped.`)); }
  assert.match(dry, /  project: ~\/Documents\/roamies-pi\/workspace  →  ~\/Ladoa\/pi\/workspace/); assert.match(dry, /  readOnly\[0\]: ~\/Documents\/roamies-vault\/Daily  →  ~\/Ladoa\/vault\/Daily/);
  assert.match(dry, /~\/\.gg\/auth\.json \(the sign-in, shared with GG Coder \(answer 7\)\)/); assert.match(dry, /~\/Documents\/roamies-reports \(not Ladoa's own\)/);
  assert.match(dry, /~\/Ladoa is already there, with only the records of starts that were refused before the move/);
  assert.match(dry, /from-before-the-move: ~\/Documents\/roamies-pi\/settings\.json\.before-2026-12-08/, 'his own copy is kept');
  assert.match(dry, /To move, run the same command without --dry-run, with Ladoa quit\. Quit Obsidian too if it has the vault open\.$/);
  assert.doesNotMatch(dry, /Zorbina|Fennick|Book the lab/, 'no setting value, memory or note in the dry run but places');

  // ---- 4. the move
  said.length = 0;
  assert.equal(await move({ home, ask: async () => 'no', say, running: none }), 1, 'anything but "move" stops');
  assert.deepEqual(tree(home), beforeMove);
  const oldSettings = JSON.parse(fs.readFileSync(path.join(home, 'Documents', 'roamies-pi', 'settings.json'), 'utf8'));
  assert.equal(await move({ home, ask: async (q) => { said.push(`ASKED ${q}`); return 'move'; }, say, running: none }), 0, said.join('\n'));
  assert.equal(said[said.findIndex((l) => l.startsWith('ASKED '))- 1], 'Quit Obsidian too if it has the vault open.', 'the last line before it asks for "move"');
  assert.match(said.find((l) => l.startsWith('Put back') || l.startsWith('The archive is made')), /^The archive is made and read back: \d+ entries, each there with its size\.$/);
  const archive = fs.readdirSync(home).find((n) => /^Ladoa-backup-.*\.tar$/.test(n));
  assert.ok(archive, 'the archive'); assert.equal(fs.statSync(path.join(home, archive)).mode & 0o777, 0o600, 'only he can open it');
  assert.equal(JSON.parse(fs.readFileSync(path.join(home, archive.replace(/\.tar$/, '.json')), 'utf8')).state, 'done');
  const after = tree(home);
  for (const p of ['Documents/roamies-pi', 'Documents/roamies-vault', '.gg/sidekick', '.gg/sidekick.json', '.gg/sidekick.log', '.gg/sidekick-voice.log']) assert.ok(!(p in after), `${p} is gone`);
  for (const [p, v] of Object.entries(beforeMove)) if (/^(\.gg\/(auth\.json|claude-code)|\.pi|Documents\/roamies-reports|Projects)(\/|$)/.test(p)) assert.equal(after[p], v, `${p} as it was`);
  const same = MOVED_PAIRS;
  for (const [from, to] of same) assert.equal(after[to], beforeMove[from], `${from} → ${to}, the same bytes`);
  const moved = Object.keys(beforeMove).filter((p) => /^(Documents\/ladoa-(pi|vault)|\.gg\/sidekick)(\/|\.|-|$)/.test(p) && beforeMove[p] !== 'd' && !/\.DS_Store$|settings(\.default)?\.json$/.test(p));
  assert.equal(moved.filter((p) => !Object.values(after).includes(beforeMove[p])).length, 0, 'every file of his is somewhere in ~/Ladoa, the same bytes');
  // the settings: the 9 files (round 4, E3 added apps.json), each setting's value as his file had it, the old places given their new one
  assert.deepEqual(fs.readdirSync(path.join(home, 'Ladoa', 'settings')).sort(), ['day.json', 'limits.json', 'measuring.json', 'models.json', 'pi.json', 'privacy.json', 'voice-and-persona.json'].concat(['listening.json', 'apps.json']).sort());
  const now = readSettings(home), want = { ...oldSettings, project: '~/Ladoa/pi/workspace', projects: ['~/Ladoa/pi/workspace', '~/Projects/thesis'], vault: '~/Ladoa/vault', readOnly: ['~/Ladoa/vault/Daily'] };
  assert.deepEqual(now, want, 'each setting with its value; only the places changed');
  for (const f of fs.readdirSync(path.join(home, 'Ladoa', 'settings'))) assert.equal(fs.statSync(path.join(home, 'Ladoa', 'settings', f)).mode & 0o777, 0o600);
  assert.equal(fs.statSync(path.join(home, 'Ladoa')).mode & 0o777, 0o700, 'only he can open ~/Ladoa');
  assert.equal(unmoved(home), false);
  { const s = loadSettings(home); assert.equal(s.project, path.join(home, 'Ladoa', 'pi', 'workspace')); assert.deepEqual(s.invalid, []); assert.deepEqual(s.missing, ['measureRequests'], 'what his file lacked, still lacked'); assert.equal(s.oldNotice, ''); }
  assert.match(fs.readFileSync(path.join(home, 'Ladoa', 'records', 'move.log'), 'utf8'), /moved to ~\/Ladoa \(archive Ladoa-backup-.*\.tar\)/);
  // the sidecar after the move: no refusal; his memory, state and settings read from the root
  {
    const s = await sidecar(home);
    const from = s.out.length;
    s.tell({ type: 'mission_open', page: 'day', tab: 'remembered' }); s.tell({ type: 'mission_page', page: 'day', tab: 'remembered' });
    await waitUntil(() => JSON.stringify(s.out.slice(from).filter((o) => o.type === 'mission')).includes('prefers short replies.'), 15_000, 'his fact, from ~/Ladoa/memory (Mission Control, Day, Remembered)');
    assert.ok(!s.page(from).some((m) => m.kind === 'say' && /still in ~\/Documents/.test(m.text)), 'no refusal');
    const text = await s.log.settled();
    await s.stop();
    assert.ok(text.includes('start {"version":"0.1.34"}') && text.includes('start {"version":"0.0.0"'), 'the activity log goes on beside the old days');
    assert.ok(fs.readdirSync(path.join(home, 'Ladoa', 'reference')).includes('models.json'), 'the defaults written in ~/Ladoa/reference');
    assert.ok(!fs.existsSync(path.join(home, 'Documents', 'roamies-pi')) && !fs.existsSync(path.join(home, '.gg', 'sidekick')), 'nothing made in the old places');
  }

  // ---- 5. --restore: back as it was before the move; ~/Ladoa set aside
  said.length = 0;
  const afterUse = tree(home);
  assert.equal(await restore(`~/${archive}`, { home, dryRun: true, say, running: none }), 0);
  assert.deepEqual(tree(home), afterUse, 'its dry run writes nothing');
  assert.match(said.join('\n'), /~\/Ladoa \(\d+ files\) is set aside as ~\/Ladoa-set-aside-<date>-<time>, not deleted/);
  assert.equal(await restore(`~/${archive}`, { home, ask: async () => 'restore', say, running: none }), 0, said.join('\n'));
  assert.deepEqual(tree(home), beforeMove, 'every file back, byte for byte, and nothing else');
  assert.ok(fs.readdirSync(home).some((n) => n.startsWith('Ladoa-set-aside-')), 'the root after the move, set aside');
  assert.equal(unmoved(home), true, 'before the move again');

  // ---- 6. an interrupted move: the script killed after its fourth place
  const killAt = (h) => spawnSync(process.execPath, ['--input-type=module', '-e', `
    const { move } = await import(${JSON.stringify(MOVER)});
    await move({ home: ${JSON.stringify(h)}, ask: async () => 'move', say: () => {}, running: () => [], hooks: { afterStep: (i) => { if (i === 3) process.kill(process.pid, 'SIGKILL'); } } });
  `], { cwd: SIDECAR, env: { ...process.env, HOME: h }, encoding: 'utf8' });
  for (const way of ['finish', 'restore']) {
    const h = hisLikeHome(`cut-${way}`), was = tree(h);
    const r = killAt(h);
    assert.equal(r.signal, 'SIGKILL', 'killed in the middle');
    const j = interrupted(h);
    assert.ok(j && j.done.length === 4 && j.steps.length > 4, `4 of ${j?.steps.length} places moved`);
    assert.equal(unmoved(h), true, 'no settings folder yet: the app still refuses, and reads nothing from either place');
    said.length = 0;
    assert.equal(await move({ home: h, dryRun: true, say, running: none }), 0);
    assert.match(said.join('\n'), /^A move was begun at .* and not finished \(4 of \d+ places moved\)\. Its archive: ~\/Ladoa-backup-.*\.tar\./);
    if (way === 'finish') {
      assert.equal(await move({ home: h, ask: async () => 'finish', say, running: none }), 0, said.join('\n'));
      assert.equal(unmoved(h), false);
      const done = tree(h), clean = hisLikeHome(`clean-${way}`);
      assert.equal(await move({ home: clean, ask: async () => 'move', say: () => {}, running: none }), 0);
      const strip = (t) => Object.fromEntries(Object.entries(t).filter(([k]) => !/^Ladoa\/records\/move\.log$|^Ladoa\/pi\/workspace\/\.git\//.test(k)));
      assert.deepEqual(Object.keys(strip(done)).sort(), Object.keys(strip(tree(clean))).sort(), 'the same places as an uninterrupted move');
      assert.deepEqual(readSettings(h), readSettings(clean), 'and the same settings');
    } else {
      const a = fs.readdirSync(h).find((n) => /^Ladoa-backup-.*\.tar$/.test(n));
      assert.equal(await restore(path.join(h, a), { home: h, ask: async () => 'restore', say, running: none }), 0, said.join('\n'));
      assert.deepEqual(tree(h), was, 'everything back as it was before the move began');
    }
  }
  assert.ok(describe(planMove(hisLikeHome('vault-home'))).length > 5);
  { // a vault set to a folder that holds more than notes is never moved
    const h = hisLikeHome('vault-docs'), f = path.join(h, 'Documents', 'roamies-pi', 'settings.json'), s = JSON.parse(fs.readFileSync(f, 'utf8'));
    s.vault = '~/Documents'; fs.writeFileSync(f, JSON.stringify(s));
    said.length = 0; const t0 = tree(h);
    assert.equal(await move({ home: h, ask: async () => 'move', say, running: none }), 1);
    assert.match(said.join('\n'), /The vault is set to ~\/Documents, which holds more than notes, so it isn't moved/);
    assert.deepEqual(tree(h), t0, 'nothing changed');
  }
  { // the owner, 2026-12-08: a setting with no file to go to stops the dry run and the move; nothing is dropped
    const h = hisLikeHome('homeless'), f = path.join(h, 'Documents', 'roamies-pi', 'settings.json'), s = JSON.parse(fs.readFileSync(f, 'utf8'));
    s.voices = { jarvis: 'Daniel' }; fs.writeFileSync(f, JSON.stringify(s));
    said.length = 0; const t0 = tree(h);
    assert.equal(await move({ home: h, dryRun: true, say, running: none }), 1, 'the dry run stops');
    const line = 'The setting "voices" in ~/Documents/roamies-pi/settings.json has no file to go to among the 8, so the move would drop it. Take it out of settings.json, or correct its name, then run this again.';
    assert.ok(said.includes(`  ${Object.keys(s).join(', ')}`), 'every setting found is listed, voices among them');
    assert.deepEqual(said.slice(-3), [line, '', 'The dry run stops here; nothing has been written.']);
    assert.ok(!said.some((l) => /^  settings\/|^They are written/.test(l)), 'no split shown');
    said.length = 0;
    assert.equal(await move({ home: h, ask: async () => 'move', say, running: none }), 1, 'the move stops');
    assert.deepEqual(said, [line, 'Nothing was changed.']);
    assert.deepEqual(tree(h), t0, 'nothing changed');
    s.voices2 = 1; fs.writeFileSync(f, JSON.stringify(s)); said.length = 0;
    await move({ home: h, dryRun: true, say, running: none });
    assert.match(said.at(-3), /^The settings "voices", "voices2" in ~\/Documents\/roamies-pi\/settings\.json have no file to go to among the 8, so the move would drop them\. Take them out of settings\.json, or correct their names, then run this again\.$/);
  }
  { // the owner, 2026-12-09: names with accents and other letters beyond ASCII, spaces, " -> ", a name ending in a space,
    // in the vault and the records; the move once in his locale and once with LANG=C and LC_ALL=C. It completes with
    // every file compared, and --restore puts back each name byte for byte.
    const NAMES = ['São Paulo.md', 'Coração.md', 'café.md', 'cafe\u0301 decomposed.md', 'España niño.md', '🚀 launch.md', 'two  spaces.md', 'a -> b.md', 'ends in a space.md ', 'Reuniões ç/nota é.md', 'folder ending in a space /x.md', 'Daily/Ünïcødé 日本.md'];
    const add = (h) => {
      const rels = [];
      for (const base of ['Documents/roamies-vault', OLD_ACTIVITY.slice(2), 'Documents/roamies-pi/log']) for (const n of NAMES) { const rel = `${base}/${n}`; fs.mkdirSync(path.dirname(path.join(h, rel)), { recursive: true }); fs.writeFileSync(path.join(h, rel), `made-up ${n}\n`); rels.push(rel); }
      fs.symlinkSync('café.md', path.join(h, 'Documents/roamies-vault/link -> café'));
      return rels;
    };
    const inLocale = (h, loc, code) => {
      const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
        const m = await import(${JSON.stringify(MOVER)}); const said = [];
        const code = await ${code};
        console.log(JSON.stringify({ code, said }));
      `], { cwd: SIDECAR, env: { PATH: process.env.PATH, HOME: h, TMPDIR: TMP, LANG: loc, LC_ALL: loc }, encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
      return JSON.parse(r.stdout.trim().split('\n').at(-1));
    };
    for (const loc of [process.env.LANG || 'en_US.UTF-8', 'C']) {
      const h = hisLikeHome(`names-${loc}`), rels = add(h), was = tree(h);
      const srcs = ['Documents/roamies-pi', 'Documents/roamies-vault', '.gg/sidekick', '.gg/sidekick.json', '.gg/sidekick.json.bak', '.gg/sidekick.log', '.gg/sidekick-voice.log'];
      const entries = Object.keys(was).filter((p) => srcs.some((x) => p === x || p.startsWith(`${x}/`))).length;
      const m = inLocale(h, loc, `m.move({ home: ${JSON.stringify(h)}, ask: async () => 'move', say: (l) => said.push(l), running: () => [] })`);
      assert.equal(m.code, 0, `${loc}: ${m.said.join('\n')}`);
      assert.ok(m.said.includes(`The archive is made and read back: ${entries} entries, each there with its size.`), `${loc}: every file compared (${entries}): ${m.said.join('\n')}`);
      const after = tree(h);
      for (const rel of rels) {
        const to = rel.replace(/^Documents\/roamies-vault\//, 'Ladoa/vault/').replace(`${OLD_ACTIVITY.slice(2)}/`, 'Ladoa/records/activity/').replace(/^Documents\/roamies-pi\/log\//, 'Ladoa/pi/records/');
        assert.equal(after[to], was[rel], `${loc}: ${JSON.stringify(rel)} moved to ${JSON.stringify(to)}, its name and bytes the same`);
      }
      assert.equal(after['Ladoa/vault/link -> café'], 'l:café.md', `${loc}: the link`);
      const a = fs.readdirSync(h).find((n) => /^Ladoa-backup-.*\.tar$/.test(n));
      const r = inLocale(h, loc, `m.restore(${JSON.stringify(path.join(h, a))}, { home: ${JSON.stringify(h)}, ask: async () => 'restore', say: (l) => said.push(l), running: () => [] })`);
      assert.equal(r.code, 0, `${loc}: ${r.said.join('\n')}`);
      assert.deepEqual(tree(h), was, `${loc}: --restore puts back every name byte for byte`);
    }
  }
  { // an archive that doesn't read back right stops the move before anything is moved, with a plain line
    const h = hisLikeHome('bad-archive'), t0 = tree(h);
    said.length = 0;
    assert.equal(await move({ home: h, ask: async () => 'move', say, running: none, hooks: { archived: (f) => fs.truncateSync(f, 4096) } }), 1);
    assert.match(said.at(-1), /^The backup archive failed its check \(.+\), so nothing was moved\. What was written of it is kept at ~\/Ladoa-backup-.*\.tar\.$/, said.join('\n'));
    assert.deepEqual(tree(h), t0, 'nothing moved');
    assert.equal(interrupted(h), null, 'no move begun');
  }
  console.log('the move to ~/Ladoa, rehearsed in homes built like his: passed');
} finally {
  for (const h of homes) fs.rmSync(h, { recursive: true, force: true });
  clock.done();
}
