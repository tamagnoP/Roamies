// Feature 24, fix 6: the real sidecar, in a throwaway home folder, with "limits.pageRebuildQuietMinutes" at 1 and a
// stand-in for the page on its input. Run: npm run test:all (about three minutes; not in npm test). No model is
// signed in and nothing leaves the Mac: the sidecar is only told what a page would tell it. A hand-off is kept in
// state.json as a pending question from the start: it does not hold the rebuild off, and it is raised after it.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { runPlaces } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rebuild-run-')));
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const P = runPlaces(home);
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { loadSettings, settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.limits.pageRebuildQuietMinutes = 1;
  d.limits.ownQuestionGapSeconds = 0; // round 3, item 1: its kept question raised at once after the exchange (the gap is flow.test.mjs's)
  d.calendar.syncSeconds = 3600; // no sync during the run: with Super Productivity open, its failure in this home is a bubble
  d.calendar.reviewAt = ''; // the day's review only when asked: at its time (18:00 by default) its line is shown and restarts the quiet minute
  const dir = path.join(os.homedir(), 'Roamies', 'state');
  writeSettings(os.homedir(), d);
  const { project } = loadSettings(os.homedir());
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ pending: [{ id: 'qkept1', at: new Date(${clock.now()}).toISOString(), kind: 'handoff', brief: 'For pi, read only: list the files here', data: { prompt: 'List the files here.', mode: 'read', followUp: false, project } }] }));
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(P.appFile, JSON.stringify({ sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, size: 'default', look: 'jarvis', introDone: true, replies: 'text' }));

const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push({ at: Date.now(), m });
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark }); // the page has played it
});
const activity = activityLog(P.records);
const keptQuestions = () => JSON.parse(fs.readFileSync(P.stateFile, 'utf8')).pending ?? [];
const page = (from) => out.slice(from).filter((o) => o.m.type === 'ui').map((o) => o.m.msg);
const asked = (from) => out.slice(from).find((o) => o.m.type === 'rebuild_overlays');
try {
  // an ordinary start: the page gets its settings (feature 21: the orb's size, the home, the working day, pi), and no
  // greeting (the orb has no acts)
  const KINDS = ['orb', 'home', 'dial', 'pi', 'greet', 'settle', 'sound', 'size', 'look'];
  let from = out.length;
  await started(activity, tell); await activity.settled();
  assert.deepEqual(page(from).map((m) => m.kind).filter((k) => KINDS.includes(k)), ['orb', 'home', 'dial', 'pi'], 'an ordinary start gets the settings');
  assert.equal(page(from).find((m) => m.kind === 'orb').size, 100);

  // the list shown, the page busy and then at rest again: a rebuild one quiet minute later, checked every 15 s
  tell({ type: 'show_list' }); await activity.settled();
  assert.ok(page(from).some((m) => m.kind === 'list'), 'something was shown');
  tell({ type: 'page_rest', on: false }); await activity.settled();
  from = out.length;
  const restAt = Date.now();
  tell({ type: 'page_rest', on: true, keep: { spin: 2.75 } });
  await waitUntil(() => !!asked(from), 100_000, 'the rebuild').catch(() => {});
  const ask = asked(from);
  // Not asked for: what the activity log says happened meanwhile (its kinds and times), to see what broke the quiet.
  if (!ask) console.error(`rebuild-run: no rebuild ${((Date.now() - restAt) / 1000).toFixed(0)} s after rest. The log:\n${(await activity.settled()).split('\n').filter(Boolean).map((l) => l.split(' ').slice(0, 2).join(' ')).join('\n')}`);
  assert.ok(ask, 'the rebuild is asked for');
  const after = (ask.at - restAt) / 1000;
  assert.ok(after >= 59 && after <= 77, `one quiet minute, give or take a check (${after.toFixed(1)} s)`);

  // the new page reports ready: its settings, then settle with the particles as they were
  from = out.length;
  tell({ type: 'ui_ready' }); await activity.settled();
  const sent = page(from).filter((m) => KINDS.includes(m.kind));
  assert.deepEqual(sent.map((m) => m.kind), ['orb', 'home', 'dial', 'pi', 'settle'], 'a rebuilt page gets its settings, then settle');
  assert.equal(sent.at(-1).spin, 2.75);
  const log = await activity.settled();
  assert.match(log, / page_rebuild \{"quietMinutes":1\}\n/); assert.match(log, / page_rebuilt \{"ms":\d+\}\n/);
  assert.deepEqual(keptQuestions().map((q) => q.id), ['qkept1'], 'the kept question did not hold the rebuild off, and is still kept');
  assert.doesNotMatch(log, / pending_raised /, 'nor was it raised by the rebuild');

  // the new page at rest, nothing shown since (its settings and settle do not count): no second rebuild
  from = out.length;
  tell({ type: 'page_rest', on: true, keep: { spin: 2.75 } }); await activity.settled();
  assert.equal(asked(from), undefined, 'nothing shown since the last rebuild');

  // the next exchange ends on the new page (a closing phrase, which the app answers itself): the kept question is
  // raised as before, its Send bubble on the new page
  from = out.length;
  tell({ type: 'page_rest', on: false });
  tell({ type: 'voice', text: 'thanks' });
  await activity.until((t) => / pending_raised \{"kind":"handoff"\}/.test(t), 30_000);
  await activity.has(/ exchange_end \{"by":"phrase"\}/, 'the exchange ended');
  await activity.has(/ pending_raised \{"kind":"handoff"\}/, 'the kept question is raised after the rebuild');
  await activity.settled();
  assert.ok(page(from).some((m) => m.kind === 'ask' && /List the files here\./.test(m.placeholder ?? '')), 'its Send bubble is on the new page');
} finally {
  await stopSidecar(side);
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('page rebuild, the sidecar run: passed');
