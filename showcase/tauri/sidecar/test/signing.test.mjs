// Round 5, T4, part 3 (the owner, 2026-12-22): build.sh signs the app and its two helpers with a local identity when
// one is named in the build's setting (showcase/tauri/signing-identity, never committed), and stays as it was when
// none is. The choice is signing-identity.sh's, run here with a stand-in `security` (nothing in a real keychain is read).
// Needs bash: in test:all.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TAURI = new URL('../../', import.meta.url).pathname;
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'signing-')));
const HASH_A = 'A'.repeat(40), HASH_B = 'B'.repeat(40), DEV = 'Developer ID Application: Someone Made Up (ABCDE12345)';
const listing = (matching, valid = []) => [
  'Policy: Code Signing', '  Matching identities',
  ...matching.map(([h, n, why], i) => `  ${i + 1}) ${h} "${n}"${why ? ` (${why})` : ''}`), `     ${matching.length} identities found`, '',
  '  Valid identities only', ...valid.map(([h, n], i) => `  ${i + 1}) ${h} "${n}"`), `     ${valid.length} valid identities found`, ''].join('\n');

/** Runs a copy of signing-identity.sh in its own folder, with setting (null: no file) and the keychain's listing. */
function choose({ setting = null, keychain = listing([]), env = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(tmp, 'run-')), bin = path.join(dir, 'bin'), calls = path.join(dir, 'calls');
  fs.mkdirSync(bin);
  fs.copyFileSync(path.join(TAURI, 'signing-identity.sh'), path.join(dir, 'signing-identity.sh'));
  if (setting != null) fs.writeFileSync(path.join(dir, 'signing-identity'), setting);
  fs.writeFileSync(path.join(dir, 'listing'), keychain);
  // the stand-in: -v lists the valid ones only, as the real one does
  fs.writeFileSync(path.join(bin, 'security'), `#!/bin/bash\necho "$*" >> "${calls}"\n[ "$1" = find-identity ] || exit 1\nif [[ " $* " == *" -v "* ]]; then sed -n '/Valid identities only/,$p' "${path.join(dir, 'listing')}"; else cat "${path.join(dir, 'listing')}"; fi\n`, { mode: 0o755 });
  const r = spawnSync('bash', [path.join(dir, 'signing-identity.sh')], { encoding: 'utf8', env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, ...env } });
  return { out: r.stdout.trim(), err: r.stderr.trim(), status: r.status, calls: fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8') : '' };
}

// none named: as before (APPLE_SIGNING_IDENTITY, else the first Developer ID, else ad hoc)
{
  let r = choose({ env: { APPLE_SIGNING_IDENTITY: DEV } });
  assert.deepEqual([r.status, r.out, r.calls], [0, DEV, ''], 'the release workflow\'s identity, as it is; the keychain not read');
  r = choose({ keychain: listing([[HASH_B, DEV]], [[HASH_B, DEV]]) });
  assert.deepEqual([r.status, r.out], [0, DEV], 'a Developer ID in the keychain');
  r = choose();
  assert.deepEqual([r.status, r.out, r.err], [0, '-', ''], 'else ad hoc, and nothing said');
  r = choose({ setting: '\n  \n', keychain: listing([[HASH_A, 'Ladoa Local', 'CSSMERR_TP_NOT_TRUSTED']]) });
  assert.deepEqual([r.status, r.out], [0, '-'], 'an empty setting names none');
  r = choose({ setting: '# Ladoa Local\n' });
  assert.deepEqual([r.status, r.out], [0, '-'], 'a line starting with # names none');
}

// named: signed with it, by its hash, whether or not it is trusted
{
  let r = choose({ setting: 'Ladoa Local\n', keychain: listing([[HASH_B, 'Ladoa Local Two', 'CSSMERR_TP_NOT_TRUSTED'], [HASH_A, 'Ladoa Local', 'CSSMERR_TP_NOT_TRUSTED'], [HASH_B.replace(/B/g, 'C'), DEV]], [[HASH_B.replace(/B/g, 'C'), DEV]]) });
  assert.deepEqual([r.status, r.out], [0, HASH_A], 'its own hash: not a longer name, not the Developer ID');
  assert.equal(r.err, `Signing with the local identity "Ladoa Local" (${HASH_A}).`);
  r = choose({ setting: '  Ladoa Local  \n', keychain: listing([[HASH_A, 'Ladoa Local']], [[HASH_A, 'Ladoa Local']]) });
  assert.deepEqual([r.status, r.out], [0, HASH_A], 'trusted: listed twice, the same one');
  r = choose({ setting: 'Ladoa Local\n', keychain: listing([[HASH_A, 'Ladoa Local']]), env: { APPLE_SIGNING_IDENTITY: DEV } });
  assert.deepEqual([r.status, r.out], [0, DEV], 'APPLE_SIGNING_IDENTITY still comes first (the release workflow)');
}

// named but not there, or there twice: it stops, and nothing is built
{
  let r = choose({ setting: 'Ladoa Local\n' });
  assert.equal(r.status, 1); assert.equal(r.out, '');
  assert.match(r.err, /^The signing identity "Ladoa Local", named in .*signing-identity, isn't in the keychain, so nothing was built\. Make it in Keychain Access, or empty that file to build as before\.$/);
  r = choose({ setting: 'Ladoa Local\n', keychain: listing([[HASH_A, 'Ladoa Local'], [HASH_B, 'Ladoa Local']]) });
  assert.equal(r.status, 1); assert.equal(r.out, '');
  assert.match(r.err, /^Two or more certificates in the keychain are named "Ladoa Local", so nothing was built\. Delete all but one in Keychain Access\.$/);
}

// build.sh: the choice comes first, before anything is built, on macOS only; the setting is never committed
{
  const build = fs.readFileSync(path.join(TAURI, 'build.sh'), 'utf8');
  const at = build.indexOf('APPLE_SIGNING_IDENTITY="$(./signing-identity.sh)"');
  assert.ok(at > 0 && at < build.indexOf('rm -rf dist'), 'chosen before anything is built');
  assert.match(build, /if \[ "\$\(uname\)" = "Darwin" \]; then\n {2}APPLE_SIGNING_IDENTITY="\$\(\.\/signing-identity\.sh\)"\n {2}export APPLE_SIGNING_IDENTITY\nfi\n/);
  assert.ok(!/find-identity/.test(build), 'the choice is in one place');
  const ignore = fs.readFileSync(new URL('../../../../.gitignore', import.meta.url), 'utf8');
  assert.match(ignore, /^showcase\/tauri\/signing-identity$/m, 'the setting is never committed');
  assert.ok(fs.statSync(path.join(TAURI, 'signing-identity.sh')).mode & 0o100, 'executable');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('the build\'s signing identity (round 5, T4): passed');
