// BROKEN 44 (round 5, T4): the scripts the owner runs from the app are bundled (bundle.sh), and a bundle holds the
// modules it imports. Each script runs its own command only when it is the file started: a module inside another's
// bundle (move-to-root.mjs inside move-to-ladoa.mjs) never runs its command there. This bundles them as the app does
// and runs each --dry-run in a made-up home. Needs bash (bundle.sh): test:all.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SIDECAR = new URL('..', import.meta.url).pathname;
const TMP = fs.realpathSync(os.tmpdir());
const out = fs.mkdtempSync(path.join(TMP, 'bundled-scripts-'));
const home = fs.realpathSync(fs.mkdtempSync(path.join(TMP, 'bundled-home-')));
try {
  execFileSync('/bin/bash', ['bundle.sh'], { cwd: SIDECAR, env: { ...process.env, OUT: out }, stdio: ['ignore', 'ignore', 'inherit'] });
  fs.mkdirSync(path.join(home, 'Roamies', 'settings'), { recursive: true });
  const run = (script) => {
    const r = spawnSync(process.execPath, [path.join(out, script), '--dry-run'], { cwd: TMP, encoding: 'utf8', env: { HOME: home, PATH: process.env.PATH, TMPDIR: TMP, LANG: 'en_US.UTF-8' }, timeout: 60_000 });
    // a dry run of a move may start with a line saying what it waits for (Ladoa, pi or a test run going): passed over
    return { first: r.stdout.split('\n').find((l) => l && !l.startsWith('Before the move: ')) ?? '', all: r.stdout, status: r.status, err: r.stderr };
  };
  const firsts = {
    'move-to-root.mjs': /^The move to ~\/Ladoa, as a dry run: nothing has been written\.$/,
    'move-to-ladoa.mjs': /^The move from ~\/Roamies to ~\/Ladoa, as a dry run: nothing has been written, and the Keychain wasn't asked\.$/,
    'setup.mjs': /^Ladoa's setup, in ~\/Ladoa\.$/, // round 5, T4
    'uninstall.mjs': /^Taking Ladoa off this Mac\.$/,
  };
  for (const [script, first] of Object.entries(firsts)) {
    const r = run(script);
    assert.match(r.first, first, `${script}: its own command (${r.first || r.err.slice(0, 200)})`);
    for (const [other, line] of Object.entries(firsts)) if (other !== script) assert.doesNotMatch(r.all, line, `${script}: not ${other}'s`);
  }
  assert.ok(!fs.existsSync(path.join(home, 'Ladoa')), 'dry runs: nothing written');
} finally {
  fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(home, { recursive: true, force: true });
}
console.log('the bundled scripts, each its own command (BROKEN 44): passed');
