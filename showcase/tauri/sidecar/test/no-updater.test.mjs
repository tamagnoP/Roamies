// Round 5, T2 (the owner, 2026-12-20): he installs every build himself. The app never fetches, checks for or swaps in a
// new version of itself: no updater in the shell, nothing in the sidecar that asks for one or offers one, and no feed
// for one made by a release.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sidecar = path.join(here, '..'), shell = path.join(sidecar, '..', 'src-tauri'), repo = path.join(sidecar, '..', '..', '..');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const lacks = (text, re, what) => assert.ok(!re.test(text), what);

const cargo = read(shell, 'Cargo.toml'), lock = read(shell, 'Cargo.lock');
lacks(cargo, /updater/, 'Cargo.toml has no updater plugin');
lacks(lock, /name = "tauri-plugin-updater"/, 'Cargo.lock has no updater plugin');

for (const f of ['tauri.conf.json', 'tauri.macos.conf.json', 'tauri.linux.conf.json']) {
  const text = read(shell, f), conf = JSON.parse(text);
  assert.equal(conf.plugins?.updater, undefined, `${f}: no updater settings`);
  lacks(text, /createUpdaterArtifacts|pubkey|endpoints/, `${f}: no update bundles, key or feed`);
}

const rust = fs.readdirSync(path.join(shell, 'src')).filter((f) => f.endsWith('.rs')).map((f) => [f, read(shell, 'src', f)]);
assert.ok(rust.some(([f]) => f === 'main.rs') && rust.some(([f]) => f === 'linux.rs'));
for (const [f, text] of rust) {
  for (const re of [/updater/i, /UpdaterExt/, /download_and_install/, /update_status/, /Some\("update"\)/, /open_releases_page/, /releases\/latest/]) {
    lacks(text, re, `${f}: ${re}`);
  }
}

const side = read(sidecar, 'sidekick.mjs');
for (const re of [/update_status/, /install_update/, /checkUpdates/, /installUpdate/, /UPDATE_REPO/, /Install Update/, /type: 'update'/, /id === 'update'/]) {
  lacks(side, re, `sidekick.mjs: ${re}`);
}
for (const f of fs.readdirSync(sidecar).filter((f) => f.endsWith('.mjs'))) {
  lacks(read(sidecar, f), /latest\.json|\/releases\b/, `${f}: no release feed or releases page`);
}

const workflows = path.join(repo, '.github', 'workflows');
assert.ok(!fs.existsSync(path.join(workflows, 'update-feed.yml')), 'no workflow writes an update feed');
const release = read(workflows, 'release.yml');
for (const re of [/latest\.json/, /TAURI_SIGNING_PRIVATE_KEY/, /createUpdaterArtifacts/, /\.sig\b/, /updater/i]) {
  lacks(release, re, `release.yml: ${re}`);
}

console.log('no-updater: ok');
