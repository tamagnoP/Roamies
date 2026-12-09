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
// round 3, item 4: a run test starts it on the fixed clock (clock.args(), test/runclock.mjs)
const SPAWN = String.raw`spawn\(process\.execPath, (?:\[(?:'sidekick\.mjs'|script)\]|clock\.args\(\)|\[\.\.\.pre, \.\.\.clock\.args\(script\)\])`;
const starters = files.filter((f) => new RegExp(SPAWN).test(read(f)) && f !== 'bench/run.mjs');
assert.ok(starters.length >= 25, `the run tests that start the sidecar are found (${starters.length})`);
for (const f of starters) {
  const s = read(f);
  if (f.startsWith('test/')) assert.match(s, new RegExp(String.raw`keepErr\(${SPAWN}, \{[^}\n]*stdio: \['pipe', 'pipe', 'pipe'\] \}\)\)`), `${f} keeps the sidecar's error stream`);
  assert.match(s, /ROAMIES_SP_PORT/, `${f} points the sidecar away from 3876`);
}
for (const f of files) assert.doesNotMatch(read(f), /listen\(3876\b|\.listen\(\s*SP\.port\b/, `${f} doesn't listen on Super Productivity's port`);
const rs = fs.readFileSync(path.join(SIDECAR, '..', 'src-tauri', 'src', 'sidecar.rs'), 'utf8');
const list = rs.slice(rs.indexOf('pub(crate) const TEST_ONLY_ENV'), rs.indexOf('];', rs.indexOf('pub(crate) const TEST_ONLY_ENV')));
assert.ok(list.includes('"ROAMIES_SP_PORT"'), 'ROAMIES_SP_PORT is on TEST_ONLY_ENV');
const side = read('sidekick.mjs');
assert.deepEqual(side.match(/[^\n]*process\.env\.ROAMIES_SP_PORT[^\n]*/g), ["const SP_PORT_TEST = ((typeof ROAMIES_BUNDLED === 'undefined' && process.env.ROAMIES_SP_PORT) || '').trim();"], 'read only by an unbundled sidecar');
// bench/run.mjs runs the sidecar unbundled, so the switch reaches it (its error stream it counts itself)
assert.match(read('bench/run.mjs'), /ROAMIES_SP_PORT: '1'/, 'bench/run.mjs points the sidecar away from 3876');
assert.match(read('bench/run.mjs'), /spawn\(process\.execPath, \['sidekick\.mjs'\], \{ cwd: SIDECAR, env,/, 'bench/run.mjs runs the unbundled sidecar');

// The owner, 2026-12-02: a bundled sidecar ignores ROAMIES_SP_PORT, so every test or bench that starts one loads
// test/nospport.mjs into it first, which refuses connections to 3876 and listening on it.
assert.match(read('test/netguard-run.test.mjs'), /start\(home, \{[^\n]*\}, path\.join\(outDir, 'sidekick\.mjs'\), outDir, \['--import', NO_SP_PORT\]\)/, 'netguard-run: the bundled sidecar gets nospport.mjs');
assert.match(read('test/netguard-run.test.mjs'), /const NO_SP_PORT = new URL\('\.\/nospport\.mjs', import\.meta\.url\)\.pathname;/);
assert.match(read('bench/relay.mjs'), /spawn\(NODE, \['--import', path\.join\(REPO_SIDECAR, 'test', 'nospport\.mjs'\), script\]/, 'bench/relay.mjs: the bundled sidecar gets nospport.mjs');
const bundled = files.filter((f) => /bundle\.sh|bundled sidekick/.test(read(f)) && /spawn\((?:process\.execPath|NODE), \[[^\]\n]*\bscript\)?\]/.test(read(f)));
assert.deepEqual(bundled.sort(), ['bench/relay.mjs', 'test/netguard-run.test.mjs'], 'the tests and benches that start a bundled sidecar are these two');

// nospport.mjs itself, in a process under sandbox-exec that can't reach or bind 3876 either, so that this check never
// reaches his Super Productivity even if the module failed: each way of connecting is refused by the module
// (ECONNREFUSED and its line), not by the sandbox (EPERM); listening is refused; another port still works.
{
  const { spawnSync } = await import('node:child_process');
  const PROFILE = '(version 1)(allow default)(deny network-outbound (remote ip "*:3876"))(deny network-bind (local ip "*:3876"))';
  const probe = `
    import http from 'node:http'; import net from 'node:net';
    const out = {}, SP = 3876;
    const code = (e) => e?.code ?? e?.cause?.code ?? String(e);
    out.http = await new Promise((r) => http.get({ host: '127.0.0.1', port: 3876, path: '/health', agent: false }, () => r('answered')).on('error', (e) => r(code(e))));
    out.fetch = await fetch('http://127.0.0.1:3876/health').then(() => 'answered', (e) => code(e));
    out.net = await new Promise((r) => net.connect({ host: '127.0.0.1', port: '3876' }, () => r('connected')).on('error', (e) => r(code(e))));
    out.listen = await new Promise((r) => { const s = net.createServer(); s.on('error', (e) => r(code(e))); s.listen(SP, '127.0.0.1', () => { s.close(); r('listening'); }); });
    out.other = await new Promise((r) => { const s = net.createServer((c) => c.end()); s.listen(0, '127.0.0.1', () => net.connect(s.address().port, '127.0.0.1', function () { this.destroy(); s.close(); r('connected'); }).on('error', (e) => r(code(e)))); });
    console.log(JSON.stringify(out));`;
  const run = (pre) => spawnSync('/usr/bin/sandbox-exec', ['-p', PROFILE, process.execPath, ...pre, '--input-type=module', '-e', probe], { encoding: 'utf8', timeout: 20_000 });
  const withIt = run(['--import', path.join(SIDECAR, 'test', 'nospport.mjs')]);
  assert.deepEqual(JSON.parse(withIt.stdout), { http: 'ECONNREFUSED', fetch: 'ECONNREFUSED', net: 'ECONNREFUSED', listen: 'EACCES', other: 'connected' }, withIt.stderr);
  assert.equal(withIt.stderr.match(/nospport: refused a connection to port 3876/g)?.length, 3, withIt.stderr);
  assert.match(withIt.stderr, /nospport: refused to listen on port 3876/);
  const without = run([]);
  assert.deepEqual(JSON.parse(without.stdout), { http: 'EPERM', fetch: 'EPERM', net: 'EPERM', listen: 'EPERM', other: 'connected' }, `control, the sandbox alone: ${without.stderr}`);
}
console.log('the run tests keep the error stream and stay off 3876: passed');
