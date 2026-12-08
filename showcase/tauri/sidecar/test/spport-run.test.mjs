// The owner, 2026-12-02 (the end-to-end pass, h): a test's stand-in Super Productivity never holds the real port
// (127.0.0.1:3876), where his own app's API listens and his installed Roamies looks. ROAMIES_SP_PORT (test-only: on
// TEST_ONLY_ENV in sidecar.rs, compiled out of the bundle) points the sidecar at a stand-in on a free port chosen at
// start. The real sidecar in a throwaway home, no provider request. Run: npm run test:all.
//   - the sidecar's calendar asks the stand-in on that port (/health, then /tasks with the throwaway token)
//   - nothing of this test listens on 3876, nor even tries it
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { keepErr } from './keeperr.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TOKEN = 'Sp'.repeat(16);
const seen = [];
const sp = http.createServer((req, res) => {
  seen.push({ method: req.method, path: req.url.split('?')[0], auth: req.headers.authorization === `Bearer ${TOKEN}` });
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: true, data: req.url === '/health' ? { server: 'up', rendererReady: true } : [] }));
});
await new Promise((r) => sp.listen(0, '127.0.0.1', r));
const port = sp.address().port;
assert.notEqual(port, 3876, 'the stand-in is on a port of its own');

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'spport-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: String(port) };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true });
fs.mkdirSync(dir, { recursive: true });
const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 15; d.calendar.reviewAt = ''; d.briefings = {}; d.selfCheck && (d.selfCheck.on = false);
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(P.appFile, JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, onboarded: true, onboardStep: 0, filesAsked: true, setupVersion: 2, replies: 'text' }));

const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
side.stdout.resume();
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); assert.ok(ok(), what); };
try {
  await waitFor(() => seen.some((r) => r.path === '/health'), 45_000, 'the sidecar asks the stand-in on its own port whether it is there');
  await waitFor(() => seen.some((r) => r.method === 'GET' && r.path === '/tasks'), 30_000, 'and reads the tasks there');
  assert.ok(seen.filter((r) => r.path !== '/health').every((r) => r.auth), 'with the token of the throwaway home');
  console.log(`  the stand-in on ${port} got ${seen.length} requests`);
} finally {
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
  sp.close();
}
console.log('the stand-in Super Productivity off the real port, the sidecar run: passed');
process.exit(0);
