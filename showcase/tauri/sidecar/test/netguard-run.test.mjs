// The network guard with the real sidecar (the owner, 2026-11-28 17:53). Run: npm run test:all. Nothing leaves the
// Mac; the clock-driven settings are off or far away (LESSONS.md).
//   1. The observing run (ROAMIES_NET_OBSERVE, test-only): every connection and name lookup the sidecar tries is
//      logged with its route, and everything off 127.0.0.1 is refused, Anthropic's real address included. The real
//      routes: a chat that calls see_photo and draws a card with sources (favicons) and a photo; the fold (a side
//      call, ROAMIES_COMPACT_AT); then the chat and the fold to Anthropic's real address (no stand-in), the local model
//      when Claude can't be reached and in private mode, a link, the start of a Claude sign-in with the claude program
//      not installed. The addresses tried are printed (for the report) and must be: Anthropic's API on 443, 127.0.0.1,
//      and the npm registry during the claude program's download, only after a yes to the bubble naming it (the owner,
//      2026-11-28 19:24; in this mode it is refused too, so nothing is fetched).
//   2. The guard as shipped, without the observing switch: a connection to another host (ROAMIES_NET_TRY, test-only)
//      is refused, logged with its route and host (never a path), and said once; a second is logged, not said again.
//   3. The bundled sidecar (bundle.sh into a folder of its own): both test-only switches do nothing.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { errText, keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const NO_SP_PORT = new URL('./nospport.mjs', import.meta.url).pathname;

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A stand-in for Anthropic's messages API: tool calls for the first request (see_photo, then draw), text after. */
async function anthropicStandIn() {
  const bodies = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      bodies.push(raw);
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? ''), msgs = JSON.stringify(j.messages ?? []);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1 } } });
      const tool = (name, input) => {
        ev('content_block_start', { index: 0, content_block: { type: 'tool_use', id: `toolu_${bodies.length}`, name, input: {} } });
        ev('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } });
        ev('content_block_stop', { index: 0 });
        ev('message_delta', { delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 5 } });
      };
      const side = /pick out what to remember|You compress the older part/.test(sys);
      if (!side && /Show me the tower/.test(msgs) && !/see_photo/.test(msgs)) tool('see_photo', { query: 'Eiffel Tower' });
      else if (!side && /Show me the tower/.test(msgs) && !/"name":"draw"|"draw"/.test(msgs.replace(/see_photo/g, ''))) {
        tool('draw', { beats: [{ say: 'Here it is.', marks: [{ kind: 'photo', query: 'Eiffel Tower', text: 'The tower' }, { kind: 'sources', sources: [{ name: 'Example', url: 'https://www.example.org/tower' }] }, { kind: 'button', text: 'Read more', action: { do: 'open', value: 'https://www.example.org/more' } }] }] });
      } else {
        const text = /pick out what to remember/.test(sys) ? '{"facts": []}' : /You compress the older part/.test(sys) ? '{"summary": "A short talk.", "facts": []}' : 'Hello.';
        ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
        ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
        ev('content_block_stop', { index: 0 });
        ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      }
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, bodies, port: server.address().port };
}
/** A stand-in local model server (OpenAI's protocol, on 127.0.0.1): lists one model, answers "Hello." */
async function localStandIn() {
  const hits = [];
  const server = http.createServer((req, res) => {
    hits.push(req.url);
    req.resume().on('end', () => {
      if (req.url.endsWith('/models')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data: [{ id: 'stand-in' }] })); return; }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'c1', object: 'chat.completion', model: 'stand-in', choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: 'Hello.' } }], usage: { prompt_tokens: 5, completion_tokens: 2 } }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, hits, port: server.address().port };
}

function makeHome(anthropicPort, localPort) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'netguard-run-')));
  const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin');
  fs.mkdirSync(tmp); fs.mkdirSync(bin);
  for (const name of ['open', 'xdg-open']) fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "$@" >> ${JSON.stringify(path.join(home, 'opened.txt'))}\n`, { mode: 0o755 });
  const P = runPlaces(home), dir = P.state;
  fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
  const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
    import { AuthStorage } from '@kenkaiiii/gg-core';
    import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
    await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropicPort}' });
    const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
    d.tools.core.push('see_photo', 'draw'); /* round 2, item 3: the stand-in calls them directly */ d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false;
    d.local.address = 'http://127.0.0.1:${localPort}/v1'; d.local.model = 'stand-in'; d.local.whenOffline = true; d.local.confirmChanges = false;
    writeSettings(os.homedir(), d);
  `], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
  fs.writeFileSync(P.appFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: true, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));
  return { home, env };
}

function start(home, env, script = 'sidekick.mjs', cwd = SIDECAR, pre = []) {
  const out = [];
  const side = keepErr(spawn(process.execPath, [...pre, script], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] }));
  readline.createInterface({ input: side.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } out.push(m); });
  const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
  const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
  const log = activityLog(P.records);
  const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
  const typed = async (text) => {
    const from = out.length;
    tell({ type: 'menu', id: 'ask' });
    await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
    tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
    return from;
  };
  const done = (from) => page(from).some((m) => m.kind === 'agent' && m.e?.type === 'done');
  const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
  return { side, out, tell, page, log, waitFor, typed, done, beat };
}
const kinds = (t, kind) => [...t.matchAll(new RegExp(` ${kind} (\\{[^\\n]*\\})`, 'g'))].map((m) => JSON.parse(m[1]));

const anthropic = await anthropicStandIn(), local = await localStandIn();
const homes = [];
try {
  // ---- 1. the observing run
  {
    const { home, env } = makeHome(anthropic.port, local.port); homes.push(home);
    const s = start(home, { ...env, ROAMIES_NET_OBSERVE: '1', ROAMIES_COMPACT_AT: '40' });
    let timer;
    try {
      await sleep(2500); s.tell({ type: 'ui_ready' }); s.beat(); timer = setInterval(s.beat, 1000); await sleep(1500);
      // the stand-in on 127.0.0.1: see_photo, a drawing with a photo, sources and a link button; then the fold
      let from = await s.typed('Show me the tower');
      await s.waitFor(() => anthropic.bodies.length >= 2, 30_000, 'see_photo, then draw');
      const drawn = () => s.page(from).find((m) => m.kind === 'draw' || m.kind === 'drawing' || m.beats);
      await s.waitFor(() => drawn() || s.done(from), 30_000, 'the drawing is sent to the page');
      await sleep(1500); s.tell({ type: 'menu', id: 'stop' }); await sleep(1000);
      assert.ok(anthropic.bodies.some((b) => /pictures from the web are switched off/.test(b)), 'see_photo and the photo card: refused in draw.mjs, before any connection');
      assert.ok(anthropic.bodies.some((b) => /"name":"draw"/.test(b) && /tool_result/.test(b)), 'the drawing ran (its sources\' favicons asked for)');
      from = await s.typed('Thanks, and one more thing about the tower');
      await s.waitFor(() => s.done(from), 30_000, 'a second request (the fold before it)');
      // Anthropic's real address: no stand-in in the credential
      execFileSync(process.execPath, ['--input-type=module', '-e', `
        import { AuthStorage } from '@kenkaiiii/gg-core';
        await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8 });
      `], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
      const before = anthropic.bodies.length;
      from = await s.typed('Hello again, what time is it?');
      await s.waitFor(() => s.page(from).some((m) => m.kind === 'agent' && (m.e?.type === 'done' || m.e?.type === 'error')) || s.page(from).some((m) => m.kind === 'say'), 60_000, 'the request ends (refused, then the local model)');
      await sleep(3000);
      from = await s.typed('keep this private');
      await sleep(1500);
      from = await s.typed('What should I do next?');
      await sleep(8000);
      from = await s.typed('back to Claude');
      await sleep(1500);
      // the start of a Claude sign-in, with the claude program not installed here: a bubble names the host first
      // (the owner, 2026-11-28 19:24). Don't download: nothing tried. Download: tried on the download route only.
      const npmSeen = async () => kinds(await s.log.settled(), 'net_seen').filter((e) => e.host === 'registry.npmjs.org');
      const askDl = async (answer) => {
        const f = s.out.length;
        s.tell({ type: 'menu', id: 'login:anthropic' });
        await s.waitFor(() => s.page(f).some((m) => m.kind === 'ask' && /registry\.npmjs\.org/.test(m.placeholder ?? '')), 10_000, 'the bubble naming the host');
        const q = s.page(f).find((m) => m.kind === 'ask' && /registry\.npmjs\.org/.test(m.placeholder ?? ''));
        assert.match(q.placeholder, /^Signing in to Claude needs the claude program, which isn't on this Mac yet\. Download it once from registry\.npmjs\.org(, sir)?\? Nothing else is fetched from there\.$/);
        assert.deepEqual(q.choices, ['Download', "Don't download"]);
        await sleep(1500);
        assert.deepEqual(await npmSeen(), [], 'nothing tried before the answer');
        s.tell({ type: 'answer', id: q.id, text: answer });
        await sleep(4000);
      };
      await askDl(null);
      assert.deepEqual(await npmSeen(), [], "Don't download: nothing tried");
      assert.deepEqual(kinds(await s.log.settled(), 'download_answer'), [{ host: 'registry.npmjs.org', yes: false }]);
      await askDl('yes');
      const tried = await npmSeen();
      assert.ok(tried.length > 0 && tried.every((e) => e.route === 'download'), 'Download: tried, on the download route (refused in this mode)');
      assert.deepEqual(kinds(await s.log.settled(), 'download_done').map((e) => [e.ok, e.host]), [[false, 'registry.npmjs.org']], 'it failed here, as it should');
      await sleep(2000);
      s.tell({ type: 'menu', id: 'stop' }); await sleep(500);
      assert.equal(anthropic.bodies.length - before, 0, 'nothing went to the stand-in once the credential named no address');

      const seen = kinds(await s.log.settled(), 'net_seen');
      const table = new Map();
      for (const e of seen) { const k = e.path ? '(a local socket)' : `${e.host}${e.port != null ? `:${e.port}` : ''} (${e.via})`; table.set(k, [...new Set([...(table.get(k) ?? []), e.route])]); }
      console.log('  observed (host:port (via) → routes):');
      for (const [k, routes] of [...table].sort()) console.log(`    ${k} → ${routes.join(', ')}`);
      const listed = (e) => (e.host === '127.0.0.1') || (e.host === 'api.anthropic.com' && (e.port === 443 || e.port == null)) || (e.host === 'registry.npmjs.org' && e.route === 'download' && (e.port === 443 || e.port == null));
      assert.deepEqual(seen.filter((e) => !listed(e)), [], 'nothing but Anthropic\'s API, 127.0.0.1 and, during the download after a yes, the npm registry');
      assert.ok(seen.some((e) => e.host === 'api.anthropic.com' && e.port === 443), 'Anthropic\'s real address was tried (and refused in this mode)');
      assert.ok(seen.some((e) => e.host === '127.0.0.1' && e.port === anthropic.port), 'the stand-in on 127.0.0.1');
      assert.ok(seen.some((e) => e.host === '127.0.0.1' && e.port === local.port && e.route === 'local'), 'the local model, on the local route');
      assert.ok(!seen.some((e) => /wikipedia|wikimedia|example\.org/.test(e.host ?? '')), 'no photo, favicon or link was fetched by the sidecar');
      assert.ok(!kinds(await s.log.settled(), 'net_refused').some((e) => !['api.anthropic.com', 'registry.npmjs.org'].includes(e.host)), 'refused: only those two');
      assert.ok(!/\/v1\/messages|\/tower|\/more/.test(kinds(await s.log.settled(), 'net_seen').concat(kinds(await s.log.settled(), 'net_refused')).map((e) => JSON.stringify(e)).join('')), 'never a path');
      globalThis.observed = { table, signIn: seen.some((e) => e.host === 'registry.npmjs.org') };
      assert.ok(!/ uncaught| unhandled/.test(await s.log.settled()), 'nothing uncaught');
      assert.equal(s.side.exitCode, null, 'still running');
    } finally { clearInterval(timer); try { s.side.kill('SIGKILL'); } catch { /* gone */ } }
  }

  // ---- 2. as shipped (no observing): another host refused, logged, said once
  {
    const { home, env } = makeHome(anthropic.port, local.port); homes.push(home);
    const s = start(home, { ...env, ROAMIES_NET_TRY: 'example.org' });
    let timer;
    try {
      await sleep(2500); s.tell({ type: 'ui_ready' }); s.beat(); timer = setInterval(s.beat, 1000); await sleep(1500);
      const before = anthropic.bodies.length;
      let from = await s.typed('Hello there');
      await s.waitFor(() => s.done(from), 20_000, 'a request to the stand-in on 127.0.0.1 still goes');
      assert.ok(anthropic.bodies.length > before);
      assert.deepEqual(kinds(await s.log.settled(), 'net_seen'), [], 'nothing observed without the switch');
      from = s.out.length;
      s.tell({ type: 'net_try' });
      await s.waitFor((t) => kinds(t, 'net_refused').length === 1, 5000, 'refused and logged');
      assert.deepEqual(kinds(await s.log.settled(), 'net_refused'), [{ route: 'test', host: 'example.org', port: 443 }]);
      const line = 'I stopped a connection to example.org that Roamies isn\'t allowed to make. Nothing was sent.';
      await s.waitFor(() => s.page(from).some((m) => (m.kind === 'notice' || m.kind === 'say') && String(m.text).startsWith(line.slice(0, -1))), 8000, 'said once');
      s.tell({ type: 'net_try' });
      await s.waitFor((t) => kinds(t, 'net_refused').length === 2, 5000, 'the second, logged');
      await sleep(3000);
      assert.equal(s.page(from).filter((m) => String(m.text ?? '').startsWith('I stopped a connection')).length, 1, 'and not said again');
      assert.equal(s.side.exitCode, null, 'still running');
    } finally { clearInterval(timer); try { s.side.kill('SIGKILL'); } catch { /* gone */ } }
  }

  // ---- 3. the bundled sidecar: the test-only switches do nothing there
  {
    const { home, env } = makeHome(anthropic.port, local.port); homes.push(home);
    const outDir = path.join(home, 'bundle');
    execFileSync('bash', [path.join(SIDECAR, 'bundle.sh')], { cwd: SIDECAR, env: { ...process.env, OUT: outDir }, stdio: ['ignore', 'ignore', 'inherit'] });
    assert.ok(!fs.readFileSync(path.join(outDir, 'sidekick.mjs'), 'utf8').includes('ROAMIES_SP_PORT'), 'ROAMIES_SP_PORT is compiled out of the bundle'); // the owner, 2026-12-02
    // the bundle ignores ROAMIES_SP_PORT: test/nospport.mjs, loaded first, refuses its connections to 127.0.0.1:3876
    const s = start(home, { ...env, ROAMIES_NET_OBSERVE: '1', ROAMIES_NET_TRY: 'example.org' }, path.join(outDir, 'sidekick.mjs'), outDir, ['--import', NO_SP_PORT]);
    let timer;
    try {
      await sleep(3000); s.tell({ type: 'ui_ready' }); s.beat(); timer = setInterval(s.beat, 1000); await sleep(1500);
      const from = await s.typed('Hello from the bundle');
      await s.waitFor(() => s.done(from), 20_000, 'the bundled sidecar answers through the stand-in');
      s.tell({ type: 'net_try' }); await sleep(2000);
      assert.deepEqual(kinds(await s.log.settled(), 'net_seen'), [], 'ROAMIES_NET_OBSERVE does nothing in the bundle');
      assert.deepEqual(kinds(await s.log.settled(), 'net_refused'), [], 'ROAMIES_NET_TRY does nothing in the bundle');
      await s.waitFor(() => errText().includes('nospport: refused a connection to port 3876'), 20_000, 'the bundle\'s sync with 127.0.0.1:3876 is refused before it is made');
      assert.doesNotMatch(await s.log.settled(), /calendar_failed \{[^}]*"reached":true/, 'nothing answered it');
    } finally { clearInterval(timer); try { s.side.kill('SIGKILL'); } catch { /* gone */ } }
  }
  console.log(`  observing run: ${globalThis.observed.table.size} addresses; sign-in's npm download ${globalThis.observed.signIn ? 'asked first, tried only after the yes (refused in this mode)' : 'not tried'}; as shipped: refused, logged, said once; bundled: switches inert`);
  console.log('network guard, the sidecar run: passed');
} finally {
  anthropic.server.close(); local.server.close();
  for (const h of homes) fs.rmSync(h, { recursive: true, force: true });
}
