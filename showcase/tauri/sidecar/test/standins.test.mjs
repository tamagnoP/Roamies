// The owner, 2026-12-02 (the end-to-end pass, e and h): the run tests keep the sidecar's error stream, and no test,
// bench or stand-in holds or reaches Super Productivity's real port (127.0.0.1:3876).
//   - every test or bench that starts the sidecar pipes its error stream to keepErr (test/keeperr.mjs) and gives it
//     ROAMIES_SP_PORT (a stand-in's port, or 1 where nothing listens)
//   - nothing in test/ or bench/ listens on 3876
//   - ROAMIES_SP_PORT is a test-only switch: on TEST_ONLY_ENV in sidecar.rs, and read only by an unbundled sidecar
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SIDECAR = new URL('..', import.meta.url).pathname;
const read = (rel) => fs.readFileSync(path.join(SIDECAR, rel), 'utf8');
const files = [...fs.readdirSync(path.join(SIDECAR, 'test')).map((f) => `test/${f}`), ...fs.readdirSync(path.join(SIDECAR, 'bench')).map((f) => `bench/${f}`)].filter((f) => f.endsWith('.mjs'));
const starters = files.filter((f) => /spawn\(process\.execPath, \[(?:'sidekick\.mjs'|script)\]/.test(read(f)) && f !== 'bench/run.mjs');
assert.ok(starters.length >= 25, `the run tests that start the sidecar are found (${starters.length})`);
for (const f of starters) {
  const s = read(f);
  if (f.startsWith('test/')) assert.match(s, /keepErr\(spawn\(process\.execPath, \[(?:'sidekick\.mjs'|script)\], \{[^}\n]*stdio: \['pipe', 'pipe', 'pipe'\] \}\)\)/, `${f} keeps the sidecar's error stream`);
  assert.match(s, /ROAMIES_SP_PORT/, `${f} points the sidecar away from 3876`);
}
for (const f of files) assert.doesNotMatch(read(f), /listen\(3876\b|\.listen\(\s*SP\.port\b/, `${f} doesn't listen on Super Productivity's port`);
const rs = fs.readFileSync(path.join(SIDECAR, '..', 'src-tauri', 'src', 'sidecar.rs'), 'utf8');
const list = rs.slice(rs.indexOf('pub(crate) const TEST_ONLY_ENV'), rs.indexOf('];', rs.indexOf('pub(crate) const TEST_ONLY_ENV')));
assert.ok(list.includes('"ROAMIES_SP_PORT"'), 'ROAMIES_SP_PORT is on TEST_ONLY_ENV');
const side = read('sidekick.mjs');
assert.deepEqual(side.match(/[^\n]*process\.env\.ROAMIES_SP_PORT[^\n]*/g), ["const SP_PORT_TEST = ((typeof ROAMIES_BUNDLED === 'undefined' && process.env.ROAMIES_SP_PORT) || '').trim();"], 'read only by an unbundled sidecar');
console.log('the run tests keep the error stream and stay off 3876: passed');
