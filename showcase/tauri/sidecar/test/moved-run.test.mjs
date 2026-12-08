// The owner, 2026-11-30 (item 9, failure 2): the four switches in settings.json are followed from the start. An edit
// saved in the first 30 seconds after the sidecar starts reaches the voice helper and the menu at the next 30-second
// check; before, the first check took that edit as its first reading and never sent it. Real sidecar, throwaway home,
// no provider request. Run: npm run test:all.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, settingsFileOf, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'moved-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const P = runPlaces(home), dir = P.state, file = settingsFileOf(home, 'muteWhileTalking'); // settings/listening.json
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true });
fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.selfCheck && (d.selfCheck.on = false);
  Object.assign(d, { allowActions: false, autoListenQuestions: false, muteWhileTalking: true, talkKeys: true });
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(P.appFile, JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, onboarded: true, onboardStep: 0, filesAsked: true, setupVersion: 2, size: 'default', look: 'classic', replies: 'text' }));

const out = [];
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
const started = Date.now();
readline.createInterface({ input: side.stdout }).on('line', (l) => { try { out.push({ at: Date.now(), m: JSON.parse(l) }); } catch { /* not ours */ } });
const configs = (from = 0) => out.slice(from).filter((o) => o.m.type === 'voice_config');
const menus = (from = 0) => out.slice(from).filter((o) => o.m.type === 'menu');
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); assert.ok(ok(), what); };
try {
  await waitFor(() => configs().length > 0, 8000, 'the voice helper told at start');
  assert.equal(configs().at(-1).m.mute, true, 'at start: mute on, as in the file');
  await sleep(Math.max(0, started + 6000 - Date.now()));
  const from = out.length, savedAt = Date.now();
  assert.ok(savedAt - started < 30_000, 'the edit falls inside the first 30 seconds');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('"muteWhileTalking": true', '"muteWhileTalking": false'));
  await waitFor(() => configs(from).some((o) => o.m.mute === false), 40_000, 'an edit in the first 30 seconds reaches the voice helper');
  await waitFor(() => menus(from).length > 0, 2000, 'and the menu follows');
  const ms = configs(from).find((o) => o.m.mute === false).at - savedAt;
  assert.ok(ms <= 31_000, `within 30 seconds of the save (${ms} ms)`);
  console.log(`  the edit at ${Math.round((savedAt - started) / 1000)} s after start reached the voice helper ${ms} ms later`);
} finally {
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
}
console.log('the tray menu\'s switches followed from the start, the sidecar run: passed');
process.exit(0);
